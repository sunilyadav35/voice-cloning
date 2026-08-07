const { TTSBackend } = require("./base");

/**
 * kokoroBackend.js
 *
 * Talks to a self-hosted Kokoro-82M server (Apache 2.0, runs on CPU).
 * Kokoro cannot clone voices - it ships a fixed voice bank - so it's
 * used as the fast, cheap fallback when cloning isn't needed or when
 * Chatterbox is unavailable/overloaded.
 *
 * Configure with:
 *   KOKORO_URL   e.g. http://localhost:8005
 */
class KokoroBackend extends TTSBackend {
  id = "kokoro";
  label = "Kokoro";
  strengths = "Fastest + cheapest; clean narration, runs on CPU";
  supportsCloning = false;
  supportsEmotion = false;

  static VOICES = [
    { id: "af_bella", name: "Bella (US, female)", language: "en-US" },
    { id: "af_sarah", name: "Sarah (US, female)", language: "en-US" },
    { id: "am_michael", name: "Michael (US, male)", language: "en-US" },
    { id: "bf_emma", name: "Emma (UK, female)", language: "en-GB" },
    { id: "bm_george", name: "George (UK, male)", language: "en-GB" },
  ];

  constructor() {
    super();
    this.baseUrl = process.env.KOKORO_URL || "";
  }

  async isAvailable() {
    if (!this.baseUrl) return false;
    try {
      const res = await fetch(`${this.baseUrl}/health`, { signal: AbortSignal.timeout(2500) });
      return res.ok;
    } catch {
      return false;
    }
  }

  async listVoices() {
    return KokoroBackend.VOICES.map((v) => ({ ...v, cloned: false }));
  }

  async synthesize({ text, voiceId }) {
    if (!this.baseUrl) throw new Error("KOKORO_URL is not configured");

    const res = await fetch(`${this.baseUrl}/tts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, voice: voiceId || "af_bella" }),
    });
    if (!res.ok) throw new Error(`Kokoro synthesis failed: ${res.status}`);

    const audioBuffer = Buffer.from(await res.arrayBuffer());
    return { audioBuffer, mimeType: "audio/wav" };
  }
}

module.exports = { KokoroBackend };
