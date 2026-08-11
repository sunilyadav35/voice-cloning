"""
Minimal HTTP wrapper around Qwen3-TTS's CustomVoice model, for the Video
Dubbing Studio's expressive/emotion-controlled synthesis path (see
server/backends/qwen3Backend.js).

Qwen3-TTS ships a Gradio demo but no REST server, so this exposes just the
one endpoint the dubbing pipeline needs: POST /tts with
{ text, speaker, instruct, language } -> wav bytes.

CustomVoice does NOT do voice cloning - it has 9 fixed preset speakers, of
which only two are English: "Ryan" (dynamic male) and "Aiden" (sunny
American male). Its role in this pipeline is the `instruct` field: a
free-text natural-language description of how to say the line (e.g.
"speak with genuine excitement and high energy"), which pipeline.js
generates per segment. There is no voice cloning here and no numeric
accent/emotion "strength" - Qwen3-TTS doesn't expose either.

Setup:
    pip install -U qwen-tts fastapi uvicorn python-multipart soundfile
    python server.py                # http://localhost:9100

First run downloads the model from Hugging Face (multi-GB, needs internet
once); after that it's cached in ~/.cache/huggingface and runs offline.
"""

import io
import os
from typing import Optional

import soundfile as sf
import torch
from fastapi import FastAPI
from fastapi.responses import Response
from pydantic import BaseModel
from qwen_tts import Qwen3TTSModel

MODEL_ID = os.environ.get("QWEN_TTS_MODEL", "Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice")
DEVICE = os.environ.get("QWEN_TTS_DEVICE", "cuda:0")

app = FastAPI()
model = Qwen3TTSModel.from_pretrained(
    MODEL_ID,
    device_map=DEVICE,
    dtype=torch.bfloat16,
)


class TTSRequest(BaseModel):
    text: str
    speaker: str = "Aiden"
    instruct: Optional[str] = None
    language: str = "English"


@app.get("/health")
def health():
    return {"status": "ok", "model": MODEL_ID}


@app.post("/tts")
def tts(req: TTSRequest):
    wavs, sr = model.generate_custom_voice(
        text=req.text,
        language=req.language,
        speaker=req.speaker,
        instruct=req.instruct or "",
    )
    buf = io.BytesIO()
    sf.write(buf, wavs[0], sr, format="WAV")
    return Response(content=buf.getvalue(), media_type="audio/wav")


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=int(os.environ.get("PORT", 9100)))
