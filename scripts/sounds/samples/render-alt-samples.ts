/**
 * Renders alternative sound sets for the band's weaker instruments from freely licensed sample
 * libraries, for the "Instrument sounds" setting (one choice per instrument). Nothing here touches the
 * app: each set goes to ~/.cache/practice-lab-band-sound/alt/<instrument>/<set-id>/ in the layout of
 * apps/sandbox/public/sounds/ms-basic, with a manifest-fragment.json (the instrument's manifest entry,
 * paths relative to alt/), a CREDITS.md and the source's own licence file.
 *
 * Why (21 Dec 2026): the electric piano, saxes, clean guitar, organ, mallets and banjo are still the
 * thin MS Basic renders. Bryan approved these downloads after reading the research (licences checked
 * against each download's own licence file before rendering).
 *
 * Each set, per note: one note every 3 semitones where the library is chromatic, else every recorded
 * note (at least 3 semitones apart), within the instrument's range (sound-catalog.ts) ±3. Each take is
 * cut from just before its attack to a fixed length (shorter where it has died away 60 dB), faded out,
 * shaped as shape-samples.ts shapes that instrument (alto settle, baritone fundamental, guitar
 * sustain), then put in tune as retune-samples.ts does (resampled when over 10 cents off, the lower
 * line combed out), and levelled to the instrument's current default (the median level of its MS Basic
 * notes, times the layer's velocity, as render-vsco-samples.ts does; an attack that would then clip goes
 * through a limiter, at most 6 dB, and the encoded file is measured and corrected once). Encoded as the
 * band's samples are
 * (mono MP3, 44.1 kHz, 80 kbps). Every written file is decoded again and measured with the tuner
 * bench's reference (tests/bench/tuner/reference.ts): a file still more than 10 cents off is dropped.
 *
 *   npx tsx scripts/sounds/samples/render-alt-samples.ts [--probe] [--only <set-id>]
 *
 * Sources (not committed), each in its own folder under ~/.cache/practice-lab-band-sound/src/; where
 * to get them is in SETS below and in docs/features/tools/band-sound.md. --probe prints each source file's
 * measured pitch and level and writes nothing. Needs macOS's afconvert.
 */
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { decode, encode, RATE } from "./sample-io";
import { measureReference } from "../../../tests/bench/tuner/reference";
import { readWav } from "../../../tests/bench/tuner/samples";
import { SAMPLED_INSTRUMENTS } from "../../../packages/sdk/src/sound/sound-catalog";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const CACHE = join(homedir(), ".cache/practice-lab-band-sound");
const SRC = join(CACHE, "src");
const OUT = join(CACHE, "alt");
const DEFAULTS = join(ROOT, "apps/sandbox/public/sounds/ms-basic");
const PEAK = 0.95;
/** Notes further off their name than this are retuned, and dropped if still off. */
const LIMIT = 10;
/** retune-samples.ts: a fainter lower line is combed out too at this share of the partials (−27 dB). */
const LOWER_LINE = 10 ** -2.7;
/** A layer set over this is reported as too big for phones. */
const LAYER_BUDGET = 3 * 1024 * 1024;
const PROBE = process.argv.includes("--probe");
const ONLY = process.argv.includes("--only")
  ? process.argv[process.argv.indexOf("--only") + 1]
  : undefined;

const sec = (s: number) => Math.round(s * RATE);
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
const PITCH: Record<string, number> = {
  c: 0,
  "c#": 1,
  db: 1,
  d: 2,
  "d#": 3,
  eb: 3,
  e: 4,
  f: 5,
  "f#": 6,
  gb: 6,
  g: 7,
  "g#": 8,
  ab: 8,
  a: 9,
  "a#": 10,
  bb: 10,
  b: 11,
};

