"""Song Studio's notes: MuScriptor (notes.py) on a pay-per-second GPU at Modal, free for everyone up to a monthly
budget (Bryan, 20 December 2026; Kyutai's permission the same day, README.md).

The app posts one recording (a WAV the app decoded, at most MAX_SECONDS long) and the instruments the musician
named, with a ticket the Worker signed (apps/worker/src/notes.ts). A separated song comes as takes, a channel per
part with the instruments each holds (`takes=electric_bass|electric_piano,organ|drums`, notes.py): still one song
and one ticket, about a quarter more GPU time than the whole song. A service from before takes mixes the channels
back into the song and writes the instruments named, as for any song. It can also come as its six parts
(`parts=bass|vocals|guitar|piano|rest|drums`), for a model for each part (part_models.py, AUTO: Dettato and Tsumugi beside
MuScriptor, each on a GPU of its own, `Dettato` and `Tsumugi` below); the app sends those only once the Worker says so
(NOTES_PARTS). Two parts, as the separation service has
(services/stems/app.py), so nothing reaches the paid GPU that isn't a real, counted song:

- `notes_web`, the front door, on a small CPU: answers the browser's CORS preflight, checks the ticket's signature
  and expiry, spends the ticket once (a shared modal.Dict), checks the file is a WAV no longer than the limit, and
  starts the job: `POST /transcribe` answers 202 `{ job }` at once. The app then asks `GET /transcribe/<job>`
  every few seconds: 202 while it works, then the notes (or the error) once, and the job is gone.
- `Notes.run`, on the GPU: writes the notes down (notes.py), leaves the answer for the front door, and tells the
  Worker how it ended (`POST /notes/settle`, signed), so a song that failed doesn't count against the free
  budget for long.

A job, not one long request: on a T4 a song takes about 0.3 s a second of audio, so a 6.5-minute song and a cold
start together could pass Modal's 150 s limit on one web request (measured 20 December 2026: a 2-minute song,
36 s of work, 50 s with the cold start, about 1 cent).

Nothing is kept: the audio lives in memory for the job; its notes wait in a modal.Dict until the app takes them
(an answer never taken is dropped by Modal after 7 idle days).

The tickets are signed with a key of their own, made from the separation service's secret (the Modal secret
`stems`, the Worker's STEMS_SECRET): `notes_key` below and `notesKey` in the Worker. So no new secret is needed,
and a free notes ticket can't start a paid separation, nor a separation ticket a transcription.

The weights are on the Modal volume `practice-lab-notes-weights`, laid out as a Hugging Face cache (README.md says
how they got there), so the GPU loads them offline with no Hugging Face login.

Deploy: ~/.local/bin/modal deploy services/transcription/app.py
Measure: ~/.local/bin/modal run services/transcription/app.py::bench --path song.wav --instruments a,b --gpu L4
(a separated song: a WAV with a channel per part, and --takes 'electric_bass|electric_piano|drums')
"""

import asyncio
import base64
import hashlib
import hmac
import io
import json
import os
import re
import time
import wave

import modal

import notes
import model_workers
import part_models

MAX_SECONDS = notes.MAX_SECONDS
# 6.5 minutes of 44.1 kHz stereo 16-bit PCM is 69 MB; the app sends 22.05 kHz: 17 MB mono, 103 MB as six parts.
MAX_BYTES = 72 * 1024 * 1024
PARTS_MAX_BYTES = 110 * 1024 * 1024
PARTS = "|".join(part_models.STEMS)
# The most a job may take on the GPU: a 6.5-minute song is about 2 minutes of work.
JOB_SECONDS = 600
# T4 with half-precision weights: the fastest and the cheapest of those measured (20 December 2026: a 2-minute
# song 36 s on a T4 in float16, 42 s on an L4 in float16, 43 s on an L4 as MuScriptor sets CUDA up).
GPU = "T4"
DTYPE = "float16"
HUB = "/weights/hub"
# Dettato and Tsumugi start with the song, while MuScriptor hears it: one not back by then is given up, and MuScriptor writes its part.
# Measured 30 December 2026 on a 5-minute song: Dettato 81 s a part, Tsumugi 42 s for its four, about 25 s to start.
OTHERS_SECONDS = 240
INSTRUMENT = re.compile(r"^[a-z_]{2,32}$")

