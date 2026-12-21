"""MuScriptor on this computer, for Song Studio in a development build: the same notes as the service at Modal
(app.py; both run notes.py), without the ticket, so a developer can try changes without the service.

MuScriptor's weights are CC BY-NC 4.0 (Kyutai and Mirelo); Kyutai gave Practice Lab permission on 20 December 2026.
README.md beside this file: setup, the service, turning it off.

    ~/.cache/practice-lab-note-models/envs/muscriptor/bin/python -I services/transcription/local_server.py
        [--port 8790] [--size medium] [--device mps] [--preload]

GET  /health                          {"ok", "engine", "model", "loaded", "instruments": [group names]}
POST /transcribe?instruments=a,b,c    body: a WAV file (mono or stereo, any rate), at most 6.5 minutes.
     -> {"engine", "model", "instruments", "notes": [{midi, time, duration, instrument}],
         "drums": [{drum, time, strength}], "beats", "downbeats", "meter", "bpm", "onsetDelay", "seconds", "secs"}
POST /transcribe?instruments=…&takes=electric_bass|electric_piano|drums
     a separated song: a WAV with a channel per part, each written with its own instruments (notes.py; `-` for a
     channel heard only for the beat). The answer is the same, with "takes".

The instruments named are the song's (MuScriptor's group names, as /health lists them): the model is told to
expect them and can write no other (its `instruments` option). On the eight band songs this put 94 % of the bass
in the bass part against 45 % with none named (tests/bench/band/README.md). The audio is held in memory for the
one request and never written to disk. Binds to 127.0.0.1 only; answers pages served from localhost only.
"""

import argparse
import json
import os
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import notes  # noqa: E402 (the same MuScriptor code the service at Modal runs)

MAX_BYTES = 120 * 1024 * 1024
LOOPBACK = {"localhost", "127.0.0.1", "[::1]", "::1"}

args = None
model = None
model_lock = threading.Lock()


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


class Handler(BaseHTTPRequestHandler):
    server_version = "practice-lab-local-transcription"

    def _origin(self):
        origin = self.headers.get("Origin")
        if not origin:
            return None
        host = urlparse(origin).hostname or ""
        return origin if host in LOOPBACK or host == "::1" else None

    def _send(self, status: int, body: dict):
        data = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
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

    def do_GET(self):
        if urlparse(self.path).path != "/health":
            return self._send(404, {"error": "not found"})
        self._send(200, {"ok": True, "engine": "muscriptor", "model": args.size, "loaded": model is not None,
                         "instruments": group_names()})

    def do_POST(self):
        url = urlparse(self.path)
        if url.path != "/transcribe":
            return self._send(404, {"error": "not found"})
        if self.headers.get("Origin") and not self._origin():
            return self._send(403, {"error": "only pages served from this computer"})
        length = int(self.headers.get("Content-Length") or 0)
        if not 0 < length <= MAX_BYTES:
            return self._send(413, {"error": "send a WAV file of at most 120 MB"})
        query = parse_qs(url.query)
        names = [n for n in (query.get("instruments", [""])[0]).split(",") if n]
        takes = notes.parse_takes(query.get("takes", [""])[0])
        if takes is None:
            return self._send(400, {"error": "takes are 2 or 3 channels' instruments, like bass|piano,organ|-"})
        known = set(group_names())
        unknown = [n for n in [*names, *(n for t in takes for n in t)] if n not in known]
        if unknown or len(names) > 16:
            return self._send(400, {"error": f"unknown instruments: {', '.join(unknown) or 'too many'}"})
        body = self.rfile.read(length)
        try:
            result = transcribe(body, names, takes or None)
        except ValueError as e:
            return self._send(400, {"error": str(e)})
        except Exception as e:  # noqa: BLE001
            print(f"transcribe failed: {e!r}", file=sys.stderr, flush=True)
            return self._send(500, {"error": "MuScriptor failed on this audio"})
        finally:
            del body
        print(f"{result['seconds']:.0f}s of audio, {len(result['notes'])} notes, {len(result['drums'])} drum hits, "
              f"{result['secs']:.1f}s, instruments {names or 'any'}{f', takes {takes}' if takes else ''}", flush=True)
        self._send(200, result)

    def log_message(self, *a):  # the request lines say nothing useful; transcribe() logs its own line
        pass


def main():
    global args
    p = argparse.ArgumentParser()
    p.add_argument("--port", type=int, default=8790)
    p.add_argument("--size", default="medium", choices=["small", "medium", "large"])
    p.add_argument("--device", default="mps")
    p.add_argument("--preload", action="store_true")
    args = p.parse_args()
    if args.preload:
        load()
    server = ThreadingHTTPServer(("127.0.0.1", args.port), Handler)
    print(f"MuScriptor ({args.size}) for Song Studio on http://127.0.0.1:{args.port} (Ctrl-C stops it)",
          flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
