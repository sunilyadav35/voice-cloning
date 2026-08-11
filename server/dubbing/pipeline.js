const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const ffmpeg = require("./ffmpeg");
const { WhisperSTT } = require("./providers/whisperProvider");
const { DeepLTranslator } = require("./providers/deeplProvider");
const { STATUS, updateJob } = require("./jobStore");

const stt = new WhisperSTT();
const translator = new DeepLTranslator();

/**
 * pipeline.js
 *
 * Orchestrates the dubbing job in two halves, split at a review point:
 *
 *   runInitialPipeline:  media_analysis -> audio_extraction -> transcription
 *                        -> translation -> awaiting_review
 *   (user edits the transcript/translation in the UI, then triggers render)
 *   runRenderPipeline:   voice_generation -> alignment -> audio_mixing
 *                        -> video_rendering -> completed
 *
 * This deviates from the literal "one synchronous endpoint per stage" API
 * sketch in favor of two async, resumable phases — heavy stages never run
 * inside an HTTP request/response cycle, and the pause lets the user
 * correct a transcript before spending time/voice-generation on it.
 *
 * Both functions mutate the same job object jobStore.js is holding (jobs
 * are stored by reference in a Map), so progress is visible to concurrent
 * GET /jobs/:id polls as it happens.
 */

function setStage(job, currentStage, progress) {
  updateJob(job.id, { currentStage, progress, status: STATUS.PROCESSING });
}

function fail(job, stage, message, retryable = true) {
  updateJob(job.id, {
    status: STATUS.FAILED,
    error: { stage, code: "PIPELINE_ERROR", message, retryable },
  });
}

/**
 * BackendRouter.synthesize() attaches `attempts` (per-engine failure
 * reasons) to the error it throws when every engine fails — without this,
 * the pipeline only ever surfaces the generic "No backend could
 * synthesize this request." and the real cause (e.g. which engine threw
 * what) is silently dropped.
 */
function describeError(err) {
  if (err.attempts && err.attempts.length) {
    const details = err.attempts.map((a) => `${a.id}: ${a.error}`).join("; ");
    return `${err.message} (${details})`;
  }
  return err.message;
}

/**
 * Text-only best-effort emotion tag for a translated segment, matching the
 * preset keys chatterboxBackend.js's EMOTION_PRESETS understands (neutral,
 * warm, excited, calm, serious, sympathetic). There's no acoustic
 * emotion-recognition stage in this pipeline — this reads punctuation and
 * a small keyword set in the *translated* text, since that's what actually
 * gets synthesized. It's a coarse stand-in, not a substitute for real
 * speech-emotion detection.
 */
function classifyEmotion(text) {
  if (!text || !text.trim()) return "neutral";
  const t = text.trim();
  if (/!/.test(t)) return "excited";
  if (/\b(fraud|scam|fake|lie|lying|false|warning|urgent|danger|outrage|outrageous)\b/i.test(t)) return "serious";
  if (/\b(sorry|unfortunately|sadly|tragic|tragedy|grief|condolence)\b/i.test(t)) return "sympathetic";
  if (/\?/.test(t)) return "serious";
  return "neutral";
}

