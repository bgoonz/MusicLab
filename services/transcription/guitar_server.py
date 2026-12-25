"""The one-guitar experiment for Song Studio in a development build (guitar.py: not licensed to ship).

    <env>/python -I services/transcription/guitar_server.py [--port 8792] [--device cpu]

GET  /health       {"ok", "model"}
POST /transcribe   body: a 16-bit WAV, at most 6.5 minutes -> {"notes": [{midi, time, duration, velocity}], "seconds", "secs"}

Binds to 127.0.0.1 only and answers pages served from localhost only. The audio is never written to disk.
README.md beside this file: setup and how to switch the app to it.
"""

import argparse
import io
import json
import os
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import guitar  # noqa: E402

MAX_BYTES = 120 * 1024 * 1024
MAX_SECONDS = 390
LOOPBACK = {"localhost", "127.0.0.1", "::1"}
lock = threading.Lock()
model = None


def hear(body):
    import librosa
    import soundfile as sf

    audio, rate = sf.read(io.BytesIO(body), dtype="float32", always_2d=True)
    seconds = len(audio) / rate
    if seconds > MAX_SECONDS:
        raise ValueError("send at most 6.5 minutes")
    t0 = time.time()
    with lock:
        notes = guitar.transcribe(model, librosa.resample(audio.mean(1), orig_sr=rate, target_sr=guitar.RATE))
    print(f"{seconds:.0f}s of audio, {len(notes)} notes, {time.time() - t0:.1f}s", flush=True)
    return {"notes": notes, "seconds": seconds, "secs": time.time() - t0}


class Handler(BaseHTTPRequestHandler):
    def _origin(self):
        origin = self.headers.get("Origin")
        return origin if origin and urlparse(origin).hostname in LOOPBACK else None

    def _send(self, status, body=None, extra=()):
        data = b"" if body is None else json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Vary", "Origin")
        if self._origin():
            self.send_header("Access-Control-Allow-Origin", self._origin())
        for name, value in extra:
            self.send_header(name, value)
        self.end_headers()
        self.wfile.write(data)

    def do_OPTIONS(self):
        if not self._origin():
            return self._send(403)
        self._send(204, extra=[("Access-Control-Allow-Methods", "GET, POST"),
                               ("Access-Control-Allow-Headers", "Content-Type"),
                               ("Access-Control-Allow-Private-Network", "true")])

    def do_GET(self):
        if self.path != "/health":
            return self._send(404, {"error": "not found"})
        self._send(200, {"ok": True, "model": "guitar-gaps"})

    def do_POST(self):
        if self.path != "/transcribe":
            return self._send(404, {"error": "not found"})
        if self.headers.get("Origin") and not self._origin():
            return self._send(403, {"error": "only pages served from this computer"})
        length = int(self.headers.get("Content-Length") or 0)
        if not 0 < length <= MAX_BYTES:
            return self._send(413, {"error": "send a WAV file of at most 120 MB"})
        body = self.rfile.read(length)
        try:
            self._send(200, hear(body))
        except ValueError as e:
            self._send(400, {"error": str(e)})
        except Exception as e:  # noqa: BLE001
            print(f"transcribe failed: {e!r}", file=sys.stderr, flush=True)
            self._send(500, {"error": "the guitar model failed on this audio"})

    def log_message(self, *a):
        pass


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--port", type=int, default=8792)
    p.add_argument("--device", default="cpu")
    args = p.parse_args()
    model = guitar.load(args.device)
    server = ThreadingHTTPServer(("127.0.0.1", args.port), Handler)
    print(f"The guitar model for Song Studio on http://127.0.0.1:{args.port} (Ctrl-C stops it)", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
