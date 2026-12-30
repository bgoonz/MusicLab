"""WebRTC's own canceller (AEC3, in the livekit package) over raw files, as a browser with music mode off:
aec3.py <mic.f32> <played.f32> <out.f32> [filters], mono 48 kHz floats. `filters` adds noise suppression and gain.
Setup (measuring only, nothing ships): python3 -m venv v && v/bin/pip install livekit numpy"""
import sys
import numpy as np
from livekit import rtc

mic, played = (np.fromfile(p, dtype=np.float32) for p in sys.argv[1:3])
more = len(sys.argv) > 4
apm = rtc.AudioProcessingModule(echo_cancellation=True, noise_suppression=more, high_pass_filter=more, auto_gain_control=more)
N = 480
out = np.zeros_like(mic)


def frame(x):
    return rtc.AudioFrame((np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes(), 48000, 1, N)


for i in range(0, len(mic) - N + 1, N):
    apm.process_reverse_stream(frame(played[i : i + N]))
    f = frame(mic[i : i + N])
    apm.set_stream_delay_ms(40)
    apm.process_stream(f)
    out[i : i + N] = np.frombuffer(f.data, dtype=np.int16).astype(np.float32) / 32768
out.tofile(sys.argv[3])
