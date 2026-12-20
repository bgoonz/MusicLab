"""Song Studio stems: Demucs (htdemucs_6s, six sources) on a pay-per-second GPU at Modal.

Live since 17 December 2026 (E27); six sources since 20 December 2026 (Bryan: a part for each instrument,
guitar and piano too). Feature, cost and the off switch: docs/features/song-studio.md (Stems).

The zip holds seven files. The four every app knows, which together are the whole song: `vocals`, `drums`,
`bass` and `other` (everything else: the model's guitar, piano and other summed). And the three finer
parts of `other`, which a newer app shows on its own: `guitar`, `piano` and `rest` (the model's "other").
An app from before reads only the four it knows.

The app posts one song (the file as it is, at most MAX_SECONDS long) with the ticket the Worker
signed (apps/worker/src/stems.ts). Two parts, so nothing reaches the paid GPU that isn't a real,
counted song:

- `stems_web`, the front door, on a small CPU: answers the browser's CORS preflight, checks the ticket's
  signature and expiry, spends the ticket once (a shared modal.Dict, so a second container can't take
  it again), and checks the file's size, that it is audio and its length (ffprobe). Junk, a fake or
  reused ticket, or a song too long never wakes a GPU.
- `Stems.run`, on the GPU: separates and answers with a zip of seven AAC files (FILES).

Once a ticket is spent, the front door tells the Worker how it ended (`POST /stems/settle`, signed with
the same secret): separated, so a paid song is charged, or not, so the free try or the credit comes
back. Only this report decides that; the browser never can.

Nothing is kept: the upload and the stems live in temporary folders for the request.

Set up (Bryan, docs/human-tasks.md E27):
  modal secret create stems STEMS_SECRET=<same value as the Worker's STEMS_SECRET> \
      STEMS_ORIGINS=<deploy.json appOrigins, comma-separated>
  modal deploy services/stems/app.py
"""

import asyncio
import base64
import concurrent.futures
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
MODEL = "htdemucs_6s"
# Each file in the zip and the model's sources summed into it. The first four are the parts every app
# knows (together the whole song); `guitar`, `piano` and `rest` are the three pieces of `other`.
FILES = {
    "vocals": ("vocals",),
    "drums": ("drums",),
    "bass": ("bass",),
    "other": ("guitar", "piano", "other"),
    "guitar": ("guitar",),
    "piano": ("piano",),
    "rest": ("other",),
}
STEMS = tuple(FILES)
# The front door gives up and says so before Modal's 150 s web limit, after which a browser gets a
# redirect it can't follow across origins.
ANSWER_WITHIN = 140


def bake():
    """Downloads the weights while the image is built, so a cold start does not."""
    from demucs.pretrained import get_model

    get_model(MODEL)


def stem_files(sources):
    """The files to write from a model with these sources: {file: [indexes of the sources summed into it]}.
    A file whose sources the model lacks is left out, so a four-source model gives the old four."""
    index = {name: i for i, name in enumerate(sources)}
    # A four-source model's "other" is the whole rest of the song already: no finer parts from it.
    if "guitar" not in index:
        return {name: [index[name]] for name in ("vocals", "drums", "bass", "other") if name in index}
    return {name: [index[part] for part in parts] for name, parts in FILES.items()
            if all(part in index for part in parts)}


gpu_image = (
    modal.Image.debian_slim(python_version="3.11")
    .apt_install("ffmpeg")
    # demucs 4.0.1 wants torchaudio < 2.2 for its own loader; we decode with ffmpeg instead. Builds and runs (17 Dec).
    .pip_install("torch==2.1.2", "torchaudio==2.1.2", "demucs==4.0.1", "numpy<2")
    .env({"TORCH_HOME": "/models"})
    .run_function(bake)
)
door_image = modal.Image.debian_slim(python_version="3.11").apt_install("ffmpeg").pip_install("fastapi[standard]")
app = modal.App("practice-lab-stems")


# Where the front door reports each spent ticket (deploy.json freeApi + /stems/settle).
REPORT_URL = "https://practice-lab-free.bryan-guner5677.workers.dev/stems/settle"


def signed_report(nonce: str, ok: bool, secret: str, now: float):
    """The report on one ticket for the Worker: the JSON body and its hex HMAC-SHA256 with the secret."""
    body = json.dumps({"nonce": nonce, "ok": ok, "at": int(now)}, separators=(",", ":"))
    return body, hmac.new(secret.encode(), body.encode(), hashlib.sha256).hexdigest()


