"""Write the small Guitar Pro 3/4/5 fixtures that guitar-pro.test.ts reads.

Run with pyguitarpro (pip install pyguitarpro) in a scratch virtualenv, from this folder:
    python make-gp-fixtures.py
It writes riff.gp3, riff.gp4 and riff.gp5: the same four bars in each format.

Lead Guitar (capo 2, standard tuning), Bass (4 strings) and Drums tracks.
  Bar 1 (4/4, 100 BPM, G major): a chord (3 on string 6, 2 on 5, 3 on 1; fingers 2, 1, 3 from GP4
    on), a full bend at 7 on string 3, eighths 5h7p5 on string 2, then 5 on string 1 sliding (legato)
    to bar 2's 7.
  Bar 2 (3/4, tempo → 140 on its first beat): 7 on string 1, 5 on string 4 tied into bar 3.
  Bar 3 (3/4): the tied 5 (with vibrato), a dead note on string 5, 3 on string 6 palm muted.
  Bar 4 (3/4): natural harmonic at 12 on string 1, an eighth-note triplet 2-4-5 on string 3 (the first
    with a grace note before it), a quarter rest.
"""

import guitarpro as gp
from guitarpro import models as m


def header(number, beats, key=m.KeySignature.GMajor):
    h = m.MeasureHeader(number=number)
    h.timeSignature = m.TimeSignature(numerator=beats, denominator=m.Duration(4))
    h.keySignature = key
    return h


def beat(voice, value=4, tuplet=None, rest=False):
    duration = m.Duration(value)
    if tuplet:
        duration.tuplet = m.Tuplet(*tuplet)
    b = m.Beat(voice, duration=duration, status=m.BeatStatus.rest if rest else m.BeatStatus.normal)
    voice.beats.append(b)
    return b


def note(b, string, fret, kind=m.NoteType.normal, **effects):
    n = m.Note(b, value=fret, string=string, type=kind)
    for name, value in effects.items():
        setattr(n.effect, name, value)
    b.notes.append(n)
    return n


def song(with_fingers):
    s = m.Song(title="GP Riff", artist="Practice Lab", tempo=100, key=m.KeySignature.GMajor)
    s.measureHeaders = []
    s.tracks = []
    for number, beats in [(1, 4), (2, 3), (3, 3), (4, 3)]:
        s.addMeasureHeader(header(number, beats))

    guitar = m.Track(s, number=1, name="Lead Guitar", offset=2)
    bass = m.Track(s, number=2, name="Bass", strings=[m.GuitarString(n, v) for n, v in [(1, 43), (2, 38), (3, 33), (4, 28)]])
    bass.channel.channel = 1
    drums = m.Track(s, number=3, name="Drums", isPercussionTrack=True)
    drums.channel.channel = 9
    s.tracks = [guitar, bass, drums]

    v = [measure.voices[0] for measure in guitar.measures]
    # Bar 1: chord, bend, 5h7p5 on string 2, then 5 on string 1 sliding to bar 2's 7.
    chord = beat(v[0], 4)
    fingers = {6: m.Fingering.middle, 5: m.Fingering.index, 1: m.Fingering.annular} if with_fingers else {}
    for string, fret in [(6, 3), (5, 2), (1, 3)]:
        n = note(chord, string, fret)
        if string in fingers:
            n.effect.leftHandFinger = fingers[string]
    bend = m.BendEffect(type=m.BendType.bend, value=100, points=[m.BendPoint(0, 0), m.BendPoint(6, 4), m.BendPoint(12, 4)])
    note(beat(v[0], 4), 3, 7, bend=bend)
    note(beat(v[0], 8), 2, 5, hammer=True)
    note(beat(v[0], 8), 2, 7, hammer=True)
    note(beat(v[0], 8), 2, 5)
    note(beat(v[0], 8), 1, 5, slides=[m.SlideType.legatoSlideTo])
    # Bar 2, with a tempo change on its first beat
    first = beat(v[1], 4)
    first.effect.mixTableChange = m.MixTableChange(tempo=m.MixTableItem(value=140, duration=0))
    note(first, 1, 7)
    note(beat(v[1], 2), 4, 5)
    # Bar 3
    note(beat(v[2], 4), 4, 5, kind=m.NoteType.tie, vibrato=True)
    note(beat(v[2], 4), 5, 0, kind=m.NoteType.dead)
    note(beat(v[2], 4), 6, 3, palmMute=True)
    # Bar 4
    note(beat(v[3], 4), 1, 12, harmonic=m.NaturalHarmonic())
    note(beat(v[3], 8, tuplet=(3, 2)), 3, 2, grace=m.GraceEffect(duration=32, fret=0, transition=m.GraceEffectTransition.hammer))
    note(beat(v[3], 8, tuplet=(3, 2)), 3, 4)
    note(beat(v[3], 8, tuplet=(3, 2)), 3, 5)
    beat(v[3], 4, rest=True)

    for i, measure in enumerate(bass.measures):
        b = beat(measure.voices[0], 1 if i == 0 else 2)
        note(b, 4, 3)
        if i:
            note(beat(measure.voices[0], 4), 3, 2)
    for measure in drums.measures:
        for _ in range(measure.header.timeSignature.numerator):
            note(beat(measure.voices[0], 4), 1, 36)
    return s


for version, name in [((3, 0, 0), "riff.gp3"), ((4, 0, 0), "riff.gp4"), ((5, 1, 0), "riff.gp5")]:
    with open(name, "wb") as out:
        gp.write(song(with_fingers=version[0] >= 4), out, version=version)
    print("wrote", name)
