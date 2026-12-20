"""MuScriptor on this computer, for Song Studio's private test of writing a band's parts (never deployed).

MuScriptor's weights are CC BY-NC 4.0 (Kyutai and Mirelo). Bryan asked Kyutai on 20 December 2026 whether a free
feature of Practice Lab may use them; until a written yes, this runs only on a developer's own computer, for the app
on localhost, and nothing about it reaches the live site. README.md beside this file: setup, licence, rollback.

    ~/.cache/practice-lab-note-models/envs/muscriptor/bin/python -I services/transcription/local_server.py
        [--port 8790] [--size medium] [--device mps] [--preload]

GET  /health                          {"ok", "engine", "model", "loaded", "instruments": [group names]}
POST /transcribe?instruments=a,b,c    body: a WAV file (mono or stereo, any rate), at most 6.5 minutes.
     -> {"engine", "model", "instruments", "notes": [{midi, time, duration, instrument}],
         "drums": [{drum, time, strength}], "beats", "downbeats", "meter", "bpm", "onsetDelay", "seconds", "secs"}

The instruments named are the song's (MuScriptor's group names, as /health lists them): the model is told to
expect them and can write no other (its `instruments` option). On the eight band songs this put 94 % of the bass
in the bass part against 45 % with none named (tests/bench/band/README.md). The audio is held in memory for the
one request and never written to disk. Binds to 127.0.0.1 only; answers pages served from localhost only.
"""

import argparse
import io
import json
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

MAX_BYTES = 120 * 1024 * 1024
MAX_SECONDS = 390.0
LOOPBACK = {"localhost", "127.0.0.1", "[::1]", "::1"}
# General MIDI drum keys -> the app's three drums (protocol DrumHitSchema). Others are left out.
DRUMS = {35: "kick", 36: "kick", 37: "snare", 38: "snare", 39: "snare", 40: "snare",
         42: "hat", 44: "hat", 46: "hat", 51: "hat", 59: "hat"}

args = None
model = None
model_lock = threading.Lock()


def group_names():
    from muscriptor.tokenizer.mt3 import MT3_FULL_PLUS_GROUP_NAMES
    return list(MT3_FULL_PLUS_GROUP_NAMES)


def load():
    global model
    if model is None:
        from muscriptor.transcription_model import TranscriptionModel
        t0 = time.time()
        model = TranscriptionModel.load_model(args.size, device=args.device)
        print(f"loaded muscriptor-{args.size} on {args.device} in {time.time() - t0:.1f}s", flush=True)
    return model


def transcribe(wav_bytes: bytes, instruments: list[str]) -> dict:
    import numpy as np
    import soundfile as sf
    import torch
    from muscriptor.events import NoteEndEvent, NoteStartEvent

    data, rate = sf.read(io.BytesIO(wav_bytes), dtype="float32", always_2d=True)
    seconds = len(data) / rate
    if seconds > MAX_SECONDS:
        raise ValueError(f"at most {MAX_SECONDS:.0f} seconds")
    audio = (torch.from_numpy(np.ascontiguousarray(data.mean(axis=1))), rate)
    t0 = time.time()
    with model_lock:
        m = load()
        events = list(m.transcribe(audio, instruments=instruments or None))
        grid = m.detect_beat_grid_for(audio, "best-effort")
    starts = {e.index: e for e in events if isinstance(e, NoteStartEvent)}
    onsets = [e.start_time for e in starts.values()]
    delay = 0.0
    beats, downbeats, meter, bpm = [], [], None, None
    if grid is not None:
        grid = grid.with_onset_delay(onsets)
        # MuScriptor's notes can all sit a little late (up to about 25 ms, its README): its own measure of it.
        if grid.onset_delay is not None and abs(grid.onset_delay) <= 0.06:
            delay = float(grid.onset_delay)
        if grid.beats is not None:
            b = np.asarray(grid.beats, dtype=float)
            beats = [round(float(x), 4) for x in b]
            meter, bpm = grid.beats_per_bar, float(grid.bpm)
            if meter and len(b):
                k0 = int(np.abs(b - grid.first_downbeat).argmin())
                downbeats = [round(float(x), 4) for x in b[k0 % meter::meter]]
    notes, drums = [], []
    for e in events:
        if not isinstance(e, NoteEndEvent):
            continue
        s = starts[e.start_event_index]
        at = max(0.0, s.start_time - delay)
        if s.instrument == "drums":
            if s.pitch in DRUMS:
                drums.append({"drum": DRUMS[s.pitch], "time": round(at, 4), "strength": 1.0})
            continue
        notes.append({"midi": int(s.pitch), "time": round(at, 4),
                      "duration": round(max(0.0, e.end_time - s.start_time), 4), "instrument": s.instrument})
    notes.sort(key=lambda n: (n["time"], n["midi"]))
    drums.sort(key=lambda d: d["time"])
    return {"engine": "muscriptor", "model": args.size, "instruments": instruments, "notes": notes,
            "drums": drums, "beats": beats, "downbeats": downbeats, "meter": meter, "bpm": bpm,
            "onsetDelay": delay, "seconds": round(seconds, 3), "secs": round(time.time() - t0, 2)}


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
        names = [n for n in (parse_qs(url.query).get("instruments", [""])[0]).split(",") if n]
        known = set(group_names())
        unknown = [n for n in names if n not in known]
        if unknown or len(names) > 16:
            return self._send(400, {"error": f"unknown instruments: {', '.join(unknown) or 'too many'}"})
        body = self.rfile.read(length)
        try:
            result = transcribe(body, names)
        except ValueError as e:
            return self._send(400, {"error": str(e)})
        except Exception as e:  # noqa: BLE001
            print(f"transcribe failed: {e!r}", file=sys.stderr, flush=True)
            return self._send(500, {"error": "MuScriptor failed on this audio"})
        finally:
            del body
        print(f"{result['seconds']:.0f}s of audio, {len(result['notes'])} notes, {len(result['drums'])} drum hits, "
              f"{result['secs']:.1f}s, instruments {names or 'any'}", flush=True)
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
    print(f"MuScriptor ({args.size}) for Song Studio on http://127.0.0.1:{args.port} (private test; Ctrl-C stops it)",
          flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
