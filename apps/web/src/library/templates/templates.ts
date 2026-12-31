import { isTemplateAvailable } from "../../../../../templates/feature-flags";
import {
  CATEGORIES,
  ToolManifestSchema,
  parseToolFile,
  type Category,
  type Tool,
  type ToolManifest,
} from "@practice-lab/protocol";

/** What every page knows of a template. Its instructions and settings come with loadTemplate(). */
export type TemplateCard = Omit<ToolManifest, "instructions" | "settings">;

/**
 * A template as the app lists and searches it: its manifest (title, category, description),
 * without its HTML. loadTemplate() gives the whole tool when one is opened, so the app
 * doesn't download every template's HTML on the first visit.
 */
export interface Template {
  file: string;
  /** The manifest only; null when the file is invalid. */
  tool: { manifest: TemplateCard } | null;
}

type ManifestModule = { manifest: unknown } | { error: string };

// Templates live at the repo root (templates/) because the AI server will read them too.
// "?lab-manifest" gives just the manifest (template-manifests.ts); "?raw" the whole file, on demand.
const manifests = import.meta.glob<ManifestModule>(
  "../../../../../templates/*.html",
  { query: "?lab-manifest-card", import: "default", eager: true },
);
const sources = import.meta.glob<string>("../../../../../templates/*.html", {
  query: "?raw",
  import: "default",
});

const fileOf = (path: string) => path.replace(/^.*\/|\.html$/g, "");

export const TEMPLATES: Template[] = Object.entries(manifests)
  .filter(([path]) => isTemplateAvailable(fileOf(path)))
  .map(([path, value]) => {
    const file = fileOf(path);
    let tool: Template["tool"] = null;
    if ("error" in value)
      console.error(`Template ${file} is invalid:`, value.error);
    else {
      const parsed = ToolManifestSchema.safeParse(value.manifest);
      if (parsed.success) tool = { manifest: parsed.data };
      else console.error(`Template ${file} is invalid:`, parsed.error);
    }
    return { file, tool };
  })
  .sort((a, b) =>
    (a.tool?.manifest.title ?? a.file).localeCompare(
      b.tool?.manifest.title ?? b.file,
    ),
  );

const loaders = new Map(
  Object.entries(sources)
    .map(([path, load]) => [fileOf(path), load] as const)
    .filter(([file]) => isTemplateAvailable(file)),
);
const loading = new Map<string, Promise<Tool | null>>();
const loaded = new Map<string, Tool | null>();
/** Each template's file, by the very tool loadTemplate() made of it. A copy, an edit or a saved tool isn't here. */
const files = new WeakMap<Tool, { source: string; html: string }>();

/**
 * Templates merged into another one (6 and 10 December 2026). Saved routines, lesson plans and links that
 * name the old file open the tool it became.
 */
export const RETIRED_TEMPLATES: Readonly<Record<string, string>> = {
  "youtube-practice": "video-loop-practice",
  "silent-bar-drift": "gap-click-ramp",
  "note-reading-race": "note-reader",
  "chart-play-along": "chord-play-along",
  "tuner-long-tones": "chromatic-tuner",
  "pitch-match": "sing-back",
  "media-speed-trainer": "video-loop-practice",
  // 10 December 2026 (docs/plans/template-dedupe.md)
  "intonation-long-tones": "chromatic-tuner",
  "song-chord-map": "video-loop-practice",
  // 10 December 2026, Bryan (docs/plans/template-reduction.md)
  "improv-jam-tracks": "chord-play-along",
  "interval-reader": "note-reader",
  "chord-reader": "note-reader",
  "key-signature-writer": "key-signature-reader",
  // 11 December 2026, Bryan (docs/plans/template-reduction-2.md)
  "fretboard-finder": "fretboard-shapes",
  "scale-reader": "note-reader",
  "chord-quality-ear": "interval-ear",
  "scale-ear": "interval-ear",
  "pop-schema-ear": "interval-ear",
  "offbeat-click-ladder": "gap-click-ramp",
  "tempo-switch-practice": "gap-click-ramp",
  "wait-mode-play-along": "sight-reading-listen",
  // 12 December 2026, Bryan (docs/plans/template-reduction-3.md)
  "transcribe-helper": "video-loop-practice",
  "intonation-drone": "chromatic-tuner",
  "chord-voicing-lab": "chord-play-along",
  "spaced-repetition-quiz": "key-signature-reader",
};

