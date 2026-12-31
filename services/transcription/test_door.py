"""The service's front door and its GPU class (app.py) with a stand-in for Modal: what is refused, what is started, and that a
separated song's six parts reach part_models. No Modal, no model, no sound.

    ~/.cache/practice-lab-note-models/envs/muscriptor/bin/python -I services/transcription/test_door.py
"""

import asyncio, base64, hashlib, hmac, io, json, os, pathlib, sys, time, types, wave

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

        self.put = types.SimpleNamespace(aio=put)


modal = types.ModuleType("modal")
for name in ("Image", "Volume", "Secret", "App", "enter", "method", "function", "concurrent", "asgi_app"):
    setattr(modal, name, Any())
modal.parameter = lambda default=None: default
modal.Dict = types.SimpleNamespace(from_name=lambda *a, **k: Kept())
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


def ticket(n=[0]):
    n[0] += 1
    body = base64.urlsafe_b64encode(json.dumps({"v": 1, "exp": time.time() + 60, "nonce": f"nonce-{n[0]:010d}"}).encode()).rstrip(b"=")
    mac = hmac.new(app.notes_key("stems-secret").encode(), body, hashlib.sha256).digest()
    return f"{body.decode()}.{base64.urlsafe_b64encode(mac).rstrip(b'=').decode()}"


door = app.notes_web()


def post(query, body, length=None):
    """One request to the door, by hand (ASGI): its status."""
    sent = []
    headers = [(b"authorization", f"Bearer {ticket()}".encode()), (b"content-length", str(length or len(body)).encode())]
    scope = {"type": "http", "asgi": {"version": "3.0"}, "http_version": "1.1", "method": "POST", "path": "/transcribe", "root_path": "",
             "scheme": "https", "raw_path": b"/transcribe", "query_string": query.encode(), "headers": headers,
             "client": ("127.0.0.1", 1), "server": ("notes.test", 443)}

    async def receive():
        return {"type": "http.request", "body": body, "more_body": False}

    async def send(message):
        sent.append(message)

    asyncio.run(door(scope, receive, send))
    return sent[0]["status"]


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

# On the GPU: the six parts go to a model each with the release's choice; without Dettato, MuScriptor writes them all.
gpu = RealNotes()
gpu.model, gpu.known, gpu.dettato = None, {"electric_bass", "electric_piano", "drums"}, None
names = ["electric_bass", "electric_piano", "drums"]
one = lambda midi, instrument: {"midi": midi, "time": 1.0, "duration": 0.5, "instrument": instrument}


def muscriptor(model, wav, instruments, size=None, takes=None):
    return {"notes": [one(40 if g == "electric_bass" else 61, g) for t in takes for g in t if g != "drums"], "onsetDelay": 0,
            "drums": [], "beats": []}


app.notes.transcribe = muscriptor
gpu.dettato = lambda samples, rate, part: [one(62, "piano")] if part == "keys" else []
status, got = gpu.run(song(6), names, None, True)
assert status == 200 and {(n["midi"], n["instrument"]) for n in got["notes"]} == {(40, "electric_bass"), (62, "electric_piano")}, got
assert got["models"] == {"bass": "MuScriptor", "keys": "Dettato", "drums": "MuScriptor"} and not part_models.Song.kept


def broken(samples, rate, part):
    raise RuntimeError("no weights")


gpu.dettato = broken
status, got = gpu.run(song(6), names, None, True)
assert status == 200 and {n["midi"] for n in got["notes"]} == {40, 61} and got["fellBack"] == [{"part": "keys", "wanted": "Dettato"}]
assert gpu.run(song(3), names, None, True)[0] == 415
print("door ok")