async function runInitialPipeline(job, backendRouter) {
  try {
    setStage(job, "media_analysis", 5);
    const media = await ffmpeg.probeMedia(job.input.videoPath);
    if (!media.hasAudio) {
      fail(job, "media_analysis", "This video has no audio track to dub.", false);
      return;
    }
    updateJob(job.id, { media });
    if (job.cancelRequested) return updateJob(job.id, { status: STATUS.CANCELLED });

    setStage(job, "audio_extraction", 15);
    const audioPath = path.join(job.workDir, "original-audio.wav");
    await ffmpeg.extractAudio(job.input.videoPath, audioPath);
    updateJob(job.id, { extractedAudioPath: audioPath });
    if (job.cancelRequested) return updateJob(job.id, { status: STATUS.CANCELLED });

    setStage(job, "transcription", 30);
    if (!(await stt.isAvailable())) {
      fail(job, "transcription", "No speech-to-text engine is configured. Set WHISPER_URL in server/.env.", false);
      return;
    }
    const transcript = await stt.transcribe(audioPath);
    const segments = transcript.segments.map((seg) => ({
      id: crypto.randomUUID(),
      speaker: "speaker_1",
      start: seg.start,
      end: seg.end,
      text: seg.text,
      confidence: seg.confidence,
      translation: "",
      audioPath: null,
    }));

    if (segments.length === 0) {
      fail(job, "transcription", "No speech was detected in this video.", false);
      return;
    }
    updateJob(job.id, { segments });
    if (job.cancelRequested) return updateJob(job.id, { status: STATUS.CANCELLED });

    setStage(job, "speaker_detection", 45);
    // Single-speaker only in this pass — every segment defaults to
    // "speaker_1". Multi-speaker diarization is a future
    // SpeakerDetectionProvider, not implemented here.

    setStage(job, "translation", 55);
    if (!(await translator.isAvailable())) {
      fail(job, "translation", "No translation engine is configured. Set DEEPL_API_KEY in server/.env.", false);
      return;
    }
    const sourceLang = job.input.sourceLanguage === "auto" ? transcript.language || "auto" : job.input.sourceLanguage;
    const translations = await translator.translateBatch(
      segments.map((s) => s.text),
      sourceLang,
      job.input.targetLanguage
    );
    segments.forEach((s, i) => (s.translation = translations[i] || ""));
    updateJob(job.id, { segments, detectedSourceLanguage: sourceLang });
    if (job.cancelRequested) return updateJob(job.id, { status: STATUS.CANCELLED });

    if (job.input.voiceMode === "preserve") {
      setStage(job, "voice_sampling", 65);
      try {
        const longest = [...segments].sort((a, b) => b.end - b.start - (a.end - a.start))[0];
        const sampleStart = longest.start;
        const sampleEnd = Math.max(longest.end, sampleStart + 3);
        const samplePath = path.join(job.workDir, "speaker-sample.wav");
        await ffmpeg.extractClip(audioPath, sampleStart, sampleEnd, samplePath);
        // Lowercase-leading name matters: chatterboxBackend.js tells cloned
        // voices apart from its predefined bank by checking whether the
        // voice id starts with an uppercase letter (predefined voices ship
        // as "Emily.wav" etc.) — a capitalized name here would get the
        // clone misrouted to a predefined-voice lookup and 404.
        const cloned = await backendRouter.cloneVoice({ filePath: samplePath, name: `dub-${job.id.slice(0, 8)}` });
        updateJob(job.id, { clonedVoice: cloned });
      } catch (err) {
        // Voice preservation is best-effort: fall back to the user's chosen
        // preset voice instead of failing the whole job.
        updateJob(job.id, { voicePreservationWarning: err.message });
      }
    }

    setStage(job, "awaiting_review", 70);
  } catch (err) {
    fail(job, job.currentStage || "unknown", describeError(err));
  }
}

