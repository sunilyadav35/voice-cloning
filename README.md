# Arise — natural AI voice studio (web)

An original web app (own code, not derived from any existing repo) that
generates natural, human-like speech by routing across three TTS engines
and falling back automatically if one is unavailable:

- **Chatterbox / Chatterbox-Turbo** — self-hosted, MIT-licensed, strongest
  natural + expressive voice cloning (10s sample).
- **Kokoro-82M** — self-hosted, Apache 2.0, fastest/cheapest clean
  narration on CPU, fixed voice bank (no cloning).
- **Hume Octave 2** — hosted API, best emotional nuance/delivery, supports
  a quick zero-shot clone too.

The router (`server/backends/router.js`) picks the best engine for the
request — emotional text prefers Hume, a cloned voice prefers Chatterbox,
plain narration prefers Kokoro — and falls through the others if the
preferred engine errors or isn't configured. If **no** engine is
configured, the web app still works out of the box by falling back to the
browser's built-in speech synthesis, clearly labeled as a placeholder.

## Project layout

```
voicestudio/
  server/            Express API + pluggable backend adapters
    backends/
      base.js         shared TTS adapter interface
      chatterboxBackend.js
      kokoroBackend.js
      humeBackend.js
      videoBackend.js  video cloning (placeholder, see below)
      router.js        TTS selection + fallback logic
    dubbing/           AI Video Dubbing Studio (see below)
      providers/       STT + translation provider interfaces & adapters
      ffmpeg.js         media analysis / extraction / alignment / mux
      jobStore.js       in-memory job tracking
      pipeline.js       stage orchestration
      routes.js         /api/video-dubbing/*
    index.js           HTTP endpoints
  client/            React (Vite) frontend
    src/
      App.jsx          page switch (no router lib)
      pages/           Home (cinematic), VoiceClone, VideoCloning, VideoDubbing
      components/      TopNav, dubbing/ (upload, editor, progress, result), home/ (3D hero)
      api.js           thin fetch wrapper
      styles.css        design system
```

## Run it

### 1. Server

```bash
cd server
cp .env.example .env      # fill in whichever engines you have
npm install
npm run dev                # http://localhost:8080
```

You don't need all three engines configured to try the app — with none
configured it still runs, using the browser voice as a placeholder so you
can test the full flow end to end.

To connect a real engine:

- **Chatterbox**: run Resemble AI's open-source Chatterbox server
  (see their GitHub) and set `CHATTERBOX_URL` to its address.
- **Kokoro**: run a Kokoro-82M inference server (many minimal FastAPI
  wrappers exist) and set `KOKORO_URL`.
- **Hume**: sign up at hume.ai, create an API key, set `HUME_API_KEY`.

### 2. Client

```bash
cd client
npm install
npm run dev                # http://localhost:5173
```

The Vite dev server proxies `/api/*` to the Express server on :8080.

### 3. Build for production

```bash
cd client && npm run build   # outputs client/dist — serve behind any static host / CDN
cd server && npm start       # serve the API behind your reverse proxy
```

## Extending

Add a new engine by creating `server/backends/<name>Backend.js` that
extends `TTSBackend` from `base.js`, then register it in
`router.js`'s constructor. Nothing else needs to change — the API and
UI both read engine metadata (label, strengths, capabilities) dynamically
from `/api/backends`.

## AI Video Dubbing Studio

Upload a video, transcribe and translate its speech, generate a dubbed
voice track (reusing the TTS engines above), and render a final video with
timing aligned to the original speech — the "Video Dubbing" page.

This is a **Phase 1 MVP**, not the full platform a production dubbing SaaS
would eventually need: single video → single target language per job, one
voice for the whole video (no multi-speaker diarization or per-speaker
voice mapping yet), no database/auth/job queue (jobs live in an in-memory
`Map` in `server/dubbing/jobStore.js` and are lost on server restart — this
matches the rest of the app, which also has no DB or auth), and the
original audio track is fully replaced rather than preserving background
music/SFX (that would need an additional voice-separation stage — see
`server/dubbing/pipeline.js`'s comments on where an `AudioSeparationProvider`
or `LipSyncProvider` would slot in later).

**Setup** — two more engines to bring, in `server/.env`:

- **Transcription**: set `WHISPER_URL` to a self-hosted Whisper-compatible
  server exposing the OpenAI-style `POST /v1/audio/transcriptions` route
  (e.g. whisper.cpp's server example, faster-whisper-server).
- **Translation**: set `DEEPL_API_KEY` (free tier works; the app defaults
  to `api-free.deepl.com`). Note DeepL doesn't support every language —
  see `server/dubbing/languages.js` for the supported list.

Without either configured, uploading a video still runs media analysis and
audio extraction, then fails with a clear, non-retryable error explaining
which env var to set — it doesn't silently pretend to work.

The pipeline pauses after translation (`awaiting_review`) so the transcript
and translation can be corrected in the UI before spending time on voice
generation; hitting "Generate Dub" resumes it through voice generation,
timing alignment (ffmpeg `atempo`, clamped to avoid robotic-sounding
speech), audio mixing, and final render. A single bad line can be fixed
and regenerated after the fact without re-rendering the whole video.
