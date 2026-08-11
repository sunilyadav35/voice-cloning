const { spawn } = require("child_process");

/**
 * ffmpeg.js
 *
 * Thin wrapper around the system ffmpeg/ffprobe binaries (no fluent-ffmpeg
 * dependency — this project already has zero video libs, and the handful
 * of operations the dubbing pipeline needs are simple enough to spawn
 * directly). Every function shells out and rejects with stderr on a
 * non-zero exit code so pipeline stages can report structured errors.
 */

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { windowsHide: true });
    let stderr = "";
    child.stderr.on("data", (d) => (stderr += d.toString()));
    child.on("error", (err) => reject(new Error(`${cmd} failed to start: ${err.message}`)));
    child.on("close", (code) => {
      if (code === 0) resolve(stderr);
      else reject(new Error(`${cmd} exited with code ${code}: ${stderr.slice(-800)}`));
    });
  });
}

function runCapture(cmd, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { windowsHide: true });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (d) => (stdout += d.toString()));
    child.stderr.on("data", (d) => (stderr += d.toString()));
    child.on("error", (err) => reject(new Error(`${cmd} failed to start: ${err.message}`)));
    child.on("close", (code) => {
      if (code === 0) resolve(stdout);
      else reject(new Error(`${cmd} exited with code ${code}: ${stderr.slice(-800)}`));
    });
  });
}

/**
 * Probe a media file for the fields the pipeline needs.
 * Returns null fields gracefully if a stream is absent (e.g. no audio).
 */
async function probeMedia(filePath) {
  const stdout = await runCapture("ffprobe", [
    "-v",
    "error",
    "-print_format",
    "json",
    "-show_format",
    "-show_streams",
    filePath,
  ]);
  const data = JSON.parse(stdout);
  const video = data.streams.find((s) => s.codec_type === "video");
  const audio = data.streams.find((s) => s.codec_type === "audio");

  const [fpsNum, fpsDen] = (video?.r_frame_rate || "0/1").split("/").map(Number);

  return {
    duration: Number(data.format?.duration) || 0,
    bitrate: Number(data.format?.bit_rate) || 0,
    width: video?.width || null,
    height: video?.height || null,
    fps: fpsDen ? Math.round((fpsNum / fpsDen) * 100) / 100 : null,
    videoCodec: video?.codec_name || null,
    hasAudio: Boolean(audio),
    audioCodec: audio?.codec_name || null,
    sampleRate: audio ? Number(audio.sample_rate) : null,
    channels: audio?.channels || null,
  };
}

/** Extract the audio track as mono 16kHz WAV — the format Whisper-style STT expects. */
async function extractAudio(videoPath, outWavPath) {
  await run("ffmpeg", ["-y", "-i", videoPath, "-vn", "-ac", "1", "-ar", "16000", outWavPath]);
  return outWavPath;
}

async function getAudioDuration(filePath) {
  const stdout = await runCapture("ffprobe", [
    "-v",
    "error",
    "-show_entries",
    "format=duration",
    "-of",
    "default=noprint_wrappers=1:nokey=1",
    filePath,
  ]);
  return Number(stdout.trim()) || 0;
}

/** Pull a clean clip [start,end] out of an audio file — used to grab a speaker sample for cloning. */
async function extractClip(inputPath, start, end, outPath) {
  await run("ffmpeg", [
    "-y",
    "-i",
    inputPath,
    "-ss",
    String(start),
    "-to",
    String(end),
    "-ac",
    "1",
    "-ar",
    "16000",
    outPath,
  ]);
  return outPath;
}

/**
 * Speed up/slow down audio to hit a target duration using ffmpeg's atempo
 * filter. atempo only accepts 0.5–2.0 per instance, so factors outside that
 * range are chained across multiple instances. Clamped to 0.7–1.4 overall —
 * beyond that, stretching sounds worse than just letting the segment
 * overflow slightly, so the caller keeps the original-speed clip instead.
 */
