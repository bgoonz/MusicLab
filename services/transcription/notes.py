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

A separated song can come as takes: one WAV with a channel per part of it, each written on its own with the
instruments it holds (`takes`, a list per channel; an empty list is a channel heard only for the beat). On the eight
songs, the bass part with the bass named and the rest with the other instruments named made the keys far better
(note F1 0.63 -> 0.80; tests/bench/band/README.md, 20 December 2026). The three takes of a 2-minute song took about a
quarter more time than the whole song (20.7 s against 16.6 s on a Mac): the notes are the same notes, only the
listening is done three times.

Only the standard library is imported here at the top; torch and the model load inside the functions that use them.
"""

from __future__ import annotations

import io
import os
import time

MAX_SECONDS = 390.0
# The model on the service and on a developer's computer by default.
SIZE = "medium"
# General MIDI drum keys -> the app's three drums (protocol DrumHitSchema). Others are left out.
DRUMS = {35: "kick", 36: "kick", 37: "snare", 38: "snare", 39: "snare", 40: "snare",
         42: "hat", 44: "hat", 46: "hat", 51: "hat", 59: "hat"}
# Takes: at most three channels (the bass, the rest, the drums), so a 6.5-minute song at 22.05 kHz stays under 52 MB.
TAKES_MAX = 3
INSTRUMENT_CHARS = set("abcdefghijklmnopqrstuvwxyz_")
# A separated part's stray notes, left out (the eight songs, 20 December 2026): notes under 30 ms (one song's bass
# part had 447 at no length at all), and in a bass part, notes above G4.
SHORTEST = 0.03
BASSES = {"electric_bass", "acoustic_bass", "contrabass"}
BASS_TOP = 67


def group_names() -> list:
    """The instruments the model can be told to expect, as the app names them."""
    from muscriptor.tokenizer.mt3 import MT3_FULL_PLUS_GROUP_NAMES

    return list(MT3_FULL_PLUS_GROUP_NAMES)


def load(size: str = SIZE, device: str = "cuda", dtype: str | None = None):
    """The model, ready on `device` ("cuda", "mps" or "cpu"); `dtype` as MuScriptor's load_model takes it."""
    from muscriptor.transcription_model import TranscriptionModel

    return TranscriptionModel.load_model(size, device=device, dtype=dtype)


# MuScriptor writes a song five seconds at a time, and can fall into a loop: one note over and over, up to its own limit of
# 2,000 steps, piece after piece. On 31 December 2026 a 5-minute song ran into the service's 10 minutes that way. The
# busiest real piece measured took 367 steps, so one that reaches PIECE_STEPS is looping. The loop starts from the notes
# carried over from the piece before (never without them, on the same song), so the sound is heard once more without.
PIECE_STEPS = 1000
LOOPS = 3  # so many pieces may loop then; one more and the song is given up


class Looping(RuntimeError):
    pass


def hear(model, samples, rate: int, instruments: list, heard=lambda event: None) -> list:
    """MuScriptor's events for one sound. `heard` gets each as it comes (again, should the sound be heard twice)."""
    import torch
    from muscriptor.events import ChunkBoundary, ProgressEvent

    def run(carried: bool, allowed: int) -> list:
        def limited(*args):
            args = [*args]
            args[3] = PIECE_STEPS  # its max_gen_len, which `transcribe` doesn't let a caller choose
            steps = loops = 0
            for one in whole(*args):
                if isinstance(one, ChunkBoundary):
                    steps = 0
                elif isinstance(one, ProgressEvent):
                    loops += one.completed > 0 and steps >= PIECE_STEPS
                    if loops > allowed:
                        raise Looping("MuScriptor repeats itself on this sound.")
                else:
                    steps += 1
                yield one

        whole = model._generate_token_stream
        model._generate_token_stream = limited
        try:
            events = []
            for event in model.transcribe((torch.from_numpy(samples), rate), instruments=instruments or None,
                                          prelude_forcing=carried, batch_size=1):
                heard(event)
                events.append(event)
            return events
        finally:
            model._generate_token_stream = whole

    try:
        return run(True, 0)
    except Looping:
        print("notes: a loop; heard again without the notes carried over", flush=True)
        return run(False, LOOPS)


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


beat_tracker = None


