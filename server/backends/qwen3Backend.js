const { TTSBackend } = require("./base");

/**
 * qwen3Backend.js
 *
 * Talks to a self-hosted Qwen3-TTS CustomVoice server (see
 * server/qwen-tts-server/). Qwen3-TTS's CustomVoice model does NOT clone
 * voices — it has 9 fixed preset speakers — but it does accept a free-text
 * `instruct` string that genuinely steers delivery ("speak with genuine
 * excitement...", "speak softly with a restrained, sad delivery..."),
 * verified against the model's own documented API
 * (generate_custom_voice(text, language, speaker, instruct)). There is no
 * numeric emotion/accent "strength" anywhere in Qwen3-TTS — only instruct
 * text — so this deliberately doesn't invent one.
 *
 * Configure with:
 *   QWEN_TTS_URL   e.g. http://127.0.0.1:9100
 */

// classifyEmotion() in pipeline.js produces one of these coarse preset
// keys (the same set chatterboxBackend.js's EMOTION_PRESETS uses); this
// expands each into the kind of detailed natural-language instruction
// Qwen3-TTS's `instruct` field actually responds to.
const INSTRUCT_PRESETS = {
  neutral: "Speak naturally and clearly, with a normal conversational tone and no strong emotional coloring.",
  warm: "Speak warmly and gently, with a friendly, approachable tone and natural pacing.",
  excited:
    "Speak with genuine excitement and high energy. Use increased vocal intensity, expressive pitch " +
    "variation, natural emphasis, and a slightly faster speaking rhythm. Keep the delivery conversational " +
    "rather than exaggerated.",
  calm: "Speak calmly and evenly, with relaxed pacing, low vocal intensity, and gentle, natural intonation.",
  serious:
    "Speak with a serious and firm tone. Use moderate vocal intensity and firm emphasis on important " +
    "words. Maintain natural pauses and avoid sounding exaggerated or theatrical.",
  sympathetic:
    "Speak softly with a restrained, emotionally sympathetic delivery. Use lower vocal energy, slightly " +
    "slower pacing, gentle pitch variation, and natural pauses. Avoid theatrical or exaggerated sadness.",
};

// Qwen3-TTS supports 10 languages total; these are the ones that overlap
// with this app's own target-language list (server/dubbing/languages.js).
// NL/PL/TR aren't in Qwen3-TTS's supported set, so a job targeting those
// simply can't use this backend — the router falls through to another
// engine, same as any other language/backend mismatch in this app today.
const LANGUAGE_NAMES = {
  EN: "English",
  ES: "Spanish",
  FR: "French",
  DE: "German",
  IT: "Italian",
  "PT-PT": "Portuguese",
  RU: "Russian",
  JA: "Japanese",
  KO: "Korean",
  ZH: "Chinese",
};

// The 9 fixed CustomVoice preset speakers, as documented by the model —
// not something this app can add to or clone into.
const VOICES = [
  { id: "Ryan", name: "Ryan (dynamic, rhythmic male)", language: "EN" },
  { id: "Aiden", name: "Aiden (sunny American male)", language: "EN" },
  { id: "Vivian", name: "Vivian (bright, edgy young female)", language: "ZH" },
  { id: "Serena", name: "Serena (warm, gentle young female)", language: "ZH" },
  { id: "Uncle_Fu", name: "Uncle Fu (seasoned, mellow male)", language: "ZH" },
  { id: "Dylan", name: "Dylan (Beijing male, clear timbre)", language: "ZH" },
  { id: "Eric", name: "Eric (Chengdu male, husky brightness)", language: "ZH" },
  { id: "Ono_Anna", name: "Ono Anna (playful female)", language: "JA" },
  { id: "Sohee", name: "Sohee (warm, expressive female)", language: "KO" },
];

class Qwen3Backend extends TTSBackend {
  id = "qwen3";
  label = "Qwen3-TTS (CustomVoice)";
  strengths = "Real natural-language emotion instructions; 9 fixed preset voices, no cloning";
  supportsCloning = false;
  supportsEmotion = true;

  constructor() {
    super();
    this.baseUrl = (process.env.QWEN_TTS_URL || "").replace(/\/+$/, "");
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
    return VOICES.map((v) => ({ ...v, cloned: false }));
  }

  async synthesize({ text, voiceId, emotion, language }) {
    if (!this.baseUrl) throw new Error("QWEN_TTS_URL is not configured");

    const speaker = VOICES.find((v) => v.id === voiceId) ? voiceId : "Aiden";
    const languageName = LANGUAGE_NAMES[(language || "EN").toUpperCase()];
    if (!languageName) {
      throw new Error(`Qwen3-TTS does not support target language "${language}"`);
    }
    const instruct = INSTRUCT_PRESETS[emotion] || INSTRUCT_PRESETS.neutral;

    const res = await fetch(`${this.baseUrl}/tts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, speaker, instruct, language: languageName }),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new Error(`Qwen3-TTS synthesis failed: ${res.status} ${detail}`.trim());
    }

    const audioBuffer = Buffer.from(await res.arrayBuffer());
    return { audioBuffer, mimeType: "audio/wav" };
  }
}

module.exports = { Qwen3Backend };
