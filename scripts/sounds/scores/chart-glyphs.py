"""
Writes packages/sdk/src/song/chart/chart-glyphs.ts: the glyph outlines the printed chord chart and lead sheet
draw (packages/sdk/src/song/chart/chart.ts), taken from the Petaluma fonts by Steinberg (SIL Open Font
License 1.1, see packages/sdk/src/song/chart/chart-glyphs-LICENSE.txt). No font file is embedded: only the
outlines needed, as SVG path data in font units (1000 to the em, y up), with advance widths and bounds.

The fonts come from the dev dependencies @vexflow-fonts/petaluma and @vexflow-fonts/petalumascript.
Run with Python fontTools in a virtualenv under .cache/:

    python3 -m venv .cache/fontvenv && .cache/fontvenv/bin/pip install fonttools
    .cache/fontvenv/bin/python -I scripts/sounds/scores/chart-glyphs.py
"""

import json
import os
import sys
import unicodedata

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.ttLib import TTFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONTS = os.path.join(ROOT, "node_modules", "@vexflow-fonts")
MUSIC_FONT = os.path.join(FONTS, "petaluma", "petaluma.otf")
SCRIPT_FONT = os.path.join(FONTS, "petalumascript", "petalumascript.otf")
OUT = os.path.join(ROOT, "packages", "sdk", "src", "song", "chart-glyphs.ts")

# SMuFL names and code points of the music glyphs the chart draws.
MUSIC = {
    "gClef": 0xE050,
    "fClef": 0xE062,
    "noteheadWhole": 0xE0A2,
    "noteheadHalf": 0xE0A3,
    "noteheadBlack": 0xE0A4,
    "noteheadSlashHorizontalEnds": 0xE101,
    "noteheadSlashWhiteWhole": 0xE102,
    "noteheadSlashWhiteHalf": 0xE103,
    "restWhole": 0xE4E3,
    "restHalf": 0xE4E4,
    "restQuarter": 0xE4E5,
    "rest8th": 0xE4E6,
    "rest16th": 0xE4E7,
    "flag8thUp": 0xE240,
    "flag8thDown": 0xE241,
    "flag16thUp": 0xE242,
    "flag16thDown": 0xE243,
    "accidentalFlat": 0xE260,
    "accidentalNatural": 0xE261,
    "accidentalSharp": 0xE262,
    "accidentalDoubleSharp": 0xE263,
    "accidentalDoubleFlat": 0xE264,
    "augmentationDot": 0xE1E7,
    "repeatDot": 0xE044,
    "repeat1Bar": 0xE500,
    "repeat2Bars": 0xE501,
    "tuplet3": 0xE883,
    "fermataAbove": 0xE4C0,
    "csymDiminished": 0xE870,
    "csymHalfDiminished": 0xE871,
    "csymAugmented": 0xE872,
    "csymMajorSeventh": 0xE873,
    "csymMinor": 0xE874,
}
for d in range(10):
    MUSIC[f"timeSig{d}"] = 0xE080 + d

# Kerning is kept for pairs of these characters that move at least KERN_MIN units.
KERNED = set("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,'-")
KERN_MIN = 30

# Petaluma Script's chord-symbol set (stylistic set 3): roots, raised accidentals and extensions, the
# lowered slash-bass letters, small capitals and marks. Keyed by glyph name without ".ss03".
CHORD = [f"{l}.ss03" for l in "ABCDEFG"]
CHORD += [f"{l}_sub.ss03" for l in "ABCDEFG"]
CHORD += [
    f"{n}.ss03"
    for n in "zero one two three four five six seven eight nine".split()
]
CHORD += [
    "uni266D.ss03",
    "uni266F.ss03",
    "uni266D_sub.ss03",
    "uni266F_sub.ss03",
    "slash.ss03",
    "M.ss03",
    "I.ss03",
    "N.ss03",
    "A_alt.ss03",
    "S.ss03",
    "U.ss03",
    "J.ss03",
    "a.ss03",
    "d.ss03",
    "l.ss03",
    "t.ss03",
    "o.ss03",
    "oslash.ss03",
    "plus.ss03",
    "parenleft.ss03",
    "parenright.ss03",
    "period.ss03",
    "N_period_C_period.ss03",
]


def num(v):
    r = round(v)
    return str(r)