async function timeStretch(inputPath, outputPath, factor) {
  const clamped = Math.min(1.4, Math.max(0.7, factor));
  const chain = [];
  let remaining = clamped;
  while (remaining > 2.0) {
    chain.push(2.0);
    remaining /= 2.0;
  }
  while (remaining < 0.5) {
    chain.push(0.5);
    remaining /= 0.5;
  }
  chain.push(remaining);
  const filter = chain.map((f) => `atempo=${f.toFixed(4)}`).join(",");

  await run("ffmpeg", ["-y", "-i", inputPath, "-filter:a", filter, outputPath]);
  return outputPath;
}

/**
 * Assemble the full dubbed track: each segment's generated (and
 * time-stretched) clip placed at its original start time, for
 * `totalDuration` seconds overall.
 *
 * Built as a single filter_complex (adelay + short fade + amix) rather
 * than ffmpeg's concat demuxer over a [silence, clip, silence, ...] file
 * sequence. The concat demuxer reopens a fresh WAV container at every
 * join, and even with every file at the same sample rate/format that
 * produces an audible click at each boundary — there's no guarantee the
 * splice lands on a zero-crossing. Decoding every segment into one
 * continuous filter graph and time-shifting each with adelay removes the
 * per-file container boundaries entirely, and a short afade in/out per
 * segment kills the amplitude-discontinuity click at each edge.
 */
async function buildDubbedTrack(segments, totalDuration, outPath) {
  const sorted = [...segments].sort((a, b) => a.start - b.start);

  if (sorted.length === 0) {
    await run("ffmpeg", ["-y", "-f", "lavfi", "-i", "anullsrc=r=24000:cl=mono", "-t", totalDuration.toFixed(3), outPath]);
    return outPath;
  }

  const FADE = 0.008; // 8ms — short enough to be inaudible, long enough to remove onset/offset clicks

  const inputArgs = [];
  const graphParts = [];
  const mixLabels = [];

  for (let i = 0; i < sorted.length; i++) {
    const seg = sorted[i];
    const dur = await getAudioDuration(seg.audioPath);
    inputArgs.push("-i", seg.audioPath);

    const delayMs = Math.max(0, Math.round(seg.start * 1000));
    const fade = Math.min(FADE, dur / 2);
    const fadeOutStart = Math.max(0, dur - fade);
    // Fade first, in the clip's own local timeline (0..dur), then adelay to
    // shift it into position. Doing it in the other order (adelay first)
    // means afade's `st` is measured against the *delayed* stream, where
    // real audio no longer starts at 0 — so the fade-out lands before the
    // shifted content even begins, and afade's out-fade silences
    // everything after that point for the rest of the stream, wiping out
    // the actual speech entirely.
    graphParts.push(
      `[${i}:a]afade=t=in:st=0:d=${fade.toFixed(4)},` +
        `afade=t=out:st=${fadeOutStart.toFixed(4)}:d=${fade.toFixed(4)},adelay=${delayMs}:all=1[a${i}]`
    );
    mixLabels.push(`[a${i}]`);
  }

  graphParts.push(`${mixLabels.join("")}amix=inputs=${sorted.length}:normalize=0:duration=longest[mixed]`);
  graphParts.push(`[mixed]apad=whole_dur=${totalDuration.toFixed(3)}[padded]`);
  graphParts.push(`[padded]atrim=0:${totalDuration.toFixed(3)}[out]`);

  await run("ffmpeg", [
    "-y",
    ...inputArgs,
    "-filter_complex",
    graphParts.join(";"),
    "-map",
    "[out]",
    "-ar",
    "24000",
    "-ac",
    "1",
    outPath,
  ]);
  return outPath;
}

/** Replace the video's audio track with the dubbed track, keeping the original video stream untouched. */
async function muxAudioIntoVideo(videoPath, audioPath, outPath) {
  await run("ffmpeg", [
    "-y",
    "-i",
    videoPath,
    "-i",
    audioPath,
    "-map",
    "0:v:0",
    "-map",
    "1:a:0",
    "-c:v",
    "copy",
    "-c:a",
    "aac",
    "-shortest",
    outPath,
  ]);
  return outPath;
}

module.exports = {
  probeMedia,
  extractAudio,
  getAudioDuration,
  extractClip,
  timeStretch,
  buildDubbedTrack,
  muxAudioIntoVideo,
};