async function runRenderPipeline(job, backendRouter) {
  try {
    setStage(job, "voice_generation", 72);
    const voiceId = job.clonedVoice?.id || job.input.voiceId;
    const backendId = job.clonedVoice ? job.clonedVoice.backend : job.input.backend;

    const total = job.segments.length;
    for (let i = 0; i < total; i++) {
      if (job.cancelRequested) return updateJob(job.id, { status: STATUS.CANCELLED });
      const seg = job.segments[i];
      if (!seg.translation || !seg.translation.trim()) continue;

      const result = await backendRouter.synthesize({
        text: seg.translation,
        backend: backendId,
        voiceId,
        emotion: classifyEmotion(seg.translation),
        language: job.input.targetLanguage,
      });
      const rawPath = path.join(job.workDir, `seg-${i}-raw.wav`);
      fs.writeFileSync(rawPath, result.audioBuffer);

      const targetDuration = seg.end - seg.start;
      const actualDuration = await ffmpeg.getAudioDuration(rawPath).catch(() => targetDuration);
      let finalPath = rawPath;
      if (targetDuration > 0.1 && actualDuration > 0.1) {
        const factor = actualDuration / targetDuration;
        if (Math.abs(factor - 1) > 0.05) {
          const stretchedPath = path.join(job.workDir, `seg-${i}-fit.wav`);
          await ffmpeg.timeStretch(rawPath, stretchedPath, factor);
          finalPath = stretchedPath;
        }
      }
      seg.audioPath = finalPath;
      updateJob(job.id, { progress: 72 + Math.round(((i + 1) / total) * 15) });
    }

    setStage(job, "alignment", 88);
    const dubbedAudioPath = path.join(job.workDir, "dubbed-audio.wav");
    await ffmpeg.buildDubbedTrack(
      job.segments.filter((s) => s.audioPath),
      job.media.duration,
      dubbedAudioPath
    );
    if (job.cancelRequested) return updateJob(job.id, { status: STATUS.CANCELLED });

    setStage(job, "audio_mixing", 92);
    // Full-track replacement in this pass — background music/SFX
    // preservation would insert an AudioSeparationProvider stage here.
    updateJob(job.id, { dubbedAudioPath });

    setStage(job, "video_rendering", 96);
    const outputPath = path.join(job.workDir, "dubbed-video.mp4");
    await ffmpeg.muxAudioIntoVideo(job.input.videoPath, dubbedAudioPath, outputPath);
    updateJob(job.id, { outputVideoPath: outputPath });

    updateJob(job.id, { status: STATUS.COMPLETED, currentStage: "completed", progress: 100 });
  } catch (err) {
    fail(job, job.currentStage || "unknown", describeError(err));
  }
}

/**
 * Regenerate exactly one segment's voice, then re-run only the cheap
 * ffmpeg mix/mux steps — not the whole render pipeline. This is what makes
 * "fix one bad line" cost one TTS call instead of re-synthesizing the
 * entire video.
 */
async function regenerateSegment(job, backendRouter, segmentId) {
  const index = job.segments.findIndex((s) => s.id === segmentId);
  if (index === -1) throw new Error("Segment not found");
  const seg = job.segments[index];

  const voiceId = job.clonedVoice?.id || job.input.voiceId;
  const backendId = job.clonedVoice ? job.clonedVoice.backend : job.input.backend;

  const result = await backendRouter.synthesize({
    text: seg.translation,
    backend: backendId,
    voiceId,
    emotion: classifyEmotion(seg.translation),
    language: job.input.targetLanguage,
  });
  const rawPath = path.join(job.workDir, `seg-${index}-raw.wav`);
  fs.writeFileSync(rawPath, result.audioBuffer);

  const targetDuration = seg.end - seg.start;
  const actualDuration = await ffmpeg.getAudioDuration(rawPath).catch(() => targetDuration);
  let finalPath = rawPath;
  if (targetDuration > 0.1 && actualDuration > 0.1) {
    const factor = actualDuration / targetDuration;
    if (Math.abs(factor - 1) > 0.05) {
      const stretchedPath = path.join(job.workDir, `seg-${index}-fit.wav`);
      await ffmpeg.timeStretch(rawPath, stretchedPath, factor);
      finalPath = stretchedPath;
    }
  }
  seg.audioPath = finalPath;

  const dubbedAudioPath = path.join(job.workDir, "dubbed-audio.wav");
  await ffmpeg.buildDubbedTrack(
    job.segments.filter((s) => s.audioPath),
    job.media.duration,
    dubbedAudioPath
  );
  updateJob(job.id, { dubbedAudioPath });

  const outputPath = path.join(job.workDir, "dubbed-video.mp4");
  await ffmpeg.muxAudioIntoVideo(job.input.videoPath, dubbedAudioPath, outputPath);
  updateJob(job.id, { outputVideoPath: outputPath, status: STATUS.COMPLETED, currentStage: "completed", progress: 100 });

  return seg;
}

module.exports = { runInitialPipeline, runRenderPipeline, regenerateSegment, describeError, stt, translator };
