/**
 * Builds the band's walking-bass phrases from JJazzLab's jjSwing phrase database (by Jerome
 * Lelasseux, LGPL 2.1; https://github.com/jjazzboss/JJazzLab): about 1,200 bars of real walking bass
 * and two-feel lines, each recorded over a written chord progression. Keeps every note as played
 * (time, length, loudness) with the chords it was played over; music/walking-phrases.ts finds the ones
 * whose chords move the way the chart's do and moves them to the chart's key.
 *
 *   npx tsx scripts/sounds/band/build-bass-phrases.ts [--report]
 *
 * Needs the three MIDI files from JJazzLab's
 * plugins/JJSwing/src/main/resources/org/jjazz/jjswing/bass/db/ (WalkingBassMidiDB.mid,
 * WalkingBass2feelAMidiDB.mid, WalkingBass2feelBMidiDB.mid; 84 KB) in
 * ~/.cache/practice-lab-band-sound/jjazzlab/db/, and its LICENSE in ~/.cache/practice-lab-band-sound/jjazzlab/.
 * The output is LGPL 2.1 too: it ships as its own file with the licence beside it.
 */
import { copyFile, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { resolve } from "node:path";
import { Chord } from "tonal";
import type {
  BassPhraseFile,
  BassPhraseSession,
} from "../../../packages/sdk/src/music/bass/walking-phrases";

const SOURCE = resolve(homedir(), ".cache/practice-lab-band-sound/jjazzlab");
const OUT = resolve("apps/sandbox/public/sounds/ms-basic");
const REPORT = process.argv.includes("--report");
const FILES = {
  walking: ["WalkingBassMidiDB.mid"],
  "two-feel": ["WalkingBass2feelAMidiDB.mid", "WalkingBass2feelBMidiDB.mid"],
} as const;

interface Note {
  tick: number;
  midi: number;
  length: number;
  velocity: number;
}
interface Text {
  tick: number;
  text: string;
}

function parseMidi(data: Uint8Array) {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const division = view.getUint16(12);
  const tracks = view.getUint16(10);
  const notes: Note[] = [];
  const texts: Text[] = [];
  let p = 14;
  for (let track = 0; track < tracks; track++) {
    const end = p + 8 + view.getUint32(p + 4);
    let q = p + 8;
    let tick = 0;
    let status = 0;
    const on = new Map<number, { tick: number; velocity: number }>();
    const varint = () => {
      let value = 0;
      for (;;) {
        const byte = data[q++]!;
        value = (value << 7) | (byte & 127);
        if (!(byte & 128)) return value;
      }
    };
    while (q < end) {
      tick += varint();
      const byte = data[q]!;
      if (byte === 0xff) {
        const type = data[q + 1]!;
        q += 2;
        const length = varint();
        if (type === 1 || type === 6)
          texts.push({
            tick,
            text: new TextDecoder("latin1").decode(
              data.subarray(q, q + length),
            ),
          });
        q += length;
      } else if (byte === 0xf0 || byte === 0xf7) {
        q += 1;
        const length = varint();
        q += length;
      } else {
        if (byte & 128) {
          status = byte;
          q++;
        }
        const kind = status & 0xf0;
        if (kind === 0xc0 || kind === 0xd0) q += 1;
        else {
          const note = data[q]!;
          const velocity = data[q + 1]!;
          q += 2;
          if (kind === 0x90 && velocity > 0) on.set(note, { tick, velocity });
          else if (kind === 0x80 || kind === 0x90) {
            const start = on.get(note);
            if (start) {
              on.delete(note);
              notes.push({
                tick: start.tick,
                midi: note,
                length: tick - start.tick,
                velocity: start.velocity,
              });
            }
          }
        }
      }
    }
    p = end;
  }
  return {
    division,
    notes: notes.sort((a, b) => a.tick - b.tick),
    texts: texts.sort((a, b) => a.tick - b.tick),
  };
}

/** JJazzLab's chord spelling as one Tonal reads: "Eb7M" → "Ebmaj7", "G-7" → "Gm7", "C7sus" → "C7sus4". */
export function tonalSymbol(text: string): string | null {
  const symbol = text
    .trim()
    .replace(/^([A-G][#b]?)-/, "$1m")
    .replace(/7M|M7/, "maj7")
    .replace(/sus(?!\d)/, "sus4");
  const [main] = symbol.split("/");
  return Chord.get(main!).empty ? null : symbol;
}

const round = (value: number, places = 3) =>
  Math.round(value * 10 ** places) / 10 ** places;

async function build(kind: keyof typeof FILES) {
  const sessions: BassPhraseSession[] = [];
  const unknown = new Set<string>();
  for (const file of FILES[kind]) {
    const { division, notes, texts } = parseMidi(
      new Uint8Array(await readFile(resolve(SOURCE, "db", file))),
    );
    const markers = texts.filter((t) => t.text.startsWith("_"));
    for (let i = 0; i < markers.length - 1; i++) {
      const start = markers[i]!.tick;
      const end = markers[i + 1]!.tick;
      const bars = Math.round((end - start) / division / 4);
      const inSession = (tick: number) => tick >= start && tick < end;
      const tags = texts
        .filter((t) => t.tick === start && t.text.startsWith("#"))
        .map((t) => t.text.slice(1).trim().toLowerCase());
      const chords: [number, string][] = [];
      let bad = false;
      for (const t of texts) {
        if (!inSession(t.tick) || !/^[A-G]/.test(t.text)) continue;
        const symbol = tonalSymbol(t.text);
        if (!symbol) {
          unknown.add(t.text);
          bad = true;
          continue;
        }
        // Chords sit on whole beats.
        chords.push([Math.round((t.tick - start) / division), symbol]);
      }
      // A live note may start a little before the session's first beat.
      const sessionNotes = notes.filter(
        (n) =>
          n.tick >= start - division * 0.2 && n.tick < end - division * 0.2,
      );
      if (bad || !chords.length || chords[0]![0] !== 0 || !sessionNotes.length)
        continue;
      const target = tags.find((t) => t.startsWith("tn="));
      sessions.push({
        id: `${kind === "walking" ? "" : file.includes("feelA") ? "2FA" : "2FB"}${markers[i]!.text}`,
        bars,
        tags: tags.filter((t) => !t.startsWith("tn=")),
        ...(target ? { target: Number(target.slice(3)) } : {}),
        chords,
        notes: sessionNotes.map((n) => [
          round((n.tick - start) / division),
          n.midi,
          round(n.length / division, 2),
          n.velocity,
        ]),
      });
    }
  }
  if (unknown.size)
    console.warn(
      `${kind}: sessions skipped for chords Tonal can't read: ${[...unknown].join(", ")}`,
    );
  return sessions;
}

async function main() {
  await rm(resolve(OUT, "bass-phrases"), { recursive: true, force: true });
  await mkdir(resolve(OUT, "bass-phrases"), { recursive: true });
  const listed: Record<string, string> = {};
  let bytes = 0;
  for (const kind of Object.keys(FILES) as (keyof typeof FILES)[]) {
    const sessions = await build(kind);
    const file: BassPhraseFile = {
      version: 1,
      style: kind,
      source: "JJazzLab jjSwing phrase database (LGPL 2.1)",
      sessions,
    };
    const path = `bass-phrases/${kind}.json`;
    const text = JSON.stringify(file);
    await writeFile(resolve(OUT, path), text);
    bytes += text.length;
    listed[kind] = path;
    const bars = sessions.reduce((sum, s) => sum + s.bars, 0);
    const notes = sessions.reduce((sum, s) => sum + s.notes.length, 0);
    console.log(
      `${kind.padEnd(9)} ${sessions.length} sessions, ${bars} bars, ${notes} notes, ${(text.length / 1024).toFixed(0)} KB`,
    );
    if (REPORT)
      for (const s of sessions.slice(0, 3))
        console.log(
          `   ${s.id} [${s.tags.join(", ")}] ${s.chords.map(([b, c]) => `${b}:${c}`).join(" ")}`,
        );
  }
  await copyFile(
    resolve(SOURCE, "LICENSE"),
    resolve(OUT, "bass-phrases", "LICENSE-LGPL-2.1.txt"),
  );
  await writeFile(
    resolve(OUT, "bass-phrases", "README.md"),
    `# Walking-bass phrases

walking.json and two-feel.json are the walking-bass and two-feel phrase databases of **JJazzLab**'s
jjSwing rhythm engine, by Jerome Lelasseux (https://github.com/jjazzboss/JJazzLab, files
plugins/JJSwing/src/main/resources/org/jjazz/jjswing/bass/db/WalkingBassMidiDB.mid,
WalkingBass2feelAMidiDB.mid and WalkingBass2feelBMidiDB.mid), converted from MIDI to JSON by
scripts/sounds/band/build-bass-phrases.ts in the Practice Lab repository: the same notes, timings, velocities and
chord symbols, with chord spellings changed to the ones Tonal reads.

They are licensed under the GNU Lesser General Public License, version 2.1 (LICENSE-LGPL-2.1.txt beside
this file). They are a separate data file that Practice Lab loads at run time: you may replace them
with your own version of the same format, and the app uses it. The original files are available from
the JJazzLab repository above; ask Practice Lab for the converted ones if that repository is ever gone.
`,
  );
  const manifestPath = resolve(OUT, "manifest.json");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8")) as {
    bassPhrases?: Record<string, string>;
    license?: string;
  };
  manifest.bassPhrases = listed;
  const note =
    "; walking-bass phrases from JJazzLab (LGPL 2.1, see bass-phrases/)";
  if (manifest.license && !manifest.license.includes("JJazzLab"))
    manifest.license += note;
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
  const licensePath = resolve(OUT, "LICENSE.md");
  const marker = "\n\n---\n\n# Walking-bass phrases: JJazzLab\n";
  const license = (await readFile(licensePath, "utf8")).split(marker)[0]!;
  await writeFile(
    licensePath,
    `${license}${marker}
The walking-bass and two-feel phrases in bass-phrases/*.json come from **JJazzLab** by Jerome
Lelasseux (https://github.com/jjazzboss/JJazzLab) and are licensed under the GNU Lesser General Public
License 2.1, not the licences above. See bass-phrases/README.md and bass-phrases/LICENSE-LGPL-2.1.txt.
`,
  );
  console.log(`total ${(bytes / 1024).toFixed(0)} KB of bass phrases`);
}

void main();
