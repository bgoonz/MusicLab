import {
  type CarryOn,
  type ChordAnalysis,
  type MediaState,
  type Transcription,
} from "@practice-lab/protocol";
import { t } from "../../../i18n";
import { holdPage } from "../../../services/tools/tool-busy";
import { appToken } from "../../../services/sign-in/app-token";
import {
  CANCELLED_MESSAGE,
  findingChords,
} from "../../chord-chart/chord-analysis";
import {
  NOTES_WAIT_MS,
  notesAreOffered,
  notesOfferedNow,
} from "../../transcription/hosted-parts";
import type { StemReader } from "../../transcription/media-transcribe";
import {
  STOPPED_MESSAGE,
  hearingSong,
  monoSamples,
} from "../../transcription/transcribe";
import { mediaMarkerKey } from "../markers/markerStore";
import { loadStems, separationOf, stemSamples, type StemSet } from "../stems/stems";
import { createEars, type Ears, type OpenSong } from "./ears";
import type { SongAsks } from "./hear-song";
import {
  allSongs,
  dropSong,
  keepSong,
  songFile,
  type KeptSong,
} from "./kept-songs";

/**
 * Song Studio's work goes on after its page is left (Bryan, 31 December 2026). While the tool works it tells the app
 * what is still to come (lab.media.carryOn). Left before that is done, the app finishes it here: it waits for the
 * parts, hears what is missing, writes the score, and says so on whatever page the musician is on (song-notice.tsx).
 *
 * Whatever is heard is kept by what was asked for, so the tool gets the same answers at once when the song is opened
 * again: nothing is sent, paid for or counted twice. After a reload a job the note service took is asked after again; a
 * separation can't be, because its answer comes on the connection the reload closed.
 */
/** What finishing a song needs, loaded as the work starts: a page that is left may have no connection by then. */
let helping: ReturnType<typeof loadHelpers> | null = null;
const loadHelpers = () =>
  Promise.all([import("./hear-song"), import("./song-notice")]).then(
    ([hear, notice]) => ({ hear, notice }),
  );
const helpers = () =>
  (helping ??= loadHelpers().catch((error: unknown) => {
    helping = null;
    throw error;
  }));

type Range = Parameters<SongAsks["transcribe"]>[0];
type Progress = (fraction: number) => void;

interface Run {
  promise: Promise<unknown>;
  progress: Set<Progress>;
}

export interface Work {
  kept: KeptSong;
  file: File;
  /** On this device too (kept-songs.ts), not only in memory. */
  stored: boolean;
  runs: Map<string, Run>;
  /** The page with the song open, while there is one. */
  front: object | null;
  /** The app is finishing it. */
  going: boolean;
  /** This tab's hold on it (`lock`). */
  locked?: Promise<boolean>;
  unlock?: () => void;
}