def contours(glyphset, name):
    """The glyph's outline as a list of contours, each a list of (op, points) in absolute font units."""
    pen = DecomposingRecordingPen(glyphset)
    glyphset[name].draw(pen)
    out, cur = [], None
    for op, args in pen.value:
        if op == "moveTo":
            cur = [("M", args)]
            out.append(cur)
        elif op in ("lineTo", "curveTo", "qCurveTo"):
            if op == "qCurveTo":
                raise SystemExit(f"{name}: quadratic outline not expected in CFF")
            cur.append(("L" if op == "lineTo" else "C", args))
        elif op in ("closePath", "endPath"):
            cur = None
    return out


# Path data is stored in steps of Q font units (invisible at chart sizes, and a fifth smaller).
Q = 2


def encode(cs, origin=(0, 0), q=None):
    """Compact relative SVG path data: m, l, c, z with integer offsets, in steps of Q font units."""
    Q = q or globals()["Q"]
    parts = []
    px, py = round(origin[0] / Q), round(origin[1] / Q)
    for c in cs:
        for op, pts in c:
            pts = [(round(x / Q), round(y / Q)) for x, y in pts]
            if op == "M":
                x, y = pts[0]
                parts.append(f"m{x - px} {y - py}")
                px, py = x, y
                sx, sy = x, y
            elif op == "L":
                x, y = pts[0]
                if (x, y) == (px, py):
                    continue
                parts.append(f"l{x - px} {y - py}")
                px, py = x, y
            else:
                vals = []
                for x, y in pts:
                    vals += [x - px, y - py]
                parts.append("c" + " ".join(str(v) for v in vals))
                px, py = pts[-1]
        parts.append("z")
        px, py = sx, sy
    s = "".join(parts)
    return s.replace(" -", "-")


def bounds(glyphset, name):
    pen = BoundsPen(glyphset)
    glyphset[name].draw(pen)
    b = pen.bounds or (0, 0, 0, 0)
    return [round(v) for v in b]


def entry(glyphset, name):
    g = glyphset[name]
    b = bounds(glyphset, name)
    return [round(g.width), *b, encode(contours(glyphset, name))]


def contour_key(c):
    """A contour's shape, wherever it sits: its path relative to its own first point."""
    return encode([c], c[0][1][0], 1)


