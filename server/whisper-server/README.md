# Whisper server (for Video Dubbing Studio transcription)

A minimal OpenAI-compatible transcription server, matching what
`server/dubbing/providers/whisperProvider.js` expects. Built on
[faster-whisper](https://github.com/SYSTRAN/faster-whisper) (CPU-friendly,
no GPU required).

## Run it

```bash
cd server/whisper-server
pip install -r requirements.txt
python server.py                # http://localhost:9000
```

Then in `server/.env`:

```
WHISPER_URL=http://localhost:9000
```

Restart the Node server (or touch `server/index.js` if it's running under
`npm run dev`'s `--watch`) so it picks up the new env var.

## Model size

Defaults to `small`. Override with env vars before starting:

```bash
WHISPER_MODEL=medium WHISPER_DEVICE=cpu python server.py
```

Bigger models are more accurate but slower per request — `tiny`/`base` for
quick iteration, `small`/`medium` for real use. The first run of a given
size downloads it from Hugging Face (needs internet once); after that it's
cached in `~/.cache/huggingface` and runs fully offline.
