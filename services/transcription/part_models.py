"""Which model writes each part of a separated song: on this computer (local_server.py --trial) and in the service (app.py),
where it is built and not switched on (31 December 2026).

Bryan, 30 December 2026: Auto uses one model for each part, chosen by ear beside our benchmarks, and Song Studio's settings
let a musician choose another. AUTO below is that choice: a new one changes one line of it. The numbers are in
tests/bench/specialists/README.md. The models themselves are in model_workers.py; MuScriptor is notes.py, unchanged.

How the parts are joined (the same README, Joining): every note is kept, and Dettato's notes in the leftover sound that
it calls a keyboard or a guitar go back to those parts, because the splitter often leaves an electric piano or an organ
there. A chosen model that fails is replaced by Auto's, and one of Auto's by MuScriptor; the answer's `fellBack` says so.
"""

from __future__ import annotations

import hashlib
import io
import itertools
import time

# The channels the app sends for a separated song, in this order (apps/web/src/sandbox/transcription/local-parts.ts).
STEMS = ("bass", "vocals", "guitar", "piano", "rest", "drums")
SHORTEST = 0.03
MUSCRIPTOR = "muscriptor"
WHOLE = "muscriptor-song"

# One switch for a whole model: False, and a deploy of the service, and Tsumugi writes and checks nothing (WITHOUT_TSUMUGI, below).
TSUMUGI_USED = True
AUTO = {  # Bryan's choice by ear on the Hozier song, 30 December 2026, the voice and the drums by our tests; F1 on the bench's real songs
    "keys": "tsumugi",  # 0.53, Dettato 0.55
    "guitar": "dettato",  # 0.50, Tsumugi 0.52
    "lead": "tsumugi",  # 0.59, Dettato 0.60; with it, Dettato's keyboard notes in the leftover sound aren't used
    "bass": "tsumugi",  # 0.83, MuScriptor 0.78
    "voice": WHOLE,  # 0.69, Dettato 0.54, which writes it when MuScriptor hears no singer, as on the Hozier song (SILENT)
    # Tsumugi 0.79, MuScriptor 0.76, but the written page is exactly right 60 % of the time with MuScriptor's drums, 44 % with
    # Tsumugi's (bar lines 99 %, 73 %). To go back to Tsumugi's: "tsumugi" here, first in CHOICES too, and deploy the service.
    "drums": MUSCRIPTOR,
}
SILENT = {"voice": "dettato"}  # who writes a part that Auto's model left empty
# Auto's part is checked by a second model (31 December 2026, Bryan's yes): `checked` below. {} turns it off.
CHECKS = {"guitar": "tsumugi"}
AGREES = 0.05  # seconds between two models' starts of one note
LEAST = 0.5  # of a part's notes must stand, or the two heard different things and all of them stay (75 % and more on the bench)
NAMES = {"dettato": "Dettato", MUSCRIPTOR: "MuScriptor", WHOLE: "MuScriptor, whole song", "transkun": "Transkun",
         "tsumugi": "Tsumugi", "guitar-fl": "Guitar-FL", "adtof": "ADTOF"}
# What each is good at, as Song Studio's settings say it. The first is Auto's.
CHOICES = {
    "keys": [("tsumugi", "Close to Dettato in our tests"), ("dettato", "Good at every kind of keyboard"),
             ("transkun", "Made for the piano: best when the piano is clear"),
             (MUSCRIPTOR, "Fewer notes; misses many in real songs")],
    "guitar": [("dettato", "Good at every kind of guitar"),
               ("guitar-fl", "Made for the guitar: best for one clean guitar"),
               ("tsumugi", "Close to Dettato in our tests"), (MUSCRIPTOR, "Fewer notes")],
    "lead": [("tsumugi", "Close to Dettato in our tests"), ("dettato", "Best for winds, strings and synths"),
             (MUSCRIPTOR, "Fewer notes; misses many in real songs")],
    "bass": [("tsumugi", "The most exact in our tests"), (MUSCRIPTOR, "Steady, a little less exact")],
    "voice": [(WHOLE, "Best for a singer in a band"), ("dettato", "Best for a singer alone"),
              (MUSCRIPTOR, "Hears the band without its bass and drums"), ("tsumugi", "Made for the voice")],
    "drums": [(MUSCRIPTOR, "Steady on most kits"), ("tsumugi", "Good on full songs; can shift the bar lines"),
              ("adtof", "Made for the drums: best on real kits")],
}

