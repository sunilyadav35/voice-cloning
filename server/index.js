require("dotenv").config();
const express = require("express");
const cors = require("cors");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const { BackendRouter } = require("./backends/router");

const app = express();
const router = new BackendRouter();

const uploadsDir = path.join(__dirname, "uploads");
fs.mkdirSync(uploadsDir, { recursive: true });
const upload = multer({ dest: uploadsDir });

app.use(cors());
app.use(express.json({ limit: "2mb" }));

// -- status: which engines are configured & reachable right now
app.get("/api/backends", async (_req, res) => {
  try {
    res.json(await router.statuses());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// -- voices available across every configured engine
app.get("/api/voices", async (_req, res) => {
  try {
    res.json(await router.allVoices());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// -- clone a voice from an uploaded sample (Chatterbox / Hume)
app.post("/api/clone", upload.single("sample"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "sample audio file is required" });
    const { name, backend } = req.body;
    const voice = await router.cloneVoice({
      backend,
      filePath: req.file.path,
      name: name || "My voice",
    });
    res.json(voice);
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (req.file) fs.unlink(req.file.path, () => {});
  }
});

// -- synthesize speech; auto-selects and falls back across engines
app.post("/api/tts", async (req, res) => {
  try {
    const { text, backend, voiceId, emotion, wantsCloning } = req.body;
    const result = await router.synthesize({ text, backend, voiceId, emotion, wantsCloning });
    res.set("Content-Type", result.mimeType);
    res.set("X-Used-Backend", result.usedBackend);
    res.send(result.audioBuffer);
  } catch (err) {
    if (err.noBackendAvailable) {
      // Tell the client to fall back to the browser's built-in speech
      // synthesis so the app still works with zero configuration.
      return res.status(503).json({
        error: err.message,
        attempts: err.attempts,
        fallbackToBrowserTTS: true,
      });
    }
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => {
  console.log(`voice-studio server listening on http://localhost:${PORT}`);
  console.log(
    "Configure CHATTERBOX_URL, KOKORO_URL, HUME_API_KEY in a .env file to enable real engines."
  );
});
