/**
 * Target/source languages this feature offers. Scoped to what DeepL
 * actually supports (verified live against DeepL's /v2/languages — their
 * supported list has grown since this file was first written, and Arabic
 * still isn't on it as of this check).
 *
 * NOTE: Hindi (HI) translates correctly via DeepL, but none of the four
 * configured TTS backends (chatterboxBackend.js, kokoroBackend.js,
 * humeBackend.js, qwen3Backend.js) can actually speak it yet — Chatterbox
 * hardcodes language: "en", Kokoro/Hume only ship English voices, and
 * Qwen3's language whitelist doesn't include Hindi. Until a Hindi-capable
 * TTS engine is wired in, a Hindi dub will have correct translated text
 * but mispronounced audio.
 */
const LANGUAGES = [
    { code: "HI", label: "Hindi" },
  { code: "EN", label: "English" },
  { code: "ES", label: "Spanish" },
  { code: "FR", label: "French" },
  { code: "DE", label: "German" },
  { code: "IT", label: "Italian" },
  { code: "PT-PT", label: "Portuguese" },
  { code: "NL", label: "Dutch" },
  { code: "PL", label: "Polish" },
  { code: "RU", label: "Russian" },
  { code: "JA", label: "Japanese" },
  { code: "KO", label: "Korean" },
  { code: "ZH", label: "Chinese" },
  { code: "TR", label: "Turkish" },

];

module.exports = { LANGUAGES };
