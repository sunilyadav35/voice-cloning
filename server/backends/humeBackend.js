const { TTSBackend } = require("./base");

/**
 * humeBackend.js
 *
 * Talks to Hume's Octave 2 hosted TTS API. Wins the most blind-preference
 * votes for emotional nuance and delivery, so this is the engine to reach
 * for when the text needs to sound moved, excited, sympathetic, etc.
 * Also supports a quick zero-shot clone from ~15s of reference audio.
 *
 * Configure with:
 *   HUME_API_KEY
 */
class HumeBackend extends TTSBackend {
  id = "hume";
  label = "Hume Octave 2";
  strengths = "Best emotional nuance + delivery; hosted, no GPU needed";
  supportsCloning = true;
  supportsEmotion = true;

  constructor() {
    super();
    this.apiKey = process.env.HUME_API_KEY || "";
    this.clonedVoices = new Map();
  }

  async isAvailable() {
    return Boolean(this.apiKey);
  }

  async listVoices() {
    const base = [
      { id: "octave-ava", name: "Ava (warm, expressive)", language: "en", cloned: false },
      { id: "octave-theo", name: "Theo (calm, grounded)", language: "en", cloned: false },
    ];
    return [...base, ...this.clonedVoices.values()];
  }

  async cloneVoice(filePath, name) {
    if (!this.apiKey) throw new Error("HUME_API_KEY is not configured");
    const fs = require("fs");
    const form = new FormData();
    form.append("file", new Blob([fs.readFileSync(filePath)]), "sample.wav");
    form.append("name", name);

    const res = await fetch("https://api.hume.ai/v0/tts/voices", {
      method: "POST",
      headers: { "X-Hume-Api-Key": this.apiKey },
      body: form,
    });
    if (!res.ok) throw new Error(`Hume clone failed: ${res.status}`);
    const data = await res.json();

    const voice = { id: data.id, name, language: "en", cloned: true };
    this.clonedVoices.set(voice.id, voice);
    return voice;
  }

  async synthesize({ text, voiceId, emotion }) {
    if (!this.apiKey) throw new Error("HUME_API_KEY is not configured");

    const res = await fetch("https://api.hume.ai/v0/tts", {
      method: "POST",
      headers: {
        "X-Hume-Api-Key": this.apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        text,
        voice_id: voiceId || "octave-ava",
        style: emotion || undefined,
      }),
    });
    if (!res.ok) throw new Error(`Hume synthesis failed: ${res.status}`);

    const audioBuffer = Buffer.from(await res.arrayBuffer());
    return { audioBuffer, mimeType: "audio/wav" };
  }
}

module.exports = { HumeBackend };