def ticket_nonce(token: str, secret: str, now: float):
    """`<body>.<mac>`: body is base64url JSON { v, exp, nonce }, mac is HMAC-SHA256 of the body text.
    The ticket's nonce when the signature is right and it hasn't expired, else None."""
    try:
        body, mac = token.split(".")
        want = hmac.new(secret.encode(), body.encode(), hashlib.sha256).digest()
        got = base64.urlsafe_b64decode(mac + "=" * (-len(mac) % 4))
        if not hmac.compare_digest(want, got):
            return None
        claims = json.loads(base64.urlsafe_b64decode(body + "=" * (-len(body) % 4)))
        if claims.get("v") != 1 or float(claims.get("exp", 0)) < now:
            return None
        nonce = claims.get("nonce")
        return nonce if isinstance(nonce, str) and 8 <= len(nonce) <= 64 else None
    except Exception:
        return None


def probe_seconds(path: str):
    """The length of the first audio stream in seconds, or None when ffprobe finds no audio."""
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", "a:0", "-show_entries", "stream=codec_type:format=duration",
         "-of", "json", path],
        capture_output=True, timeout=20,
    )
    if out.returncode != 0:
        return None
    info = json.loads(out.stdout or b"{}")
    if not info.get("streams"):
        return None
    try:
        return float(info.get("format", {}).get("duration"))
    except (TypeError, ValueError):
        return 0.0  # audio whose container states no length: the GPU's decode measures it


def decode(path: str, rate: int):
    """The file as stereo float32 at `rate`, through ffmpeg (any format the app can open)."""
    import numpy as np
    import torch

    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", path, "-vn", "-t", str(MAX_SECONDS + 3),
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


def encode_all(waves, rate: int, folder: str):
    """Every file at once: each ffmpeg is its own process, so threads encode them side by side instead
    of seven in a row against the front door's time limit. {name: path}."""
    def one(item):
        name, wave = item
        path = os.path.join(folder, f"{name}.m4a")
        encode(wave, rate, path)
        return name, path

    with concurrent.futures.ThreadPoolExecutor(max_workers=len(waves) or 1) as pool:
        return dict(pool.map(one, waves.items()))


@app.cls(
    image=gpu_image,
    gpu="T4",
    cpu=4,  # seven AAC encodes run side by side after the separation (encode_all)
    memory=8192,
    timeout=ANSWER_WITHIN,
    scaledown_window=30,  # idle GPU time is paid: a container waits 30 s for the next song, then stops
    max_containers=2,
)
class Stems:
    """One song at a time per container (Modal's default). Only the front door calls this."""

    @modal.enter()
    def load(self):
        from demucs.pretrained import get_model

        self.model = get_model(MODEL).cuda().eval()

    @modal.method()
    def run(self, data: bytes):
        """(200, zip) or (status, sentence to show)."""
        import torch
        from demucs.apply import apply_model

        rate = self.model.samplerate
        with tempfile.TemporaryDirectory() as folder:
            source = os.path.join(folder, "in")
            with open(source, "wb") as file:
                file.write(data)
            del data
            try:
                wave = decode(source, rate)
            except Exception:
                return 415, "That file could not be read as audio."
            # Two seconds' leeway: an encoder's padding can put a song the app measured at the limit just over it.
            if wave.shape[1] > (MAX_SECONDS + 2) * rate:
                return 413, "Songs up to six and a half minutes can be separated."
            if wave.shape[1] < rate // 2:
                return 415, "That file has no sound to separate."
            # The same normalising demucs.separate does.
            ref = wave.mean(0)
            mean, std = ref.mean(), ref.std() + 1e-8
            with torch.no_grad():
                out = apply_model(self.model, ((wave - mean) / std)[None].cuda(), split=True, overlap=0.25)[0]
            out = (out * std + mean).cpu()
            # Each file is its sources summed (`other` is guitar + piano + the model's other), at the same
            # gain as the parts, so vocals + drums + bass + other is still the whole song.
            waves = {}
            for name, parts in stem_files(list(self.model.sources)).items():
                wave = out[parts[0]].clone()
                for part in parts[1:]:
                    wave += out[part]
                waves[name] = wave
            del out
            paths = encode_all(waves, rate, folder)
            buffer = io.BytesIO()
            with zipfile.ZipFile(buffer, "w", zipfile.ZIP_STORED) as archive:
                for name in STEMS:
                    if name in paths:
                        archive.write(paths[name], f"{name}.m4a")
        # Leaving the with-block deleted the upload and the stems; the zip lives only in this reply.
        return 200, buffer.getvalue()