/** "C#4", "db2", "Ab3" → MIDI (C4 = 60), plus `octavesBelow` octaves for libraries that name low. */
function midiOf(name: string, octavesBelow = 0) {
  const match = /^([a-g](?:#|b)?)(-?\d)$/i.exec(name);
  if (!match) throw new Error(`not a note name: ${name}`);
  return (
    PITCH[match[1]!.toLowerCase()]! + (Number(match[2]) + 1 + octavesBelow) * 12
  );
}

// ---------------------------------------------------------------------------------------------------
// Sets

interface Source {
  midi: number;
  /** Loudness tag → the files of one take (two for a library that records left and right apart). */
  takes: Map<string, string[]>;
}

interface Layer {
  velocity: number;
  /** The first of these tags a note has is the layer's take. */
  tags: string[];
}

interface Set {
  instrument: string;
  id: string;
  label: string;
  license: string;
  /** The line to print wherever credits are shown. */
  credit: string;
  url: string;
  sources: () => Source[];
  /** Soft to loud; one layer means no layers. */
  layers: Layer[];
  seconds: number;
  /** How its level is measured: held notes over 0.5–2.5 s, struck or plucked over the first 0.5 s. */
  kind: "held" | "struck";
  /** Licence files from the source to keep beside the samples. */
  licenseFiles: string[];
  /** More text for CREDITS.md. */
  notes?: string;
  /**
   * Organs: a take that reads an octave low (a 16-foot or quint line under the note) is kept, and the
   * line is combed out as retune-samples.ts does.
   */
  subOctave?: boolean;
  /** Extra files to copy in (GPL text). */
  extraFiles?: { from: string; as: string }[];
}

/** Every file in `folder` whose name matches: (1) note name, (2) tag. */
function scan(
  folder: string,
  pattern: RegExp,
  octavesBelow = 0,
  midiFrom?: (name: string) => number,
): Source[] {
  const byNote = new Map<number, Source>();
  for (const file of readdirSync(folder).sort()) {
    const match = pattern.exec(file);
    if (!match) continue;
    const midi = midiFrom
      ? midiFrom(match[1]!)
      : midiOf(match[1]!, octavesBelow);
    const tag = match[2] ?? "one";
    const source = byNote.get(midi) ?? { midi, takes: new Map() };
    if (!source.takes.has(tag)) source.takes.set(tag, [join(folder, file)]);
    byNote.set(midi, source);
  }
  return [...byNote.values()].sort((a, b) => a.midi - b.midi);
}

/** Merge several scans: the first to have a note keeps it. */
function merge(...lists: Source[][]): Source[] {
  const byNote = new Map<number, Source>();
  for (const list of lists)
    for (const source of list) {
      const have = byNote.get(source.midi);
      if (!have) byNote.set(source.midi, source);
      else
        for (const [tag, files] of source.takes)
          if (!have.takes.has(tag)) have.takes.set(tag, files);
    }
  return [...byNote.values()].sort((a, b) => a.midi - b.midi);
}

const cc0 = (what: string, by: string, url: string) =>
  `${what} by ${by}, ${url} (CC0 1.0; no credit required)`;

const VCSL = join(SRC, "vcsl");
const VCSL_URL = "https://github.com/sgossner/VCSL";
const FREEPATS = (folder: string) => {
  const root = join(SRC, folder, "x");
  return join(root, readdirSync(root)[0]!);
};

const SETS: Set[] = [
  {
    instrument: "electric-piano",
    id: "jrhodes3d",
    label: "Rhodes (1977 Mark I, jRhodes3d)",
    license: "CC BY 4.0",
    credit:
      "Samples from jRhodes3d by Jeff Learman, https://github.com/sfzinstruments/jlearman.jRhodes3d (CC BY 4.0)",
    url: "https://github.com/sfzinstruments/jlearman.jRhodes3d (commit 4508215, the CC BY relicence)",
    // A_062__D4_N.flac: the MIDI note is in the name; layer 5 is the softest (the SFZ maps it to
    // velocities 1–60), 1 the loudest.
    sources: () =>
      scan(
        join(SRC, "jlearman.jRhodes3d/jRhodes3d-mono"),
        /^A_(\d{3})__[A-G]#?\d_(\d)\.flac$/,
        0,
        Number,
      ),
    layers: [
      { velocity: 0.5, tags: ["4"] },
      { velocity: 0.9, tags: ["2"] },
    ],
    seconds: 5,
    kind: "struck",
    licenseFiles: ["jlearman.jRhodes3d/LICENSE"],
    notes:
      "LICENSE-source.txt is the repository's LICENSE at commit 4508215 (22 Nov 2026), which relicensed the samples from CC BY-NC to CC BY 4.0. Do not use the jRhodes3d-wav mirror: it still says CC BY-NC.",
  },
  {
    instrument: "electric-piano",
    id: "wurlitzer-ep200",
    label: "Wurlitzer (EP200, Greg Sullivan)",
    license: "CC BY 3.0",
    credit:
      "Wurlitzer EP200, CP80 and Pianet T samples by Greg Sullivan (sullivang.net), CC BY 3.0",
    url: "https://github.com/sfzinstruments/GregSullivan.E-Pianos",
    sources: () =>
      scan(
        join(SRC, "GregSullivan.E-Pianos/Wurlitzer EP200/Samples"),
        /^([a-g]b?\d)(pp|mp|ff|f)\.flac$/,
      ),
    layers: [
      { velocity: 0.5, tags: ["mp", "pp", "f"] },
      { velocity: 0.9, tags: ["f", "ff", "mp"] },
    ],
    seconds: 4,
    kind: "struck",
    licenseFiles: ["GregSullivan.E-Pianos/LICENSE"],
    notes:
      "The recordings are short, so held chords die away sooner than on the Rhodes. A note recorded at only one loudness plays it in both layers.",
  },
  {
    instrument: "alto-sax",
    id: "weresax",
    label: "Alto sax (Karoryfer Weresax)",
    license: "CC0 1.0",
    credit: cc0(
      "Alto sax samples from Weresax",
      "Karoryfer Samples",
      "https://github.com/sfzinstruments/karoryfer.weresax",
    ),
    url: "https://github.com/sfzinstruments/karoryfer.weresax",
    // db2_f_rr1_cnd.wav: the condenser mic, first take; Karoryfer's saxes name notes an octave low.
    sources: () =>
      scan(
        join(SRC, "karoryfer.weresax/Samples/alto"),
        /^([a-g]b?\d)_([pf])_rr1_cnd\.wav$/,
        1,
      ),
    layers: [
      { velocity: 0.5, tags: ["p"] },
      { velocity: 0.9, tags: ["f"] },
    ],
    seconds: 4.5,
    kind: "held",
    licenseFiles: ["karoryfer.weresax/LICENSE"],
  },
  {
    instrument: "baritone-sax",
    id: "bear-sax",
    label: "Baritone sax (1926 Conn, Karoryfer Bear Sax)",
    license: "CC0 1.0",
    credit: cc0(
      "Baritone sax samples from Bear Sax",
      "Karoryfer Samples",
      "https://github.com/sfzinstruments/karoryfer.bear-sax",
    ),
    url: "https://github.com/sfzinstruments/karoryfer.bear-sax",
    // The sustain articulation: d2_looped_p.wav / _f.wav (5 s takes with a loop the SFZ uses).
    sources: () =>
      scan(
        join(SRC, "karoryfer.bear-sax/Samples"),
        /^([a-g]b?\d)_looped_([pf])\.wav$/,
        1,
      ),
    layers: [
      { velocity: 0.5, tags: ["p"] },
      { velocity: 0.9, tags: ["f"] },
    ],
    seconds: 4.5,
    kind: "held",
    licenseFiles: ["karoryfer.bear-sax/LICENSE"],
  },
  {
    instrument: "tenor-sax",
    id: "vcsl-tenor",
    label: "Tenor sax (VCSL, Brett)",
    license: "CC0 1.0",
    credit: cc0(
      "Tenor sax samples from the Versilian Community Sample Library",
      "Versilian Studios",
      VCSL_URL,
    ),
    url: `${VCSL_URL} (Aerophones/Reed Aerophones/Tenor Saxophone/Non-Vibrato)`,
    sources: () =>
      scan(
        join(VCSL, "Aerophones/Reed Aerophones/Tenor Saxophone/Non-Vibrato"),
        /^BrettTenor_NV_Main_([A-G]#?\d)_(vl\d)_rr1\.wav$/,
        1,
      ),
    layers: [
      { velocity: 0.5, tags: ["vl2"] },
      { velocity: 0.9, tags: ["vl3"] },
    ],
    seconds: 4.5,
    kind: "held",
    licenseFiles: ["vcsl/LICENSE"],
  },
  {
    instrument: "soprano-sax",
    id: "vcsl-saxello",
    label: "Soprano sax (saxello, VCSL)",
    license: "CC0 1.0",
    credit: cc0(
      "Saxello samples from the Versilian Community Sample Library",
      "Versilian Studios",
      VCSL_URL,
    ),
    url: `${VCSL_URL} (Aerophones/Reed Aerophones/Saxello/Non-Vibrato)`,
    sources: () =>
      scan(
        join(VCSL, "Aerophones/Reed Aerophones/Saxello/Non-Vibrato"),
        /^BrettSaxello_SusNV_MainSpirit_([A-G]#?\d)_(vl\d)_rr\d\.wav$/,
        1,
      ),
    layers: [
      { velocity: 0.5, tags: ["vl2"] },
      { velocity: 0.9, tags: ["vl3"] },
    ],
    seconds: 4.5,
    kind: "held",
    licenseFiles: ["vcsl/LICENSE"],
    notes:
      "A saxello is a curved B-flat soprano-family saxophone, close enough to stand in for a soprano.",
  },
  {
    instrument: "electric-guitar",
    id: "fsbs-jazz",
    label: "Clean guitar (Fender, jazz tone, FreePats)",
    license: "CC0 1.0",
    credit: cc0(
      "Electric guitar samples from FSBS Electric Guitar Clean #2 (Jazz)",
      "FreePats",
      "https://freepats.zenvoid.org/ElectricGuitar/clean-electric-guitar.html",
    ),
    url: "https://github.com/freepats/electric-guitar-FSBS-jazz/releases/download/2026-08-07/EGuitarFSBS-jazz-SFZ+FLAC-20260807.7z",
    sources: () =>
      scan(
        join(FREEPATS("freepats-fsbs-jazz"), "samples/bridge"),
        /^([A-G]#?\d)_s\d(?:_(soft))?_01\.flac$/,
      ).map((s) => {
        // Untagged takes are the loud ones.
        const takes = new Map<string, string[]>();
        for (const [tag, files] of s.takes)
          takes.set(tag === "one" ? "loud" : tag, files);
        return { ...s, takes };
      }),
    layers: [
      { velocity: 0.5, tags: ["soft"] },
      { velocity: 0.9, tags: ["loud"] },
    ],
    seconds: 4,
    kind: "struck",
    licenseFiles: [],
  },
  {
    instrument: "electric-guitar",
    id: "emilyguitar",
    label: "Clean guitar (Epiphone, flatwounds, Karoryfer Emilyguitar)",
    license: "CC0 1.0",
    credit: cc0(
      "Electric guitar samples from Emilyguitar",
      "Karoryfer Samples (D. Smolken)",
      "https://github.com/sfzinstruments/karoryfer.emilyguitar",
    ),
    url: "https://github.com/sfzinstruments/karoryfer.emilyguitar",
    sources: () =>
      scan(
        join(SRC, "karoryfer.emilyguitar/notes"),
        /^([a-g]b?\d)_(p|mp|mf|f)_rr1\.wav$/,
      ),
    layers: [
      { velocity: 0.5, tags: ["mp"] },
      { velocity: 0.9, tags: ["f"] },
    ],
    seconds: 4,
    kind: "struck",
    licenseFiles: ["karoryfer.emilyguitar/LICENSE"],
    notes: "Recorded direct (no amp), both pickups.",
  },
  {
    instrument: "electric-guitar",
    id: "shinyguitar",
    label: "Jazz guitar (archtop, Karoryfer Shinyguitar)",
    license: "CC0 1.0",
    credit: cc0(
      "Archtop guitar samples from Shinyguitar",
      "Karoryfer Samples (D. Smolken)",
      "https://github.com/sfzinstruments/karoryfer.shinyguitar",
    ),
    url: "https://github.com/sfzinstruments/karoryfer.shinyguitar",
    // The magnetic pickup's takes (Samples/electric/a2_vl4_rr1_2.wav).
    sources: () =>
      scan(
        join(SRC, "karoryfer.shinyguitar/Samples/electric"),
        /^([a-g]b?\d)_(vl\d)_rr1_2\.wav$/,
      ),
    layers: [
      { velocity: 0.5, tags: ["vl2"] },
      { velocity: 0.9, tags: ["vl4"] },
    ],
    seconds: 4,
    kind: "struck",
    licenseFiles: ["karoryfer.shinyguitar/LICENSE"],
    notes:
      "The magnetic pickup's recordings (the library also has a microphone set).",
  },
  ...(
    [
      ["freepats-drawbar", "Drawbar", "Drawbar Organ Emulation", false],
      ["freepats-percussive", "Percussive", "Percussive Organ Emulation", true],
      ["freepats-rock", "Rock", "Rock Organ Emulation", true],
    ] as const
  ).map(
    ([id, short, title, stereo]): Set => ({
      instrument: "organ",
      id,
      label: `${short} organ (FreePats)`,
      license: "CC0 1.0",
      credit: cc0(
        `Organ samples from ${title}`,
        "FreePats",
        "https://freepats.zenvoid.org/Organ/electric-organ.html",
      ),
      url: "https://freepats.zenvoid.org/Organ/electric-organ.html",
      // C4.wav, or C4L.wav and C4R.wav (left and right, mixed here).
      sources: () => {
        const folder = join(
          FREEPATS(`freepats-${short.toLowerCase()}-organ`),
          "samples",
        );
        if (!stereo) return scan(folder, /^([A-G]#?\d)\.wav$/);
        return scan(folder, /^([A-G]#?\d)L\.wav$/).map((s) => {
          const left = s.takes.get("one")![0]!;
          return {
            ...s,
            takes: new Map([["one", [left, left.replace(/L\.wav$/, "R.wav")]]]),
          };
        });
      },
      layers: [{ velocity: 0.9, tags: ["one"] }],
      seconds: 4.2,
      kind: "held",
      licenseFiles: [],
      subOctave: true,
      notes:
        "Rendered from the setBfree tonewheel organ emulator (not a recorded Hammond); recorded every 4 semitones.",
    }),
  ),
  {
    instrument: "organ",
    id: "vcsl-pipe-organ",
    label: "Pipe organ (VCSL)",
    license: "CC0 1.0",
    credit: cc0(
      "Pipe organ samples (Simon Dalzell) from the Versilian Community Sample Library",
      "Versilian Studios",
      VCSL_URL,
    ),
    url: `${VCSL_URL} (Aerophones/Edge-blown Aerophones/Pipe Organ)`,
    // Two registrations, not velocities: the quiet one (NT5 mics) is the soft layer, the open one
    // (Rode mic) the loud one. VCSL names middle C "C3".
    sources: () =>
      merge(
        scan(
          join(VCSL, "Aerophones/Edge-blown Aerophones/Pipe Organ/Loud"),
          /^Rode_Man3Open_([A-G]#?\d)\.wav$/,
          1,
        ).map(tagAs("open")),
        scan(
          join(VCSL, "Aerophones/Edge-blown Aerophones/Pipe Organ/Quiet"),
          /^NT5_Man3Quiet_([A-G]#?\d)_rr1\.wav$/,
          1,
        ).map(tagAs("quiet")),
      ),
    layers: [
      { velocity: 0.5, tags: ["quiet"] },
      { velocity: 0.9, tags: ["open"] },
    ],
    seconds: 4.2,
    kind: "held",
    licenseFiles: ["vcsl/LICENSE"],
    subOctave: true,
    notes:
      "Credit is not required but encouraged: Simon Dalzell / Versilian Studios. The two layers are two registrations (Man3 Quiet and Man3 Open), so playing harder also brightens the stops.",
  },
  {
    instrument: "vibraphone",
    id: "vcsl-vibraphone",
    label: "Vibraphone (VCSL)",
    license: "CC0 1.0",
    credit: cc0(
      "Vibraphone samples from the Versilian Community Sample Library",
      "Versilian Studios",
      VCSL_URL,
    ),
    url: `${VCSL_URL} (Idiophones/Struck Idiophones/Vibraphone/Hard Mallets)`,
    sources: () =>
      scan(
        join(VCSL, "Idiophones/Struck Idiophones/Vibraphone/Hard Mallets"),
        /^Vibes_hard_([A-G]#?\d)_(v\d)_rr1_Main\.wav$/,
        1,
      ),
    layers: [
      { velocity: 0.5, tags: ["v2"] },
      { velocity: 0.9, tags: ["v3"] },
    ],
    seconds: 4.5,
    kind: "struck",
    licenseFiles: ["vcsl/LICENSE"],
    notes:
      "Hard mallets, both layers, so the tone stays the same between them.",
  },
  {
    instrument: "marimba",
    id: "vcsl-marimba",
    label: "Marimba (VCSL)",
    license: "CC0 1.0",
    credit: cc0(
      "Marimba samples from the Versilian Community Sample Library",
      "Versilian Studios",
      VCSL_URL,
    ),
    url: `${VCSL_URL} (Idiophones/Struck Idiophones/Marimba)`,
    sources: () =>
      scan(
        join(VCSL, "Idiophones/Struck Idiophones/Marimba"),
        /^Marimba_hit_Outrigger_([A-G]#?\d)_(soft|med|loud)_01\.wav$/,
        1,
      ),
    layers: [
      { velocity: 0.5, tags: ["soft", "med"] },
      { velocity: 0.9, tags: ["loud", "med"] },
    ],
    seconds: 2.5,
    kind: "struck",
    licenseFiles: ["vcsl/LICENSE"],
    notes:
      "Recorded every 4–5 semitones, so the notes between are stretched further than on the other sets.",
  },
  {
    instrument: "banjo",
    id: "ganjo",
    label: "Banjo (6-string guitar-banjo, ganjo)",
    license: "CC0 1.0",
    credit: cc0(
      "Banjo samples from ganjo",
      "itsclipping",
      "https://github.com/sfzinstruments/ganjo",
    ),
    url: "https://github.com/sfzinstruments/ganjo",
    // "Banjo_Common - F#4.wav" is the first take; "_2" and on are round robins. The names are an
    // octave above the pitch (the SFZ maps "D#3" to MIDI 39, and it sounds there).
    sources: () =>
      scan(join(SRC, "ganjo/Common"), /^Banjo_Common - ([A-G]#?\d)\.wav$/, -1),
    layers: [{ velocity: 0.9, tags: ["one"] }],
    seconds: 3,
    kind: "struck",
    licenseFiles: ["ganjo/LICENSE.md"],
    notes:
      "A 6-string guitar-banjo (SX), so its attack and tone differ slightly from a 5-string.",
  },
  {
    instrument: "banjo",
    id: "kay-5-string",
    label: "Banjo (Kay 5-string, FlameStudios)",
    license: "GPL-3.0-or-later",
    credit:
      "Banjo samples from the FlameStudios Kay 5-String Banjo by Gary Campion (SFZ by S. Christian Collins), GPL-3.0-or-later; source samples: https://github.com/sfzinstruments/FlameStudios.Kay5StringBanjo",
    url: "https://github.com/sfzinstruments/FlameStudios.Kay5StringBanjo",
    // samples/string1/hard_40.wav: the number is the MIDI note less 24. The lowest string that has a
    // note plays it (string 4 is the lowest, then 3, 2, 1).
    sources: () =>
      merge(
        ...["string4", "string3", "string2", "string1"].map((s) =>
          scan(
            join(SRC, "FlameStudios.Kay5StringBanjo/samples", s),
            /^(?:hard|soft)_(\d+)\.wav$/,
            0,
            (n) => Number(n) + 24,
          ).map((source) => {
            const folder = join(SRC, "FlameStudios.Kay5StringBanjo/samples", s);
            const takes = new Map<string, string[]>();
            for (const tag of ["soft", "hard"]) {
              const path = join(folder, `${tag}_${source.midi - 24}.wav`);
              if (existsSync(path)) takes.set(tag, [path]);
            }
            return { ...source, takes };
          }),
        ),
      ),
    layers: [
      { velocity: 0.5, tags: ["soft"] },
      { velocity: 0.9, tags: ["hard"] },
    ],
    seconds: 3,
    kind: "struck",
    licenseFiles: ["FlameStudios.Kay5StringBanjo/LICENSE.txt"],
    extraFiles: [
      { from: join(SRC, "gpl-3.0/gpl-3.0.txt"), as: "COPYING-GPL-3.0.txt" },
    ],
    notes: `These MP3s are derived from GPL samples and stay under the GPL, version 3 or later
(COPYING-GPL-3.0.txt; the author's notice is LICENSE-source.txt). Commercial use is allowed. Whoever
ships them must also offer the source samples: link to
https://github.com/sfzinstruments/FlameStudios.Kay5StringBanjo (the original .gig is the "source
code" the notice names) and this render script, scripts/sounds/samples/render-alt-samples.ts, which made these files.`,
  },
];

function tagAs(tag: string) {
  return (s: Source): Source => ({
    ...s,
    takes: new Map([[tag, [...s.takes.values()][0]!]]),
  });
}

// ---------------------------------------------------------------------------------------------------
// Sound

function mix(paths: string[]) {
  const parts = paths.map((p) => decode(p));
  if (parts.length === 1) return parts[0]!;
  const out = new Float32Array(Math.max(...parts.map((p) => p.length)));
  for (const part of parts)
    for (let i = 0; i < part.length; i++) out[i]! += part[i]! / parts.length;
  return out;
}

function power(x: Float32Array, from: number, to: number, freq: number) {
  const w = (2 * Math.PI * freq) / RATE;
  const n = to - from;
  let re = 0;
  let im = 0;
  for (let i = 0; i < n; i++) {
    const v =
      (x[from + i] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
    re += v * Math.cos(w * i);
    im += v * Math.sin(w * i);
  }
  return re * re + im * im;
}

/** render-vsco-samples.ts: the note a take sounds (named note ±70 cents, octave errors caught). */
function measurePitch(x: Float32Array, from: number, named: number) {
  const to = Math.min(x.length, from + sec(0.4));
  const fit = (m: number) => {
    let best = { cents: 0, power: -1 };
    for (let c = -70; c <= 70; c += 5) {
      const f = hz(m) * 2 ** (c / 1200);
      if (f * 4 > RATE / 2) continue;
      const p = [1, 2, 3, 4].reduce((s, k) => s + power(x, from, to, f * k), 0);
      if (p > best.power) best = { cents: c, power: p };
    }
    return best;
  };
  const here = fit(named);
  const f = hz(named) * 2 ** (here.cents / 1200);
  const sum = (ks: number[]) =>
    ks.reduce(
      (s, k) => (f * k < RATE / 2 ? s + power(x, from, to, f * k) : s),
      0,
    );
  if (sum([1, 3, 5]) < sum([2, 4, 6]) * 0.03)
    return named + 12 + here.cents / 100;
  if (sum([0.5, 1.5, 2.5]) > sum([1, 2, 3]) * 0.25)
    return named - 12 + here.cents / 100;
  return named + here.cents / 100;
}

function peakOf(x: Float32Array) {
  let m = 0;
  for (const v of x) m = Math.max(m, Math.abs(v));
  return m;
}

function onset(x: Float32Array) {
  const peak = peakOf(x);
  return Math.max(0, x.findIndex((v) => Math.abs(v) > peak * 0.01) - 64);
}

function rms(x: Float32Array, from: number, to: number) {
  let sum = 0;
  const a = Math.max(0, Math.floor(from));
  const b = Math.min(x.length, Math.floor(to));
  for (let i = a; i < b; i++) sum += x[i]! ** 2;
  return Math.sqrt(sum / Math.max(1, b - a));
}

/** The level a note is matched by, from its attack. */
function levelOf(x: Float32Array, kind: Set["kind"]) {
  const start = onset(x);
  return kind === "held"
    ? rms(x, start + sec(0.5), start + sec(2.5))
    : rms(x, start, start + sec(0.5));
}

/** Cut from the attack to `seconds` or where it has died away 60 dB; fade in 1 ms, out 0.4 s. */
function cut(x: Float32Array, seconds: number) {
  const start = onset(x);
  let end = Math.min(x.length, start + sec(seconds));
  // 50 ms windows from the end back: stop at the first louder than −60 dB of the peak window.
  const step = sec(0.05);
  let loudest = 0;
  for (let at = start; at + step <= end; at += step)
    loudest = Math.max(loudest, rms(x, at, at + step));
  for (let at = end - step; at > start + sec(0.5); at -= step)
    if (rms(x, at, at + step) > loudest * 1e-3) {
      end = Math.min(end, at + step + sec(0.1));
      break;
    }
  const out = x.slice(start, end);
  const fadeIn = Math.min(44, out.length);
  for (let i = 0; i < fadeIn; i++) out[i]! *= i / fadeIn;
  const fadeOut = Math.min(sec(0.4), Math.floor(out.length / 4));
  for (let i = 0; i < fadeOut; i++) out[out.length - 1 - i]! *= i / fadeOut;
  return out;
}

// --- Shaping, as scripts/sounds/samples/shape-samples.ts does it to the default instruments (copied: that script
// runs on import and writes the app's samples).

function centsOff(x: Float32Array, from: number, to: number, midi: number) {
  let best = 0;
  let bestPower = -1;
  for (let c = -80; c <= 80; c += 2) {
    const f = hz(midi) * 2 ** (c / 1200);
    const p = [1, 2, 3].reduce((sum, k) => sum + power(x, from, to, f * k), 0);
    if (p > bestPower) [best, bestPower] = [c, p];
  }
  return best;
}

function envelope(x: Float32Array) {
  const step = sec(0.01);
  const values: number[] = [];
  for (let at = 0; at < x.length; at += step)
    values.push(rms(x, at, Math.min(x.length, at + 2 * step)));
  return { step, values };
}

function onset2(x: Float32Array) {
  const peak = peakOf(x);
  return Math.max(
    0,
    x.findIndex((v) => Math.abs(v) > peak * 0.02),
  );
}

/** Alto sax: start where the pitch has settled (within 8 cents of the held pitch), 20 ms fade in. */
function settle(x: Float32Array, midi: number): Float32Array | string {
  const start = onset2(x);
  const held = centsOff(x, start + sec(0.5), start + sec(1), midi);
  let at = 0;
  for (let t = 0; t <= 0.4; t += 0.01) {
    const from = start + sec(t);
    if (Math.abs(centsOff(x, from, from + sec(0.04), midi) - held) <= 8) {
      at = sec(t);
      break;
    }
  }
  if (at < sec(0.03)) return "settled already";
  const out = x.slice(start + at);
  const fade = sec(0.02);
  for (let i = 0; i < fade; i++) out[i]! *= i / fade;
  return out;
}

/** Baritone sax: put back a weak fundamental, at 30% of the first four harmonics' energy. */
function fundamental(x: Float32Array, midi: number): Float32Array | string {
  const start = onset2(x);
  const from = start + sec(0.3);
  const to = start + sec(0.8);
  const f0 = hz(midi) * 2 ** (centsOff(x, from, to, midi) / 1200);
  const parts = [1, 2, 3, 4].map((k) => power(x, from, to, f0 * k));
  const share = parts[0]! / parts.reduce((a, b) => a + b, 0);
  if (share >= 0.2) return `fundamental already ${Math.round(share * 100)}%`;
  const { step, values } = envelope(x);
  const k = Math.sqrt((0.3 / 0.7) * 2);
  const out = new Float32Array(x.length);
  const w = (2 * Math.PI * f0) / RATE;
  for (let i = 0; i < x.length; i++) {
    const pos = i / step;
    const a = Math.floor(pos);
    const e =
      (values[a] ?? 0) * (1 - (pos - a)) +
      (values[a + 1] ?? values[a] ?? 0) * (pos - a);
    out[i] = x[i]! + k * e * Math.sin(w * (i - start));
  }
  const before = peakOf(x);
  const after = peakOf(out);
  if (after > before)
    for (let i = 0; i < out.length; i++) out[i]! *= before / after;
  return out;
}

/** Clean electric guitar: hold the decay up, at most 7 dB. */
function sustain(x: Float32Array): Float32Array | string {
  const { step, values } = envelope(x);
  const start = Math.floor(onset2(x) / step);
  let top = start;
  for (let i = start; i < start + 15 && i < values.length; i++)
    if (values[i]! > values[top]!) top = i;
  const peak = values[top]!;
  const drop = 20 * Math.log10((values[top + 150] ?? 0) / peak);
  if (drop > -6) return `sustains already (${drop.toFixed(1)} dB at 1.5 s)`;
  const MAX = 10 ** (7 / 20);
  const FLOOR = peak * 10 ** (-36 / 20);
  const gains = values.map(() => 1);
  let held = 1;
  for (let i = top; i < values.length; i++) {
    if (values[i]! > FLOOR)
      held = Math.min(MAX, (peak / Math.max(values[i]!, 1e-9)) ** 0.35);
    gains[i] = held;
  }
  const smooth = gains.map((_, i) => {
    let sum = 0;
    let n = 0;
    for (
      let j = Math.max(0, i - 2);
      j <= Math.min(gains.length - 1, i + 2);
      j++, n++
    )
      sum += gains[j]!;
    return sum / n;
  });
  const out = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) {
    const pos = i / step;
    const a = Math.floor(pos);
    const g =
      (smooth[a] ?? 1) * (1 - (pos - a)) +
      (smooth[a + 1] ?? smooth[a] ?? 1) * (pos - a);
    out[i] = x[i]! * g;
  }
  const top2 = peakOf(out);
  if (top2 > 0.98) for (let i = 0; i < out.length; i++) out[i]! *= 0.98 / top2;
  return out;
}

const SHAPES: Record<
  string,
  (x: Float32Array, midi: number) => Float32Array | string
> = {
  "alto-sax": settle,
  "baritone-sax": fundamental,
  "electric-guitar": (x) => sustain(x),
};

// --- Tuning, as scripts/sounds/samples/retune-samples.ts does it (copied for the same reason).

function sampleAt(x: Float32Array, at: number, cutoff: number) {
  const taps = 24;
  const centre = Math.floor(at);
  let sum = 0;
  for (let i = centre - taps + 1; i <= centre + taps; i++) {
    if (i < 0 || i >= x.length) continue;
    const t = at - i;
    const w =
      0.42 +
      0.5 * Math.cos((Math.PI * t) / taps) +
      0.08 * Math.cos((2 * Math.PI * t) / taps);
    const arg = Math.PI * t * cutoff;
    sum += x[i]! * cutoff * (t === 0 ? 1 : Math.sin(arg) / arg) * w;
  }
  return sum;
}

function resample(x: Float32Array, ratio: number) {
  const out = new Float32Array(Math.floor(x.length / ratio));
  const cutoff = Math.min(1, 1 / ratio);
  for (let n = 0; n < out.length; n++) out[n] = sampleAt(x, n * ratio, cutoff);
  return out;
}

function withoutLowerLine(x: Float32Array, period: number) {
  const out = new Float32Array(x.length);
  for (let n = 0; n < x.length; n++)
    out[n] = 0.5 * (x[n]! + (n - period >= 0 ? sampleAt(x, n - period, 1) : 0));
  return out;
}

interface Tuned {
  x: Float32Array;
  /** Cents off before and after. */
  before: number;
  after: number;
  combed: boolean;
  /** Measured by attackCents (the bench found no steady part). */
  byAttack: boolean;
}

/** Retune until the bench reads within LIMIT (at most three passes), combing out a lower line once. */
/**
 * For a note too short for the bench to find a steady part (a high banjo or marimba note): its pitch
 * over 40–340 ms after the attack, by the first three harmonics, in 2-cent steps.
 */
function attackCents(x: Float32Array, midi: number) {
  const start = onset2(x);
  return centsOff(
    x,
    start + sec(0.04),
    Math.min(x.length, start + sec(0.34)),
    midi,
  );
}

function tune(x: Float32Array, midi: number): Tuned {
  let ref = measureReference(x, RATE, midi);
  if (!ref) {
    // Short notes: retune by the attack's pitch instead.
    const before = attackCents(x, midi);
    if (Math.abs(before) > LIMIT) x = resample(x, 2 ** (-before / 1200));
    return {
      x,
      before,
      after: attackCents(x, midi),
      combed: false,
      byAttack: true,
    };
  }
  const before = ref ? ref.centsFromNamed : Number.NaN;
  let combed = false;
  for (let pass = 0; pass < 3 && ref; pass++) {
    const comb = !combed && (ref.subOctave || ref.lowerLine > LOWER_LINE);
    const cents = Math.abs(ref.centsFromNamed) > LIMIT ? ref.centsFromNamed : 0;
    if (!comb && !cents) break;
    const level = rms(x, ref.start * RATE, ref.end * RATE);
    if (comb) {
      x = withoutLowerLine(x, RATE / ref.hz);
      combed = true;
    }
    if (cents) x = resample(x, 2 ** (-cents / 1200));
    const ratio = cents ? 2 ** (-cents / 1200) : 1;
    const now = rms(x, (ref.start * RATE) / ratio, (ref.end * RATE) / ratio);
    if (now > 0) for (let i = 0; i < x.length; i++) x[i]! *= level / now;
    ref = measureReference(x, RATE, midi);
  }
  return {
    x,
    before,
    after: ref ? ref.centsFromNamed : Number.NaN,
    combed,
    byAttack: false,
  };
}

/**
 * Peaks over `ceiling` brought down by a limiter (1.5 ms look-ahead, 80 ms release), so a sharp attack
 * no longer holds the whole note's level down. Returns the most it took off, in dB.
 */
function limit(x: Float32Array, ceiling: number) {
  const look = Math.round(0.0015 * RATE);
  const release = 1 - Math.exp(-1 / (0.08 * RATE));
  const need = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++)
    need[i] = Math.min(1, ceiling / Math.max(Math.abs(x[i]!), 1e-9));
  let gain = 1;
  let most = 1;
  for (let i = 0; i < x.length; i++) {
    let lowest = 1;
    for (let j = i; j <= i + look && j < x.length; j++)
      lowest = Math.min(lowest, need[j]!);
    gain = lowest < gain ? lowest : gain + (1 - gain) * release;
    most = Math.min(most, gain);
    x[i] = Math.max(-ceiling, Math.min(ceiling, x[i]! * gain));
  }
  return -20 * Math.log10(most);
}

/** Most a limiter may take off a note's attack; past this the whole note is quieter instead. */
const MAX_LIMIT_DB = 6;

/**
 * Scale to `target` level. Where that pushes the attack past PEAK, the limiter takes up to
 * MAX_LIMIT_DB off it; beyond that the note stays quieter (reported as peak-limited).
 */
function level(x: Float32Array, kind: Set["kind"], target: number) {
  const now = levelOf(x, kind);
  const want = target / Math.max(now, 1e-9);
  const room = (PEAK / Math.max(peakOf(x), 1e-9)) * 10 ** (MAX_LIMIT_DB / 20);
  const gain = Math.min(want, room);
  for (let i = 0; i < x.length; i++) x[i]! *= gain;
  const limitedDb = peakOf(x) > PEAK ? limit(x, PEAK) : 0;
  return {
    x,
    limitedDb,
    shortDb: want > room ? 20 * Math.log10(want / room) : 0,
  };
}

/**
 * Level and encode; the MP3 is measured again and the level corrected once (the encoder and the
 * limiter each take a little off).
 */
function levelAndEncode(
  x: Float32Array,
  kind: Set["kind"],
  target: number,
  path: string,
) {
  let out = level(x.slice(), kind, target);
  let bytes = encode(out.x);
  writeFileSync(path, bytes);
  const off = db(levelOf(decode(path), kind), target);
  if (Math.abs(off) > 0.2 && !out.shortDb) {
    out = level(x.slice(), kind, target * 10 ** (-off / 20));
    bytes = encode(out.x);
    writeFileSync(path, bytes);
  }
  return { bytes, limitedDb: out.limitedDb, shortDb: out.shortDb };
}

const BENCH_RATE = 48_000;
const WORK = join(tmpdir(), "practice-lab-alt-samples");

/** An MP3 decoded as the tuner bench decodes it (48 kHz, mono, afconvert's best converter). */
function decodeForBench(path: string) {
  mkdirSync(WORK, { recursive: true });
  const wav = join(WORK, "bench.wav");
  execFileSync("afconvert", [
    "-f",
    "WAVE",
    "-d",
    `LEF32@${BENCH_RATE}`,
    "-c",
    "1",
    "--src-complexity",
    "bats",
    "-r",
    "127",
    path,
    wav,
  ]);
  return readWav(wav);
}

// ---------------------------------------------------------------------------------------------------

/** Notes to keep: on the default's 3-semitone grid where the library is chromatic, else ≥3 apart. */
function pick(sources: Source[], grid: number[], low: number, high: number) {
  const inRange = sources.filter(
    (s) => s.midi >= low - 3 && s.midi <= high + 3,
  );
  if (!inRange.length) return [];
  const span = inRange.at(-1)!.midi - inRange[0]!.midi + 1;
  const dense = inRange.length >= span * 0.8;
  const base = grid[0] ?? low;
  if (dense) {
    const on = inRange.filter((s) => (((s.midi - base) % 3) + 3) % 3 === 0);
    const out = [...on];
    // The library's ends, where the grid stops more than a semitone short of them.
    const first = inRange[0]!;
    const last = inRange.at(-1)!;
    if (on.length && on[0]!.midi - first.midi >= 2) out.unshift(first);
    if (on.length && last.midi - on.at(-1)!.midi >= 2) out.push(last);
    return out;
  }
  const out: Source[] = [];
  for (const s of inRange)
    if (!out.length || s.midi - out.at(-1)!.midi >= 3) out.push(s);
  return out;
}

interface ManifestEntry {
  name: string;
  release: number;
  notes: number[];
  layers?: { velocity: number; files: Record<string, string[]> }[];
}

const defaults = JSON.parse(
  readFileSync(join(DEFAULTS, "manifest.json"), "utf8"),
) as {
  instruments: Record<string, ManifestEntry>;
};

const referenceCache = new Map<string, number>();
/** The median level of the instrument's default notes (the loud or only take of each). */
function reference(instrument: string, kind: Set["kind"]) {
  const key = `${instrument}/${kind}`;
  const have = referenceCache.get(key);
  if (have !== undefined) return have;
  const entry = defaults.instruments[instrument]!;
  const levels = entry.notes
    .map((m) => levelOf(decode(join(DEFAULTS, instrument, `${m}.mp3`)), kind))
    .sort((a, b) => a - b);
  const median = levels[levels.length >> 1]!;
  referenceCache.set(key, median);
  return median;
}

interface Row {
  file: string;
  midi: number;
  layer: number;
  centsBefore: number;
  byAttack: boolean;
  centsAfter: number;
  combed: boolean;
  shaped: string;
  levelDb: number;
  /** Taken off the attack by the limiter. */
  limitedDb: number;
  /** Left under the target because the limiter would have had to take more than MAX_LIMIT_DB. */
  shortDb: number;
  bytes: number;
}

const db = (a: number, b: number) => 20 * Math.log10(a / b);

function render(set: Set) {
  const meta = SAMPLED_INSTRUMENTS.find((i) => i.id === set.instrument)!;
  const entry = defaults.instruments[set.instrument]!;
  const all = set.sources();
  if (!all.length) throw new Error(`${set.id}: no source files found`);

  if (PROBE) {
    for (const source of all)
      for (const [tag, files] of source.takes) {
        const x = mix(files);
        const sounded = measurePitch(x, onset(x) + sec(0.3), source.midi);
        console.log(
          `${set.id.padEnd(18)} ${String(source.midi).padStart(3)} ${tag.padEnd(6)} measures ${sounded.toFixed(2)}  level ${levelOf(x, set.kind).toFixed(3)}  ${(x.length / RATE).toFixed(1)} s  ${basename(files[0]!)}`,
        );
      }
    return;
  }

  const chosen = pick(all, entry.notes, meta.low, meta.high);
  const dir = join(OUT, set.instrument, set.id);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const target = reference(set.instrument, set.kind);
  const layered = set.layers.length > 1;
  const loudIndex = set.layers.length - 1;
  const rel = (p: string) => `${set.instrument}/${set.id}/${p}`;
  const rows: Row[] = [];
  const dropped: string[] = [];
  const files = new Map<number, Map<number, string>>(); // midi → layer index → path under alt/

  for (const source of chosen) {
    for (let index = loudIndex; index >= 0; index--) {
      const layer = set.layers[index]!;
      // A note without the layer's own take borrows the nearest one it has (the tags' order).
      const tag = layer.tags.find((t) => source.takes.has(t));
      if (!tag) continue;
      const raw = mix(source.takes.get(tag)!);
      const sounded = measurePitch(raw, onset(raw) + sec(0.3), source.midi);
      const off = sounded - source.midi;
      // Within ¾ of a semitone (tune() puts it right); organs may read an octave low.
      if (
        Math.abs(off) > 0.75 &&
        !(set.subOctave && Math.abs(off + 12) <= 0.75)
      ) {
        dropped.push(`${source.midi} ${tag}: sounds ${sounded.toFixed(2)}`);
        continue;
      }
      let x: Float32Array = cut(raw, set.seconds);
      let shaped = "";
      const shape = SHAPES[set.instrument];
      if (shape) {
        const result = shape(x, source.midi);
        if (typeof result === "string") shaped = result;
        else {
          x = result;
          shaped = "shaped";
        }
      }
      const tuned = tune(x, source.midi);
      const path =
        index === loudIndex || !layered
          ? `${source.midi}.mp3`
          : `soft/${source.midi}-1.mp3`;
      mkdirSync(join(dir, "soft"), { recursive: true });
      const out = levelAndEncode(
        tuned.x,
        set.kind,
        target * layer.velocity,
        join(dir, path),
      );
      const bytes = out.bytes;
      rows.push({
        file: path,
        midi: source.midi,
        layer: index,
        centsBefore: tuned.before,
        centsAfter: tuned.after,
        combed: tuned.combed,
        byAttack: tuned.byAttack,
        shaped,
        levelDb: 0,
        limitedDb: out.limitedDb,
        shortDb: out.shortDb,
        bytes: bytes.length,
      });
      const byLayer = files.get(source.midi) ?? new Map<number, string>();
      byLayer.set(index, path);
      files.set(source.midi, byLayer);
    }
  }

  // Every note needs its plain sample (`<midi>.mp3`): copy the soft take where the loud is missing.
  for (const [midi, byLayer] of files) {
    if (byLayer.has(loudIndex)) continue;
    const soft = byLayer.values().next().value as string;
    copyFileSync(join(dir, soft), join(dir, `${midi}.mp3`));
    byLayer.set(-1, `${midi}.mp3`);
  }

  // Check every written file as the tuner bench reads it; drop what is still more than 10 cents off.
  for (const row of rows) {
    const y = decodeForBench(join(dir, row.file));
    const ref = measureReference(y, BENCH_RATE, row.midi);
    const decoded = decode(join(dir, row.file));
    row.centsAfter = ref ? ref.centsFromNamed : attackCents(decoded, row.midi);
    row.byAttack = !ref;
    const kept = levelOf(decoded, set.kind);
    row.levelDb = db(kept / set.layers[row.layer]!.velocity, target);
    if (Math.abs(row.centsAfter) > LIMIT) {
      dropped.push(
        `${row.file}: ${row.centsAfter.toFixed(1)} cents after tuning`,
      );
      rmSync(join(dir, row.file));
      files.get(row.midi)!.delete(row.layer);
      row.file = "";
    }
  }
  const live = rows.filter((r) => r.file);

  const notes = [...files.entries()]
    .filter(
      ([midi, byLayer]) => existsSync(join(dir, `${midi}.mp3`)) && byLayer.size,
    )
    .map(([midi]) => midi)
    .sort((a, b) => a - b);
  const manifest: ManifestEntry = {
    name: entry.name,
    release: entry.release,
    notes,
  };
  if (layered)
    manifest.layers = set.layers.map((layer, index) => ({
      velocity: layer.velocity,
      files: Object.fromEntries(
        notes
          .filter((m) => files.get(m)!.has(index))
          .map((m) => [String(m), [rel(files.get(m)!.get(index)!)]]),
      ),
    }));

  // Sizes: each layer, and the whole set.
  const sizeOf = (p: string) => statSync(join(dir, p)).size;
  const layerBytes = set.layers.map((_, index) =>
    notes.reduce((s, m) => {
      const p =
        files.get(m)!.get(index) ??
        (index === loudIndex ? `${m}.mp3` : undefined);
      return p ? s + sizeOf(p) : s;
    }, 0),
  );
  let total = 0;
  for (const name of readdirSync(dir, { recursive: true }) as string[])
    if (name.endsWith(".mp3")) total += sizeOf(name);

  for (const file of set.licenseFiles)
    copyFileSync(
      join(SRC, file),
      join(dir, `LICENSE-source${file.endsWith(".md") ? ".md" : ".txt"}`),
    );
  for (const extra of set.extraFiles ?? [])
    copyFileSync(extra.from, join(dir, extra.as));

  const fragment = {
    instrument: set.instrument,
    id: set.id,
    label: set.label,
    license: set.license,
    credit: set.credit,
    source: set.url,
    paths: "relative to ~/.cache/practice-lab-band-sound/alt/",
    bytes: total,
    entry: manifest,
  };
  writeFileSync(
    join(dir, "manifest-fragment.json"),
    `${JSON.stringify(fragment, null, 2)}\n`,
  );
  writeFileSync(
    join(dir, "CREDITS.md"),
    `# ${set.label}

**Credit line:** ${set.credit}

- Licence: ${set.license}
- Source: ${set.url}
- Rendered by scripts/sounds/samples/render-alt-samples.ts (Practice Lab): one note every 3 semitones or every recorded
  note, ${layered ? "a soft and a loud layer" : "one layer"}, cut to at most ${set.seconds} s with a fade,
  put in tune, levelled to the default ${entry.name.toLowerCase()}, encoded as mono MP3 (44.1 kHz, 80 kbps).
${set.notes ? `\n${set.notes}\n` : ""}`,
  );

  const measured = live.filter((r) => !Number.isNaN(r.centsAfter));
  const worst = Math.max(0, ...measured.map((r) => Math.abs(r.centsAfter)));
  const loud = live.filter((r) => r.layer === loudIndex);
  const levels = loud.map((r) => r.levelDb).sort((a, b) => a - b);
  const median = levels[levels.length >> 1] ?? Number.NaN;
  const offLevel = live.filter((r) => Math.abs(r.levelDb) > 1.5);
  const retuned = live.filter((r) => Math.abs(r.centsBefore) > LIMIT).length;
  const summary = {
    instrument: set.instrument,
    id: set.id,
    label: set.label,
    license: set.license,
    layers: set.layers.length,
    notes: notes.length,
    range: notes.length ? `${notes[0]}–${notes.at(-1)}` : "",
    files: live.length,
    kb: Math.round(total / 1024),
    layerKb: layerBytes.map((b) => Math.round(b / 1024)),
    overBudget: layerBytes.some((b) => b > LAYER_BUDGET),
    pitch: {
      measured: measured.length,
      unmeasured: live.length - measured.length,
      /** Too short for the bench: measured by the pitch of the attack instead. */
      byAttack: live.filter((r) => r.byAttack).length,
      retuned,
      combed: live.filter((r) => r.combed).length,
      worstCents: Number(worst.toFixed(1)),
    },
    level: {
      medianDb: Number(median.toFixed(2)),
      filesOff: offLevel.map(
        (r) =>
          `${r.file} ${r.levelDb.toFixed(1)} dB${r.shortDb ? ` (attack too sharp: ${r.shortDb.toFixed(1)} dB short)` : ""}`,
      ),
      /** Files whose attack the limiter brought down, and the most it took off. */
      limited: live.filter((r) => r.limitedDb > 0.1).length,
      mostLimitedDb: Number(
        Math.max(0, ...live.map((r) => r.limitedDb)).toFixed(1),
      ),
    },
    shaped: live.filter((r) => r.shaped === "shaped").length,
    dropped,
  };
  console.log(JSON.stringify(summary));
  return summary;
}

function main() {
  const report = join(OUT, "report.json");
  // --only replaces its own set's entry in the report and keeps the others.
  const summaries: { id: string }[] =
    ONLY && existsSync(report)
      ? (JSON.parse(readFileSync(report, "utf8")) as { id: string }[])
      : [];
  for (const set of SETS) {
    if (ONLY && set.id !== ONLY) continue;
    const summary = render(set);
    if (!summary) continue;
    const at = summaries.findIndex((s) => s.id === set.id);
    if (at >= 0) summaries[at] = summary;
    else summaries.push(summary);
  }
  if (PROBE) return;
  mkdirSync(OUT, { recursive: true });
  const order = SETS.map((s) => s.id);
  summaries.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  writeFileSync(report, `${JSON.stringify(summaries, null, 2)}\n`);
}

main();