# Who writes Tsumugi's parts without it. Dettato's take a machine each: dearer, so raise NOTES_PARTS_COST first (docs/rollback.md, no-tsumugi).
WITHOUT_TSUMUGI = {"keys": "dettato", "lead": "dettato", "bass": MUSCRIPTOR}
if not TSUMUGI_USED:
    AUTO |= WITHOUT_TSUMUGI
    CHECKS = {}
    CHOICES = {part: [(m, about) for m, about in options if m != "tsumugi"] for part, options in CHOICES.items()}

# How well each did on the bench's real songs, whose notes are known (tests/bench/specialists/README.md: note F1).
MEASURED = {"keys": {"dettato": 0.55, "transkun": 0.53, "tsumugi": 0.53, MUSCRIPTOR: 0.17},
            "guitar": {"tsumugi": 0.52, "dettato": 0.50, MUSCRIPTOR: 0.44, "guitar-fl": 0.40},
            "lead": {"dettato": 0.60, "tsumugi": 0.59, MUSCRIPTOR: 0.16},
            "bass": {"tsumugi": 0.83, MUSCRIPTOR: 0.78},
            "voice": {WHOLE: 0.69, MUSCRIPTOR: 0.56, "dettato": 0.54, "tsumugi": 0.35},
            "drums": {"tsumugi": 0.79, MUSCRIPTOR: 0.76, "adtof": 0.76}}

GROUPS = {"bass": ("electric_bass", "acoustic_bass", "contrabass"),
          "guitar": ("acoustic_guitar", "clean_electric_guitar", "distorted_electric_guitar"),
          "keys": ("acoustic_piano", "electric_piano", "organ"), "voice": ("voice",), "drums": ("drums",)}
BASS_TOP = 67  # as notes.py: a bass part's notes above G4 are false

# Dettato's names for the app's instruments, where a part has several named (a flute and a violin, a piano and an organ).
SAME = {"flute": "flutes", "alto sax": "soprano_and_alto_sax", "soprano sax": "soprano_and_alto_sax",
        "piano": "acoustic_piano", "electric guitar": "clean_electric_guitar", "vibraphone": "chromatic_percussion",
        "celesta": "chromatic_percussion", "harp": "orchestral_harp"}


def choices() -> list:
    """What Song Studio's settings offer: each part, Auto's model first."""
    return [{"part": part, "options": [{"id": m, "name": NAMES[m], "about": about} for m, about in options]}
            for part, options in CHOICES.items()]


def parse_choice(text: str) -> dict:
    """`keys:transkun,bass:tsumugi`: the parts not left on Auto. ValueError for a part or a model not offered."""
    chosen = {}
    for one in filter(None, text.split(",")):
        part, _, model = one.partition(":")
        if model not in [m for m, _ in CHOICES.get(part, [])]:
            raise ValueError(f"no model {one} here")
        chosen[part] = model
    return chosen


def part_of(group: str) -> str:
    """The part one of the app's instruments (MuScriptor's group names) belongs to."""
    return next((part for part, groups in GROUPS.items() if group in groups), "lead")


def named_part(name: str) -> str:
    """The part a note belongs to by the name Dettato gives its instrument (tests/bench/specialists/join.py)."""
    n = name.lower()
    if "bass" in n and "bassoon" not in n:
        return "bass"
    if any(w in n for w in ("guitar", "banjo", "ukulele")):
        return "guitar"
    if any(w in n for w in ("piano", "organ", "harpsichord", "clavinet", "keyboard")):
        return "keys"
    if any(w in n for w in ("voice", "vocal", "choir")):
        return "voice"
    return "lead"


def group_for(name, groups: list) -> str:
    """The named instrument a note is written on: the one the model heard when it was named, else the part's first."""
    n = (name or "").lower()
    group = SAME.get(n, n.replace(" ", "_"))
    return group if group in groups else groups[0]


def parts_of(instruments: list) -> dict:
    """{part: its instruments}, as named in Song Studio."""
    by = {}
    for group in instruments:
        by.setdefault(part_of(group), []).append(group)
    return by


def stems_of(part: str, by: dict) -> list:
    """The separated sound a part is in. With nobody singing, whatever fell into the voice part goes with the leftover."""
    return {"bass": ["bass"], "guitar": ["guitar"], "keys": ["piano"], "voice": ["vocals"], "drums": ["drums"],
            "lead": ["rest"] if "voice" in by else ["vocals", "rest"]}[part]


