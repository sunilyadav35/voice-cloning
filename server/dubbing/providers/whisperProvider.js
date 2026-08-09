const { SpeechToTextProvider } = require("./base");

/**
 * whisperProvider.js
 *
 * Adapter for a self-hosted Whisper-compatible transcription server,
 * following the same "bring your own server, point WHISPER_URL at it"
 * pattern as kokoroBackend.js. Targets the OpenAI-compatible
 * `POST /v1/audio/transcriptions` contract (response_format=verbose_json)
 * implemented by whisper.cpp's server example, faster-whisper-server, and
 * similar minimal wrappers — pick any of those to stand one up.
 *
 * Whisper doesn't emit a confidence score directly; verbose_json gives
 * per-segment `avg_logprob`, which is converted to an approximate 0..1
 * confidence via exp(avg_logprob).
 */
class WhisperSTT extends SpeechToTextProvider {
  id = "whisper";
  label = "Whisper (self-hosted)";

  constructor({ baseUrl } = {}) {
    super();
    this.baseUrl = (baseUrl || process.env.WHISPER_URL || "").replace(/\/+$/, "");
  }

  async isAvailable() {
    if (!this.baseUrl) return false;
    try {
      const res = await fetch(`${this.baseUrl}/health`, { method: "GET" });
      // Any response at all means the server is up, even if it has no
      // dedicated /health route (404 still proves the port is alive).
      return res.status < 500;
    } catch {
      return false;
    }
  }

  async transcribe(audioPath) {
    if (!this.baseUrl) throw new Error("WHISPER_URL is not configured");

    const fs = require("fs");
    const form = new FormData();
    const buffer = fs.readFileSync(audioPath);
    form.append("file", new Blob([buffer]), "audio.wav");
    form.append("response_format", "verbose_json");
    form.append("timestamp_granularities[]", "segment");

    const res = await fetch(`${this.baseUrl}/v1/audio/transcriptions`, {
      method: "POST",
      body: form,
    });

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(`Whisper transcription failed: ${res.status} ${body.slice(0, 300)}`);
    }

    const data = await res.json();
    const segments = (data.segments || []).map((seg) => ({
      start: seg.start,
      end: seg.end,
      text: (seg.text || "").trim(),
      confidence: typeof seg.avg_logprob === "number" ? Math.max(0, Math.min(1, Math.exp(seg.avg_logprob))) : null,
    }));

    return {
      language: data.language || null,
      segments,
    };
  }
}

module.exports = { WhisperSTT };
