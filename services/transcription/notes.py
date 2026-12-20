"""Song Studio's notes: MuScriptor (Kyutai and Mirelo, 2026) writing a recording's notes instrument by instrument,
shared by the GPU service at Modal (app.py) and the same on a developer's own computer (local_server.py).

The weights are CC BY-NC 4.0; Kyutai gave Practice Lab permission to use them on 20 December 2026 (README.md). The
code (the `muscriptor` package) is MIT.

Given a WAV file and the instruments in it (MuScriptor's group names), it answers the notes of each, the drums'
hits, and the beats and bar lines MuScriptor's beat tracker (Beat This!, MIT) found:

    {"engine", "model", "instruments", "notes": [{midi, time, duration, instrument}],
     "drums": [{drum, time, strength}], "beats", "downbeats", "meter", "bpm", "onsetDelay", "seconds", "secs"}

The instruments named are the only ones it may write (its `instruments` option): on the eight band songs that put
94 % of the bass in the bass part against 45 % with none named (tests/bench/band/README.md).

Only the standard library is imported here at the top; torch and the model load inside the functions that use them.
"""

import io
import time

MAX_SECONDS = 390.0
# The model on the service and on a developer's computer by default.
SIZE = "medium"
# General MIDI drum keys -> the app's three drums (protocol DrumHitSchema). Others are left out.
DRUMS = {35: "kick", 36: "kick", 37: "snare", 38: "snare", 39: "snare", 40: "snare",
         42: "hat", 44: "hat", 46: "hat", 51: "hat", 59: "hat"}


def group_names() -> list:
    """The instruments the model can be told to expect, as the app names them."""
    from muscriptor.tokenizer.mt3 import MT3_FULL_PLUS_GROUP_NAMES

    return list(MT3_FULL_PLUS_GROUP_NAMES)


def load(size: str = SIZE, device: str = "cuda", dtype: str | None = None):
    """The model, ready on `device` ("cuda", "mps" or "cpu"); `dtype` as MuScriptor's load_model takes it."""
    from muscriptor.transcription_model import TranscriptionModel

    return TranscriptionModel.load_model(size, device=device, dtype=dtype)


def beat_grid(model, audio):
    """MuScriptor's beat grid for the recording. Its beat tracker runs on the CPU unless told otherwise: on a
    GPU service that was 13 s of a 2-minute song's 57 (20 December 2026), so there it runs on the GPU."""
    device = str(getattr(model, "_device", "cpu"))
    if not device.startswith("cuda"):
        return model.detect_beat_grid_for(audio, "best-effort")
    from muscriptor.utils.beats import BeatDetectionError, detect_grid

    tensor, rate = audio
    try:
        return detect_grid(model._load_wav(tensor, rate), 16000, device=device)
    except BeatDetectionError:
        return None


def read_wav(wav_bytes: bytes):
    """The recording as mono float32 and its rate. ValueError when it is not audio, too long or silent."""
    import numpy as np
    import soundfile as sf

    try:
        data, rate = sf.read(io.BytesIO(wav_bytes), dtype="float32", always_2d=True)
    except Exception as e:  # noqa: BLE001
        raise ValueError("That file could not be read as audio.") from e
    seconds = len(data) / rate
    if seconds > MAX_SECONDS + 2:
        raise ValueError("Songs up to six and a half minutes can be written down this way.")
    if seconds < 0.5:
        raise ValueError("That recording has no sound to write down.")
    return np.ascontiguousarray(data.mean(axis=1)), rate


def transcribe(model, wav_bytes: bytes, instruments: list, size: str = SIZE) -> dict:
    """The recording's notes, drum hits, beats and bar lines (the answer above)."""
    import numpy as np
    import torch
    from muscriptor.events import NoteEndEvent, NoteStartEvent

    mono, rate = read_wav(wav_bytes)
    seconds = len(mono) / rate
    audio = (torch.from_numpy(mono), rate)
    t0 = time.time()
    events = list(model.transcribe(audio, instruments=instruments or None))
    grid = beat_grid(model, audio)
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
    return {"engine": "muscriptor", "model": size, "instruments": instruments, "notes": notes,
            "drums": drums, "beats": beats, "downbeats": downbeats, "meter": meter, "bpm": bpm,
            "onsetDelay": delay, "seconds": round(seconds, 3), "secs": round(time.time() - t0, 2)}