const works = new Map<string, Work>();
const listeners = new Set<() => void>();
/** Told whenever a song is ready, has failed, is opened or is let go. */
export function onSongs(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
const tell = () => {
  for (const listener of listeners) listener();
};

/** Song Studio has shown it: only what was heard stays, so opening the song again costs nothing. */
function shown(work: Work) {
  work.kept.status = "opened";
  work.stored = true;
  void keepSong(work.kept);
}
const save = (work: Work) =>
  work.stored ? keepSong(work.kept) : Promise.resolve();
/** Keeps the song on the device from now on, its sound with it. */
function store(work: Work) {
  if (work.stored) return save(work);
  work.stored = true;
  return keepSong(work.kept, work.file);
}

// ---------- What was heard ----------

const tenth = (seconds: number | undefined) =>
  seconds === undefined ? "" : Math.round(seconds * 10);

/**
 * What an answer is kept by. A band's notes from its separated parts are better than from the whole song, so they also
 * answer for it: a song opened again asks before the player has found its parts.
 */
export function answerIds(
  kind: "analyze" | "transcribe",
  range: Partial<Range>,
  separated: boolean,
): string[] {
  const at = `${tenth(range.from)}-${tenth(range.to)}`;
  if (!range.instruments)
    return [`${kind}|${range.stem ?? ""}|${range.lines ? "lines" : ""}|${at}`];
  const id = (from: string) =>
    `${kind}|${range.instruments!.join(",")}|${JSON.stringify(range.models ?? {})}|${from}|${at}`;
  return separated ? [id("parts")] : [id("parts"), id("whole")];
}

/** The answer kept, the one on its way, or a new one from `run`. `again`: asked for anew, as by Listen again. */
export function askOnce<T>(
  work: Work,
  ids: string[],
  run: (progress: Progress) => Promise<T>,
  onProgress?: Progress,
  again = false,
): Promise<T> {
  for (const id of ids) {
    const going = work.runs.get(id);
    if (going) {
      if (onProgress) going.progress.add(onProgress);
      return going.promise as Promise<T>;
    }
    if (!again && id in work.kept.answers)
      return Promise.resolve(work.kept.answers[id] as T);
  }
  const id = ids.at(-1)!;
  const progress = new Set(onProgress ? [onProgress] : []);
  const promise = run((fraction) => {
    for (const each of progress) each(fraction);
  }).then(
    (answer) => {
      work.runs.delete(id);
      work.kept.answers[id] = answer;
      void save(work);
      return answer;
    },
    (error: unknown) => {
      work.runs.delete(id);
      throw error;
    },
  );
  work.runs.set(id, { promise, progress });
  return promise;
}

/** The note service's jobs for a song. From when one is taken, the song is on the device: a reload loses nothing. */
const jobsOf = (work: Work) => ({
  get: (asked: string) => work.kept.jobs[asked] ?? null,
  set(asked: string, job: string | null) {
    if (job) {
      work.kept.jobs[asked] = job;
      void lock(work);
      void store(work);
    } else {
      delete work.kept.jobs[asked];
      void save(work);
    }
  },
});

// ---------- While Song Studio is on the page ----------

/** Pages with a song at work, so what goes on behind them waits its turn on this device. */
const fronts = new Set<object>();

export interface SongFrame extends Ears {
  /** lab.media.carryOn: what is still to come, or null when it is done. */
  carryOn(plan: CarryOn | null): void;
  /** The instruments whose notes the app has, or is writing, for the song open now (MediaState `kept`). */
  kept(): MediaState["kept"];
  /** The page is left: what is still to come goes on here. */
  leave(): void;
  /** The tool ended some other way (Reset): nothing goes on. */
  end(): void;
}

/** The ears of one Song Studio page, whose answers are kept while it works. */
export function createSongFrame(
  song: OpenSong,
  env: { idToken(): Promise<string | null>; mayHearParts(): boolean },
): SongFrame {
  const me = {};
  let work: Work | null = null;
  let release: (() => void) | null = null;
  /** What this page asked since the song was opened: asked a second time, it wants to hear it anew. */
  let asked = new Set<string>();
  let running = 0;
  /** How often this page stopped listening: what was asked after the last time is still wanted. */
  let stops = 0;
  const plain = createEars(song, env);
  let ears = plain;
  /** The ears of a song the app may go on with: what they were asked still ends well once the page is gone. */
  const earsOf = (mine: Work) => {
    let last = { state: song.state(), stems: song.stems() };
    const now = () => {
      if (mine.front === me)
        last = { state: song.state(), stems: song.stems() };
      return last;
    };
    return createEars(
      {
        file: () => mine.file,
        state: () => now().state,
        stems: () => now().stems,
      },
      { ...env, jobs: jobsOf(mine) },
    );
  };

  const keyNow = () => {
    const file = song.file() as File | null;
    const state = song.state();
    return file && state?.loaded && state.duration
      ? mediaMarkerKey(
          { name: file.name.slice(0, 200), size: file.size },
          state.duration,
        )
      : null;
  };
  /** The song's work ends with this page, or stays for the next visit when the app had gone on with it. */
  const settle = () => {
    release?.();
    release = null;
    fronts.delete(me);
    const done = work;
    if (!done || done.going) return;
    letLock(done);
    if (done.kept.left) shown(done);
    else if (done.stored) {
      done.stored = false;
      void dropSong(done.kept.key);
    }
  };
  /** The app goes on with the song, when there is something left to do. */
  const handOver = () => {
    const left = work;
    if (
      !left ||
      !fronts.has(me) ||
      !(left.kept.plan.write || separationOf(left.kept.key))
    )
      return;
    left.front = null;
    left.kept.told = false;
    left.kept.at = Date.now();
    void goOn(left, env.idToken);
  };
  const letGo = () => {
    const was = work;
    work = null;
    ears = plain;
    asked = new Set();
    if (!was) return;
    if (was.front === me) was.front = null;
    if (!was.going && was.kept.status !== "opened") works.delete(was.kept.key);
  };

  async function ask<T>(
    kind: "analyze" | "transcribe",
    range: Partial<Range>,
    run: (progress: Progress) => Promise<T>,
    onProgress?: Progress,
  ): Promise<T> {
    running++;
    const asOf = stops;
    try {
      const mine = work;
      if (!mine || mine.kept.key !== keyNow())
        return await run(onProgress ?? (() => {}));
      // Opened again with parts on the device: the tool hears of them first, and doesn't write the whole song meanwhile.
      if (mine.kept.separated && !song.stems())
        mine.kept.separated = await partsShown(song);
      const ids = answerIds(kind, range, Boolean(song.stems()));
      const again = asked.has(ids.at(-1)!);
      asked.add(ids.at(-1)!);
      for (;;) {
        let joined = true;
        try {
          return await askOnce(
            mine,
            ids,
            (progress) => {
              joined = false;
              return run(progress);
            },
            onProgress,
            again,
          );
        } catch (error) {
          // Stopped, then asked again at once (a song whose parts arrive as it opens): the answer joined was the
          // stopped one's. It is still wanted, so it is heard anew.
          if (!joined || stops !== asOf || !wasStopped(error)) throw error;
        }
      }
    } finally {
      running--;
    }
  }

  return {
    transcribe: (range, onProgress) =>
      ask(
        "transcribe",
        range as Partial<Range>,
        (progress) => ears.transcribe(range, progress),
        onProgress,
      ),
    analyze: (range, onProgress) =>
      ask(
        "analyze",
        range,
        (progress) => ears.analyze(range, progress),
        onProgress,
      ),
    cancel() {
      // As a page starts to listen it stops what it listened to before: never what the app is hearing for it.
      if (!running) return;
      stops++;
      ears.cancel();
    },
    carryOn(plan) {
      const key = keyNow();
      if (work && work.kept.key !== key) {
        // One the app had gone on with before: they were told they would hear when it is ready.
        if (work.kept.left) handOver();
        settle();
        letGo();
      }
      const file = song.file() as File | null;
      if (!plan || !key || !file || song.state()?.source === "link") {
        // Opened again with nothing left to do: Song Studio has shown it.
        const there = key && !work ? works.get(key) : null;
        if (there?.kept.left && !there.going && !there.front) shown(there);
        return settle();
      }
      void helpers()
        .then(({ notice }) => notice.showSongs())
        .catch(() => {});
      release ??= holdPage();
      fronts.add(me);
      if (!work) {
        work = works.get(key) ?? null;
        if (!work) {
          work = {
            kept: {
              key,
              name: file.name.slice(0, 200),
              duration: song.state()!.duration,
              plan,
              status: "working",
              why: "",
              left: false,
              told: false,
              separated: false,
              score: null,
              answers: {},
              jobs: {},
              at: Date.now(),
            },
            file,
            stored: false,
            runs: new Map(),
            front: me,
            going: false,
          };
          works.set(key, work);
        }
        work.front = me;
        work.file = file;
        ears = earsOf(work);
        tell();
      }
      work.kept.plan = plan;
      if (work.kept.status === "opened") {
        // Worked on again: from the next job on, its sound is kept again too.
        work.kept.status = "working";
        work.stored = false;
      }
      if (song.stems()) work.kept.separated = true;
    },
    kept() {
      const key = keyNow();
      const mine = key ? works.get(key) : null;
      const instruments = mine?.kept.left && mine.kept.plan.instruments;
      if (!mine || !instruments || !instruments.length) return undefined;
      // Only what they already sent: anything else needs their press again.
      const asked = `transcribe|${instruments.join(",")}|`;
      const has = (ids: Iterable<string>) =>
        [...ids].some((id) => id.startsWith(asked));
      return mine.going ||
        has(mine.runs.keys()) ||
        has(Object.keys(mine.kept.answers))
        ? { instruments: [...instruments] }
        : undefined;
    },
    leave() {
      handOver();
      this.end();
    },
    end() {
      settle();
      letGo();
    },
  };
}

/** Whether the tool knows its song's parts are there, within three seconds; if not, it hears the song as it is. */
async function partsShown(song: OpenSong): Promise<boolean> {
  for (let i = 0; i < 30; i++) {
    if (song.state()?.stems?.status === "ready") return true;
    await pause(100);
  }
  return false;
}

// ---------- After it ----------

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
/** Something else needed this device's one listener. Nothing is wrong with the song. */
const wasStopped = (error: unknown) =>
  error instanceof Error &&
  [CANCELLED_MESSAGE, STOPPED_MESSAGE].includes(error.message);
const STOPS_MOST = 10;

let hearing = false;
/**
 * Listening on this device, one song at a time, and never while another song on the page is being worked on or another
 * tool listens: starting would stop it.
 */
async function inTurn<T>(work: Work, hear: () => Promise<T>): Promise<T> {
  for (let stops = 0; ; stops++) {
    while (
      !work.front &&
      (hearing || fronts.size || findingChords() || hearingSong())
    )
      await pause(500);
    hearing = true;
    try {
      return await hear();
    } catch (error) {
      if (!wasStopped(error) || stops >= STOPS_MOST || work.front) throw error;
    } finally {
      hearing = false;
    }
    await pause(1000);
  }
}

/**
 * One tab at a time works on a song that is on the device: the note service gives its answer once. False when another
 * has it. Held until `letLock`, or until the page goes.
 */
function lock(work: Work): Promise<boolean> {
  const locks = globalThis.navigator?.locks;
  if (!locks) return Promise.resolve(true);
  return (work.locked ??= new Promise<boolean>((resolve) => {
    locks
      .request(
        `practice-lab:song:${work.kept.key}`,
        { ifAvailable: true },
        (got) => {
          resolve(Boolean(got));
          return got
            ? new Promise<void>((done) => (work.unlock = done))
            : undefined;
        },
      )
      .catch(() => resolve(true));
  }));
}
function letLock(work: Work) {
  work.unlock?.();
  work.unlock = work.locked = undefined;
}

/** Finishes a song whose page was left, then says so. Opened again meanwhile, the page takes over. */
export async function goOn(
  work: Work,
  idToken: () => Promise<string | null>,
): Promise<void> {
  if (work.going) return;
  work.going = true;
  const release = holdPage();
  const { kept } = work;
  kept.status = "working";
  kept.left = true;
  kept.told = false;
  kept.why = "";
  const failed = (why: string) => {
    kept.status = "failed";
    kept.why = why;
  };
  const ours = await lock(work);
  if (ours) {
    await store(work);
    for (let again = true; again; ) {
      again = false;
      try {
        await finish(work, failed, idToken);
      } catch (error) {
        // Opened, and left once more before this noticed: on with it.
        if (words(error) === OPENED) again = !work.front;
        else failed(words(error));
      }
    }
  }
  work.going = false;
  release();
  letLock(work);
  if (!ours) {
    // Another tab is on it, and tells them there.
    if (!work.front) works.delete(kept.key);
    return;
  }
  kept.at = Date.now();
  // On the page by now: the tool says how it went, or has already.
  if (work.front && !fronts.has(work.front)) shown(work);
  else await save(work);
  tell();
}

/** Song Studio has the song open again, and asks for the rest itself. */
const OPENED = "Opened again.";
const words = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

/**
 * What the note service takes, known before a job it has is asked after: a job is found by what was asked for, and asked
 * otherwise the song would be sent and counted again. As long as the notes are to be had, and no longer.
 */
async function offerKnown(work: Work) {
  const until = Date.now() + NOTES_WAIT_MS;
  while (!work.front && Date.now() < until) {
    await notesAreOffered();
    if (notesOfferedNow() !== null) return;
    await pause(5000);
  }
}

async function finish(
  work: Work,
  failed: (why: string) => void,
  idToken: () => Promise<string | null>,
): Promise<void> {
  const { kept } = work;
  let parts: StemSet | null = null;
  let trouble = "";
  try {
    parts = (await separationOf(kept.key)) ?? (await loadStems(kept.key));
  } catch (error) {
    trouble = words(error);
  }
  kept.separated = Boolean(parts);
  if (trouble && (kept.plan.written || !kept.plan.write))
    return failed(trouble);
  if (kept.plan.write) {
    if (Object.keys(kept.jobs).length) await offerKnown(work);
    const read = parts
      ? stemSamples(parts, async (blob) =>
          monoSamples(await blob.arrayBuffer()),
        )
      : null;
    const { hear } = await helpers();
    const heard = await hear.hearSong(
      kept.plan,
      kept.separated,
      kept.duration,
      asksOf(work, () => read, idToken),
    );
    if (heard.trouble === OPENED) throw new Error(OPENED);
    kept.score = hear.scoreOf(heard, kept.plan);
    trouble ||= heard.trouble;
  }
  if (!kept.score && !parts)
    return failed(trouble || t("No clear notes or chords were heard."));
  kept.status = "ready";
  kept.why = trouble;
}

/** What `hearSong` asks for, answered as the tool's own requests are. Opened again meanwhile, the tool asks from there. */
function asksOf(
  work: Work,
  stems: StemReader,
  idToken: () => Promise<string | null>,
): SongAsks {
  const { duration } = work.kept;
  const state = {
    loaded: true,
    duration,
    start: 0,
    end: duration,
  } as MediaState;
  const ears = createEars(
    { file: () => work.file, state: () => state, stems },
    { idToken, jobs: jobsOf(work), mayHearParts: () => true },
  );
  const parted = Boolean(stems());
  const ask = async <T>(
    ids: string[],
    run: (progress: Progress) => Promise<T>,
  ): Promise<T> => {
    if (work.front) throw new Error(OPENED);
    try {
      return await askOnce(work, ids, run);
    } catch (error) {
      // What the tool had asked for as it closed was stopped by another tool's listening: heard again, in turn.
      if (!wasStopped(error) || work.front) throw error;
      return askOnce(work, ids, run);
    }
  };
  return {
    analyze: (range) =>
      ask<ChordAnalysis>(answerIds("analyze", range, parted), (progress) =>
        inTurn(work, () => ears.analyze(range, progress)),
      ),
    transcribe: (range) =>
      ask<Transcription>(answerIds("transcribe", range, parted), (progress) =>
        // The service's work takes nothing from this device.
        range.instruments
          ? ears.transcribe(range, progress)
          : inTurn(work, () => ears.transcribe(range, progress)),
      ),
  };
}

// ---------- On the next visit ----------

let resumed: Promise<void> | null = null;
/**
 * The songs left on this device, once a page: a job the note service took is asked after again, and one that ended with
 * the page says so.
 */
export function resumeSongs(): Promise<void> {
  return (resumed ??= (async () => {
    for (const kept of await allSongs()) {
      if (works.has(kept.key)) continue;
      const file =
        kept.status === "opened"
          ? new File([], kept.name)
          : await songFile(kept.key, kept.name);
      // Its sound is gone (the browser cleared it): there is nothing to open or go on with.
      if (!file) {
        void dropSong(kept.key);
        continue;
      }
      const work: Work = {
        kept,
        file,
        stored: true,
        runs: new Map(),
        front: null,
        going: false,
      };
      if (kept.status === "working") {
        const jobs = Object.keys(kept.jobs).length > 0;
        // Another tab is on it, and tells them there.
        if (!(await lock(work))) continue;
        works.set(kept.key, work);
        if (jobs) {
          void goOn(work, appToken);
          continue;
        }
        if (kept.left) {
          kept.status = "failed";
          kept.why = t("Practice Lab was closed before it was finished.");
          await keepSong(kept);
        } else {
          // Closed by somebody looking at it: what was heard stays, and there is nothing to tell.
          kept.left = true;
          shown(work);
        }
        letLock(work);
      } else works.set(kept.key, work);
    }
    tell();
  })());
}

const unseen = (work: Work) => !work.front && work.kept.status !== "opened";
/** The newest song the musician hasn't been told of, finished or failed. */
export function songToTell(): Work | null {
  return (
    [...works.values()]
      .filter(
        (work) =>
          unseen(work) &&
          !work.going &&
          !work.kept.told &&
          ["ready", "failed"].includes(work.kept.status),
      )
      .sort((a, b) => b.kept.at - a.kept.at)[0] ?? null
  );
}

/** The notice was answered or closed. The song stays for Song Studio. */
export function toldOf(work: Work) {
  work.kept.told = true;
  void save(work);
  tell();
}

/** Its parts were deleted in Settings: what was written from them isn't opened by itself any more. */
export async function forgetSong(key: string): Promise<void> {
  const work = works.get(key);
  if (work?.front || work?.going) return;
  works.delete(key);
  await dropSong(key);
  tell();
}

let wanted: string | null = null;
const openers = new Set<() => void>();
/** Opens a song in the Song Studio on the page. False when there is none: the next one shows it by itself. */
export function openSong(work: Work): boolean {
  wanted = work.kept.key;
  toldOf(work);
  for (const open of openers) open();
  return openers.size > 0;
}
export function onOpenSong(open: () => void): () => void {
  openers.add(open);
  return () => openers.delete(open);
}

/** The song Song Studio shows as it opens: the one pressed on, or the newest it hasn't shown, finished or not. */
export async function songToShow(may: () => boolean): Promise<File | null> {
  await resumeSongs();
  if (!may()) return null;
  const all = [...works.values()].filter(unseen);
  const next =
    all.find((work) => work.kept.key === wanted) ??
    all.sort((a, b) => b.kept.at - a.kept.at)[0];
  wanted = null;
  if (!next) return null;
  next.kept.told = true;
  void save(next);
  tell();
  return next.file;
}