def muscriptor_takes(by: dict, models: dict) -> list:
    """What notes.py hears (the bass, everything else but the drums, the drums): only what MuScriptor writes, which with
    MuScriptor for every part is the live service's way. An empty list is heard for the beat alone."""
    writes = lambda part: models.get(part) == MUSCRIPTOR
    others = [g for part, groups in by.items() if part not in ("bass", "drums") for g in groups]
    return [by.get("bass", []) if writes("bass") else [],
            others if any(writes(p) for p in by if p not in ("bass", "drums")) else [],
            by.get("drums", []) if writes("drums") else []]


def join(base: dict, models: dict, heard: dict, by: dict) -> dict:
    """MuScriptor's answer (notes.py) with the other models' parts in place of its own. `heard`: {part: notes}, and "left":
    Dettato's notes in the leftover sound, filed by the instrument it names."""
    notes = [n for n in base["notes"] if models.get(part_of(n["instrument"])) == MUSCRIPTOR]
    for file, found in heard.items():
        for n in found if file != "drums" else []:
            part = file
            if file == "left":
                part = named_part(n["instrument"])
                part = part if part in ("guitar", "keys") and part in by else "lead"
                # The tune is Dettato's here only when it writes the tune; a part MuScriptor writes has its own notes.
                if part not in by or models[part] == MUSCRIPTOR or (part == "lead" and models[part] != "dettato"):
                    continue
            if n["duration"] < SHORTEST or (part == "bass" and n["midi"] > BASS_TOP):
                continue
            notes.append({"midi": n["midi"], "time": n["time"], "duration": n["duration"],
                          "instrument": group_for(n["instrument"], by[part])})
    notes.sort(key=lambda n: (n["time"], n["midi"]))
    # The piano part and what is left can both hold a key: struck again, its earlier note ends there.
    ringing = {}
    for i, n in enumerate(notes):
        key = (n["instrument"], n["midi"])
        if key in ringing:
            before = notes[ringing[key]]
            if before["time"] + before["duration"] > n["time"] > before["time"]:
                notes[ringing[key]] = {**before, "duration": round(n["time"] - before["time"], 4)}
        ringing[key] = i
    return {**base, "engine": "+".join(sorted(set(models.values()))), "notes": notes,
            "drums": heard["drums"] if "drums" in heard else base["drums"] if models.get("drums") == MUSCRIPTOR else []}


def checked(notes: list, *others: list) -> list:
    """A part's notes that another model wrote too: the same pitch, starting within AGREES. `others`: [(midi, start)] from each.
    On 11 band recordings with a singer, other passages than it was found on: 33 wrong notes on the page for every 100 true ones,
    not 42, and 1.6 true ones lost (tests/bench/specialists/README.md, A second model for the guitar)."""
    starts = {}
    for midi, start in itertools.chain(*others):
        starts.setdefault(midi, []).append(start)
    return [n for n in notes if any(abs(start - n["time"]) < AGREES for start in starts.get(n["midi"], ()))]


def same(a: list, b: list) -> bool:
    """Two writings nobody can tell apart: the same notes (or drum hits), each within 10 ms. MuScriptor's come a few
    milliseconds earlier or later with what else it writes."""
    what = lambda n: (n.get("midi"), n.get("instrument"), n.get("drum"))
    return len(a) == len(b) and all(
        what(x) == what(y) and abs(x["time"] - y["time"]) <= 0.01 and abs(x.get("duration", 0) - y.get("duration", 0)) <= 0.02
        for x, y in zip(a, b))


def agree(a: list, b: list) -> float:
    """How far two writings of a part say the same, 0 to 1: note F1 (right pitch, start within 50 ms), or for drums the
    mean of each drum's. Two with nothing in them agree on nothing."""
    def times(notes):
        by = {}
        for n in notes:
            by.setdefault(n.get("drum") or n["midi"], []).append(n["time"])
        return {k: sorted(v) for k, v in by.items()}

    def hits(x, y):
        i = j = n = 0
        while i < len(x) and j < len(y):
            if abs(x[i] - y[j]) <= 0.05:
                i, j, n = i + 1, j + 1, n + 1
            elif x[i] < y[j]:
                i += 1
            else:
                j += 1
        return n

    if not a or not b:
        return 0.0
    x, y = times(a), times(b)
    if "drum" in a[0]:
        kinds = set(x) | set(y)
        return sum(2 * hits(x.get(k, []), y.get(k, [])) / (len(x.get(k, [])) + len(y.get(k, []))) for k in kinds) / len(kinds)
    return 2 * sum(hits(x[k], y[k]) for k in x if k in y) / (len(a) + len(b))