weights = modal.Volume.from_name("practice-lab-notes-weights")
# The Modal secret with STEMS_SECRET and STEMS_ORIGINS: the separation service's, live. A test run (`modal serve`
# with NOTES_SECRET_NAME set) uses one of its own, so a ticket can be made by hand.
SECRET = modal.Secret.from_name(os.environ.get("NOTES_SECRET_NAME", "stems"))

gpu_image = (
    modal.Image.debian_slim(python_version="3.12")
    .apt_install("git", "libsndfile1")
    .pip_install("torch==2.6.0", "numpy<3", "soundfile>=0.12")
    # The MuScriptor code (MIT) at the commit measured on the Mac (README.md).
    .pip_install("git+https://github.com/muscriptor/muscriptor@2d8f3289cd65b743fb2aee9ce78131214a744ca4")
    .env({"HF_HUB_CACHE": HUB, "HF_HUB_OFFLINE": "1"})
    .add_local_python_source("notes", "part_models", "model_workers")
)


def with_weights(image, repo: str, revision: str, *files: str):
    """The image with a model's public weights in it, at the revision measured on the Mac."""
    return image.run_commands(f"hf download {repo} {' '.join(files)} --revision {revision} --cache-dir /models/hub")


# The two models beside MuScriptor, as timed on 30 December 2026. Their licences: apps/web/public/licences.txt.
others_image = modal.Image.debian_slim(python_version="3.12").apt_install("git", "libsndfile1")
# Dettato (Apache-2.0) without the weights of its instrument-naming and drum stages (model_workers.load_dettato_notes).
dettato_image = others_image.pip_install("torch==2.8.0", "dettato==2.0.1", "soxr==1.2.0", "soundfile", "numpy<3", "huggingface_hub[cli]")
for repo, revision in (("kobimusic/dettato", "a0d1e354d282c4ed458b83b287065587979b053e"),
                       ("kobimusic/dettato-evidence", "5633f28ee330a48bc31bdd3f9f98bb1a71206141")):
    dettato_image = with_weights(dettato_image, repo, revision, "config.json", "model.safetensors")
dettato_image = (
    # Asked for by name, not by revision, so the cache is told which one "main" is.
    dettato_image.run_commands(
        "for m in /models/hub/models--*; do mkdir -p $m/refs && ls $m/snapshots | tr -d '\\n' > $m/refs/main; done")
    .env({"HF_HUB_CACHE": "/models/hub", "HF_HUB_OFFLINE": "1"})
    .add_local_python_source("notes", "part_models", "model_workers")
)
# Tsumugi (MIT): its code at the commit measured, with its licence file, and its three checkpoints, checked by their sums.
TSUMUGI = {"bass_v2": "807eedb409c77a710357d57c9e47d17821c4518db3b09c78d8dabd205a2b604a",
           "other_v1_5": "e836d5b30a29ad2301726aedb9ae348db927fbb4813359cdfb2e304ba3084501",
           "drums_v1_5": "65138ad1dd919f33fb0ce56e54c0c23c87deaad6511132d69137cf4901ee9319"}