/**
 * Templates taken out of the catalog with nothing to replace them. A tool someone customized from one
 * keeps its own copy and still runs; this only keeps its card saying it came from a template.
 */
export const REMOVED_TEMPLATES: ReadonlySet<string> = new Set([
  "twelve-tone-matrix", // 5 December 2026
  "tone-row-matrix", // 8 December 2026, Bryan
  // 10 December 2026, Bryan
  "metric-modulation-metronome",
  "echo-phrase",
  "functional-ear",
  "note-ear",
  "practice-timer",
  "vibrato-range-coach",
  "sight-reading-placement",
  "accidental-helper",
  "keyboard-note-finder",
  "roman-numeral-decoder",
]);

/** Settings that make a merged template open the way the retired one did (added under a routine's own values). */
export const RETIRED_PRESETS: Readonly<
  Record<string, Readonly<Record<string, string | number | boolean>>>
> = {
  "note-reading-race": { mode: "race" },
  "tuner-long-tones": { hold: true },
  "chart-play-along": { drums: "swing", bass: "walking" },
  // Long Tones was merged into Intonation Drone, which is Tuner and Drone's Drone now.
  "intonation-long-tones": {
    tool: "drone",
    measure: true,
    root: "Bb",
    droneHold: 4,
  },
  // Song Chord Map and the Speed Trainer were merged into Transcribe by Ear, which is My recording now.
  "song-chord-map": { source: "recording", speed: 100 },
  // The Speed Trainer always sped up, from 60% unless its routine said otherwise.
  "media-speed-trainer": { source: "recording", trainer: true, from: 60 },
  "improv-jam-tracks": {
    progression: "Dm7 G7 Cmaj7 Cmaj7",
    drums: "swing",
    bass: "walking",
    keys: "5",
    scale: "keyboard",
  },
  "interval-reader": { read: "intervals" },
  "chord-reader": { read: "chords" },
  "key-signature-writer": { task: "write" },
  // 11 December 2026, Bryan (docs/plans/template-reduction-2.md)
  "fretboard-finder": { tool: "finder" },
  "scale-reader": { read: "scales" },
  "chord-quality-ear": { hear: "chords" },
  "scale-ear": { hear: "scales" },
  "pop-schema-ear": { hear: "progressions" },
  "offbeat-click-ladder": { drill: "offbeats" },
  "tempo-switch-practice": { drill: "switch" },
  "wait-mode-play-along": { play: "wait" },
  // 12 December 2026, Bryan (docs/plans/template-reduction-3.md)
  "transcribe-helper": { source: "recording" },
  "intonation-drone": { tool: "drone" },
  "chord-voicing-lab": {
    shapes: "guitar",
    progression: "Dm7 G7 Cmaj7 A7",
    bpm: 70,
  },
};

/** Settings a retired template named differently from the one it was merged into: old key to new key. */
export const RETIRED_KEYS: Readonly<
  Record<string, Readonly<Record<string, string>>>
> = {
  "chart-play-along": { chart: "progression", groove: "drums" },
  "youtube-practice": { video: "link" },
  "intonation-long-tones": {
    key: "root",
    temperament: "tuning",
    hold: "droneHold",
  },
  "improv-jam-tracks": { show: "scale" },
  "key-signature-writer": { most: "writeMost" },
  // 11 December 2026, Bryan (docs/plans/template-reduction-2.md)
  "fretboard-finder": {
    mode: "finderMode",
    maxFret: "finderFrets",
    play: "finderPlay",
  },
  "scale-reader": {
    types: "scaleTypes",
    direction: "scaleDirection",
  },
  "chord-quality-ear": { mode: "chordPlay" },
  "offbeat-click-ladder": { bpm: "offbeatBpm", bars: "offbeatBars" },
  "tempo-switch-practice": { bars: "switchBars" },
  "wait-mode-play-along": { mode: "waitMode" },
  // 12 December 2026, Bryan (docs/plans/template-reduction-3.md)
  "transcribe-helper": { gap: "recordingGap" },
  "media-speed-trainer": { gap: "recordingGap" },
  "intonation-drone": { hold: "droneHold" },
  "chord-voicing-lab": { instrument: "shapes" },
};

