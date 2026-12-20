"""Other note models and Beat This! on the bench's clips, outside the app (Python, in their own uv envs).

    python -I run_models.py <system> <jobs.json> <out dir> [device]

<system>: guitar-gaps (xavriley/midi-transcription-models, the hf_midi_transcription guitar checkpoint),
dettato (pip `dettato`, pitched part only: the audio goes in at 16 kHz so its drum model is skipped),
beat-this-final0 / beat-this-small0 (Beat This!, dbn=False), muscriptor-small|medium|large (pip `muscriptor`,
GATED weights: needs `hf auth login` after accepting the conditions; see muscriptor.md; private measurement only).
<jobs.json>: [[id, wav path], ...].
Writes <out dir>/<id>.json: {"notes": [{midi,time,duration,velocity}], ...} or {"beats", "downbeats"},
with the seconds the model took ("secs") and the audio's length ("audio_secs"). Skips clips already done.
Env paths: see bench.ts (MODELS) and the report's "How to rerun".
"""
import json, os, sys, time

system, jobs_file, out = sys.argv[1], sys.argv[2], sys.argv[3]
device = sys.argv[4] if len(sys.argv) > 4 else "cpu"
jobs = json.load(open(jobs_file))
os.makedirs(out, exist_ok=True)
todo = [(k, p) for k, p in jobs if not os.path.exists(os.path.join(out, k + ".json"))]
if not todo:
    sys.exit(0)

import soundfile as sf

if system == "guitar-gaps":
    import librosa
    from piano_transcription_inference import PianoTranscription, sample_rate
    ckpt = os.path.expanduser("~/.cache/practice-lab-note-models/dl/hfmt/guitar-gaps.pth")
    tr = PianoTranscription("Regress_onset_offset_frame_velocity_CRNN", device=device, checkpoint_path=ckpt,
                            segment_samples=10 * sample_rate, batch_size=8)

    def run(path):
        audio, _ = librosa.load(path, sr=sample_rate, mono=True)
        est = tr.transcribe(audio, None)
        return {"notes": sorted(({"midi": int(e["midi_note"]), "time": float(e["onset_time"]),
                                  "duration": float(e["offset_time"] - e["onset_time"]),
                                  "velocity": int(e["velocity"]) / 127} for e in est["est_note_events"]),
                                key=lambda n: (n["time"], n["midi"]))}
elif system == "dettato":
    from dettato import audio as A
    from dettato.pipeline import Dettato
    model = Dettato.from_pretrained(device)

    def run(path):
        x = A.load(path).at(16000)
        res = model.transcribe(x, 16000)
        notes = []
        for t in res.tracks:
            if t.is_drum:
                continue
            for on, off, pitch, vel in t.notes:
                notes.append({"midi": int(pitch), "time": float(on), "duration": float(off - on),
                              "velocity": float(vel) / 127, "program": int(t.program)})
        notes.sort(key=lambda n: (n["time"], n["midi"]))
        return {"notes": notes, "tracks": [[t.name, len(t.notes)] for t in res.tracks], "info": res.info}
elif system == "yourmt3":
    # The YourMT3+ Space code and checkpoint the earlier investigation downloaded (YPTF.MoE+Multi, noPS).
    SP = os.path.expanduser("~/.cache/practice-lab-note-models/dl/ymt3-space")
    os.chdir(SP); sys.path.insert(0, SP + "/amt/src"); sys.path.insert(0, SP)
    import torch, torchaudio
    from model_helper import load_model_checkpoint
    from utils.audio import slice_padded_array
    from utils.note2event import mix_notes
    from utils.event2note import merge_zipped_note_events_and_ties_to_notes
    ck = "mc13_256_g4_all_v7_mt3f_sqr_rms_moe_wf4_n8k2_silu_rope_rp_b36_nops@last.ckpt"
    model = load_model_checkpoint(args=[ck, '-p', '2024', '-tk', 'mc13_full_plus_256', '-dec', 'multi-t5', '-nl', '26',
                                        '-enc', 'perceiver-tf', '-sqr', '1', '-ff', 'moe', '-wf', '4', '-nmoe', '8', '-kmoe', '2',
                                        '-act', 'silu', '-epe', 'rope', '-rp', '1', '-ac', 'spec', '-hop', '300', '-atc', '1',
                                        '-pr', '32'], device=device)

    def run(path):
        audio, sr = sf.read(path, dtype="float32", always_2d=True)
        audio = torch.from_numpy(audio.mean(1))[None]
        audio = torchaudio.functional.resample(audio, sr, model.audio_cfg['sample_rate'])
        segs = slice_padded_array(audio, model.audio_cfg['input_frames'], model.audio_cfg['input_frames'])
        segs = torch.from_numpy(segs.astype('float32')).to(device).unsqueeze(1)
        with torch.no_grad():
            pred, _ = model.inference_file(bsz=8, audio_segments=segs)
        starts = [model.audio_cfg['input_frames'] * i / model.audio_cfg['sample_rate'] for i in range(segs.shape[0])]
        chans = []
        for ch in range(model.task_manager.num_decoding_channels):
            z, _, _ = model.task_manager.detokenize_list_batches([a[:, ch, :] for a in pred], starts, return_events=True)
            chans.append(merge_zipped_note_events_and_ties_to_notes(z)[0])
        notes = [{"midi": int(n.pitch), "time": float(n.onset), "duration": float(n.offset - n.onset),
                  "velocity": int(n.velocity) / 127, "program": int(n.program)} for n in mix_notes(chans) if not n.is_drum]
        return {"notes": sorted(notes, key=lambda n: (n["time"], n["midi"]))}
