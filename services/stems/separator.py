"""Song Studio's separation model: BS-RoFormer-SW, six sources, shared by the GPU at Modal (app.py) and the
private test on a developer's computer (local_server.py).

Since 20 December 2026 (Bryan: "I'm willing to tolerate the risk on the unclear licensing"). Before it, Demucs
htdemucs_6s. The weights are a community checkpoint, "BS-Rofo-SW-Fixed" (first shared by jarredou, whose Hugging
Face account is gone; the copy below is enerjazzer's, pinned to one revision and checked by its hash). No licence
is stated anywhere in its chain: see docs/features/song-studio.md (Six parts). The model code in roformer/ is
MIT. Going back to Demucs: services/stems/README.md.

The zip holds seven files. The four every app knows, which together are the whole song: `vocals`, `drums`,
`bass` and `other` (everything else: the model's guitar, piano and other summed). And the three finer parts
of `other`, which a newer app shows on its own: `guitar`, `piano` and `rest` (the model's "other"). An app from
before reads only the four it knows.

Only the standard library is imported here at the top (test_ticket.py reads FILES and stem_files with no torch);
torch and the model load inside the functions that use them.
"""

import hashlib
import os
import urllib.request

MODEL = "bs-roformer-sw"
RATE = 44100
# The model's sources, in its order (BS-Rofo-SW-Fixed.yaml, training.instruments).
SOURCES = ("bass", "drums", "other", "vocals", "guitar", "piano")
CHECKPOINT = {
    "url": "https://huggingface.co/enerjazzer/BS-ROFO-SW-Fixed/resolve/"
    "a443a2985534b3bc815ef54a5d446c6a0390f974/BS-Rofo-SW-Fixed.ckpt",
    "file": "BS-Rofo-SW-Fixed.ckpt",
    "bytes": 699_412_152,
    "sha256": "24e7d35ee9c64415673d3fd33e06a67cac2c103c5df6267ba1576459c775916e",
}
# BS-Rofo-SW-Fixed.yaml's `model` section (dropout and the training-only loss settings left at their defaults).
CONFIG = dict(
    dim=256,
    depth=12,
    stereo=True,
    num_stems=6,
    time_transformer_depth=1,
    freq_transformer_depth=1,
    linear_transformer_depth=0,
    freqs_per_bands=(2,) * 24 + (4,) * 12 + (12,) * 8 + (24,) * 8 + (48,) * 8 + (128, 129),
    dim_head=64,
    heads=8,
    flash_attn=True,
    dim_freqs_in=1025,
    stft_n_fft=2048,
    stft_hop_length=512,
    stft_win_length=2048,
    stft_normalized=False,
    mask_estimator_depth=2,
    mlp_expansion_factor=4,
)
# The yaml's audio.chunk_size (13.35 s) and inference.num_overlap: every moment of the song is heard twice.
CHUNK = 588_800
OVERLAP = 2

# Each file in the zip and the model's sources summed into it. The first four are the parts every app knows
# (together the whole song); `guitar`, `piano` and `rest` are the three pieces of `other`.
FILES = {
    "vocals": ("vocals",),
    "drums": ("drums",),
    "bass": ("bass",),
    "other": ("guitar", "piano", "other"),
    "guitar": ("guitar",),
    "piano": ("piano",),
    "rest": ("other",),
}
STEMS = tuple(FILES)


def stem_files(sources):
    """The files to write from a model with these sources: {file: [indexes of the sources summed into it]}.
    A file whose sources the model lacks is left out, so a four-source model gives the old four."""
    index = {name: i for i, name in enumerate(sources)}
    # A four-source model's "other" is the whole rest of the song already: no finer parts from it.
    if "guitar" not in index:
        return {name: [index[name]] for name in ("vocals", "drums", "bass", "other") if name in index}
    return {name: [index[part] for part in parts] for name, parts in FILES.items()
            if all(part in index for part in parts)}


def fetch_checkpoint(folder: str) -> str:
    """The weights in `folder`, downloaded once and checked against the pinned hash. Their path."""
    path = os.path.join(folder, CHECKPOINT["file"])
    if not os.path.exists(path):
        os.makedirs(folder, exist_ok=True)
        part = path + ".part"
        urllib.request.urlretrieve(CHECKPOINT["url"], part)
        os.replace(part, path)
    digest = hashlib.sha256()
    with open(path, "rb") as file:
        for block in iter(lambda: file.read(1 << 20), b""):
            digest.update(block)
    if digest.hexdigest() != CHECKPOINT["sha256"]:
        os.remove(path)
        raise RuntimeError(f"{CHECKPOINT['file']} isn't the pinned checkpoint (hash differs): removed")
    return path


def load_model(path: str, device: str):
    """The model with its weights, ready to separate on `device` ("cuda", "mps" or "cpu")."""
    import torch
    from roformer import BSRoformer

    model = BSRoformer(**CONFIG)
    state = torch.load(path, map_location="cpu", weights_only=True)
    if "state_dict" in state:  # a Lightning checkpoint; this one is the bare weights
        state = state["state_dict"]
    model.load_state_dict(state)
    return model.to(device).eval()


def separate(model, wave, device: str, batch: int = 1):
    """`wave` is the song as stereo float32 at RATE, a (2, samples) tensor. Returns (len(SOURCES), 2, samples)
    on the CPU.

    The song is cut into CHUNK-long pieces that overlap OVERLAP times, each piece separated on its own, and the
    pieces faded into each other (MSST's demix). The ends are reflected first, so the first and last notes
    are heard in the middle of a piece like every other."""
    import torch
    import torch.nn.functional as F

    step = CHUNK // OVERLAP
    border = CHUNK - step
    fade = CHUNK // 10
    length = wave.shape[-1]
    padded = F.pad(wave[None], (border, border), mode="reflect")[0] if length > border else \
        F.pad(wave, (border, border))
    total = padded.shape[-1]
    window = torch.ones(CHUNK)
    window[:fade] = torch.linspace(0, 1, fade)
    window[-fade:] = torch.linspace(1, 0, fade)

    out = torch.zeros(len(SOURCES), 2, total)
    weight = torch.zeros(total)
    starts = list(range(0, total, step))
    cuda = device.startswith("cuda")
    with torch.inference_mode():
        for first in range(0, len(starts), batch):
            group = starts[first:first + batch]
            pieces = []
            for start in group:
                piece = padded[:, start:start + CHUNK]
                if piece.shape[-1] < CHUNK:
                    short = CHUNK - piece.shape[-1]
                    piece = F.pad(piece[None], (0, short), mode="reflect")[0] if piece.shape[-1] > short else \
                        F.pad(piece, (0, short))
                pieces.append(piece)
            x = torch.stack(pieces).to(device)
            with torch.autocast("cuda", dtype=torch.float16, enabled=cuda):
                y = model(x)
            y = y.float().cpu()
            for k, start in enumerate(group):
                n = min(CHUNK, total - start)
                w = window.clone()
                if start == 0:
                    w[:fade] = 1
                if start + step >= total:
                    w[-fade:] = 1
                out[..., start:start + n] += y[k, ..., :n] * w[:n]
                weight[start:start + n] += w[:n]
    out /= weight.clamp(min=1e-8)
    return out[..., border:border + length]


def stem_waves(out):
    """{file: stereo wave} from separate()'s output: each file its sources summed, at the same gain as the
    parts, so vocals + drums + bass + other is still the whole song."""
    waves = {}
    for name, parts in stem_files(list(SOURCES)).items():
        wave = out[parts[0]].clone()
        for part in parts[1:]:
            wave += out[part]
        waves[name] = wave
    return waves
