"""Song Studio's notes: MuScriptor (notes.py) on a pay-per-second GPU at Modal, free for everyone up to a monthly
budget (Bryan, 20 December 2026; Kyutai's permission the same day, README.md).

The app posts one recording (a WAV the app decoded, at most MAX_SECONDS long) and the instruments the musician
named, with a ticket the Worker signed (apps/worker/src/notes.ts). A separated song comes as takes, a channel per
part with the instruments each holds (`takes=electric_bass|electric_piano,organ|drums`, notes.py): still one song
and one ticket, about a quarter more GPU time than the whole song. A service from before takes mixes the channels
back into the song and writes the instruments named, as for any song. It can also come as its six parts
(`parts=bass|vocals|guitar|piano|rest|drums`), for a model for each part (part_models.py, AUTO: Dettato and Tsumugi beside
MuScriptor, each on a GPU of its own, `Dettato` and `Tsumugi` below); the app sends those only once the Worker says so
(NOTES_PARTS). A piano playing alone (`piano=1`) is written by Dettato alone, on a ticket that says so and counts as less of the
budget (NOTES_PIANO). Two parts, as the separation service has
(services/stems/app.py), so nothing reaches the paid GPU that isn't a real, counted song:

- `notes_web`, the front door, on a small CPU: answers the browser's CORS preflight, checks the ticket's signature
  and expiry, spends the ticket once (a shared modal.Dict), checks the file is a WAV no longer than the limit, and
  starts the job: `POST /transcribe` answers 202 `{ job }` at once. The app then asks `GET /transcribe/<job>`
  every few seconds: 202 while it works, then the notes (or the error) once, and the job is gone. An app that lost the
  answer on the way gets a second ticket from the Worker (`POST /free/notes/again`) and asks `GET /transcribe/again`.
- `Notes.run`, on the GPU: writes the notes down (notes.py), leaves the answer for the front door, and tells the
  Worker how it ended (`POST /notes/settle`, signed), so a song that failed doesn't count against the free
  budget for long.

A job, not one long request: on a T4 a song takes about 0.3 s a second of audio, so a 6.5-minute song and a cold
start together could pass Modal's 150 s limit on one web request (measured 20 December 2026: a 2-minute song,
36 s of work, 50 s with the cold start, about 1 cent).

This code never keeps the recording: it lives in memory for the job. The finished notes stay KEPT_SECONDS (10 minutes; Bryan,
31 December 2026) in a modal.Queue that clears them by itself, so that a dropped connection doesn't lose them. That is
this code's own copy: Modal itself keeps what goes in and out of any Function, a web one too, for up to 7 days, encrypted
(modal.com/docs/guide/security, read 31 December 2026), so the recording, the notes and the parts are there that long. Only the
one who asked for the song can fetch them again: the Worker checks that. This code logs neither notes nor
ids; Modal's own request log, which only the account's owner sees, has the address with the job in it, good for one answer.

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
import zlib

import modal

import notes
import model_workers
import part_models

MAX_SECONDS = notes.MAX_SECONDS
# 6.5 minutes of 44.1 kHz stereo 16-bit PCM is 69 MB; the app sends 22.05 kHz: 17 MB mono, 103 MB as six parts.
MAX_BYTES = 72 * 1024 * 1024
PARTS_MAX_BYTES = 110 * 1024 * 1024
PARTS = "|".join(part_models.STEMS)
PIANO = "acoustic_piano"
# The most a job may take on the GPU: a 6.5-minute song is about 2 minutes of work.
JOB_SECONDS = 600
# The cheapest of those measured (README.md). The weights stay in MuScriptor's own precision: in float16 on this GPU it wrote
# other notes than on a Mac, and fell into loops (notes.py, `hear`; 31 December 2026).
GPU = "T4"
DTYPE = ""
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
    # Beat This! (MIT) for a piano's beats: the checkpoint MuScriptor uses, from the same place.
    .pip_install("beat_this==1.1.0", "torchaudio==2.8.0")
    .run_commands("hf download MuScriptor/assets beat_this-final0.ckpt --revision d5a717bd2adc31ff3c552f85f7293e6781bfbdde --local-dir /models/beats")
    .env({"HF_HUB_CACHE": "/models/hub", "HF_HUB_OFFLINE": "1", "BEATS_CHECKPOINT": "/models/beats/beat_this-final0.ckpt"})
    .pip_install("httpx")  # a piano's report to the Worker (tell_worker)
    .add_local_python_source("notes", "part_models", "model_workers")
)
# Tsumugi (MIT): its code at the commit measured, with its licence file, and its four checkpoints, checked by their sums.
TSUMUGI = {"bass_v2": "807eedb409c77a710357d57c9e47d17821c4518db3b09c78d8dabd205a2b604a",
           "guitar_v1_5": "59c8335517d1faf7d735fef29e061181d87b96385f2e9a08332791e2b64affd4",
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


def ticket_nonce(token: str, key: str, now: float, use: str = None):
    """`<body>.<mac>`: body is base64url JSON { v, exp, nonce }, mac is HMAC-SHA256 of the body text.
    The ticket's nonce when the signature is right and it hasn't expired, else None. A ticket for fetching notes again
    says so (`use: "again"`): it starts no song, and a song's ticket fetches nothing again. A piano's says "piano": it is
    counted as less than a song, so it starts nothing else."""
    try:
        body, mac = token.split(".")
        want = hmac.new(key.encode(), body.encode(), hashlib.sha256).digest()
        got = base64.urlsafe_b64decode(mac + "=" * (-len(mac) % 4))
        if not hmac.compare_digest(want, got):
            return None
        claims = json.loads(base64.urlsafe_b64decode(body + "=" * (-len(body) % 4)))
        if claims.get("v") != 1 or claims.get("use") != use or float(claims.get("exp", 0)) < now:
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


# Each song on its way, by its ticket's nonce and by its job: { nonce: PENDING } while it is written, { job: nonce } until its
# answer is taken. Ids alone. (An older version of this service left [status, body] under the job.)
PENDING = "pending"
answers = modal.Dict.from_name("practice-lab-notes-answers", create_if_missing=True)
# Each finished song's (status, body), packed, in a partition named by its nonce. Modal clears it KEPT_SECONDS after it was
# written; the time beside it holds even if Modal is late.
KEPT_SECONDS = 600
kept = modal.Queue.from_name("practice-lab-notes-kept", create_if_missing=True)
GONE = "Those notes aren't there any more: they are kept for about 10 minutes."


async def keep_answer(nonce: str, status: int, body) -> None:
    """The song's answer, there for KEPT_SECONDS."""
    packed = zlib.compress(json.dumps([status, body], separators=(",", ":")).encode())  # a queue takes 1 MiB; notes pack to a tenth
    await kept.put.aio((time.time() + KEPT_SECONDS, packed), partition=nonce, partition_ttl=KEPT_SECONDS)
    await answers.pop.aio(nonce, None)