tsumugi_image = (
    others_image.pip_install("torch==2.8.0", "torchaudio==2.8.0", "librosa==0.11.0", "einops==0.8.2", "pretty-midi==0.2.11.post0",
                             "mido==1.3.3", "soxr==1.2.0", "soundfile", "scipy", "numpy<3", "huggingface_hub[cli]")
    .run_commands(
        "git clone https://github.com/anime-song/tsumugi /split/dl/tsumugi-code",
        "cd /split/dl/tsumugi-code && git checkout f97690a37ee22d6bad0074bd0723cf6587758002",
        *(f"hf download anime-song/instrument_agnostic_amt best_model_{name}.pth --revision c6ee8a22626cd7185031ee71ce7cea27ec862781 "
          f"--local-dir /split/dl/tsumugi-weights && echo '{total}  /split/dl/tsumugi-weights/best_model_{name}.pth' | sha256sum -c"
          for name, total in TSUMUGI.items()))
    .env({"SPECIALISTS": "/split"})
    .add_local_python_source("notes", "part_models", "model_workers")
)
door_image = (
    modal.Image.debian_slim(python_version="3.12")
    .pip_install("fastapi[standard]")
    .add_local_python_source("notes", "part_models", "model_workers")
)
app = modal.App("practice-lab-notes")


# Where the front door reports each spent ticket (deploy.json freeApi + /notes/settle).
REPORT_URL = "https://practice-lab-free.bryan-guner5677.workers.dev/notes/settle"


def notes_key(secret: str) -> str:
    """The key notes tickets and reports are signed with: HMAC-SHA256("notes") under the shared secret, in hex."""
    return hmac.new(secret.encode(), b"notes", hashlib.sha256).hexdigest()


def signed_report(nonce: str, ok: bool, key: str, now: float):
    """The report on one ticket for the Worker: the JSON body and its hex HMAC-SHA256 with the key."""
    body = json.dumps({"nonce": nonce, "ok": ok, "at": int(now)}, separators=(",", ":"))
    return body, hmac.new(key.encode(), body.encode(), hashlib.sha256).hexdigest()


def ticket_nonce(token: str, key: str, now: float):
    """`<body>.<mac>`: body is base64url JSON { v, exp, nonce }, mac is HMAC-SHA256 of the body text.
    The ticket's nonce when the signature is right and it hasn't expired, else None."""
    try:
        body, mac = token.split(".")
        want = hmac.new(key.encode(), body.encode(), hashlib.sha256).digest()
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


def wav_seconds(data: bytes):
    """The length of a WAV file in seconds, or None when it isn't one the service reads."""
    try:
        with wave.open(io.BytesIO(data)) as w:
            return w.getnframes() / float(w.getframerate())
    except Exception:
        return None


def instrument_list(text: str):
    """The instruments named in the query (`a,b,c`), or None when the list isn't one."""
    names = [n for n in text.split(",") if n]
    if len(names) > 16 or not all(INSTRUMENT.match(n) for n in names):
        return None
    return names


async def tell_worker(nonce: str, ok: bool, key: str, report_url: str) -> None:
    """Whether the song was written (apps/worker/src/notes.ts). Twice at most, quickly: a report that never
    arrives gives the song back to the budget after 10 minutes."""
    import httpx

    body, signature = signed_report(nonce, ok, key, time.time())
    headers = {"Content-Type": "application/json", "X-Notes-Signature": signature}
    async with httpx.AsyncClient(timeout=5) as client:
        for _ in range(2):
            try:
                status = (await client.post(report_url, content=body, headers=headers)).status_code
            except httpx.HTTPError:
                continue
            if status < 400:
                return
            if status < 500:  # refused (signature, clock, unknown ticket): retrying won't help
                print(f"notes: report refused by the Worker ({status}, ok={ok})")
                return
    print(f"notes: report for a ticket not delivered (ok={ok})")


# Each job's answer, from the GPU to the front door: { job: PENDING } while it works, then [status, body], taken
# once. A job not in it is unknown, or its answer was taken.
PENDING = "pending"
answers = modal.Dict.from_name("practice-lab-notes-answers", create_if_missing=True)


# A machine for each of the two: gone as soon as nothing waits for it, since its idle time is paid too.
OTHERS = dict(gpu=GPU, memory=8192, timeout=OTHERS_SECONDS, startup_timeout=180, scaledown_window=2, retries=0)


