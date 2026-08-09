/**
 * base.js (dubbing providers)
 *
 * Mirrors the shape of server/backends/base.js: each provider kind gets a
 * small abstract contract so the pipeline can swap implementations without
 * touching pipeline.js or the routes. Only one concrete implementation of
 * each exists today (self-hosted Whisper, DeepL) — these classes exist so
 * a second one is a drop-in later, not because the pipeline needs polymorphism now.
 */

class SpeechToTextProvider {
  id = "base";
  label = "Base STT provider";

  async isAvailable() {
    throw new Error(`${this.id}: isAvailable() not implemented`);
  }

  /**
   * Transcribe an audio file.
   * Returns: { language, segments: [{ start, end, text, confidence }] }
   */
  async transcribe(_audioPath) {
    throw new Error(`${this.id}: transcribe() not implemented`);
  }
}

class TranslationProvider {
  id = "base";
  label = "Base translation provider";

  async isAvailable() {
    throw new Error(`${this.id}: isAvailable() not implemented`);
  }

  /** Translate a batch of strings in one call where the provider allows it. */
  async translateBatch(_texts, _sourceLanguage, _targetLanguage) {
    throw new Error(`${this.id}: translateBatch() not implemented`);
  }
}

module.exports = { SpeechToTextProvider, TranslationProvider };