def best(every: dict, count: int = 10) -> list:
    """The versions worth hearing: the likeliest first, then those that change one part of it, the likeliest first, then
    the likeliest of the rest. How likely a part is right: a third what its model measured on songs with known notes, two
    thirds how far the other models agree with it here; one with nothing in it is left out when another has notes.
    Tested on 47 bench songs (the bench's README, Picking ten); comparing the notes with the sound itself didn't help."""
    parts, writings, versions = every["parts"], every["writings"], every["versions"]
    of = {part: {} for part in parts}  # {part: {model: its writings}}
    for key, which in versions.items():
        for part, model, i in zip(parts, key.split("|"), which):
            of[part].setdefault(model, set()).add(i)
    known = {}

    def likely(part, model, i):
        if (part, model, i) not in known:
            others = [sum(agree(writings[part][i], writings[part][j]) for j in ws) / len(ws)
                      for m, ws in of[part].items() if m != model]
            known[part, model, i] = (MEASURED[part][model] + 2 * (sum(others) / len(others) if others else 0)) / 3
        return known[part, model, i]

    score = {key: sum(likely(*one) for one in zip(parts, key.split("|"), which)) for key, which in versions.items()
             if not any(not writings[part][i] and any(writings[part]) for part, i in zip(parts, which))}
    sounds = {}  # of versions that sound the same, the likeliest
    for key in sorted(score, key=score.get, reverse=True):
        sounds.setdefault(tuple(versions[key]), key)
    score = {key: score[key] for key in sounds.values()}
    if not score:
        return []
    top = max(score, key=score.get)
    changed = lambda key: sum(a != b for a, b in zip(key.split("|"), top.split("|")))
    return sorted(score, key=lambda key: (min(changed(key), 2), -score[key]))[:count]