async def kept_answer(nonce: str):
    """[status, body] of a finished song, PENDING while it is written, None when it is gone or never came."""
    async def look():
        async for until, packed in kept.iterate.aio(partition=nonce):
            return json.loads(zlib.decompress(packed)) if time.time() < until else None

    found = await look()
    if found is None and await answers.get.aio(nonce) == PENDING:
        return PENDING
    return found or await look()  # finished between the two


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


async def finished(nonce: str, work) -> None:
    """A song for the front door: what `work` (a function, on a thread) gives left as its answer, and the Worker told how it ended."""
    status, body = 500, "The notes couldn't be written down. Try again in a minute."
    try:
        status, body = await asyncio.to_thread(work)
    except Exception as e:  # noqa: BLE001
        print(f"notes: job failed: {e!r}")
    finally:
        try:
            await keep_answer(nonce, status, body)
        except Exception as e:  # noqa: BLE001
            status = 500
            print(f"notes: an answer couldn't be kept: {type(e).__name__}")
        key = notes_key(os.environ["STEMS_SECRET"])
        # A song that came back without a note doesn't count against the person who sent it.
        wrote = status == 200 and bool(body["notes"] or body["drums"])
        await tell_worker(nonce, wrote, key, os.environ.get("NOTES_REPORT_URL", REPORT_URL))


@app.cls(image=dettato_image, max_containers=6, secrets=[SECRET], **OTHERS)
class Dettato:
    """A part of a song to notes. Its guitar and its voice are two calls, so two of these run at once. And a piano alone, whole."""

    model = None

    @modal.method()
    def write(self, jobs: list, rate: int) -> dict:
        self.model = self.model or model_workers.load_dettato_notes("cuda")  # here, so that failing to load is an answer at once
        return written(self.model, jobs, rate)

    @modal.method()
    def piano(self, data: bytes):
        """(200, the answer) or (status, sentence to show) for a recording of a piano alone, with the beats heard in it."""
        t0 = time.time()
        try:
            sound, rate = notes.read_wav(data)
        except ValueError as e:
            return 415, str(e)
        self.model = self.model or model_workers.load_dettato_notes("cuda")
        found = [{**n, "instrument": PIANO} for n in self.model(sound, rate, "piano")]
        beats, downbeats = notes.heard_beats(sound, rate, "cuda")
        seconds = len(sound) / rate
        print(notes.piano_line(seconds, found, beats, time.time() - t0))
        return 200, {"engine": "dettato", "instruments": [PIANO], "notes": found, "drums": [], "beats": beats, "downbeats": downbeats,
                     "meter": None, "seconds": round(seconds, 2), "secs": round(time.time() - t0, 1)}

    @modal.method()
    async def piano_job(self, data: bytes, nonce: str):
        """A piano for the front door."""
        await finished(nonce, lambda: self.piano.local(data))


