"""The service's front door and its GPU class (app.py) with a stand-in for Modal: what is refused, what is started, and that a
separated song's six parts reach part_models. No Modal, no model, no sound.

    ~/.cache/practice-lab-note-models/envs/muscriptor/bin/python -I services/transcription/test_door.py
"""

import asyncio, base64, contextlib, hashlib, hmac, io, json, os, pathlib, sys, time, types, wave

sys.dont_write_bytecode = True
here = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(here))
os.environ.update(STEMS_SECRET="stems-secret", STEMS_ORIGINS="https://app.test")


class Any:
    """Anything asked of Modal while app.py is read: an image, a volume, a decorator that leaves its function alone."""

    def __getattr__(self, name):
        return lambda *a, **k: a[0] if len(a) == 1 and callable(a[0]) and not k else self

    def __call__(self, *a, **k):
        return a[0] if len(a) == 1 and callable(a[0]) and not k else self


class Kept(dict):
    """modal.Dict, as the door uses it."""

    def __init__(self):
        super().__init__()

        async def put(key, value, skip_if_exists=False):
            if skip_if_exists and key in self:
                return False
            self[key] = value
            return True

        async def get(key):
            return dict.get(self, key)

        async def pop(key, *default):
            return dict.pop(self, key, *default)

        self.put, self.get, self.pop = (types.SimpleNamespace(aio=f) for f in (put, get, pop))


class Line:
    """modal.Queue, as the service uses it: read without taking, and never emptied by Modal on time."""

    def __init__(self):
        self.parts = {}

        async def put(value, partition=None, partition_ttl=None):
            assert partition_ttl == 600 and len(value[1]) < 1024 * 1024 and 0 < len(partition.encode()) <= 64
            self.parts.setdefault(partition, []).append(value)

        async def iterate(partition=None):
            for value in self.parts.get(partition, []):
                yield value

        self.put, self.iterate = types.SimpleNamespace(aio=put), types.SimpleNamespace(aio=iterate)


modal = types.ModuleType("modal")
for name in ("Image", "Volume", "Secret", "App", "enter", "method", "function", "concurrent", "asgi_app"):
    setattr(modal, name, Any())
modal.parameter = lambda default=None: default
modal.Dict = types.SimpleNamespace(from_name=lambda *a, **k: Kept())
modal.Queue = types.SimpleNamespace(from_name=lambda *a, **k: Line())
sys.modules["modal"] = modal
import app  # noqa: E402
import part_models  # noqa: E402

started = []


async def spawn(*a):
    started.append(a)


class Gpu:
    job = types.SimpleNamespace(spawn=types.SimpleNamespace(aio=spawn))


async def told(*a):
    pass


RealNotes, app.Notes, app.tell_worker = app.Notes, Gpu, told


def song(channels, seconds=1):
    out = io.BytesIO()
    with wave.open(out, "wb") as w:
        w.setnchannels(channels), w.setsampwidth(2), w.setframerate(22050)
        w.writeframes(b"\x01\x02" * (channels * 22050 * seconds))
    return out.getvalue()


def ticket(nonce=None, n=[0], seconds=60, **more):
    n[0] += 1
    claims = {"v": 1, "exp": time.time() + seconds, "nonce": nonce or f"nonce-{n[0]:010d}", **more}
    body = base64.urlsafe_b64encode(json.dumps(claims).encode()).rstrip(b"=")
    mac = hmac.new(app.notes_key("stems-secret").encode(), body, hashlib.sha256).digest()
    return f"{body.decode()}.{base64.urlsafe_b64encode(mac).rstrip(b'=').decode()}"


door = app.notes_web()


def ask(method, path, query="", body=b"", length=None, token=""):
    """One request to the door, by hand (ASGI): its status and what it says."""
    sent = []
    headers = [(b"authorization", f"Bearer {token}".encode()), (b"content-length", str(length or len(body)).encode())]
    scope = {"type": "http", "asgi": {"version": "3.0"}, "http_version": "1.1", "method": method, "path": path, "root_path": "",
             "scheme": "https", "raw_path": path.encode(), "query_string": query.encode(), "headers": headers,
             "client": ("127.0.0.1", 1), "server": ("notes.test", 443)}

    async def receive():
        return {"type": "http.request", "body": body, "more_body": False}

    async def send(message):
        sent.append(message)

    asyncio.run(door(scope, receive, send))
    return sent[0]["status"], json.loads(b"".join(m.get("body", b"") for m in sent[1:]))


