import type { Onset } from "../input/analysis";
import type { Mic } from "../input/mic";
import { fileText } from "../saving/text";
import { musicXmlFromMxl, xmlText } from "../saving/zip";
import { parseAbc } from "./abc";
import { matchReading } from "./match";
import { parseMidi } from "./midi";
import { parseMusicXml } from "./musicxml";
import { melodyPassage, type MelodyInput } from "./passage";
import { NoteTracker, type TrackerOptions } from "./tracker";

export { matchReading, type HeardNote, type ReadingOptions, type ReadingResult, type WrittenNote } from "./match";
export { NoteTracker, type TrackerOptions } from "./tracker";
export { parseAbc } from "./abc";
export { parseMidi } from "./midi";
export { parseMusicXml } from "./musicxml";
export { melodyExcerpt, melodyPassage, type MelodyInput, type MelodyNote } from "./passage";

/** Largest score file read (MIDI, ABC or MusicXML). */
export const MAX_SCORE_BYTES = 5 * 1024 * 1024;

export type ScoreKind = "abc" | "midi" | "musicxml";

/** Which reader a file needs, from its first bytes, then its name. */
export function scoreKind(name: string, bytes: Uint8Array): ScoreKind | null {
  if (bytes[0] === 0x4d && bytes[1] === 0x54 && bytes[2] === 0x68 && bytes[3] === 0x64) return "midi"; // MThd
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) return "musicxml"; // a ZIP: .mxl
  const head = new TextDecoder().decode(bytes.subarray(0, 400)).replace(/^﻿/, "").trimStart();
  if (head.startsWith("<")) return "musicxml";
  if (/\.(abc|txt)$/i.test(name) || /^(X|T|M|L|K):/m.test(head)) return "abc";
  if (/\.(mid|midi)$/i.test(name)) return "midi";
  if (/\.(musicxml|xml|mxl)$/i.test(name)) return "musicxml";
  return null;
}

/** The melody of a score file, as a melody (title, meter, key, notes) plus what was left out. */
export async function readMelody(
  file: Blob | { name: string; bytes: Uint8Array } | string,
): Promise<MelodyInput & { composer?: string; dropped: string[]; kind: ScoreKind }> {
  if (typeof file === "string") return { ...parseAbc(file), kind: "abc" };
  const name = "name" in file && typeof file.name === "string" ? file.name : "Untitled";
  const bytes: Uint8Array =
    file instanceof Blob ? new Uint8Array(await file.arrayBuffer()) : file.bytes;
  if (bytes.length > MAX_SCORE_BYTES) throw new Error("This file is too large for a melody (at most 5 MB).");
  const kind = scoreKind(name, bytes);
  if (kind === "midi") return { ...parseMidi(bytes, name), kind };
  if (kind === "musicxml") {
    const text = bytes[0] === 0x50 && bytes[1] === 0x4b ? await musicXmlFromMxl(bytes) : xmlText(bytes);
    const melody = parseMusicXml(text);
    return { ...melody, title: melody.title === "Untitled" ? name.replace(/\.[^.]+$/, "") : melody.title, kind };
  }
  if (kind === "abc") {
    const melody = parseAbc(fileText(bytes));
    return { ...melody, title: melody.title === "Untitled" ? name.replace(/\.[^.]+$/, "") : melody.title, kind };
  }
  throw new Error("Choose a MusicXML (.musicxml, .mxl), MIDI (.mid) or ABC (.abc) file.");
}

/** `lab.reading`: check a melody played on any instrument against what's written. */
export function createReading(mic: Mic, pickPassage?: (file: File) => Promise<unknown>) {
  return Object.freeze({
    /** Whether this page's passage picker takes a file from the tool (`pickPassage`). Show the button only then. */
    canPickPassage: !!pickPassage,
    /**
     * Give a score file the musician chose in the tool (Guitar Pro, MusicXML or text tab, whole scores with any
     * number of parts) to the app's passage picker above the tool. A short file with one part is used at once;
     * otherwise the picker asks for the part and bars. Either way the tool starts again with it as
     * `lab.excerpt`. Rejects with words to show when the file can't be read. Needs `"excerpt": true`.
     */
    async pickPassage(file: File) {
      if (!pickPassage) throw new Error("Use Import above the tool to open a file.");
      await pickPassage(file);
    },
    /**
     * Notes heard on the microphone, made from `lab.mic`'s pitch readings and attacks. Start the
     * microphone yourself (`await lab.mic.start()` in a click). `.notes(now?)` gives them so far,
     * `.clear()` forgets them, `.stop()` stops following the microphone, `onNote(cb)` hears each one.
     */
    listen(
      options: TrackerOptions & {
        ignoreOnset?: (time: number, onset: Onset) => boolean;
        ignorePitch?: (time: number, pitch: number) => boolean;
      } = {},
    ) {
      const tracker = new NoteTracker(options);
      // `ignorePitch` skips readings that aren't the player's, such as the tool's own click ringing.
      const offPitch = mic.onPitch((r) => {
        const pitch = r.midi + r.cents / 100;
        if (!options.ignorePitch?.(r.time, pitch)) tracker.pitch(r.time, pitch);
      });
      // `ignoreOnset` skips attacks that aren't the player's, such as the tool's own click; it gets
      // the attack's `level` and `bright` too, to tell a quiet echo from a real attack on the beat.
      const offOnset = mic.onOnset((o) => {
        if (!options.ignoreOnset?.(o.time, o)) tracker.onset(o.time);
      });
      return {
        notes: (now?: number) => tracker.notes(now),
        flush: () => tracker.flush(),
        clear: () => tracker.clear(),
        onNote: (listener: Parameters<NoteTracker["onNote"]>[0]) => tracker.onNote(listener),
        stop() {
          offPitch();
          offOnset();
        },
      };
    },
    /** Line up heard notes with written ones and judge each: see REFERENCE.md. */
    match: matchReading,
    /**
     * Read a score file the musician opened (`<input type="file">`), or ABC text: a passage with the
     * same fields and helpers as `lab.excerpt`, plus `dropped` (what a melody leaves out) and `kind`.
     */
    async open(file: Blob | string) {
      const melody = await readMelody(file);
      return Object.freeze({ ...melodyPassage(melody), composer: melody.composer, dropped: melody.dropped, kind: melody.kind });
    },
    /** A passage from a melody written as data: { title, meter, key, clef, tempo, notes: [{ start, length, midi }] }. */
    passage: (melody: MelodyInput) => melodyPassage(melody),
    /** ABC text as a passage (built-in tunes). */
    abc(text: string) {
      const melody = parseAbc(text);
      return Object.freeze({ ...melodyPassage(melody), composer: melody.composer, dropped: melody.dropped, kind: "abc" as const });
    },
  });
}