@app.cls(image=tsumugi_image, max_containers=3, **OTHERS)
class Tsumugi:
    """A song's keys, tune and bass to notes, one after another, and its guitar to check Dettato's (and its drums, should Auto ask for them again)."""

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

    # The weights' precision: "" for MuScriptor's own CUDA choice (float32 weights, float16 compute), or "float16" to compare.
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
        """A song for the front door."""
        await finished(nonce, lambda: self.run.local(data, instruments, takes, parts))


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
    NO_STORE = {"Cache-Control": "no-store"}

    @api.post("/transcribe")
    async def transcribe(request: Request):
        token = request.headers.get("authorization", "").removeprefix("Bearer ")
        piano = request.query_params.get("piano", "") == "1"
        nonce = ticket_nonce(token, key, time.time(), "piano" if piano else None)
        if nonce is None:
            raise HTTPException(401, "This ticket is not valid any more.")
        instruments = instrument_list(request.query_params.get("instruments", ""))
        takes = notes.parse_takes(request.query_params.get("takes", ""))
        named = request.query_params.get("parts", "")
        if instruments is None or takes is None or (named and (named != PARTS or takes or not instruments)):
            raise HTTPException(400, "Those aren't instruments this can write.")
        if piano and (instruments != [PIANO] or takes or named):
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
            # Known from here, so an app whose upload arrived but whose answer didn't is told to wait.
            await answers.put.aio(nonce, PENDING)
            data = await request.body()
            if not data or len(data) > most:
                raise HTTPException(413, "The song is too large.")
            seconds = wav_seconds(data)
            if seconds is None:
                raise HTTPException(415, "That file could not be read as audio.")
            if seconds > MAX_SECONDS + 5:
                raise HTTPException(413, "Songs up to six and a half minutes can be written down this way.")
            job = secrets.token_urlsafe(18)
            await answers.put.aio(job, nonce)
            if piano:
                await Dettato().piano_job.spawn.aio(data, nonce)
            else:
                await Notes().job.spawn.aio(data, instruments, nonce, job, takes, bool(named))
            started = True
            del data
        finally:
            if not started:
                await answers.pop.aio(nonce, None)
                await tell_worker(nonce, False, key, report_url)
        return JSONResponse({"job": job}, status_code=202, headers=NO_STORE)

    def told(entry):
        """What the app gets: 202 while the song is written, then its notes or why there are none."""
        if entry == PENDING:
            return JSONResponse({"pending": True}, status_code=202, headers=NO_STORE)
        status, body = entry
        if status != 200:
            raise HTTPException(status, body, headers=NO_STORE)
        return JSONResponse(body, headers=NO_STORE)

    @api.get("/transcribe/again")
    async def again(request: Request):
        """The same for an app that lost the answer, as often as it asks, with the Worker's word that the song is its own."""
        token = request.headers.get("authorization", "").removeprefix("Bearer ")
        nonce = ticket_nonce(token, key, time.time(), "again")
        if nonce is None:
            raise HTTPException(401, "This ticket is not valid any more.", headers=NO_STORE)
        entry = await kept_answer(nonce)
        if entry is None:
            raise HTTPException(404, GONE, headers=NO_STORE)
        return told(entry)

    @api.get("/transcribe/{job}")
    async def answer(job: str):
        """202 while the song is being written; then its notes (or why not), once."""
        if not re.fullmatch(r"[A-Za-z0-9_-]{20,40}", job):
            raise HTTPException(404, "No such song.")
        entry = await answers.get.aio(job)
        if entry is None:
            raise HTTPException(404, "That song's notes were already taken, or it was never sent.")
        if isinstance(entry, str):
            entry = PENDING if entry == PENDING else await kept_answer(entry)
        if entry != PENDING:
            await answers.pop.aio(job, None)
        if entry is None:
            raise HTTPException(404, GONE)
        return told(entry)

    return api


@app.local_entrypoint()
def bench(path: str, instruments: str = "", gpu: str = GPU, dtype: str = "", takes: str = "",
          six: bool = False, without: str = "", out: str = "", piano: bool = False):
    """One recording through the GPU, timed (for the cost per song; no ticket, no front door). `--takes
    electric_bass|electric_piano|drums` with a WAV of a channel per part: a separated song. `--six` with a WAV of the six
    parts (part_models.STEMS): a model for each; `--without tsumugi` leaves that one out, for MuScriptor to write its parts.
    `--out answer.json` keeps the answer. `--piano`: a piano alone, by Dettato; `path` can be several recordings with commas between."""
    if piano:
        for one in path.split(","):
            t0 = time.time()
            status, answer = Dettato().piano.remote(open(one, "rb").read())
            print(one, status, answer if status != 200 else f"{answer['seconds']:.0f} s of audio, {answer['secs']} s of work, "
                  f"call {time.time() - t0:.1f} s, {len(answer['notes'])} notes")
            if out:
                with open(f"{out}/{os.path.basename(one)}.json", "w") as f:
                    json.dump(answer, f)
        return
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