def written(run, jobs: list, rate: int) -> dict:
    """{part: its notes, or {"error"}} for `jobs`, [(part, 16-bit samples)]: a part that fails doesn't take the others with it."""
    import numpy as np

    out = {}
    for part, data in jobs:
        t0 = time.time()
        try:
            out[part] = run(np.frombuffer(data, "<i2").astype("float32") / 32767, rate, part)
        except Exception as e:  # noqa: BLE001
            out[part] = {"error": repr(e)}
        print(f"notes: {part} in {time.time() - t0:.1f} s")
    return out


@app.cls(image=dettato_image, max_containers=6, **OTHERS)
class Dettato:
    """A part of a song to notes. Its guitar and its voice are two calls, so two of these run at once."""

    model = None

    @modal.method()
    def write(self, jobs: list, rate: int) -> dict:
        self.model = self.model or model_workers.load_dettato_notes("cuda")  # here, so that failing to load is an answer at once
        return written(self.model, jobs, rate)


@app.cls(image=tsumugi_image, max_containers=3, **OTHERS)
class Tsumugi:
    """A song's keys, tune and bass to notes, one after another (and its drums, should Auto ask for them again)."""

    model = None

    @modal.method()
    def write(self, jobs: list, rate: int) -> dict:
        self.model = self.model or model_workers.load_tsumugi("cuda")
        return written(self.model, jobs, rate)


class Others:
    """The parts Dettato and Tsumugi write, asked for as soon as the song is here (part_models.Song's `run` is `hear`)."""

    def __init__(self, asked: list, rate: int, without: str = ""):
        import numpy as np

        self.until = time.time() + OTHERS_SECONDS
        self.calls, together = {}, {}
        for model, part, samples in asked:
            data = (np.clip(samples, -1, 1) * 32767).round().astype("<i2").tobytes()
            # Tsumugi is quick: its parts go together. Each of Dettato's takes a machine of its own.
            together.setdefault((model, "" if model == "tsumugi" else part), []).append((part, data))
        for (model, _), jobs in together.items():
            try:
                if model == without:
                    raise RuntimeError("left out, to test the fallback")
                call = (Tsumugi if model == "tsumugi" else Dettato)().write.spawn(jobs, rate)
            except Exception as e:  # noqa: BLE001
                call = e
            for part, _ in jobs:
                self.calls[model, part] = call

    def hear(self, model: str, part: str, samples, rate: int) -> list:
        """The part's notes. Raises when they failed or are late: MuScriptor writes the part then."""
        call = self.calls[model, part]
        if isinstance(call, Exception):
            raise call
        t0 = time.time()
        got = call.get(timeout=max(1, self.until - time.time()))[part]
        print(f"notes: waited {time.time() - t0:.1f} s for {model}'s {part}")
        if isinstance(got, dict):
            raise RuntimeError(got["error"])
        return got

    def stop(self, *which) -> None:
        """No more paid work on these parts, or on any."""
        for one in which or list(self.calls):
            call = self.calls.get(one)
            if call is not None and not isinstance(call, Exception):
                try:
                    call.cancel()
                except Exception as e:  # noqa: BLE001
                    print(f"notes: {one} not stopped: {e!r}")


