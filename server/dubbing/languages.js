/**
 * Target/source languages this feature offers. Deliberately scoped to what
 * DeepL actually supports — Hindi and Arabic are NOT in this list because
 * DeepL doesn't translate them; swap the translation provider (see
 * providers/deeplProvider.js) if those are needed later.
 */
const LANGUAGES = [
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