def post(query, body, length=None):
    return ask("POST", "/transcribe", query, body, length, ticket())[0]


SIX = "parts=" + app.PARTS.replace("|", "%7C")
BAND = "instruments=electric_bass,electric_piano,drums"
MB = 1024 * 1024
assert post(BAND, song(1)) == 202 and started[-1][4:] == ([], False)
assert post(f"{BAND}&takes=electric_bass%7Celectric_piano%7Cdrums", song(3)) == 202
assert started[-1][4:] == ([["electric_bass"], ["electric_piano"], ["drums"]], False)
assert post(f"{BAND}&{SIX}", song(6)) == 202 and started[-1][4:] == ([], True)
count = len(started)
# Parts in another order, with takes too, or with no instruments named: refused before the GPU.
assert post(f"{BAND}&parts=drums%7Cbass", song(6)) == 400
assert post(f"{BAND}&{SIX}&takes=electric_bass%7Celectric_piano%7Cdrums", song(6)) == 400
assert post(SIX, song(6)) == 400
# Six parts of the longest song fit; the same size as one recording doesn't.
assert post(f"{BAND}&{SIX}", song(6), 104 * MB) == 202 and post(f"{BAND}&{SIX}", song(6), 111 * MB) == 413
assert post(BAND, song(1), 104 * MB) == 413
assert len(started) == count + 1

# On the GPU: the six parts go to a model each, all started before MuScriptor begins; what fails or is late, MuScriptor writes.
from muscriptor.events import NoteEndEvent, NoteStartEvent  # noqa: E402

one = lambda midi, instrument=None: {"midi": midi, "time": 1.0, "duration": 0.5, "instrument": instrument}
MIDI = {"electric_bass": 40, "electric_piano": 61, "voice": 70, "clean_electric_guitar": 55}
WRITES = {("Dettato", "guitar"): [one(56), one(58)], ("Dettato", "voice"): [one(72)], ("Tsumugi", "keys"): [one(62)],
          ("Tsumugi", "bass"): [one(41)], ("Tsumugi", "drums"): [one(36)],
          ("Tsumugi", "guitar"): [one(56)]}
log, broken = [], {}


class Call:
    """A modal FunctionCall: answers when asked, unless it was stopped."""

    def __init__(self, model, jobs):
        self.model, self.jobs, self.stopped = model, jobs, False

    def get(self, timeout):
        assert 0 < timeout <= app.OTHERS_SECONDS
        if self.stopped or broken.get(self.model) == "late":
            raise TimeoutError("late")

        def run(samples, rate, part):
            assert rate == 22050 and len(samples) == 22050 and abs(samples).max() <= 1
            if broken.get(self.model) == part:
                raise RuntimeError("no weights")
            return WRITES[self.model, part]

        return app.written(run, self.jobs, 22050)

    def cancel(self):
        self.stopped = True
        log.append(("stop", self.model, *(part for part, _ in self.jobs)))


def machine(name):
    def start(jobs, rate):
        if broken.get(name) == "gone":
            raise ConnectionError("no such app")
        log.append(("start", name, *(part for part, _ in jobs)))
        return Call(name, jobs)

    return lambda: types.SimpleNamespace(write=types.SimpleNamespace(spawn=start))


class Hears:
    """MuScriptor on the whole song: a singer, or none."""

    def __init__(self, sings):
        self.sings = sings

    def _generate_token_stream(self, *_):
        raise AssertionError("not asked here")

    def transcribe(self, audio, instruments, prelude_forcing, batch_size):
        assert prelude_forcing and batch_size == 1
        log.append(("whole song",))
        yield NoteStartEvent(pitch=40, start_time=1.0, index=1, instrument="electric_bass")
        if self.sings:
            start = NoteStartEvent(pitch=70, start_time=1.0, index=0, instrument="voice")
            yield start
            yield NoteEndEvent(end_time=1.5, start_event=start)


