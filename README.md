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
      base.js         shared adapter interface
      chatterboxBackend.js
      kokoroBackend.js
      humeBackend.js
      router.js        selection + fallback logic
    index.js           HTTP endpoints
  client/            React (Vite) frontend
    src/
      App.jsx          UI: console, take (generator), cloning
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