@app.function(
    image=door_image,
    cpu=0.25,
    memory=1024,
    timeout=150,
    scaledown_window=60,
    max_containers=4,
    secrets=[modal.Secret.from_name("stems")],
)
@modal.concurrent(max_inputs=8)
@modal.asgi_app()
def stems_web():  # the name makes the address (…-stems-stems-web…) the Worker and the CSP use
    from fastapi import FastAPI, HTTPException, Request
    from fastapi.middleware.cors import CORSMiddleware
    from fastapi.responses import Response
    import httpx

    # Spent tickets, shared by every container. An entry outlives the ticket's two minutes (Modal drops
    # it after 7 idle days).
    spent = modal.Dict.from_name("practice-lab-stems-spent", create_if_missing=True)

    api = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
    api.add_middleware(
        CORSMiddleware,
        allow_origins=[o.strip() for o in os.environ["STEMS_ORIGINS"].split(",") if o.strip()],
        allow_methods=["POST"],
        allow_headers=["Authorization", "Content-Type"],
        max_age=3600,
    )

    report_url = os.environ.get("STEMS_REPORT_URL", REPORT_URL)

    async def tell_worker(nonce: str, ok: bool) -> None:
        """Charge a paid song or give the try back (apps/worker/src/stems.ts). Twice at most, quickly: a
        report that never arrives gives the song back after 10 minutes, which costs the musician nothing."""
        body, signature = signed_report(nonce, ok, os.environ["STEMS_SECRET"], time.time())
        headers = {"Content-Type": "application/json", "X-Stems-Signature": signature}
        async with httpx.AsyncClient(timeout=5) as client:
            for _ in range(2):
                try:
                    status = (await client.post(report_url, content=body, headers=headers)).status_code
                except httpx.HTTPError:
                    continue
                if status < 400:
                    return
                if status < 500:  # refused (signature, clock, unknown ticket): retrying won't help
                    print(f"stems: report refused by the Worker ({status}, ok={ok})")
                    return
        print(f"stems: report for a ticket not delivered (ok={ok})")

    @api.post("/separate")
    async def separate(request: Request):
        token = request.headers.get("authorization", "").removeprefix("Bearer ")
        nonce = ticket_nonce(token, os.environ["STEMS_SECRET"], time.time())
        if nonce is None:
            raise HTTPException(401, "This ticket is not valid any more.")
        try:
            declared = int(request.headers.get("content-length", "0"))
        except ValueError:
            declared = 0
        if declared > MAX_BYTES:
            raise HTTPException(413, "The song is too large.")
        # Spent before the upload is read: a ticket starts one upload, whatever happens next.
        if not await spent.put.aio(nonce, int(time.time()), skip_if_exists=True):
            raise HTTPException(401, "This ticket is not valid any more.")
        # From here every ending is reported once: separated (before the zip goes back, so a musician
        # who drops the connection still pays for the GPU's work) or not.
        separated = False
        try:
            data = await request.body()
            if not data or len(data) > MAX_BYTES:
                raise HTTPException(413, "The song is too large.")
            with tempfile.TemporaryDirectory() as folder:
                path = os.path.join(folder, "in")
                with open(path, "wb") as file:
                    file.write(data)
                seconds = await asyncio.to_thread(probe_seconds, path)
            if seconds is None:
                raise HTTPException(415, "That file could not be read as audio.")
            if seconds > MAX_SECONDS + 5:
                raise HTTPException(413, "Songs up to six and a half minutes can be separated.")
            try:
                status, body = await asyncio.wait_for(Stems().run.remote.aio(data), ANSWER_WITHIN - 5)
            except asyncio.TimeoutError:
                raise HTTPException(503, "Separating took too long. Try again in a minute.")
            finally:
                del data
            if status != 200:
                raise HTTPException(status, body)
            separated = True
        finally:
            await tell_worker(nonce, separated)
        return Response(body, media_type="application/zip", headers={"Cache-Control": "no-store"})

    return api