class Song:
    """A separated song on its way to notes: each model's answer is kept while it is the one open, so choosing another
    model for one part runs only that model. `run(model, part, samples, rate)` is model_workers.Workers.run."""

    kept: dict = {}  # {the song: {what was asked: its answer}}, the last two songs

    def __init__(self, notes, model, size: str, run, data, rate: int, instruments: list, keep: bool = True, names: bool = True):
        self.notes, self.model, self.size, self.run = notes, model, size, run
        self.data, self.rate, self.instruments = data, rate, instruments
        self.by = parts_of(instruments)
        self.names = names  # Dettato says which instrument plays; without that its notes in the leftover sound can't be filed
        self.all_takes = False
        self.began = None  # when `meanwhile` did, so the answer's `secs` has that work too
        self.on_voice = lambda: None  # called once MuScriptor has heard a singer in the whole song
        self.whole = []  # (pitch, start) of the other instruments in MuScriptor's hearing of the whole song, for `check`
        self.answers = {}
        if not keep:  # the service keeps nothing of a song once it is answered
            return
        key = hashlib.sha1(data.tobytes()).hexdigest()
        answers = Song.kept.pop(key, {})
        Song.kept[key] = answers
        while len(Song.kept) > 2:
            Song.kept.pop(next(iter(Song.kept)))
        self.answers = answers

    def once(self, key, work):
        if key not in self.answers:
            t0 = time.time()
            self.answers[key] = work()
            print(f"{key[0]} on {key[1]}: {time.time() - t0:.1f}s", flush=True)
        return self.answers[key]

    def sound(self, stems: list):
        return sum(self.data[:, STEMS.index(s)] for s in stems)

    def hear(self, model: str, part: str):
        """One model on one part's own sound (for "left", Dettato on the leftover)."""
        stems = stems_of("lead" if part == "left" else part, self.by)
        return self.once((model, part, tuple(stems)), lambda: self.run(model, part, self.sound(stems), self.rate))

    def muscriptor(self, takes: list) -> dict:
        import numpy as np
        import soundfile as sf

        if self.all_takes:
            takes = muscriptor_takes(self.by, dict.fromkeys(self.by, MUSCRIPTOR))

        def work():
            three = [self.sound(["bass"]), self.sound(["vocals", "guitar", "piano", "rest"]), self.sound(["drums"])]
            wav = io.BytesIO()
            sf.write(wav, np.stack(three, axis=1), self.rate, subtype="FLOAT", format="WAV")
            return self.notes.transcribe(self.model, wav.getvalue(), self.instruments, self.size, takes=takes)

        return self.once(("MuScriptor", "|".join(",".join(t) or "-" for t in takes), *self.instruments), work)

    def whole_song_voice(self, delay: float) -> list:
        """The voice as MuScriptor writes it from the whole song, told of every instrument in it."""
        import numpy as np
        from muscriptor.events import NoteEndEvent, NoteStartEvent

        def work():
            def heard(e):
                if getattr(e, "instrument", None) == "voice" and not told:
                    told.append(self.on_voice())

            mono = np.ascontiguousarray(self.sound(list(STEMS)), dtype="float32")
            starts, sung, told, played = {}, [], [], []
            for e in self.notes.hear(self.model, mono, self.rate, self.instruments, heard):
                if isinstance(e, NoteStartEvent):
                    starts[e.index] = e
                    if e.instrument != "drums":
                        played.append((int(e.pitch), e.start_time))
                elif isinstance(e, NoteEndEvent) and starts[e.start_event_index].instrument == "voice":
                    s = starts[e.start_event_index]
                    sung.append((int(s.pitch), s.start_time, e.end_time))
            return sung, played

        sung, played = self.once((WHOLE, "voice", *self.instruments), work)
        self.whole = [(midi, max(0.0, start - delay)) for midi, start in played]
        return [{"midi": midi, "time": round(max(0.0, start - delay), 4), "duration": round(max(0.0, end - start), 4),
                 "instrument": "voice"} for midi, start, end in sung]

    def checks(self) -> dict:
        """{part: the model that checks it}: Auto's parts in a song with a singer named, where MuScriptor's hearing of the whole song
        is there as well. Without one the check isn't measured well enough (the bench's README), so those songs are as before."""
        if AUTO["voice"] != WHOLE or "voice" not in self.by:
            return {}
        return {part: model for part, model in CHECKS.items() if part in self.by and model != AUTO[part]}

    def check(self, part: str, found: list) -> list:
        """Auto's notes of a part without those nobody else heard; all of them when the check can't be made."""
        model, why = self.checks()[part], ""
        try:
            second = self.hear(model, part)
            stand = checked(found, [(n["midi"], n["time"]) for n in second], self.whole)
            if not second or not self.whole:
                why = f"{NAMES[model] if not second else 'the whole song'} has no notes"
            elif len(stand) < LEAST * len(found):
                why = f"only {len(stand)} would stand"
        except Exception as e:  # noqa: BLE001
            why = repr(e)
        print(f"{part}: all {len(found)} notes stay, not checked: {why}" if why else
              f"{part}: {len(stand)} of {len(found)} notes stand, checked by {NAMES[model]} and the whole song", flush=True)
        return found if why else stand

    def others(self) -> list:
        """[(model, part, its sound)] that Auto asks of the models beside MuScriptor, with the one that writes a voice MuScriptor
        may not hear: what the service (app.py) starts at once, each on a machine of its own."""
        asked = {part: AUTO[part] for part in self.by if AUTO[part] not in (MUSCRIPTOR, WHOLE)}
        if AUTO["voice"] == WHOLE and "voice" in self.by:
            asked["voice"] = SILENT["voice"]
        return [(model, part, self.sound(stems_of(part, self.by))) for part, model in [*asked.items(), *self.checks().items()]]

    def meanwhile(self) -> None:
        """What MuScriptor writes for Auto whatever the others answer, so it works while they do; `write` then has it. What fails
        here is tried again there, where its fallback is."""
        self.began = time.time()
        try:
            if "voice" in self.by and AUTO["voice"] == WHOLE:
                self.whole_song_voice(0)
            self.muscriptor(muscriptor_takes(self.by, {part: AUTO[part] for part in self.by}))
        except Exception as e:  # noqa: BLE001
            print(f"MuScriptor failed at first: {e!r}", flush=True)

    def write(self, chosen: dict | None = None) -> dict:
        """The song with Auto's model for each part, or the one chosen."""
        t0 = self.began or time.time()
        models = {part: (chosen or {}).get(part, AUTO[part]) for part in self.by}
        heard, fell = {}, []

        def fall(part, why):
            print(f"{models[part]} failed on {part}: {why!r}", flush=True)
            fell.append({"part": part, "wanted": NAMES[models[part]]})
            models[part] = AUTO[part] if models[part] != AUTO[part] else MUSCRIPTOR

        def others():
            for part in models:
                # Again after a failure: Auto's own model for the part may be one of these too.
                while part not in heard and models[part] not in (MUSCRIPTOR, WHOLE, "dettato"):
                    try:
                        heard[part] = self.hear(models[part], part)
                    except Exception as e:  # noqa: BLE001
                        fall(part, e)

        others()
        # The leftover sound holds the tune, and often a keyboard. Not when another model writes the tune: it would
        # have written that keyboard's notes as the tune already.
        ours = [p for p, m in models.items() if m == "dettato"]
        pitched = [models[p] for p in ("guitar", "keys", "lead") if p in models]
        left = self.names and any(m != MUSCRIPTOR for m in pitched) and models.get("lead") in (None, "dettato", MUSCRIPTOR)
        try:
            found = {p: self.hear("dettato", p) for p in ours if p != "lead"}
            if left:
                found["left"] = self.hear("dettato", "left")
            elif "lead" in ours:  # nothing in the leftover sound has a name, so all of it is the tune
                found["lead"] = self.hear("dettato", "lead")
            heard |= found
        except Exception as e:  # noqa: BLE001
            for part in ours:
                fall(part, e)
            others()  # Auto's model for a part Dettato was chosen for
        base = self.muscriptor(muscriptor_takes(self.by, models))
        if models.get("voice") == WHOLE:
            try:
                heard["voice"] = self.whole_song_voice(base["onsetDelay"])
            except Exception as e:  # noqa: BLE001
                fall("voice", e)
                base = self.muscriptor(muscriptor_takes(self.by, models))
            other = SILENT["voice"]
            if models["voice"] == WHOLE and not heard["voice"] and "voice" not in (chosen or {}):
                try:
                    heard["voice"], models["voice"] = self.hear(other, "voice"), other
                except Exception as e:  # noqa: BLE001
                    print(f"{other} failed on voice too: {e!r}", flush=True)
        for part in self.checks():
            # Only what Auto's own model wrote: not a part that fell back, nor one the musician chose a model for.
            if part in heard and models[part] == AUTO[part] and part not in (chosen or {}):
                heard[part] = self.check(part, heard[part])
        if "drums" in heard:
            heard["drums"] = [{"drum": self.notes.DRUMS[n["midi"]], "time": n["time"], "strength": 1.0}
                              for n in sorted(heard["drums"], key=lambda n: n["time"]) if n["midi"] in self.notes.DRUMS]
        return {**join(base, models, heard, self.by), "secs": round(time.time() - t0, 2),
                "models": {part: NAMES[m] for part, m in models.items()}, "fellBack": fell}

    def every(self) -> dict:
        """The song with every combination of the models offered. A part sounds the same in most of them, so each writing
        is kept once: {"parts": [part], "writings": {part: [its notes, or drum hits]}, "versions": {"model|model|…", a
        model for each of `parts`: [which writing of each]}, "failed": [{part, model}], left out of the versions, "best": as `best` gives}."""
        # MuScriptor writes each of its takes on its own and `join` leaves out what isn't its to write: once does for all.
        self.all_takes = True
        parts = [part for part in CHOICES if part in self.by]
        works, failed = {}, []
        for part in parts:
            fell = {m: any(f["part"] == part for f in self.write({part: m})["fellBack"]) for m, _ in CHOICES[part]}
            works[part] = [m for m in fell if not fell[m]]
            failed += [{"part": part, "model": m} for m in fell if fell[m]]
        writings, versions = {part: [] for part in parts}, {}
        for models in itertools.product(*(works[part] for part in parts)):
            got = self.write(dict(zip(parts, models)))
            which = []
            for part in parts:
                mine = got["drums"] if part == "drums" else [n for n in got["notes"] if part_of(n["instrument"]) == part]
                have = writings[part]
                at = next((i for i, w in enumerate(have) if same(w, mine)), len(have))
                if at == len(have):
                    have.append(mine)
                which.append(at)
            versions["|".join(models)] = which
        every = {"parts": parts, "writings": writings, "versions": versions, "failed": failed}
        return {**every, "best": best(every)}