@app.cls(
    image=gpu_image,
    gpu=GPU,
    memory=8192,
    volumes={"/weights": weights},
    timeout=JOB_SECONDS,
    scaledown_window=30,  # idle GPU time is paid: a container waits 30 s for the next song, then stops
    max_containers=3,
    secrets=[SECRET],
)
class Notes:
    """One song at a time per container (Modal's default). Only the front door (and `bench`) calls this."""

    # The weights' precision: "float16", or "" for MuScriptor's own CUDA choice (float32 weights, float16 compute).
    dtype: str = modal.parameter(default=DTYPE)

    @modal.enter()
    def load(self):
        self.model = notes.load(notes.SIZE, "cuda", self.dtype or None)
        self.known = set(notes.group_names())

    def write_parts(self, data: bytes, instruments: list, without: str = "") -> dict:
        """A separated song sent as its six parts: a model for each (part_models.AUTO)."""
        sound, rate = notes.read_audio(data)
        if sound.shape[1] != len(part_models.STEMS):
            raise ValueError("The separated parts didn't arrive as they were sent.")
        song = part_models.Song(notes, self.model, notes.SIZE, None, sound, rate, instruments, keep=False, names=False)
        others = Others(song.others(), rate, without)
        song.run = others.hear
        # Dettato's voice is wanted only when MuScriptor hears no singer: once it does, that machine stops.
        song.on_voice = lambda: others.stop((part_models.SILENT["voice"], "voice"))
        try:
            song.meanwhile()
            return song.write()
        finally:
            others.stop()

    @modal.method()
    def run(self, data: bytes, instruments: list, takes: list | None = None, parts: bool = False,
            without: str = ""):
        """(200, the answer) or (status, sentence to show). `without`: a model that isn't started (bench, to test its fallback)."""
        unknown = [n for n in [*instruments, *(n for t in takes or [] for n in t)] if n not in self.known]
        if unknown:
            return 400, f"Unknown instruments: {', '.join(unknown)}"
        try:
            if parts:
                return 200, self.write_parts(data, instruments, without)
            return 200, notes.transcribe(self.model, data, instruments, takes=takes or None)
        except ValueError as e:
            return 415, str(e)
        finally:
            del data

    @modal.method()
    async def job(self, data: bytes, instruments: list, nonce: str, job: str, takes: list | None = None,
                  parts: bool = False):
        """A song for the front door: its answer left in `answers`, and the Worker told how it ended."""
        status, body = 500, "The notes couldn't be written down. Try again in a minute."
        try:
            status, body = await asyncio.to_thread(self.run.local, data, instruments, takes, parts)
        except Exception as e:  # noqa: BLE001
            print(f"notes: job failed: {e!r}")
        finally:
            del data
            await answers.put.aio(job, [status, body])
            key = notes_key(os.environ["STEMS_SECRET"])
            await tell_worker(nonce, status == 200, key, os.environ.get("NOTES_REPORT_URL", REPORT_URL))