def muscriptor(model, wav, instruments, size=None, takes=None):
    log.append(("MuScriptor", *(g for t in takes for g in t)))
    return {"notes": [one(MIDI[g], g) for t in takes for g in t if g != "drums"], "onsetDelay": 0,
            "drums": [{"drum": "snare", "time": 1}] if takes[2] else [], "beats": []}


REAL_DETTATO = app.Dettato
app.notes.transcribe, app.Dettato, app.Tsumugi = muscriptor, machine("Dettato"), machine("Tsumugi")


def write(sings=True, **failing):
    log.clear(), broken.clear(), broken.update(failing)
    gpu = RealNotes()
    gpu.model, gpu.known = Hears(sings), {*MIDI, "drums"}
    status, got = gpu.run(song(6), [*MIDI, "drums"], None, True)
    assert status == 200 and not part_models.Song.kept, got
    return {n["midi"] for n in got["notes"]}, got


have, got = write()
assert have == {41, 62, 70, 56} and got["drums"][0]["drum"] == "snare" and got["fellBack"] == [], got
assert got["models"] == {"bass": "Tsumugi", "keys": "Tsumugi", "voice": "MuScriptor, whole song", "guitar": "Dettato", "drums": "MuScriptor"}
# Tsumugi's parts on one machine and Dettato's on one each, before MuScriptor; a singer heard stops Dettato's voice at once.
assert {tuple(x) for x in log[:3]} == {("start", "Tsumugi", "bass", "keys", "guitar"), ("start", "Dettato", "voice"), ("start", "Dettato", "guitar")}, log
assert log[3:6] == [("whole song",), ("stop", "Dettato", "voice"), ("MuScriptor", "drums")], log
# No singer: Dettato's voice, which is ready by then.
have, got = write(sings=False)
assert have == {41, 62, 72, 56} and got["models"]["voice"] == "Dettato" and got["fellBack"] == [], got
# The guitar was checked above: 58, which only Dettato heard, is out. With no second model for it every note stays, and nothing fell back.
have, got = write(Tsumugi="guitar")
assert have == {41, 62, 70, 56, 58} and got["fellBack"] == [] and got["models"]["guitar"] == "Dettato", got
# One part failing leaves the others; a machine that is late, or doesn't start, leaves all its parts to MuScriptor.
have, got = write(Tsumugi="keys")
assert have == {41, 61, 70, 56} and got["fellBack"] == [{"part": "keys", "wanted": "Tsumugi"}], got
for how in ("late", "gone"):
    have, got = write(Tsumugi=how, Dettato=how)
    assert have == {40, 61, 70, 55} and got["drums"][0]["drum"] == "snare" and len(got["fellBack"]) == 3, got
    assert how == "gone" or log[-1][0] == "stop"
gpu = RealNotes(); gpu.model, gpu.known = Hears(True), {*MIDI, "drums"}
assert gpu.run(song(3), [*MIDI], None, True)[0] == 415

# MuScriptor falling into a loop: stopped at PIECE_STEPS, heard again without the notes carried over, and given up if that loops too.
import inspect  # noqa: E402

from muscriptor.events import ChunkBoundary, ProgressEvent  # noqa: E402
from muscriptor.transcription_model import TranscriptionModel  # noqa: E402

import numpy as np  # noqa: E402

# The limit is set by its place among the arguments: this fails if a newer MuScriptor moves it.
assert [*inspect.signature(TranscriptionModel._generate_token_stream).parameters][4] == "max_gen_len"


class Loops:
    """MuScriptor on ten pieces: `loops` says which of them loop, with the notes carried over and without."""

    def __init__(self, **loops):
        self.loops, self.steps = {"True": [], "False": [], **loops}, 0

    def _generate_token_stream(self, conditions, times, batch, most, *_):
        yield ProgressEvent(completed=0, total=10)
        for i in range(10):
            yield ChunkBoundary(i * 5.0, None)
            for _ in range(most if i in self.loops[str(self.carried)] else 367):
                self.steps += 1
                yield 1
            yield ProgressEvent(completed=i + 1, total=10)

    def transcribe(self, audio, instruments, prelude_forcing, batch_size):
        self.carried = prelude_forcing
        yield from (e for e in self._generate_token_stream([], [], 1, 2000, False) if isinstance(e, ProgressEvent))


