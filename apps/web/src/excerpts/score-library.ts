import { apiFetch } from "@practice-lab/protocol";
import { SANDBOX_ORIGIN } from "../config";

/**
 * The score library: free-licensed scores and tabs served with the sandbox at /scores/
 * (apps/sandbox/public/scores, built by scripts/score-library/build.mjs; sources and licences in
 * docs/plans/score-library.md). The passage picker lists the formats it reads. It fails soft: if
 * the manifest can't be fetched the list is just empty, and a file that won't load is an error on
 * that one choice only.
 */
export type LibraryFormat =
  | "musicxml"
  | "guitar-pro"
  | "text-tab"
  | "midi"
  | "abc";

export type LibraryEntry = {
  id: string;
  file: string;
  format: LibraryFormat;
  title: string;
  composer: string;
  instrument: string;
  level: string;
  license: string;
  licenseUrl: string;
  source: string;
  sourceUrl: string;
  credit: string;
  clef?: string;
};

export const LIBRARY_BASE = `${SANDBOX_ORIGIN}/scores/`;

const FORMAT_LABEL: Record<LibraryFormat, string> = {
  musicxml: "score",
  "guitar-pro": "Guitar Pro",
  "text-tab": "tab",
  midi: "MIDI",
  abc: "ABC",
};

let cached: Promise<LibraryEntry[]> | null = null;

/** Every library file, or [] when the library can't be reached. */
export function loadLibrary(fetcher?: typeof fetch): Promise<LibraryEntry[]> {
  cached ??= apiFetch("read", `${LIBRARY_BASE}manifest.json`, undefined, {
    fetch: fetcher,
  })
    .then((r) => {
      if (!r.ok) throw new Error(`manifest ${r.status}`);
      return r.json();
    })
    .then((data: { files?: unknown }) =>
      Array.isArray(data.files)
        ? (data.files as LibraryEntry[]).filter(
            (e) =>
              e &&
              typeof e.file === "string" &&
              typeof e.title === "string" &&
              !e.file.includes(".."),
          )
        : [],
    )
    .catch(() => {
      cached = null; // try again next time
      return [];
    });
  return cached;
}

/** "Waltz, Op. 241 No. 1 — Carulli (guitar, tab)": how a choice reads in a list. */
export function libraryLabel(e: LibraryEntry): string {
  const surname =
    e.composer
      .replace(/\s*\(.*\)$/, "")
      .split(/[ ,]/)
      .filter(Boolean)
      .at(-1) ?? e.composer;
  return `${e.title} — ${surname} (${FORMAT_LABEL[e.format]})`;
}

/** One library file as something readScoreFile reads. */
export async function fetchLibraryFile(
  e: LibraryEntry,
  fetcher?: typeof fetch,
) {
  const response = await apiFetch("read", LIBRARY_BASE + e.file, undefined, {
    fetch: fetcher,
  });
  if (!response.ok)
    throw new Error("That library file isn't available right now.");
  const buffer = await response.arrayBuffer();
  return {
    name: e.file.split("/").pop()!,
    size: buffer.byteLength,
    arrayBuffer: async () => buffer,
  };
}

/** Group entries for a <select>: by instrument, easiest first, then by title. */
export function groupLibrary(
  entries: LibraryEntry[],
): [string, LibraryEntry[]][] {
  const LEVEL = { easy: 0, medium: 1, hard: 2 } as Record<string, number>;
  const NAMES: Record<string, string> = {
    guitar: "Guitar",
    bass: "Bass",
    piano: "Piano",
    voice: "Voice and piano",
    melody: "Melodies",
    violin: "Violin and fiddle",
    viola: "Viola (alto clef)",
    cello: "Cello (bass clef)",
    strings: "String quartet",
  };
  const groups = new Map<string, LibraryEntry[]>();
  for (const e of entries) {
    const name = NAMES[e.instrument] ?? "Other";
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name)!.push(e);
  }
  for (const list of groups.values())
    list.sort(
      (a, b) =>
        (LEVEL[a.level] ?? 1) - (LEVEL[b.level] ?? 1) ||
        a.title.localeCompare(b.title),
    );
  const order = Object.values(NAMES);
  return [...groups.entries()].sort(
    (a, b) => order.indexOf(a[0]) - order.indexOf(b[0]),
  );
}