@app.function(
    image=door_image,
    cpu=0.25,
    memory=1024,
    timeout=150,
    scaledown_window=60,
    max_containers=4,
    secrets=[SECRET],
)
@modal.concurrent(max_inputs=8)
@modal.asgi_app()
def notes_web():  # the name makes the address (…-notes-notes-web…) the Worker and the CSP use
    import secrets

    from fastapi import FastAPI, HTTPException, Request
    from fastapi.middleware.cors import CORSMiddleware
    from fastapi.responses import JSONResponse

    key = notes_key(os.environ["STEMS_SECRET"])
    # Spent tickets, shared by every container (Modal drops an entry after 7 idle days).
    spent = modal.Dict.from_name("practice-lab-notes-spent", create_if_missing=True)

    api = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
    api.add_middleware(
        CORSMiddleware,
        allow_origins=[o.strip() for o in os.environ["STEMS_ORIGINS"].split(",") if o.strip()],
        allow_methods=["GET", "POST"],
        allow_headers=["Authorization", "Content-Type"],
        max_age=3600,
    )

    report_url = os.environ.get("NOTES_REPORT_URL", REPORT_URL)

    @api.post("/transcribe")
    async def transcribe(request: Request):
        token = request.headers.get("authorization", "").removeprefix("Bearer ")
        nonce = ticket_nonce(token, key, time.time())
        if nonce is None:
            raise HTTPException(401, "This ticket is not valid any more.")
        instruments = instrument_list(request.query_params.get("instruments", ""))
        takes = notes.parse_takes(request.query_params.get("takes", ""))
        named = request.query_params.get("parts", "")
        if instruments is None or takes is None or (named and (named != PARTS or takes or not instruments)):
            raise HTTPException(400, "Those aren't instruments this can write.")
        try:
            declared = int(request.headers.get("content-length", "0"))
        except ValueError:
            declared = 0
        most = PARTS_MAX_BYTES if named else MAX_BYTES
        if declared > most:
            raise HTTPException(413, "The song is too large.")
        # Spent before the upload is read: a ticket starts one upload, whatever happens next.
        if not await spent.put.aio(nonce, int(time.time()), skip_if_exists=True):
            raise HTTPException(401, "This ticket is not valid any more.")
        # From here the ticket ends in a report: from the GPU once the job starts, else from here.
        started = False
        try:
            data = await request.body()
            if not data or len(data) > most:
                raise HTTPException(413, "The song is too large.")
            seconds = wav_seconds(data)
            if seconds is None:
                raise HTTPException(415, "That file could not be read as audio.")
            if seconds > MAX_SECONDS + 5:
                raise HTTPException(413, "Songs up to six and a half minutes can be written down this way.")
            job = secrets.token_urlsafe(18)
            await answers.put.aio(job, PENDING)
            await Notes().job.spawn.aio(data, instruments, nonce, job, takes, bool(named))
            started = True
            del data
        finally:
            if not started:
                await tell_worker(nonce, False, key, report_url)
        return JSONResponse({"job": job}, status_code=202, headers={"Cache-Control": "no-store"})

    @api.get("/transcribe/{job}")
    async def answer(job: str):
        """202 while the song is being written; then its notes (or why not), once."""
        if not re.fullmatch(r"[A-Za-z0-9_-]{20,40}", job):
            raise HTTPException(404, "No such song.")
        entry = await answers.get.aio(job)
        if entry is None:
            raise HTTPException(404, "That song's notes were already taken, or it was never sent.")
        if entry == PENDING:
            return JSONResponse({"pending": True}, status_code=202, headers={"Cache-Control": "no-store"})
        await answers.pop.aio(job)
        status, body = entry
        if status != 200:
            raise HTTPException(status, body)
        return JSONResponse(body, headers={"Cache-Control": "no-store"})

    return api


@app.local_entrypoint()
def bench(path: str, instruments: str = "", gpu: str = GPU, dtype: str = "", takes: str = "",
          six: bool = False, without: str = "", out: str = ""):
    """One recording through the GPU, timed (for the cost per song; no ticket, no front door). `--takes
    electric_bass|electric_piano|drums` with a WAV of a channel per part: a separated song. `--six` with a WAV of the six
    parts (part_models.STEMS): a model for each; `--without tsumugi` leaves that one out, for MuScriptor to write its parts.
    `--out answer.json` keeps the answer."""
    data = open(path, "rb").read()
    names = [n for n in instruments.split(",") if n]
    parts = notes.parse_takes(takes)
    if parts is None:
        raise SystemExit("--takes: 2 or 3 channels' instruments, like electric_bass|electric_piano|drums")
    t0 = time.time()
    status, answer = Notes.with_options(gpu=gpu)(dtype=dtype).run.remote(data, names, parts or None, six, without)
    wall = time.time() - t0
    if status != 200:
        print(status, answer)
        return
    if out:
        with open(out, "w") as f:
            json.dump({**answer, "wall": round(wall, 1)}, f)
    counts = {}
    for n in answer["notes"]:
        counts[n["instrument"]] = counts.get(n["instrument"], 0) + 1
    print(f"{gpu} {dtype or 'default'}: {answer['seconds']:.0f} s of audio, model {answer['secs']:.1f} s, call {wall:.1f} s (cold start "
          f"included), {counts}, {len(answer['drums'])} drum hits, meter {answer['meter']}, bpm {answer['bpm']}"
          f"{', takes ' + str(answer['takes']) if answer.get('takes') else ''}{', ' + str(answer['models']) if six else ''}"
          f"{', fell back: ' + str(answer['fellBack']) if answer.get('fellBack') else ''}")