sound = np.zeros(22050, dtype="float32")
for loops, steps, events in (({}, 3670, 11), ({"True": [2, 3]}, 2 * 367 + 1000 + 3670, 11),
                             ({"True": [0], "False": [1, 2, 3]}, 1000 + 7 * 367 + 3000, 11)):
    model = Loops(**loops)
    assert len(app.notes.hear(model, sound, 22050, [])) == events and model.steps == steps, (loops, model.steps)
    assert "_generate_token_stream" not in vars(model) or model._generate_token_stream.__func__ is Loops._generate_token_stream
model = Loops(**{"True": range(10), "False": range(10)})
try:
    app.notes.hear(model, sound, 22050, [])
    raise SystemExit("a sound that only loops was not given up")
except app.notes.Looping:
    assert model.steps == 5000  # one piece, then four: about a minute, never the job's ten

# An upload that arrives while its answer is lost: the song is known before it has been read. One cut off is forgotten.
SEEN = []


def upload(nonce, whole):
    async def go():
        sent = []
        scope = {"type": "http", "asgi": {"version": "3.0"}, "http_version": "1.1", "method": "POST", "path": "/transcribe", "root_path": "",
                 "scheme": "https", "raw_path": b"/transcribe", "query_string": BAND.encode(), "client": ("127.0.0.1", 1), "server": ("notes.test", 443),
                 "headers": [(b"authorization", f"Bearer {ticket(nonce)}".encode())]}

        async def receive():
            SEEN.append(await app.kept_answer(nonce))
            return {"type": "http.request", "body": song(1), "more_body": False} if whole else {"type": "http.disconnect"}

        async def send(message):
            sent.append(message)

        await door(scope, receive, send)

    with contextlib.suppress(Exception):
        asyncio.run(go())
    return asyncio.run(app.kept_answer(nonce))


assert upload("song-of-dan-1", True) == app.PENDING and upload("song-of-dan-2", False) is None and set(SEEN) == {app.PENDING}

# A finished song's notes: once by the job, and for 10 minutes by a ticket for fetching them again (never a song's own ticket).
reports = []


async def told(nonce, ok, *_):
    reports.append((nonce, ok))


app.tell_worker = told


def sent_song(nonce):
    status, got = ask("POST", "/transcribe", BAND, song(1), token=ticket(nonce))
    assert status == 202
    return got["job"]


def finish(nonce, job, answer):
    """The GPU's end of it; `answer` is what `run` gives, or raises."""
    gpu = RealNotes()

    def run(*_):
        if isinstance(answer, Exception):
            raise answer
        return answer

    gpu.run = types.SimpleNamespace(local=run)
    asyncio.run(gpu.job(song(1), [], nonce, job))


again = lambda nonce, **more: ask("GET", "/transcribe/again", token=ticket(nonce, **{"use": "again", **more}))
by_job = lambda job: ask("GET", f"/transcribe/{job}")
NOTES = {"notes": [one(60, "voice")] * 9000, "drums": []}
said = io.StringIO()
with contextlib.redirect_stdout(said):
    job = sent_song("song-of-ann-1")
    assert by_job(job) == again("song-of-ann-1") == (202, {"pending": True})
    finish("song-of-ann-1", job, (200, NOTES))
    assert again("song-of-ann-1") == again("song-of-ann-1") == (200, NOTES)  # its answer was lost: as often as it asks
    assert by_job(job) == (200, NOTES) and by_job(job)[0] == 404
    assert again("song-of-ann-1") == (200, NOTES)  # taken, and still lost on the way
    # Another song's ticket, a song's own ticket, one that ran out, and one signed by somebody else.
    assert again("song-of-bob-1") == (404, {"detail": app.GONE})
    assert again("song-of-ann-1", use=None)[0] == again("song-of-ann-1", seconds=-1)[0] == 401
    assert ask("GET", "/transcribe/again", token=ticket("song-of-ann-1", use="again")[:-6] + "AAAAAA")[0] == 401
    assert ask("GET", "/transcribe/again")[0] == 401
    # A ticket for fetching again starts no song.
    count = len(started)
    assert ask("POST", "/transcribe", BAND, song(1), token=ticket("song-of-eve-1", use="again"))[0] == 401 and len(started) == count
    # Why a song has no notes is kept the same way, and a song without a note, or that failed, isn't counted.
    for nonce, answer, want in (("song-of-ann-2", (415, "No sound."), (415, {"detail": "No sound."})),
                                ("song-of-ann-3", RuntimeError("the GPU went"), (500, {"detail": "The notes couldn't be written down. Try again in a minute."})),
                                ("song-of-ann-4", (200, {"notes": [], "drums": []}), (200, {"notes": [], "drums": []}))):
        job = sent_song(nonce)
        finish(nonce, job, answer)
        assert again(nonce) == by_job(job) == want, nonce
    assert reports == [("song-of-ann-1", True), ("song-of-ann-2", False), ("song-of-ann-3", False), ("song-of-ann-4", False)]
    # An answer the version before this one left, taken once as it was.
    app.answers["an-old-job-0123456789"] = [200, NOTES]
    assert by_job("an-old-job-0123456789") == (200, NOTES) and by_job("an-old-job-0123456789")[0] == 404
    # Ten minutes later they are gone, also when Modal hasn't cleared them yet. By the job too, if it never asked.
    job = sent_song("song-of-ann-5")
    finish("song-of-ann-5", job, (200, NOTES))
    now = time.time
    app.time = types.SimpleNamespace(time=lambda: now() + 601)
    assert again("song-of-ann-5", seconds=900) == by_job(job) == (404, {"detail": app.GONE})
    app.time = time
