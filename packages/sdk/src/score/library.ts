/**
 * `lab.library`: the score library that comes with Practice Lab. Free-licensed scores and tabs
 * (public domain, CC0 or CC BY), served next to the SDK at /scores/ on the sandbox origin: MusicXML,
 * Guitar Pro, text tab, MIDI and ABC, for guitar, bass, piano, voice, strings and melodies. Each
 * entry carries its licence and credit; show `credit` and `license` wherever a tool shows the piece.
 *
 * Fails soft: if the library can't be reached (offline, a downloaded copy of a tool) `list()` gives
 * [] and the tool just doesn't offer it.
 */

import { apiFetch } from "@practice-lab/protocol";

export type LibraryFormat =
  | "musicxml"
  | "guitar-pro"
  | "text-tab"
  | "midi"
  | "abc";

export type LibraryEntry = {
  /** Stable id, e.g. "carulli-waltz-op241-1-guitar-tab". */
  id: string;
  /** Path inside the library, e.g. "tab/carulli-waltz-op241-1-guitar.txt". */
  file: string;
  format: LibraryFormat;
  title: string;
  composer: string;
  /** guitar, bass, piano, voice, melody, violin, viola, cello or strings. */
  instrument: string;
  /** easy, medium or hard. */
  level: string;
  clef?: string;
  /** "Public domain", "CC0 1.0", "CC BY 3.0" or "CC BY 4.0", and a link to it. */
  license: string;
  licenseUrl: string;
  source: string;
  sourceUrl: string;
  /** Who to thank, e.g. "Typeset by Stephen Rhen for the Mutopia Project". */
  credit: string;
  /** Set on the ABC copies of Play It as Written's built-in tunes. */
  builtIn?: string;
  bytes: number;
};

export type LibraryFilter = {
  format?: LibraryFormat | LibraryFormat[];
  instrument?: string | string[];
  level?: string | string[];
};

/** Where the library is served from, relative to the sandbox origin. */
export const SCORE_LIBRARY_PATH = "/scores/";

const asList = <T>(v: T | T[] | undefined) =>
  v === undefined ? null : Array.isArray(v) ? v : [v];

export function createLibrary(
  base: URL = new URL(SCORE_LIBRARY_PATH, import.meta.url),
  fetcher?: typeof fetch
) {
  let manifest: Promise<LibraryEntry[]> | null = null;
  const ask = (file: string) =>
    apiFetch("once", new URL(file, base), undefined, { fetch: fetcher });
  const load = () =>
    (manifest ??= ask("manifest.json")
      .then((r) => {
        if (!r.ok) throw new Error(`manifest ${r.status}`);
        return r.json();
      })
      .then((data: { files?: unknown }) =>
        Array.isArray(data?.files)
          ? (data.files as LibraryEntry[]).filter(
              (e) =>
                e &&
                typeof e.file === "string" &&
                typeof e.title === "string" &&
                !e.file.includes("..")
            )
          : []
      )
      .catch(() => {
        manifest = null;
        return [] as LibraryEntry[];
      }));

  return Object.freeze({
    /**
     * The library's files, optionally only some formats, instruments or levels:
     * `await lab.library.list({ format: ["musicxml", "midi", "abc"], instrument: "guitar" })`.
     * [] when the library can't be reached.
     */
    async list(filter: LibraryFilter = {}): Promise<LibraryEntry[]> {
      const formats = asList(filter.format);
      const instruments = asList(filter.instrument);
      const levels = asList(filter.level);
      return (await load()).filter(
        (e) =>
          (!formats || formats.includes(e.format)) &&
          (!instruments || instruments.includes(e.instrument)) &&
          (!levels || levels.includes(e.level))
      );
    },
    /**
     * One file as a File (with its name), ready for `lab.reading.open(file)`, `<lab-sheet>.load(file)`
     * or `lab.excerpt`-style readers. Takes an entry or its id.
     */
    async open(entry: LibraryEntry | string): Promise<File> {
      const found =
        typeof entry === "string"
          ? (await load()).find((e) => e.id === entry)
          : entry;
      if (!found) throw new Error("That piece isn't in the library.");
      const response = await ask(found.file);
      if (!response.ok)
        throw new Error("That library file isn't available right now.");
      return new File(
        [await response.arrayBuffer()],
        found.file.split("/").pop()!
      );
    },
    /** The file's address, e.g. for a download link. */
    url: (entry: LibraryEntry) => new URL(entry.file, base).href,
    /** "Title — Composer (credit, licence)": a one-line credit to show with the piece. */
    creditLine: (e: LibraryEntry) =>
      `${e.title} — ${e.composer}. ${e.credit} (${e.license}).`,
  });
}

export type Library = ReturnType<typeof createLibrary>;

let shared: Library | null = null;
/** The one library `lab.library` and `<lab-sheet picker>` share (one manifest fetch). */
export const defaultLibrary = () => (shared ??= createLibrary());
