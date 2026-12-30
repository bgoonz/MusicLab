"""MuScriptor on this computer, for Song Studio in a development build: the same notes as the service at Modal
(app.py; both run notes.py), without the ticket, so a developer can try changes without the service.

MuScriptor's weights are CC BY-NC 4.0 (Kyutai and Mirelo); Kyutai gave Practice Lab permission on 20 December 2026.
README.md beside this file: setup, the service, turning it off.

    ~/.cache/practice-lab-note-models/envs/muscriptor/bin/python -I services/transcription/local_server.py
        [--port 8790] [--size medium] [--device mps] [--preload] [--dettato]

GET  /health                          {"ok", "engine", "model", "loaded", "instruments": [group names]}
POST /transcribe?instruments=a,b,c    body: a WAV file (mono or stereo, any rate), at most 6.5 minutes.
     -> {"engine", "model", "instruments", "notes": [{midi, time, duration, instrument}],
         "drums": [{drum, time, strength}], "beats", "downbeats", "meter", "bpm", "onsetDelay", "seconds", "secs"}
POST /transcribe?instruments=…&takes=electric_bass|electric_piano|drums
     a separated song: a WAV with a channel per part, each written with its own instruments (notes.py; `-` for a
     channel heard only for the beat). The answer is the same, with "takes".

With --dettato (dettato_local.py; the trial of 30 December 2026, never deployed) a separated song can come as six
channels, `parts=bass|vocals|guitar|piano|rest|drums`, and is written today's way or with Dettato:
GET  /                                the page to compare both ways by ear (compare.html)
GET  /way, POST /way?to=today|dettato which way Song Studio's songs are written
POST /compare?instruments=…&name=…    the six channels -> both ways, kept in scratch/song-studio-compare of the main
     checkout: GET /songs lists them, GET /songs/<id>.json (notes) and .wav (the song, mono) give one

The instruments named are the song's (MuScriptor's group names, as /health lists them): the model is told to
expect them and can write no other (its `instruments` option). On the eight band songs this put 94 % of the bass
in the bass part against 45 % with none named (tests/bench/band/README.md). The audio is held in memory for the
one request and never written to disk, but for /compare. Binds to 127.0.0.1 only; answers pages served from localhost only.
"""

import argparse
import json
import os
import re
import subprocess
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import dettato_local  # noqa: E402
import notes  # noqa: E402 (the same MuScriptor code the service at Modal runs)

HERE = os.path.dirname(os.path.abspath(__file__))
SOUNDS = os.path.abspath(f"{HERE}/../../apps/sandbox/public/sounds/ms-basic")
MAX_BYTES = 120 * 1024 * 1024  # six channels of 6.5 minutes at 22.05 kHz are 103 MB
LOOPBACK = {"localhost", "127.0.0.1", "[::1]", "::1"}

args = None
model = None
model_lock = threading.Lock()
dettato = None  # dettato_local.Dettato, with --dettato
way = "dettato"  # how Song Studio's separated songs are written, with --dettato: "today" or "dettato"


def group_names():
    return notes.group_names()


def load():
    global model
    if model is None:
        t0 = time.time()
        model = notes.load(args.size, args.device)
        print(f"loaded muscriptor-{args.size} on {args.device} in {time.time() - t0:.1f}s", flush=True)
    return model


def transcribe(wav_bytes: bytes, instruments: list[str], takes: list | None = None) -> dict:
    with model_lock:
        return notes.transcribe(load(), wav_bytes, instruments, args.size, takes=takes)


def write_parts(wav_bytes: bytes, instruments: list[str], both: bool = False) -> dict:
    """A separated song sent as its six parts, today's way or with Dettato as `way` says; `both` for /compare."""
    data, rate = read_parts(wav_bytes)
    chosen = dettato if both or way == "dettato" else None
    with model_lock:
        if chosen:
            return dettato_local.write_song(notes, load(), args.size, chosen, data, rate, instruments, both)
        return dettato_local.write_today(notes, load(), args.size, data, rate, instruments)


