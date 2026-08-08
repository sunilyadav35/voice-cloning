const fs = require("fs");
const path = require("path");
const { TTSBackend } = require("./base");

/**
 * chatterboxBackend.js
 *
 * Talks to a self-hosted devnen/Chatterbox-TTS-Server instance
 * (https://github.com/devnen/Chatterbox-TTS-Server). This is the
 * primary engine for natural, expressive, cloned speech.
 *
 * Real endpoints on that server (confirmed against its README/API docs):
 *   GET  /api/ui/initial-data   - status + config + voice lists (used as health check)
 *   POST /tts                   - main synthesis endpoint
 *   POST /upload_reference      - upload a reference clip for cloning
 *
 * Configure with:
 *   CHATTERBOX_URL   e.g. http://127.0.0.1:8004  (use 127.0.0.1, not
 *                    localhost - avoids IPv6 resolution stalls on Windows)
 *   CHATTERBOX_TURBO true|false
 */

// Emotion labels used across Arise -> Chatterbox's exaggeration/cfg_weight knobs.
const EMOTION_PRESETS = {
  neutral: { exaggeration: 1.0, cfg_weight: 0.5 },
  warm: { exaggeration: 1.1, cfg_weight: 0.5 },
  excited: { exaggeration: 1.4, cfg_weight: 0.6 },
  calm: { exaggeration: 0.7, cfg_weight: 0.5 },
  serious: { exaggeration: 0.9, cfg_weight: 0.55 },
  sympathetic: { exaggeration: 1.0, cfg_weight: 0.45 },
};

class ChatterboxBackend extends TTSBackend {
  id = "chatterbox";
  label = "Chatterbox";
  strengths = "Most natural + expressive; clones a voice from ~10s of audio";
  supportsCloning = true;
  supportsEmotion = true;

  constructor() {
    super();
    this.baseUrl = process.env.CHATTERBOX_URL || "";
    this.turbo = process.env.CHATTERBOX_TURBO === "true";
  }

  async isAvailable() {
    if (!this.baseUrl) return false;
    try {
      const res = await fetch(`${this.baseUrl}/api/ui/initial-data`, {
        signal: AbortSignal.timeout(2500),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  async listVoices() {
    if (!this.baseUrl) return [];
    try {
      const res = await fetch(`${this.baseUrl}/api/ui/initial-data`, {
        signal: AbortSignal.timeout(4000),
      });
      if (!res.ok) return [];
      const data = await res.json();

      const predefined = (data.predefined_voices || []).map((v) => ({
        id: v.filename,
        name: v.display_name,
        language: "en",
        cloned: false,
      }));

      const cloned = (data.reference_files || []).map((filename) => ({
        id: filename,
        name: filename.replace(/\.[^.]+$/, ""),
        language: "en",
        cloned: true,
      }));

      return [...predefined, ...cloned];
    } catch {
      return [];
    }
  }

  async cloneVoice(filePath, name) {
    if (!this.baseUrl) throw new Error("CHATTERBOX_URL is not configured");

    const ext = path.extname(filePath) || ".wav";
    const safeName = name.replace(/[^a-z0-9-_]/gi, "_") + ext;

    const form = new FormData();
    form.append("files", new Blob([fs.readFileSync(filePath)]), safeName);

    const res = await fetch(`${this.baseUrl}/upload_reference`, {
      method: "POST",
      body: form,
    });
    if (!res.ok) {
      throw new Error(
        `Chatterbox clone upload failed: ${res.status}. Check your server's ` +
          `/docs page to confirm the upload field name if this persists.`
      );
    }
    await res.json().catch(() => ({}));

    // The uploaded filename becomes the voice's reference_audio_filename
    // for future /tts calls with voice_mode: "clone".
    return { id: safeName, name };
  }

  async synthesize({ text, voiceId, emotion }) {
    if (!this.baseUrl) throw new Error("CHATTERBOX_URL is not configured");

    const preset = EMOTION_PRESETS[emotion] || EMOTION_PRESETS.neutral;
    const isCloned = Boolean(voiceId) && !/^[A-Z]/.test(voiceId || ""); // heuristic, see note below
    // Predefined voices ship as "Emily.wav" (capitalised); anything else
    // the caller passes is treated as a previously-uploaded clone.
    const looksPredefined = !voiceId || /^[A-Z]/.test(voiceId);

    const body = {
      text,
      voice_mode: looksPredefined ? "predefined" : "clone",
      output_format: "wav",
      split_text: true,
      chunk_size: 120,
      temperature: 0.8,
      exaggeration: preset.exaggeration,
      cfg_weight: preset.cfg_weight,
      seed: 0,
      speed_factor: 1.0,
      language: "en",
    };
    if (looksPredefined) {
      body.predefined_voice_id = voiceId || "Emily.wav";
    } else {
      body.reference_audio_filename = voiceId;
    }

    const res = await fetch(`${this.baseUrl}/tts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new Error(`Chatterbox synthesis failed: ${res.status} ${detail}`.trim());
    }

    const audioBuffer = Buffer.from(await res.arrayBuffer());
    return { audioBuffer, mimeType: "audio/wav" };
  }
}

module.exports = { ChatterboxBackend };