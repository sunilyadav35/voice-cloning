const fs = require("fs");

/**
 * videoBackend.js
 *
 * Adapter for "Video Cloning" — upload a reference clip of a face plus an
 * optional script, get back a driven take. This is a new domain for Arise
 * (video in, video out) and doesn't share a contract with the audio
 * TTSBackend in base.js, so it isn't routed through BackendRouter.
 *
 * No generation engine is wired up yet: generateVideo() is a placeholder
 * that returns the uploaded clip unchanged, flagged via `stub: true` (same
 * "works out of the box, clearly labeled as a placeholder" approach used
 * elsewhere in Arise). Swap this for a real engine (e.g. a hosted service
 * like HeyGen/D-ID/Synthesia, or a self-hosted lip-sync model) by
 * implementing generateVideo() against that engine's API — nothing else
 * needs to change.
 */
class VideoCloningBackend {
  id = "video-cloning";
  label = "Video Cloning";

  async isAvailable() {
    return true;
  }

  /**
   * params: { filePath, mimeType, name, script }
   * Returns: { videoBuffer: Buffer, mimeType: string, stub: boolean }
   */
  async generateVideo({ filePath, mimeType }) {
    if (!filePath) throw new Error("filePath is required");

    // Placeholder: no generation engine configured, so hand the source
    // clip back unchanged rather than failing the whole flow.
    const videoBuffer = fs.readFileSync(filePath);
    return { videoBuffer, mimeType: mimeType || "video/mp4", stub: true };
  }
}

module.exports = { VideoCloningBackend };