def main():
    music = TTFont(MUSIC_FONT)
    script = TTFont(SCRIPT_FONT)
    mset, sset = music.getGlyphSet(), script.getGlyphSet()
    mcmap, scmap = music.getBestCmap(), script.getBestCmap()

    out_music = {}
    for name, cp in MUSIC.items():
        if cp not in mcmap:
            raise SystemExit(f"Petaluma lacks {name}")
        out_music[name] = entry(mset, mcmap[cp])

    # Text: every printable character the script font maps. Accented letters whose outline is the plain
    # letter plus a mark are stored as the pair, so each mark's outline is kept once.
    text, compose, marks = {}, {}, {}
    chars = sorted(c for c in scmap if c >= 0x20 and not 0xE000 <= c <= 0xF8FF)
    plain = {}
    for cp in chars:
        ch = chr(cp)
        base = unicodedata.normalize("NFD", ch)[0]
        if len(unicodedata.normalize("NFD", ch)) == 1 or ord(base) not in scmap:
            plain[ch] = scmap[cp]
    for ch, gname in plain.items():
        text[ch] = entry(sset, gname)
    for cp in chars:
        ch = chr(cp)
        if ch in plain:
            continue
        base = unicodedata.normalize("NFD", ch)[0]
        if base == "i" and ord("ı") in scmap:
            base = "ı"
        bc = contours(sset, scmap[ord(base)])
        ac = contours(sset, scmap[cp])
        bkeys = [contour_key(c) for c in bc]
        akeys = [contour_key(c) for c in ac]
        rest = list(ac)
        ok = True
        for k, c in zip(bkeys, bc):
            hit = next(
                (i for i, r in enumerate(rest) if contour_key(r) == k and r[0][1][0] == c[0][1][0]),
                None,
            )
            if hit is None:
                ok = False
                break
            rest.pop(hit)
        if not ok or not rest:
            text[ch] = entry(sset, scmap[cp])
            continue
        ox, oy = rest[0][0][1][0]
        # Same shape wherever it sits (compared at full precision), stored once relative to its start.
        key = encode(rest, (ox, oy), 1)
        if key not in marks:
            marks[key] = (len(marks), encode(rest, (ox, oy)))
        mark = marks[key][0]
        adv = round(sset[scmap[cp]].width)
        compose[ch] = [base, mark, round(ox), round(oy), adv]

    chord = {}
    for gname in CHORD:
        if gname not in sset:
            raise SystemExit(f"Petaluma Script lacks {gname}")
        # A lowered slash-bass letter is its root letter moved down: stored as [name of that, dy].
        name = gname.replace(".ss03", "")
        if "_sub" in name:
            twin = gname.replace("_sub", "")
            a, b = contours(sset, gname), contours(sset, twin)
            if [contour_key(c) for c in a] == [contour_key(c) for c in b] and all(
                c[0][1][0][0] == d[0][1][0][0] for c, d in zip(a, b)
            ):
                chord[name] = [twin.replace(".ss03", ""), round(a[0][0][1][0][1] - b[0][0][1][0][1])]
                continue
        chord[name] = entry(sset, gname)

    # Pair kerning for the text characters (class and single pairs of the GPOS 'kern' feature).
    kern = {}
    rev = {}
    for ch in text:
        rev.setdefault(scmap[ord(ch)], ch)
    gpos = script["GPOS"].table
    for li in gpos.LookupList.Lookup:
        for st in li.SubTable:
            if st.LookupType == 9:
                st = st.ExtSubTable
            if getattr(st, "LookupType", None) != 2:
                continue
            cov = st.Coverage.glyphs
            if st.Format == 1:
                for g1, ps in zip(cov, st.PairSet):
                    for pvr in ps.PairValueRecord:
                        v = getattr(pvr.Value1, "XAdvance", 0) or 0
                        if rev.get(g1) in KERNED and rev.get(pvr.SecondGlyph) in KERNED and abs(v) >= KERN_MIN:
                            kern.setdefault(rev[g1] + rev[pvr.SecondGlyph], v)
            else:
                cd1 = st.ClassDef1.classDefs
                cd2 = st.ClassDef2.classDefs
                for g1 in cov:
                    if g1 not in rev or rev[g1] not in KERNED:
                        continue
                    row = st.Class1Record[cd1.get(g1, 0)]
                    for g2 in [g for g in rev if rev[g] in KERNED]:
                        rec = row.Class2Record[cd2.get(g2, 0)]
                        v = getattr(rec.Value1, "XAdvance", 0) or 0
                        if abs(v) >= KERN_MIN:
                            kern.setdefault(rev[g1] + rev[g2], v)

    meta = json.load(open(os.path.join(FONTS, "petaluma", "metadata.json")))
    anchors = {}
    for name in ("noteheadBlack", "noteheadHalf", "noteheadSlashHorizontalEnds", "noteheadSlashWhiteHalf"):
        a = meta["glyphsWithAnchors"][name]
        anchors[name] = [round(a["stemUpSE"][0] * 250), round(a["stemUpSE"][1] * 250),
                         round(a["stemDownNW"][0] * 250), round(a["stemDownNW"][1] * 250)]
    eng = {k: meta["engravingDefaults"][k] for k in (
        "staffLineThickness", "stemThickness", "beamThickness", "beamSpacing", "legerLineThickness",
        "legerLineExtension", "thinBarlineThickness", "thickBarlineThickness", "barlineSeparation",
        "repeatBarlineDotSeparation", "tieMidpointThickness", "tieEndpointThickness",
        "repeatEndingLineThickness", "tupletBracketThickness", "textEnclosureThickness")}

    os2 = script["OS/2"]
    data = {
        "music": out_music,
        "text": text,
        "marks": [d for _, d in sorted(marks.values())],
        "compose": compose,
        "chord": chord,
        "kern": kern,
        "anchors": anchors,
        "engraving": eng,
        "q": Q,
        "capHeight": os2.sCapHeight,
        "xHeight": os2.sxHeight,
    }
    body = json.dumps(data, separators=(",", ":"), ensure_ascii=False)
    with open(OUT, "w", encoding="utf-8") as f:
        f.write(
            "// Generated by scripts/sounds/scores/chart-glyphs.py from the Petaluma and Petaluma Script fonts (c) 2018 Steinberg\n"
            "// Media Technologies GmbH, SIL Open Font License 1.1 (chart-glyphs-LICENSE.txt beside this file).\n"
            "// Glyph outlines only, no font file. Do not edit by hand.\n"
            "/* eslint-disable */\n"
            "import type { GlyphData } from \"./chart-font\";\n\n"
            "// prettier-ignore\n"
            f"export const GLYPHS: GlyphData = {body};\n"
        )
    missing = [c for c in "ÀÉÎÕÜàéîõüŠž" if c not in text and c not in compose]
    print(f"music {len(out_music)}, text {len(text)}, composed {len(compose)}, marks {len(marks)}, "
          f"chord {len(chord)}, kern pairs {len(kern)}, {len(body)} bytes; missing {missing}", file=sys.stderr)


if __name__ == "__main__":
    main()
