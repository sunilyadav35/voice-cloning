"""
Minimal OpenAI-compatible Whisper transcription server for Arise's Video
Dubbing Studio (see server/dubbing/providers/whisperProvider.js). It
implements just enough of `POST /v1/audio/transcriptions`
(response_format=verbose_json, with segment start/end/text/avg_logprob)
for that adapter — not a general-purpose Whisper API server.

Setup:
    pip install -r requirements.txt
    python server.py

Then in server/.env:
    WHISPER_URL=http://localhost:9000

First run downloads the model from Hugging Face (needs internet once);
after that it's cached locally and runs fully offline.
"""

import os
import tempfile

from fastapi import FastAPI, UploadFile, Form
from fastapi.responses import JSONResponse
from faster_whisper import WhisperModel

# "tiny"/"base" = fast, lower accuracy. "small"/"medium" = slower, better.
# See https://github.com/SYSTRAN/faster-whisper#model-size for the full list.
MODEL_SIZE = os.environ.get("WHISPER_MODEL", "small")
DEVICE = os.environ.get("WHISPER_DEVICE", "cpu")
COMPUTE_TYPE = os.environ.get("WHISPER_COMPUTE_TYPE", "int8")

app = FastAPI()
model = WhisperModel(MODEL_SIZE, device=DEVICE, compute_type=COMPUTE_TYPE)


@app.get("/health")
def health():
    return {"status": "ok", "model": MODEL_SIZE}


@app.post("/v1/audio/transcriptions")
async def transcribe(file: UploadFile, response_format: str = Form("json")):
    suffix = os.path.splitext(file.filename or "audio.wav")[1] or ".wav"
    with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
        tmp.write(await file.read())
        tmp_path = tmp.name

    try:
        segments, info = model.transcribe(tmp_path, vad_filter=True)
        segment_list = [
            {
                "start": seg.start,
                "end": seg.end,
                "text": seg.text.strip(),
                "avg_logprob": seg.avg_logprob,
            }
            for seg in segments
        ]
        full_text = " ".join(s["text"] for s in segment_list)

        if response_format == "verbose_json":
            return JSONResponse(
                {
                    "language": info.language,
                    "duration": info.duration,
                    "text": full_text,
                    "segments": segment_list,
                }
            )
        return JSONResponse({"text": full_text})
    finally:
        os.unlink(tmp_path)


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=int(os.environ.get("PORT", 9000)))