# A piano alone: a ticket of its own starts Dettato and nothing else, and no other ticket starts it.
class Piano:
    piano_job = types.SimpleNamespace(spawn=types.SimpleNamespace(aio=spawn))


machines, app.Dettato = app.Dettato, Piano
ALONE = "piano=1&instruments=acoustic_piano"
send = lambda query, channels=1, **claims: ask("POST", "/transcribe", query, song(channels), token=ticket(**claims))[0]
count = len(started)
assert send(ALONE, use="piano", nonce="piano-of-ann") == 202 and started[-1] == (song(1), "piano-of-ann") and len(started) == count + 1
assert send(ALONE) == send(BAND, use="piano") == send(f"{BAND}&{SIX}", 6, use="piano") == send(ALONE, use="again") == 401
assert send(f"piano=1&{BAND}", use="piano") == send(f"{ALONE}&{SIX}", 6, use="piano") == send("piano=1", use="piano") == 400
assert len(started) == count + 1
app.Dettato, RealPiano = machines, REAL_DETTATO
reports.clear()
# Its beats: what the tracker hears, or none when it can't (here: as if it weren't installed).
sys.modules["beat_this.inference"] = None
with contextlib.redirect_stdout(said):
    assert app.notes.heard_beats([0.0], 22050) == ([], [])
tracked, app.notes.heard_beats = app.notes.heard_beats, lambda sound, rate, device: ([0.5, 1.0], [0.5])
with contextlib.redirect_stdout(said):
    for nonce, model, want in (("piano-of-bob", lambda x, rate, part: [one(60), one(64)], 2), ("piano-of-cid", lambda *_: [], 0),
                               ("piano-of-dan", lambda *_: 1 / 0, None)):
        gpu = RealPiano()
        gpu.model, write_piano = model, gpu.piano
        gpu.piano = types.SimpleNamespace(local=write_piano)
        asyncio.run(gpu.piano_job(song(2), nonce))
        status, got = again(nonce)
        assert status == (500 if want is None else 200) and (want is None or [n["instrument"] for n in got["notes"]] == ["acoustic_piano"] * want), got
        assert want is None or (got["beats"], got["downbeats"], got["seconds"], got["notes"][:1]) == ([0.5, 1.0], [0.5], 1.0, [one(60, "acoustic_piano")][:want]), got
    gpu = RealPiano()
    assert gpu.piano(b"not a recording")[0] == 415
app.notes.heard_beats = tracked
assert "notes: a piano of 1 s: 2 notes (dettato), 2 beats, in 0.0 s" in said.getvalue(), said.getvalue()
assert reports == [("piano-of-bob", True), ("piano-of-cid", False), ("piano-of-dan", False)], reports
assert "song-of" not in said.getvalue() and "voice" not in said.getvalue(), said.getvalue()
print("door ok")