def heard_beats(sound, rate: int, device: str = "cpu"):
    """(beats, bar lines) in seconds, as Beat This! hears them in a piano alone: the app lays the beat by the notes and these. ([], [])
    when it can't: a page without them is worse, not missing. BEATS_CHECKPOINT: its weights as a file, where there is no download."""
    global beat_tracker
    try:
        if beat_tracker is None:
            from beat_this.inference import Audio2Beats

            beat_tracker = Audio2Beats(os.environ.get("BEATS_CHECKPOINT", "final0"), device=device, dbn=False)
        return tuple([round(float(t), 3) for t in times] for times in beat_tracker(sound, rate))
    except Exception as e:  # noqa: BLE001
        print(f"notes: no beats for the piano: {e!r}", flush=True)
        return [], []


def piano_line(seconds: float, found: list, beats: list, secs: float, model: str = "dettato") -> str:
    """What a press gave, for the log: never the recording's name."""
    return f"notes: a piano of {seconds:.0f} s: {len(found)} notes ({model}), {len(beats)} beats, in {secs:.1f} s"


def read_audio(wav_bytes: bytes):
    """The recording's channels as float32 (frames x channels) and its rate. ValueError when it is not audio, too
    long or silent."""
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
    return np.asarray(data), rate


def read_wav(wav_bytes: bytes):
    """The recording as mono float32 and its rate (read_audio's channels together)."""
    import numpy as np

    data, rate = read_audio(wav_bytes)
    return np.ascontiguousarray(data.mean(axis=1)), rate


def parse_takes(text: str):
    """The takes named in a query (`bass|piano,organ|-`: a channel's instruments, `-` for one heard only for the
    beat), [] when none are, or None when the text isn't takes."""
    if not text:
        return []
    takes = []
    for part in text.split("|"):
        names = [] if part == "-" else [n for n in part.split(",") if n]
        if part != "-" and (not names or not all(2 <= len(n) <= 32 and set(n) <= INSTRUMENT_CHARS for n in names)):
            return None
        takes.append(names)
    if not 2 <= len(takes) <= TAKES_MAX or sum(len(t) for t in takes) > 16 or not any(takes):
        return None
    return takes


def transcribe(model, wav_bytes: bytes, instruments: list, size: str = SIZE, takes: list | None = None) -> dict:
    """The recording's notes, drum hits, beats and bar lines (the answer above). With `takes`, each channel of the
    WAV is written on its own with its own instruments, and the beats are found in the channels together."""
    import numpy as np
    import torch
    from muscriptor.events import NoteEndEvent, NoteStartEvent

    data, rate = read_audio(wav_bytes)
    if takes:
        if data.shape[1] != len(takes):
            raise ValueError("The separated parts didn't arrive as they were sent.")
        jobs = [(np.ascontiguousarray(data[:, i]), names) for i, names in enumerate(takes) if names]
        mono = np.ascontiguousarray(data.sum(axis=1))
    else:
        mono = np.ascontiguousarray(data.mean(axis=1))
        jobs = [(mono, instruments)]
    del data
    seconds = len(mono) / rate
    t0 = time.time()
    # Each take's notes as (instrument, pitch, start, end): a take's events are numbered on their own.
    heard = []
    for samples, names in jobs:
        events = hear(model, samples, rate, names)
        starts = {e.index: e for e in events if isinstance(e, NoteStartEvent)}
        for e in events:
            if isinstance(e, NoteEndEvent):
                s = starts[e.start_event_index]
                heard.append((s.instrument, int(s.pitch), s.start_time, e.end_time))
    audio = (torch.from_numpy(mono), rate)
    grid = beat_grid(model, audio)
    onsets = [h[2] for h in heard]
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
    for instrument, pitch, start, end in heard:
        at = max(0.0, start - delay)
        if instrument == "drums":
            if pitch in DRUMS:
                drums.append({"drum": DRUMS[pitch], "time": round(at, 4), "strength": 1.0})
            continue
        duration = max(0.0, end - start)
        if takes and (duration < SHORTEST or (instrument in BASSES and pitch > BASS_TOP)):
            continue
        notes.append({"midi": pitch, "time": round(at, 4), "duration": round(duration, 4), "instrument": instrument})
    notes.sort(key=lambda n: (n["time"], n["midi"]))
    drums.sort(key=lambda d: d["time"])
    answer = {"engine": "muscriptor", "model": size, "instruments": instruments, "notes": notes,
              "drums": drums, "beats": beats, "downbeats": downbeats, "meter": meter, "bpm": bpm,
              "onsetDelay": delay, "seconds": round(seconds, 3), "secs": round(time.time() - t0, 2)}
    if takes:
        answer["takes"] = takes
    return answer