def read_parts(wav_bytes: bytes):
    data, rate = notes.read_audio(wav_bytes)
    if data.shape[1] != len(dettato_local.STEMS):
        raise ValueError("The separated parts didn't arrive as they were sent.")
    return data, rate


def kept_folder() -> str:
    """scratch/song-studio-compare of the main checkout (git-ignored), wherever this worktree is."""
    git = subprocess.run(["git", "rev-parse", "--path-format=absolute", "--git-common-dir"], cwd=HERE, check=True,
                         capture_output=True, text=True).stdout.strip()
    folder = os.path.join(os.path.dirname(git), "scratch", "song-studio-compare")
    os.makedirs(folder, exist_ok=True)
    return folder


def keep(name: str, wav_bytes: bytes, instruments: list[str], both: dict) -> str:
    import soundfile as sf

    data, rate = read_parts(wav_bytes)
    id = f"{re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')[:60] or 'song'}-{int(time.time())}"
    sf.write(f"{kept_folder()}/{id}.wav", data.sum(axis=1).clip(-1, 1), rate, subtype="PCM_16")
    with open(f"{kept_folder()}/{id}.json", "w") as f:
        json.dump({"name": name[:120], "instruments": instruments, **both}, f)
    return id


class Handler(BaseHTTPRequestHandler):
    server_version = "practice-lab-local-transcription"

    def _origin(self):
        origin = self.headers.get("Origin")
        if not origin:
            return None
        host = urlparse(origin).hostname or ""
        return origin if host in LOOPBACK or host == "::1" else None

    def _send(self, status: int, body, kind="application/json"):
        data = body if isinstance(body, bytes) else json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        origin = self._origin()
        if origin:
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")
        self.end_headers()
        self.wfile.write(data)

    def do_OPTIONS(self):
        origin = self._origin()
        self.send_response(204 if origin else 403)
        if origin:
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Access-Control-Allow-Methods", "GET, POST")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")
            self.send_header("Access-Control-Allow-Private-Network", "true")
            self.send_header("Access-Control-Max-Age", "600")
            self.send_header("Vary", "Origin")
        self.end_headers()

    def _here(self):
        """Asked for by this computer's own address: another site's name pointed here gets nothing."""
        return (urlparse(f"//{self.headers.get('Host', '')}").hostname or "") in LOOPBACK

    def _page(self, path: str):
        """The listening page, its instrument sounds and the songs it kept."""
        if path == "/":
            return self._file(f"{HERE}/compare.html", "text/html; charset=utf-8")
        if path == "/way":
            return self._send(200, {"way": way})
        if path == "/songs":
            songs = []
            for file in sorted(os.scandir(kept_folder()), key=lambda f: -f.stat().st_mtime):
                if file.name.endswith(".json"):
                    with open(file.path) as f:
                        songs.append({"id": file.name[:-5], "name": json.load(f)["name"]})
            return self._send(200, {"songs": songs})
        if m := re.fullmatch(r"/songs/([a-z0-9-]+)\.(json|wav)", path):
            return self._file(f"{kept_folder()}/{m[1]}.{m[2]}", "audio/wav" if m[2] == "wav" else "application/json")
        if m := re.fullmatch(r"/sounds/((?:[a-z0-9-]+/)*[a-z0-9-]+)\.(mp3|json)", path):
            return self._file(f"{SOUNDS}/{m[1]}.{m[2]}", "audio/mpeg" if m[2] == "mp3" else "application/json")
        return self._send(404, {"error": "not found"})

    def _file(self, path: str, kind: str):
        try:
            with open(path, "rb") as f:
                return self._send(200, f.read(), kind)
        except FileNotFoundError:
            return self._send(404, {"error": "not found"})

    def do_GET(self):
        path = urlparse(self.path).path
        if dettato and path != "/health":
            return self._page(path) if self._here() else self._send(403, {"error": "only from this computer"})
        if path != "/health":
            return self._send(404, {"error": "not found"})
        self._send(200, {"ok": True, "engine": "muscriptor", "model": args.size, "loaded": model is not None,
                         "instruments": group_names()})

    def do_POST(self):
        global way
        url = urlparse(self.path)
        if url.path != "/transcribe" and not (dettato and url.path in ("/compare", "/way")):
            return self._send(404, {"error": "not found"})
        if self.headers.get("Origin") and not self._origin():
            return self._send(403, {"error": "only pages served from this computer"})
        if url.path == "/way":
            to = parse_qs(url.query).get("to", [""])[0]
            if to not in ("today", "dettato"):
                return self._send(400, {"error": "to=today or to=dettato"})
            way = to
            return self._send(200, {"way": way})
        length = int(self.headers.get("Content-Length") or 0)
        if not 0 < length <= MAX_BYTES:
            return self._send(413, {"error": "send a WAV file of at most 120 MB"})
        query = parse_qs(url.query)
        names = [n for n in (query.get("instruments", [""])[0]).split(",") if n]
        takes = notes.parse_takes(query.get("takes", [""])[0])
        if takes is None:
            return self._send(400, {"error": "takes are 2 or 3 channels' instruments, like bass|piano,organ|-"})
        parts = query.get("parts", [""])[0]
        if parts and parts != "|".join(dettato_local.STEMS):
            return self._send(400, {"error": f"parts are {'|'.join(dettato_local.STEMS)}"})
        if url.path == "/compare" and not (parts and names):
            return self._send(400, {"error": "name the instruments and send the six parts"})
        known = set(group_names())
        unknown = [n for n in [*names, *(n for t in takes for n in t)] if n not in known]
        if unknown or len(names) > 16:
            return self._send(400, {"error": f"unknown instruments: {', '.join(unknown) or 'too many'}"})
        body = self.rfile.read(length)
        try:
            if url.path == "/compare":
                both = write_parts(body, names, both=True)
                return self._send(200, {"id": keep(query.get("name", ["Song"])[0], body, names, both)})
            result = write_parts(body, names) if parts else transcribe(body, names, takes or None)
        except ValueError as e:
            return self._send(400, {"error": str(e)})
        except Exception as e:  # noqa: BLE001
            print(f"transcribe failed: {e!r}", file=sys.stderr, flush=True)
            return self._send(500, {"error": "The notes couldn't be written on this computer; the server's own window says why"})
        finally:
            del body
        print(f"{result['seconds']:.0f}s of audio, {len(result['notes'])} notes, {len(result['drums'])} drum hits, "
              f"{result['secs']:.1f}s, instruments {names or 'any'}{f', takes {takes}' if takes else ''}", flush=True)
        self._send(200, result)

    def log_message(self, *a):  # the request lines say nothing useful; transcribe() logs its own line
        pass


def main():
    global args, dettato
    p = argparse.ArgumentParser()
    p.add_argument("--port", type=int, default=8790)
    p.add_argument("--size", default="medium", choices=["small", "medium", "large"])
    p.add_argument("--device", default="mps")
    p.add_argument("--preload", action="store_true")
    p.add_argument("--dettato", action="store_true", help="the trial of Dettato on guitar, keys and tune, and its page")
    args = p.parse_args()
    if args.dettato:
        dettato = dettato_local.Dettato(args.device)
    if args.preload:
        load()
    server = ThreadingHTTPServer(("127.0.0.1", args.port), Handler)
    if dettato:
        dettato.start()
        print(f"Compare both ways: http://127.0.0.1:{args.port}/", flush=True)
    print(f"MuScriptor ({args.size}) for Song Studio on http://127.0.0.1:{args.port} (Ctrl-C stops it)",
          flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        if dettato:
            dettato.stop()


if __name__ == "__main__":
    main()