elif system.startswith("beat-this-"):
    from beat_this.inference import File2Beats
    f2b = File2Beats(checkpoint_path=system[len("beat-this-"):], device=device, dbn=False)

    def run(path):
        beats, down = f2b(path)
        return {"beats": [float(b) for b in beats], "downbeats": [float(d) for d in down]}
elif system.startswith("muscriptor-"):
    # Official load only: TranscriptionModel.load_model("small") -> hf_hub_download("MuScriptor/muscriptor-small").
    # Its beats are Beat This! final0 (dbn=False) from the repo's own asset, not a separate beat model.
    import io
    from muscriptor.events import NoteEndEvent, NoteStartEvent
    from muscriptor.transcription_model import TranscriptionModel
    from muscriptor.utils.midi import ExportOptions
    from muscriptor.utils.beats import BeatDetectionError, BEAT_CHECKPOINT_URL
    from muscriptor.utils.download import download_if_necessary
    import numpy as np
    model = TranscriptionModel.load_model(system[len("muscriptor-"):], device=device if device != "cpu" else "cpu")

    def run(path, key=None):
        events = list(model.transcribe(path))
        starts = {e.index: e for e in events if isinstance(e, NoteStartEvent)}
        notes = []
        for e in events:
            if isinstance(e, NoteEndEvent):
                s0 = starts[e.start_event_index]
                notes.append({"midi": int(s0.pitch), "time": float(s0.start_time),
                              "duration": float(e.end_time - s0.start_time), "velocity": 0.8,  # the model gives none
                              "instrument": s0.instrument})
        notes.sort(key=lambda n: (n["time"], n["midi"]))
        r = {"notes": notes}
        grid = None
        try:
            grid = model.detect_beat_grid_for(path, "true")
        except BeatDetectionError as e:
            r["grid_error"] = str(e)
        if grid is not None:
            from beat_this.inference import Audio2Beats
            wav = model._load_wav(path, None)
            raw_b, raw_d = Audio2Beats(checkpoint_path=str(download_if_necessary(BEAT_CHECKPOINT_URL)),
                                       device="cpu", dbn=False)(wav.mean(dim=0).numpy(), 16000)
            onsets = [e.start_time for e in events if isinstance(e, NoteStartEvent)]
            g = grid.with_onset_delay(onsets)
            r.update(beats=[float(b) for b in raw_b], downbeats=[float(d) for d in raw_d],
                     regular_beats=[float(b) for b in g.beats], meter=g.beats_per_bar,
                     tempo={"bpm": g.bpm, "steady": g.steady, "first_downbeat": g.first_downbeat,
                            "onset_delay": g.onset_delay, "beat_subdivision": g.beat_subdivision})
        if key:
            for suffix, opts in (("raw", ExportOptions()), ("quantized", ExportOptions(quantize=True))):
                data = model.events_to_midi_bytes(iter(events), beat_grid=g if grid is not None else None, export=opts)
                open(os.path.join(out, f"{key}.{suffix}.mid"), "wb").write(data)
        return r
else:
    sys.exit(f"unknown system {system}")

for key, path in todo:
    t0 = time.time()
    try:
        r = run(path, key) if system.startswith("muscriptor-") else run(path)
    except Exception as e:  # noqa: BLE001
        print(f"FAILED {key}: {e!r}", flush=True)
        continue
    r.update(secs=time.time() - t0, audio_secs=sf.info(path).duration, device=device)
    json.dump(r, open(os.path.join(out, key + ".json"), "w"))
    print(key, len(r.get("notes", r.get("beats", []))), f"{r['secs']:.1f}s", flush=True)
