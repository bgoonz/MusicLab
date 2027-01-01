import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CarryOn, MediaState } from "@practice-lab/protocol";

/** Song Studio's work goes on after its page is left (31 December 2026). */
const note = (time: number, midi = 60) => ({ time, midi, duration: 0.4 });
const each = <T>(one: () => T) => Array.from({ length: 32 }, one);
const chart = {
  seconds: 16,
  offset: 0,
  end: 16,
  tuning: 0,
  tempo: 120,
  beats: Array.from({ length: 32 }, (_, i) => i * 0.5),
  chroma: each(() => [1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0]),
  bass: each(() => [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
  energy: each(() => 0.5),
  level: 0.5,
};
const mock = vi.hoisted(() => ({
  heard: [] as string[],
  cancels: 0,
  finding: false,
  offered: false,
  token: null as null | (() => Promise<string | null>),
  answer: null as null | ((asked: string) => Promise<unknown>),
  separating: null as Promise<unknown> | null,
  parts: null as unknown,
  songs: new Map<string, { status: string }>(),
  files: new Map<string, Blob>(),
}));
vi.mock("./ears", () => ({
  createEars: (_: unknown, env: { idToken(): Promise<string | null> }) => {
    mock.token = env.idToken;
    const hear = async (kind: string, range: Record<string, unknown>) => {
      const what = `${kind}:${String(range.stem ?? range.instruments ?? "song")}`;
      mock.heard.push(what);
      const answer = await mock.answer?.(what);
      if (answer) return answer;
      return kind === "analyze"
        ? chart
        : {
            notes: Array.from({ length: 16 }, (_, i) => note(i * 0.5)),
            seconds: 16,
            truncated: false,
            level: 0.5,
          };
    };
    return {
      transcribe: (range: Record<string, unknown>) => hear("notes", range),
      analyze: (range: Record<string, unknown>) => hear("analyze", range),
      cancel: () => void mock.cancels++,
    };
  },
}));
vi.mock("./song-notice", () => ({ showSongs: () => {} }));
vi.mock("../stems/stems", () => ({
  separationOf: () => mock.separating,
  loadStems: async () => mock.parts,
  stemSamples: () => async () => new Float32Array(1),
}));
vi.mock("../../transcription/transcribe", () => ({
  STOPPED_MESSAGE: "Stopped listening.",
  hearingSong: () => false,
  monoSamples: async () => new Float32Array(1),
}));
vi.mock("../../chord-chart/chord-analysis", () => ({
  CANCELLED_MESSAGE: "Stopped finding the chords.",
  findingChords: () => mock.finding,
}));
vi.mock("../../transcription/hosted-parts", () => ({
  NOTES_WAIT_MS: 480_000,
  notesAreOffered: async () => {
    mock.heard.push("offer");
    mock.offered = true;
  },
  notesOfferedNow: () => mock.offered || null,
}));
vi.mock("./kept-songs", () => ({
  allSongs: async () => [...mock.songs.values()],
  keepSong: async (song: { key: string; status: string }, file?: Blob) => {
    mock.songs.set(song.key, structuredClone(song));
    if (file) mock.files.set(song.key, file);
    else if (song.status === "opened") mock.files.delete(song.key);
  },
  dropSong: async (key: string) => {
    mock.songs.delete(key);
    mock.files.delete(key);
  },
  songFile: async (key: string) => mock.files.get(key) ?? null,
}));

type SongWork = typeof import("./song-work");
let work: SongWork;
const file = () => new File(["abc"], "tune.mp3");
const loaded = { loaded: true, duration: 16, start: 0, end: 16 } as MediaState;
const plan: CarryOn = {
  title: "Tune",
  write: true,
  written: false,
  whole: false,
  layout: "auto",
  strums: true,
};
const env = { idToken: async () => null, mayHearParts: () => true };
const page = (state: MediaState = loaded, song = file()) => {
  const stems: { read: null | (() => Promise<Float32Array>) } = { read: null };
  return Object.assign(
    work.createSongFrame(
      { file: () => song, state: () => state, stems: () => stems.read },
      env,
    ),
    { stems },
  );
};
const range = { from: 0, to: 16 };
const later = () => {
  let done!: (value?: unknown) => void;
  let fail!: (error: Error) => void;
  const promise = new Promise((resolve, reject) => {
    done = resolve;
    fail = reject;
  });
  promise.catch(() => {});
  return { promise, done, fail };
};
const told = () =>
  vi.waitFor(() => {
    const song = work.songToTell();
    if (!song) throw new Error("not told yet");
    return song;
  });

beforeEach(async () => {
  vi.resetModules();
  Object.assign(mock, {
    heard: [],
    cancels: 0,
    finding: false,
    offered: false,
    token: null,
    answer: null,
    separating: null,
    parts: null,
  });
  mock.songs.clear();
  mock.files.clear();
  work = await import("./song-work");
});

describe("a song whose page is left", () => {
  it("is finished by the app, joining what the tool had asked for, and then told of", async () => {
    const chords = later();
    mock.answer = async (what) =>
      what.startsWith("analyze") ? (await chords.promise, null) : null;
    const tool = page();
    tool.carryOn(plan);
    const asked = tool.analyze(range, () => {});
    tool.leave();
    expect(work.songToTell()).toBeNull();
    chords.done();
    await asked;
    const song = await told();
    expect(song.kept.why).toBe("");
    expect(song.kept.status).toBe("ready");
    expect(song.kept.score).toContain("<score-partwise");
    // The chords once, though both wanted them.
    expect(mock.heard).toEqual(["analyze:song", "notes:song"]);
    // On the device until it is opened.
    expect(mock.songs.get(song.kept.key)!.status).toBe("ready");
    expect(mock.files.size).toBe(1);
  });

  it("gives Song Studio the same answers when it is opened again, hearing and sending nothing twice", async () => {
    const band = { ...plan, instruments: ["voice", "drums"] as never };
    const first = page();
    first.carryOn(band);
    first.leave();
    await told();
    const heard = [...mock.heard];
    expect(heard).toContain("notes:voice,drums");

    expect(await work.songToShow(() => true)).toBeInstanceOf(File);
    expect(work.songToTell()).toBeNull();
    const again = page();
    expect(again.kept()).toEqual({ instruments: ["voice", "drums"] });
    again.carryOn(band);
    await again.analyze(range, () => {});
    await again.transcribe(
      { ...range, instruments: ["voice", "drums"] },
      () => {},
    );
    expect(mock.heard).toEqual(heard);
    again.carryOn(null);
    const [kept] = mock.songs.values();
    expect(kept!.status).toBe("opened");
    // Its sound doesn't stay, and it isn't opened by itself any more.
    expect(mock.files.size).toBe(0);
    again.leave();
    expect(await work.songToShow(() => true)).toBeNull();

    // Listen again hears it anew.
    const third = page();
    third.carryOn(band);
    await third.analyze(range, () => {});
    await third.analyze(range, () => {});
    expect(mock.heard.length).toBe(heard.length + 1);
  });

  it("waits for a separation, then writes each part", async () => {
    const parts = later();
    mock.separating = parts.promise;
    const tool = page();
    tool.carryOn(plan);
    tool.leave();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(mock.heard).toEqual([]);
    parts.done({});
    const song = await told();
    expect(song.kept.separated).toBe(true);
    expect(mock.heard).toEqual([
      "analyze:song",
      "notes:vocals",
      "analyze:drums",
      "notes:other",
      "notes:bass",
    ]);
  });

  it("says why when the separation fails and the song was written already", async () => {
    const parts = later();
    mock.separating = parts.promise;
    const tool = page();
    tool.carryOn({ ...plan, written: true });
    tool.leave();
    parts.fail(new Error("The separation didn't work."));
    const song = await told();
    expect(song.kept).toMatchObject({
      status: "failed",
      why: "The separation didn't work.",
    });
  });

  it("leaves nothing behind when it was done, reset, or came from a link", async () => {
    const done = page();
    done.carryOn(plan);
    done.carryOn(null);
    done.leave();
    const reset = page();
    reset.carryOn(plan);
    reset.end();
    const link = page({ ...loaded, source: "link" } as MediaState);
    link.carryOn(plan);
    link.leave();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(mock.heard).toEqual([]);
    expect(mock.songs.size).toBe(0);
    expect(work.songToTell()).toBeNull();
  });

  it("holds the page only while it works", async () => {
    const { pageHeld } = await import("../../../services/tools/tool-busy");
    const tool = page();
    expect(pageHeld()).toBe(false);
    tool.carryOn(plan);
    expect(pageHeld()).toBe(true);
    tool.leave();
    expect(pageHeld()).toBe(true);
    await told();
    expect(pageHeld()).toBe(false);
  });

  it("opened again before it is done, the page takes over and nobody is told", async () => {
    const chords = later();
    mock.answer = async (what) =>
      what.startsWith("analyze") ? (await chords.promise, null) : null;
    const tool = page();
    tool.carryOn(plan);
    tool.leave();
    await vi.waitFor(() => expect(mock.heard).toEqual(["analyze:song"]));
    const again = page();
    again.carryOn(plan);
    const analysis = again.analyze(range, () => {});
    chords.done();
    await analysis;
    await again.transcribe({ ...range, lines: true }, () => {});
    again.carryOn(null);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(mock.heard).toEqual(["analyze:song", "notes:song"]);
    expect(work.songToTell()).toBeNull();
    expect([...mock.songs.values()][0]!.status).toBe("opened");
  });

  it("isn't stopped by the next Song Studio page starting to listen", () => {
    const tool = page();
    tool.cancel();
    expect(mock.cancels).toBe(0);
    tool.carryOn(plan);
    void tool.analyze(range, () => {});
    tool.cancel();
    expect(mock.cancels).toBe(1);
  });
});

describe("asked again as the first is stopped", () => {
  const STOPPED = "Stopped finding the chords.";
  const open = () => {
    const song = page();
    song.carryOn(plan);
    const first = later();
    const answers = [first.promise];
    mock.answer = async () => answers.shift();
    return { song, first };
  };

  it("hears it anew: a song whose parts arrive as it opens still shows its chords first", async () => {
    const { song, first } = open();
    const one = song.analyze(range, () => {});
    song.cancel();
    const two = song.analyze(range, () => {});
    first.fail(new Error(STOPPED));
    await expect(one).rejects.toThrow(STOPPED);
    await expect(two).resolves.toEqual(chart);
    expect(mock.heard).toEqual(["analyze:song", "analyze:song"]);
  });

  it("stays stopped when both were stopped", async () => {
    const { song, first } = open();
    const asked = [
      song.analyze(range, () => {}),
      song.analyze(range, () => {}),
    ];
    song.cancel();
    first.fail(new Error(STOPPED));
    for (const one of await Promise.allSettled(asked))
      expect(one).toMatchObject({ status: "rejected" });
    expect(mock.heard).toHaveLength(1);
  });

  it("tells any other error, and doesn't try again", async () => {
    const { song, first } = open();
    const one = song.analyze(range, () => {});
    song.cancel();
    const two = song.analyze(range, () => {});
    first.fail(new Error("It can't be read."));
    for (const each of await Promise.allSettled([one, two]))
      expect(each).toMatchObject({ status: "rejected" });
    expect(mock.heard).toHaveLength(1);
  });
});

describe("after a reload", () => {
  const kept = (more: object) => ({
    key: "tune",
    name: "tune.mp3",
    duration: 16,
    plan,
    status: "working",
    why: "",
    left: true,
    told: false,
    separated: false,
    score: null,
    answers: {},
    jobs: {},
    at: Date.now(),
    ...more,
  });

  it("goes on with a song the notes service took", async () => {
    mock.songs.set("tune", kept({ jobs: { asked: "https://x.test/job" } }));
    mock.files.set("tune", file());
    await work.resumeSongs();
    expect((await told()).kept.status).toBe("ready");
    // Asked first what the service takes, or the job it has wouldn't be found and the song would be sent again.
    expect(mock.heard[0]).toBe("offer");
    // As the account that sent it.
    const { setAppToken } = await import("../../../services/sign-in/app-token");
    setAppToken(async () => "token");
    expect(await mock.token!()).toBe("token");
  });

  it("says a song wasn't finished when there is nothing to ask after", async () => {
    mock.songs.set("tune", kept({}));
    mock.files.set("tune", file());
    await work.resumeSongs();
    expect(work.songToTell()!.kept).toMatchObject({
      status: "failed",
      why: "Practice Lab was closed before it was finished.",
    });
  });

  it("says nothing of a song that was on the page as it closed, nor of one whose sound is gone", async () => {
    mock.songs.set("tune", kept({ left: false }));
    mock.files.set("tune", file());
    mock.songs.set("gone", kept({ key: "gone", status: "ready" }));
    await work.resumeSongs();
    expect(work.songToTell()).toBeNull();
    expect(mock.songs.has("gone")).toBe(false);
  });
});

it("waits while another tool finds chords, instead of stopping it", async () => {
  mock.finding = true;
  const one = page();
  one.carryOn(plan);
  one.leave();
  await new Promise((resolve) => setTimeout(resolve, 100));
  expect(mock.heard).toEqual([]);
  mock.finding = false;
  await vi.waitFor(() => expect(mock.heard.length).toBeGreaterThan(0), 2000);
});

it("one it was finishing goes on when Song Studio opens another", async () => {
  let open = file();
  const frame = () =>
    work.createSongFrame(
      { file: () => open, state: () => loaded, stems: () => null },
      env,
    );
  const wait = later();
  mock.answer = () => wait.promise;
  const one = frame();
  one.carryOn(plan);
  one.leave();
  const two = frame();
  two.carryOn(plan);
  wait.done();
  await new Promise((resolve) => setTimeout(resolve, 50));
  mock.answer = null;
  open = new File(["another"], "other.mp3");
  two.carryOn(plan);
  two.carryOn(null);
  await vi.waitFor(
    () =>
      expect(work.songToTell()?.kept).toMatchObject({
        name: "tune.mp3",
        status: "ready",
      }),
    3000,
  );
});

it("a band written from its parts also answers for the whole song, never the other way", () => {
  const named = { from: 0, to: 16, instruments: ["voice"] as never };
  const [parts] = work.answerIds("transcribe", named, true);
  expect(work.answerIds("transcribe", named, false)).toContain(parts);
  expect(work.answerIds("transcribe", named, true)).toHaveLength(1);
});
