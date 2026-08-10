const { TranslationProvider } = require("./base");

/**
 * deeplProvider.js
 *
 * DeepL REST adapter. Defaults to the free-tier endpoint
 * (api-free.deepl.com) — set DEEPL_API_URL to api.deepl.com/v2/translate
 * if using a Pro key. DeepL translates an array of strings in one request,
 * which is what translateBatch maps directly onto (keeps per-segment
 * network round-trips out of the pipeline).
 */
class DeepLTranslator extends TranslationProvider {
  id = "deepl";
  label = "DeepL";

  constructor({ apiKey, apiUrl } = {}) {
    super();
    this.apiKey = apiKey || process.env.DEEPL_API_KEY || "";
    const rawUrl = apiUrl || process.env.DEEPL_API_URL || "https://api-free.deepl.com/v2/translate";
    // Tolerate a bare host (https://api-free.deepl.com) as well as the full
    // endpoint — easy to configure either way without a silent 404/wrong-path.
    const trimmed = rawUrl.replace(/\/+$/, "");
    this.apiUrl = /\/v2\/translate$/.test(trimmed) ? trimmed : `${trimmed}/v2/translate`;
  }

  async isAvailable() {
    return Boolean(this.apiKey);
  }

  async translateBatch(texts, sourceLanguage, targetLanguage) {
    if (!this.apiKey) throw new Error("DEEPL_API_KEY is not configured");
    if (texts.length === 0) return [];

    const body = new URLSearchParams();
    texts.forEach((t) => body.append("text", t));
    body.append("target_lang", targetLanguage.toUpperCase());
    if (sourceLanguage && sourceLanguage !== "auto") {
      body.append("source_lang", sourceLanguage.toUpperCase());
    }

    const res = await fetch(this.apiUrl, {
      method: "POST",
      headers: {
        Authorization: `DeepL-Auth-Key ${this.apiKey}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      throw new Error(`DeepL translation failed: ${res.status} ${errBody.slice(0, 300)}`);
    }

    const data = await res.json();
    return data.translations.map((t) => t.text);
  }
}

module.exports = { DeepLTranslator };
