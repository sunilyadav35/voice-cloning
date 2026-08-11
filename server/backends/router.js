const { ChatterboxBackend } = require("./chatterboxBackend");
const { KokoroBackend } = require("./kokoroBackend");
const { HumeBackend } = require("./humeBackend");
const { Qwen3Backend } = require("./qwen3Backend");

/**
 * router.js
 *
 * Central place that owns every backend instance and decides which one
 * handles a given request.
 *
 * Selection logic ("auto" mode):
 *   1. If the caller wants emotion/style control -> prefer Hume, since it
 *      currently wins the most blind-preference votes for expressiveness.
 *   2. Otherwise, if a cloned voice is requested -> prefer Chatterbox,
 *      the strongest local cloning engine with a permissive license.
 *   3. Otherwise -> prefer Kokoro for speed/cost on plain narration.
 *   4. If the preferred engine is unreachable or fails, fall through the
 *      remaining engines in priority order rather than erroring out.
 */
class BackendRouter {
  constructor() {
    this.backends = {
      chatterbox: new ChatterboxBackend(),
      kokoro: new KokoroBackend(),
      hume: new HumeBackend(),
      qwen3: new Qwen3Backend(),
    };
  }

  list() {
    return Object.values(this.backends);
  }

  get(id) {
    const backend = this.backends[id];
    if (!backend) throw new Error(`Unknown backend "${id}"`);
    return backend;
  }

  async statuses() {
    const entries = await Promise.all(
      this.list().map(async (b) => ({
        id: b.id,
        label: b.label,
        strengths: b.strengths,
        supportsCloning: b.supportsCloning,
        supportsEmotion: b.supportsEmotion,
        available: await b.isAvailable().catch(() => false),
      }))
    );
    return entries;
  }

  /** Priority order for a given request shape. */
  _priorityFor({ backend, emotion, wantsCloning }) {
    if (backend && backend !== "auto") {
      // Explicit choice: try it, then fall back to auto order.
      return [backend, ...this._priorityFor({ emotion, wantsCloning }).filter((id) => id !== backend)];
    }
    if (emotion) return ["qwen3", "hume", "chatterbox", "kokoro"];
    if (wantsCloning) return ["chatterbox", "hume", "kokoro"];
    return ["kokoro", "chatterbox", "hume"];
  }

  /**
   * Synthesize speech, trying backends in priority order until one
   * succeeds. Returns { audioBuffer, mimeType, usedBackend }.
   */
  async synthesize({ text, backend, voiceId, emotion, wantsCloning, language }) {
    if (!text || !text.trim()) throw new Error("text is required");

    const order = this._priorityFor({ backend, emotion, wantsCloning });
    const attempts = [];

    for (const id of order) {
      const engine = this.backends[id];
      if (!engine) continue;
      try {
        if (!(await engine.isAvailable())) {
          attempts.push({ id, error: "not configured / unreachable" });
          continue;
        }
        const result = await engine.synthesize({ text, voiceId, emotion, language });
        return { ...result, usedBackend: id, attempts };
      } catch (err) {
        attempts.push({ id, error: err.message });
      }
    }

    const err = new Error("No backend could synthesize this request.");
    err.attempts = attempts;
    err.noBackendAvailable = true;
    throw err;
  }

  async cloneVoice({ backend, filePath, name }) {
    const preferred = backend && backend !== "auto" ? backend : "chatterbox";
    const order = [preferred, "chatterbox", "hume"].filter((v, i, a) => a.indexOf(v) === i);

    for (const id of order) {
      const engine = this.backends[id];
      if (!engine || !engine.supportsCloning) continue;
      if (!(await engine.isAvailable())) continue;
      const voice = await engine.cloneVoice(filePath, name);
      return { ...voice, backend: id };
    }
    throw new Error("No cloning-capable backend is configured (Chatterbox or Hume).");
  }

  async allVoices() {
    const lists = await Promise.all(
      this.list().map(async (b) => {
        if (!(await b.isAvailable().catch(() => false))) return [];
        const voices = await b.listVoices().catch(() => []);
        return voices.map((v) => ({ ...v, backend: b.id, backendLabel: b.label }));
      })
    );
    return lists.flat();
  }
}

module.exports = { BackendRouter };
