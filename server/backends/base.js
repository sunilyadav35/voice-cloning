/**
 * base.js
 *
 * Every backend adapter (Chatterbox, Kokoro, Hume, ...) implements this
 * shape. Keeping the contract in one place means the router can treat
 * every engine identically and new engines can be dropped in without
 * touching the router or the API layer.
 */

class TTSBackend {
  /** Unique slug used in requests and logs, e.g. "chatterbox". */
  id = "base";

  /** Human label shown in the UI. */
  label = "Base backend";

  /** Short description of what this engine is best at. */
  strengths = "";

  /** Whether this engine can clone a voice from an uploaded sample. */
  supportsCloning = false;

  /** Whether this engine can take an emotion/style hint. */
  supportsEmotion = false;

  /**
   * Return true/false (or throw) to indicate the backend is reachable
   * and configured (API key present, server URL set, etc).
   */
  async isAvailable() {
    throw new Error(`${this.id}: isAvailable() not implemented`);
  }

  /**
   * List the voices this engine currently offers.
   * Returns: [{ id, name, language, cloned: boolean }]
   */
  async listVoices() {
    throw new Error(`${this.id}: listVoices() not implemented`);
  }

  /**
   * Register a new cloned voice from an uploaded audio sample.
   * Only called if supportsCloning is true.
   * Returns: { id, name }
   */
  async cloneVoice(_filePath, _name) {
    throw new Error(`${this.id} does not support voice cloning`);
  }

  /**
   * Synthesize speech.
   * params: { text, voiceId, emotion?, language? }
   * Returns: { audioBuffer: Buffer, mimeType: string }
   */
  async synthesize(_params) {
    throw new Error(`${this.id}: synthesize() not implemented`);
  }
}

module.exports = { TTSBackend };
