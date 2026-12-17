"""Song Studio stems: Demucs (htdemucs, four stems) on a pay-per-second GPU at Modal.

NOT RUN YET (16 December 2026): written from Modal's docs before the account exists. Lines marked
UNSURE are the ones to check on the first `modal deploy`. Plan: docs/plans/song-studio.md.

The app posts one song (the file as it is, at most MAX_SECONDS long) with the ticket the Worker
signed (apps/worker/src/stems.ts). This checks the ticket, separates, answers with a zip of four
AAC files and keeps nothing: the upload and the stems live in a temporary folder for the request.

Set up (Bryan, docs/human-tasks.md E27):
  modal secret create stems STEMS_SECRET=<same value as the Worker's STEMS_SECRET> \
      STEMS_ORIGINS=https://practicelabmusic.com,capacitor://localhost,https://localhost
  modal deploy services/stems/app.py
"""

import base64
import hashlib
import hmac
import io
import json
import os
import subprocess
import tempfile
import time
import zipfile

import modal

MAX_SECONDS = 6 * 60 + 30
MAX_BYTES = 60 * 1024 * 1024
STEMS = ("drums", "bass", "other", "vocals")


def bake():
    """Downloads the weights while the image is built, so a cold start does not."""
    from demucs.pretrained import get_model

    get_model("htdemucs")


image = (
    modal.Image.debian_slim(python_version="3.11")
    .apt_install("ffmpeg")
    # UNSURE: demucs 4.0.1 wants torchaudio < 2.2 for its own loader; we decode with ffmpeg instead.
    .pip_install("torch==2.1.2", "torchaudio==2.1.2", "demucs==4.0.1", "fastapi[standard]", "numpy<2")
    .env({"TORCH_HOME": "/models"})
    .run_function(bake)
)
app = modal.App("practice-lab-stems", image=image)


def ticket_ok(token: str, secret: str, now: float) -> bool:
    """`<body>.<mac>`: body is base64url JSON { v, exp, nonce }, mac is HMAC-SHA256 of the body text."""
    try:
        body, mac = token.split(".")
        want = hmac.new(secret.encode(), body.encode(), hashlib.sha256).digest()
        got = base64.urlsafe_b64decode(mac + "=" * (-len(mac) % 4))
        if not hmac.compare_digest(want, got):
            return False
        claims = json.loads(base64.urlsafe_b64decode(body + "=" * (-len(body) % 4)))
        return claims.get("v") == 1 and float(claims.get("exp", 0)) >= now
    except Exception:
        return False


def decode(path: str, rate: int):
    """The file as stereo float32 at `rate`, through ffmpeg (any format the app can open)."""
    import numpy as np
    import torch

    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", path, "-vn", "-t", str(MAX_SECONDS + 1),
         "-f", "f32le", "-ac", "2", "-ar", str(rate), "-"],
        check=True, capture_output=True,
    ).stdout
    audio = np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).T.copy()
    return torch.from_numpy(audio)


def encode(wave, rate: int, path: str):
    """One stem as AAC in an .m4a (plays in every browser the app supports)."""
    pcm = wave.T.contiguous().cpu().numpy().astype("float32").tobytes()
    subprocess.run(
        ["ffmpeg", "-v", "error", "-f", "f32le", "-ac", "2", "-ar", str(rate), "-i", "-",
         "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", path],
        input=pcm, check=True,
    )


@app.cls(
    gpu="T4",
    timeout=140,  # under the 150 s after which Modal answers with a redirect a browser can't follow
    scaledown_window=60,
    max_containers=2,
    secrets=[modal.Secret.from_name("stems")],
)
@modal.concurrent(max_inputs=1)  # UNSURE: order of this and @app.cls
class Stems:
    @modal.enter()
    def load(self):
        from demucs.pretrained import get_model

        self.model = get_model("htdemucs").cuda().eval()

    @modal.asgi_app()  # UNSURE: asgi_app on a method of a class
    def web(self):
        from fastapi import FastAPI, HTTPException, Request
        from fastapi.middleware.cors import CORSMiddleware
        from fastapi.responses import Response

        api = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
        api.add_middleware(
            CORSMiddleware,
            allow_origins=[o.strip() for o in os.environ["STEMS_ORIGINS"].split(",") if o.strip()],
            allow_methods=["POST"],
            allow_headers=["Authorization", "Content-Type"],
        )

        @api.post("/separate")
        async def separate(request: Request):
            token = request.headers.get("authorization", "").removeprefix("Bearer ")
            if not ticket_ok(token, os.environ["STEMS_SECRET"], time.time()):
                raise HTTPException(401, "This ticket is not valid any more.")
            data = await request.body()
            if not data or len(data) > MAX_BYTES:
                raise HTTPException(413, "The song is too large.")
            import torch
            from demucs.apply import apply_model

            rate = self.model.samplerate
            with tempfile.TemporaryDirectory() as folder:
                source = os.path.join(folder, "in")
                with open(source, "wb") as file:
                    file.write(data)
                try:
                    wave = decode(source, rate)
                except Exception:
                    raise HTTPException(415, "That file could not be read as audio.")
                if wave.shape[1] > MAX_SECONDS * rate:
                    raise HTTPException(413, "Songs up to six minutes can be separated.")
                # The same normalising demucs.separate does.
                ref = wave.mean(0)
                mean, std = ref.mean(), ref.std() + 1e-8
                with torch.no_grad():
                    out = apply_model(self.model, ((wave - mean) / std)[None].cuda(), split=True, overlap=0.25)[0]
                out = out * std + mean
                buffer = io.BytesIO()
                with zipfile.ZipFile(buffer, "w", zipfile.ZIP_STORED) as archive:
                    for name, stem in zip(self.model.sources, out):
                        if name not in STEMS:
                            continue
                        path = os.path.join(folder, f"{name}.m4a")
                        encode(stem, rate, path)
                        archive.write(path, f"{name}.m4a")
            return Response(buffer.getvalue(), media_type="application/zip", headers={"Cache-Control": "no-store"})

        return api
