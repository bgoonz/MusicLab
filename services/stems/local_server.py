"""Song Studio's separation on this computer, for the app on localhost (never deployed): the same model and the
same seven files as the service at Modal (separator.py), without the ticket, so a developer can try the Stems
screen without the live Worker or the paid GPU.

    ~/.cache/practice-lab-stems/env/bin/python -I services/stems/local_server.py [--port 8791] [--device mps]

then, in the browser on the dev app (only a development build listens): localStorage.setItem(
"practice-lab:local-stems", "1") and reload. Setup of the env and the weights: README.md beside this file.

GET  /health     {"ok", "engine", "model", "loaded"}
POST /separate   body: a WAV file (the app decodes the song itself and sends it as 16-bit PCM, any rate), at most
                 6.5 minutes -> a zip of seven AAC files, as the service at Modal answers (separator.FILES).

Decoding and encoding use macOS's own afconvert (no ffmpeg needed). Binds to 127.0.0.1 only; answers pages served
from localhost only. The song and its parts live in a temporary folder for the request and are deleted after.
"""
import argparse
import io
import json
import os
import subprocess
import sys
import tempfile
import threading
import time
import wave
import zipfile
from concurrent.futures import ThreadPoolExecutor
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import separator  # noqa: E402

MAX_BYTES = 200 * 1024 * 1024  # 6.5 minutes of 48 kHz stereo 16-bit is 75 MB
MAX_SECONDS = 6 * 60 + 30
WEIGHTS = os.path.expanduser("~/.cache/practice-lab-stems/bs-roformer-sw")
LOOPBACK = {"localhost", "127.0.0.1", "[::1]", "::1"}

args = None
model = None
model_lock = threading.Lock()


def load():
    global model
    if model is None:
        t0 = time.time()
        model = separator.load_model(separator.fetch_checkpoint(WEIGHTS), args.device)
        print(f"loaded {separator.MODEL} on {args.device} in {time.time() - t0:.1f}s", flush=True)
    return model


def read_song(path: str):
    """The file as stereo float32 at separator.RATE, a (2, samples) tensor, through afconvert."""
    import numpy as np
    import torch

    out = path + ".44k.wav"
    try:
        subprocess.run(["afconvert", "-f", "WAVE", "-d", f"LEI16@{separator.RATE}", "-c", "2", path, out],
                       check=True, capture_output=True, timeout=120)
    except subprocess.CalledProcessError as e:
        raise ValueError("That file could not be read as audio.") from e
    with wave.open(out) as w:
        pcm = np.frombuffer(w.readframes(w.getnframes()), dtype="<i2")
    os.remove(out)
    return torch.from_numpy(pcm.reshape(-1, 2).T.astype(np.float32) / 32768)


def write_part(part, folder: str, name: str) -> str:
    """One part as AAC in an .m4a, as the service at Modal writes it."""
    import numpy as np

    pcm = (part.clamp(-1, 1).T.numpy() * 32767).round().astype("<i2")
    raw = os.path.join(folder, f"{name}.wav")
    with wave.open(raw, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(separator.RATE)
        w.writeframes(np.ascontiguousarray(pcm).tobytes())
    path = os.path.join(folder, f"{name}.m4a")
    subprocess.run(["afconvert", "-f", "m4af", "-d", "aac", "-b", "160000", raw, path], check=True,
                   capture_output=True, timeout=120)
    os.remove(raw)
    return path


def separate(data: bytes) -> bytes:
    with tempfile.TemporaryDirectory() as folder:
        source = os.path.join(folder, "in.wav")
        with open(source, "wb") as file:
            file.write(data)
        song = read_song(source)
        seconds = song.shape[1] / separator.RATE
        if seconds > MAX_SECONDS + 2:
            raise ValueError("Songs up to six and a half minutes can be separated.")
        if seconds < 0.5:
            raise ValueError("That file has no sound to separate.")
        t0 = time.time()
        with model_lock:  # one song at a time on the GPU
            out = separator.separate(load(), song, args.device)
        took = time.time() - t0
        waves = separator.stem_waves(out)
        del out
        with ThreadPoolExecutor(max_workers=len(waves)) as pool:
            paths = dict(zip(waves, pool.map(lambda kv: write_part(kv[1], folder, kv[0]), waves.items())))
        buffer = io.BytesIO()
        with zipfile.ZipFile(buffer, "w", zipfile.ZIP_STORED) as archive:
            for name in separator.STEMS:
                if name in paths:
                    archive.write(paths[name], f"{name}.m4a")
    print(f"{seconds:.0f}s of audio separated in {took:.1f}s (+{time.time() - t0 - took:.1f}s writing the parts)",
          flush=True)
    return buffer.getvalue()


class Handler(BaseHTTPRequestHandler):
    server_version = "practice-lab-local-stems"

    def _origin(self):
        origin = self.headers.get("Origin")
        if not origin:
            return None
        host = urlparse(origin).hostname or ""
        return origin if host in LOOPBACK else None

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

    def do_GET(self):
        if urlparse(self.path).path != "/health":
            return self._send(404, {"error": "not found"})
        self._send(200, {"ok": True, "engine": "stems", "model": separator.MODEL, "loaded": model is not None})

    def do_POST(self):
        if urlparse(self.path).path != "/separate":
            return self._send(404, {"error": "not found"})
        if self.headers.get("Origin") and not self._origin():
            return self._send(403, {"error": "only pages served from this computer"})
        length = int(self.headers.get("Content-Length") or 0)
        if not 0 < length <= MAX_BYTES:
            return self._send(413, {"error": "The song is too large."})
        body = self.rfile.read(length)
        try:
            zipped = separate(body)
        except ValueError as e:
            return self._send(400, {"error": str(e)})
        except Exception as e:  # noqa: BLE001
            print(f"separate failed: {e!r}", file=sys.stderr, flush=True)
            return self._send(500, {"error": "The song couldn't be separated on this computer."})
        finally:
            del body
        self._send(200, zipped, "application/zip")

    def log_message(self, *a):  # separate() logs its own line
        pass


def main():
    global args
    p = argparse.ArgumentParser()
    p.add_argument("--port", type=int, default=8791)
    p.add_argument("--device", default="mps")
    args = p.parse_args()
    load()
    server = ThreadingHTTPServer(("127.0.0.1", args.port), Handler)
    print(f"Song Studio separation ({separator.MODEL}) on http://127.0.0.1:{args.port} (Ctrl-C stops it)", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