/**
 * Every id a saved tool's `basedOn` may name for a template: today's, merged ones and removed ones. A copy
 * keeps its own HTML and still runs; this keeps its card saying it came from a template.
 */
export const TEMPLATE_IDS: ReadonlySet<string> = new Set([
  ...TEMPLATES.flatMap((t) => (t.tool ? [t.tool.manifest.id] : [])),
  ...Object.keys(RETIRED_TEMPLATES),
  ...REMOVED_TEMPLATES,
]);

/**
 * The templates retired into `file`, following a template retired into one that was retired in turn:
 * their saved progress is what the merged tool can read with lab.carried(). [] for most templates.
 */
export function retiredInto(file: string): string[] {
  const into = (from: string): string => {
    const next = RETIRED_TEMPLATES[from];
    return next === undefined || next === from ? from : into(next);
  };
  return Object.keys(RETIRED_TEMPLATES).filter(
    (from) => from !== file && into(from) === file,
  );
}

/** The template a file name means now: itself, or the one it was merged into. */
export const currentTemplate = (file: string) =>
  loaders.has(file) ? file : (RETIRED_TEMPLATES[file] ?? file);

/** A template's manifest by file name, following merged templates. */
export const templateManifest = (file: string) =>
  TEMPLATES.find((t) => t.file === currentTemplate(file))?.tool?.manifest;

/** A template's whole tool (manifest and HTML), loaded the first time; null when there's no valid template by that name. */
export function loadTemplate(name: string): Promise<Tool | null> {
  const file = currentTemplate(name);
  let tool = loading.get(file);
  if (!tool) {
    const load = loaders.get(file);
    tool = !load
      ? Promise.resolve(null)
      : load().then((source) => {
          try {
            const parsed = parseToolFile(source);
            files.set(parsed, { source, html: parsed.html });
            return parsed;
          } catch (error) {
            console.error(`Template ${file} is invalid:`, error);
            return null;
          }
        });
    loading.set(file, tool);
    // A failed download (offline) is forgotten, so opening the template again retries.
    tool.then(
      (result) => loaded.set(file, result),
      () => loading.delete(file),
    );
  }
  return tool;
}

/** The file of a tool that is one of the site's templates as it was loaded; undefined for any other tool. */
export function templateSource(tool: Tool): string | undefined {
  const file = files.get(tool);
  return file?.html === tool.html ? file.source : undefined;
}

/** The template's tool if loadTemplate() has already loaded it, so a page can draw it without waiting; undefined until then. */
export function loadedTemplate(file: string): Tool | null | undefined {
  return loaded.get(currentTemplate(file));
}

/** Every template's file, for building tools in the browser (the AI prompt includes them). */
export function loadTemplateSources(): Promise<
  { file: string; source: string }[]
> {
  return Promise.all(
    TEMPLATES.map(async ({ file }) => ({
      file,
      source: await loaders.get(file)!(),
    })),
  );
}

/** Templates grouped by category, in the order categories are defined. Invalid files go last. */
export function groupByCategory(templates: Template[]) {
  const groups: { category: Category | "Invalid"; templates: Template[] }[] =
    [];
  for (const category of [...CATEGORIES, "Invalid" as const]) {
    const members = templates.filter(
      (t) => (t.tool?.manifest.category ?? "Invalid") === category,
    );
    if (members.length) groups.push({ category, templates: members });
  }
  return groups;
}
