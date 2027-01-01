import {
  SessionResultSchema,
  joinResults,
  type SessionResult,
} from "@practice-lab/protocol";
import { TEMPLATE_DETAILS } from "../../../library/templates/template-details";
import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { resolveSettings } from "@practice-lab/protocol";
import {
  RETIRED_KEYS,
  RETIRED_PRESETS,
  RETIRED_TEMPLATES,
  TEMPLATES,
  currentTemplate,
  templateManifest,
} from "../../../library/templates/templates";
import { newLesson } from "../../lessons/lessons";
import { IndexedDbRecords, moveRecords } from "../../records";
import {
  applyRoutineEdit,
  countedTime,
  drillSettings,
  lastPickUp,
  missingDrillMessage,
  saidSomething,
  newDrill,
  percentRight,
  routineFromLesson,
  starterRoutine,
  skipsDrill,
  suggestPickUp,
  totalMinutes,
  withDrillSettings,
  type RoutineRecord,
  type SessionRecord,
} from "./routines";

describe("what a drill counts for", () => {
  it("Skip after a minute of practice keeps the drill; a skipped one has no time anywhere", () => {
    expect(skipsDrill(12)).toBe(true);
    expect(skipsDrill(290)).toBe(false);
    expect(countedTime(290.4, false)).toEqual({ seconds: 290, skipped: false });
    expect(countedTime(42, true)).toEqual({ seconds: 0, skipped: true });
    expect(countedTime(0.4, false)).toEqual({ seconds: 0, skipped: true });
  });

  it("says how much was right only for a tool that counts right answers", () => {
    expect(percentRight({ attempts: 8, correct: 6 })).toBe(75);
    expect(percentRight({ attempts: 8, correct: 0 })).toBe(0);
    // Chord changes in a minute, layers recorded, passes played.
    expect(percentRight({ attempts: 1, reps: 42 })).toBeNull();
    expect(percentRight(null)).toBeNull();
  });
});

describe("the note for next time", () => {
  const session = (routineId: string, endedAt: number, pickUp: string) =>
    ({ routineId, endedAt, pickUp }) as SessionRecord;

  it("is the one the routine's own newest session left, if it left one", () => {
    const sessions = [
      session("a", 2, " Bar 9, slower "),
      session("b", 3, "Scales"),
      session("a", 1, "Old"),
    ];
    expect(lastPickUp(sessions, "a")).toBe("Bar 9, slower");
    expect(lastPickUp(sessions, "c")).toBeNull();
    expect(lastPickUp([...sessions, session("a", 4, "")], "a")).toBeNull();
  });
});

describe("routines", () => {
  it("the starter warm-up is 10 minutes of real templates with settings they accept as given", () => {
    const routine = starterRoutine("guest");
    expect(totalMinutes(routine)).toBe(10);
    for (const drill of routine.drills) {
      const template = TEMPLATES.find(
        (t) => drill.source.kind === "template" && t.file === drill.source.file,
      );
      const fields = TEMPLATE_DETAILS.get(template?.file ?? "")?.settings;
      expect(fields, drill.title).toBeTruthy();
      // Every value given is kept as given (a merged tool fills in its other modes' defaults).
      expect(resolveSettings(fields!, drill.settings)).toMatchObject(
        drill.settings!,
      );
    }
  });

  it("makes drills from the lesson plan items that have a tool or template", () => {
    const lesson = newLesson({
      ownerId: "g",
      transcript: "x",
      lessonDate: "2026-11-20",
      digest: {
        title: "Lesson",
        summary: "",
        topics: [],
        notes: "",
        plan: [
          {
            title: "Fifths",
            details: "Ten a day",
            minutes: 4,
            toolIdea: "",
            template: "interval-ear",
          },
          {
            title: "Listen",
            details: "",
            minutes: null,
            toolIdea: "",
            template: null,
          },
          {
            title: "Changes",
            details: "",
            minutes: null,
            toolIdea: "x",
            template: null,
          },
        ],
      },
    });
    lesson.plan[2]!.toolId = "my-changes-tool";
    const routine = routineFromLesson("g", lesson);
    expect(routine).toMatchObject({
      title: "Practice: Lesson",
      lessonId: lesson.id,
    });
    expect(routine.drills.map((d) => [d.source, d.minutes, d.goal])).toEqual([
      [{ kind: "template", file: "interval-ear" }, 4, "Fifths. Ten a day"],
      [{ kind: "tool", id: "my-changes-tool" }, 5, "Changes"],
    ]);
  });

  it("suggests what to pick up from missed and skipped drills", () => {
    const base = {
      source: { kind: "template" as const, file: "x" },
      plannedMinutes: 2,
      seconds: 60,
    };
    expect(
      suggestPickUp([
        {
          ...base,
          drillId: "a",
          title: "Intervals",
          skipped: false,
          result: { missed: ["minor 6th ascending"] },
        },
        { ...base, drillId: "b", title: "Rhythm", skipped: true, result: null },
      ]),
    ).toBe("Review: minor 6th ascending (Intervals). Skipped: Rhythm.");
  });

  it("stores routines per owner and moves them into an account", async () => {
    const device = new IndexedDbRecords<RoutineRecord>(
      "guest",
      "routines",
      "routines-test-1",
    );
    const account = new IndexedDbRecords<RoutineRecord>(
      "uid",
      "routines",
      "routines-test-2",
    );
    const routine = await device.save(starterRoutine("guest"));
    expect((await device.list()).map((r) => r.id)).toEqual([routine.id]);
    expect(await moveRecords(device, account)).toBe(1);
    expect(await account.get(routine.id)).toMatchObject({
      ownerId: "uid",
      title: "10-minute warm-up",
    });
    expect(await device.list()).toEqual([]);
  });

  it("a drill naming a merged template opens the survivor with the retired tool's mode and settings", () => {
    for (const [retired, survivor] of Object.entries(RETIRED_TEMPLATES)) {
      expect(currentTemplate(retired)).toBe(survivor);
      expect(templateManifest(retired)?.id).toBe(
        templateManifest(survivor)?.id,
      );
      // Every preset and renamed key is a setting the survivor accepts.
      const keys = new Set(
        TEMPLATE_DETAILS.get(survivor)?.settings?.map((s) => s.key),
      );
      for (const key of [
        ...Object.keys(RETIRED_PRESETS[retired] ?? {}),
        ...Object.values(RETIRED_KEYS[retired] ?? {}),
      ])
        expect(keys).toContain(key);
    }
    expect(
      drillSettings(
        newDrill({ kind: "template", file: "note-reading-race" }, "Race"),
      ),
    ).toEqual({ mode: "race" });
    expect(
      drillSettings(
        newDrill({ kind: "template", file: "chart-play-along" }, "Chart", 5, {
          chart: "| C | G |",
          groove: "bossa",
          bpm: 100,
        }),
      ),
    ).toEqual({
      drums: "bossa",
      bass: "walking",
      progression: "| C | G |",
      bpm: 100,
    });
    expect(
      drillSettings(
        newDrill({ kind: "template", file: "youtube-practice" }, "Video", 5, {
          video: "https://youtu.be/abc",
          start: 12,
          end: 28,
        }),
      ),
    ).toEqual({ link: "https://youtu.be/abc", start: 12, end: 28 });
    // Merged 10 December 2026: Long Tones opens the drone measuring, on its own key and tuning.
    expect(
      drillSettings(
        newDrill(
          { kind: "template", file: "intonation-long-tones" },
          "Long tones",
          5,
          {
            key: "Eb",
            temperament: "equal",
            hold: 6,
          },
        ),
      ),
    ).toEqual({
      tool: "drone",
      measure: true,
      root: "Eb",
      tuning: "equal",
      droneHold: 6,
    });
    expect(
      drillSettings(
        newDrill({ kind: "template", file: "song-chord-map" }, "Chords"),
      ),
    ).toEqual({ source: "recording", speed: 100 });
    // Merged 10 December 2026: Jam Tracks opens Chord Play-Along on a ii–V–I through the keys, scale shown.
    expect(
      drillSettings(
        newDrill({ kind: "template", file: "improv-jam-tracks" }, "Jam", 5, {
          show: "fretboard",
          bpm: 120,
        }),
      ),
    ).toEqual({
      progression: "Dm7 G7 Cmaj7 Cmaj7",
      drums: "swing",
      bass: "walking",
      keys: "5",
      scale: "fretboard",
      bpm: 120,
    });
    // Merged 10 December 2026: the two readers open Note Reader in their own mode.
    expect(
      drillSettings(
        newDrill(
          { kind: "template", file: "interval-reader" },
          "Intervals",
          5,
          {
            challenge: "20q",
            clef: "bass",
          },
        ),
      ),
    ).toEqual({ read: "intervals", challenge: "20q", clef: "bass" });
    expect(
      drillSettings(
        newDrill({ kind: "template", file: "chord-reader" }, "Chords", 5, null),
      ),
    ).toEqual({ read: "chords" });
    expect(
      drillSettings(
        newDrill(
          { kind: "template", file: "key-signature-writer" },
          "Write",
          5,
          {
            most: 3,
            clef: "bass",
          },
        ),
      ),
    ).toEqual({ task: "write", writeMost: 3, clef: "bass" });
    expect(
      drillSettings(
        newDrill({ kind: "template", file: "note-reader" }, "Notes", 5, null),
      ),
    ).toBeNull();
    expect(
      drillSettings(
        newDrill({ kind: "template", file: "pitch-match" }, "Pitch", 5, null),
      ),
    ).toBeNull();
  });

  // Template reduction round 2, 11 December 2026: a retired tool's drill opens its mode of the merged
  // tool, with its own settings renamed where the merged tool names them differently.
  it("opens a template retired on 11 December in its own mode, with its settings", () => {
    const drill = (file: string, settings: Record<string, unknown> | null) =>
      drillSettings(
        newDrill(
          { kind: "template", file },
          "Drill",
          5,
          settings as Parameters<typeof newDrill>[3],
        ),
      );
    expect(
      drill("fretboard-finder", { mode: "find", maxFret: 9, play: false }),
    ).toEqual({
      tool: "finder",
      finderMode: "find",
      finderFrets: 9,
      finderPlay: false,
    });
    expect(drill("fretboard-finder", null)).toEqual({ tool: "finder" });
    // Scale Reader: its 60-second challenge stays the default; a routine's "20q" falls back to "20".
    expect(
      drill("scale-reader", {
        types: "modes",
        direction: "down",
        challenge: "20q",
        clef: "bass",
      }),
    ).toEqual({
      read: "scales",
      scaleTypes: "modes",
      scaleDirection: "down",
      challenge: "20q", // gone from the Reader: opening the tool drops it
      clef: "bass",
    });
    expect(drill("scale-reader", null)).toEqual({ read: "scales" });
    // The Ear Trainer: Chord Quality's "mode" (how the chord is played) is "chordPlay" now.
    expect(
      drill("chord-quality-ear", {
        types: "sevenths",
        mode: "block",
        voicing: "inversions",
      }),
    ).toEqual({
      hear: "chords",
      types: "sevenths",
      chordPlay: "block",
      voicing: "inversions",
    });
    expect(drill("scale-ear", { scales: "modes", drone: false })).toEqual({
      hear: "scales",
      scales: "modes",
      drone: false,
    });
    expect(drill("pop-schema-ear", { set: "jazz", bpm: 90 })).toEqual({
      hear: "progressions",
      set: "jazz",
      bpm: 90,
    });
    // The Timing Trainer: each drill keeps its own tempo and bar counts.
    expect(
      drill("offbeat-click-ladder", { bpm: 100, bars: 4, position: "e" }),
    ).toEqual({
      drill: "offbeats",
      offbeatBpm: 100,
      offbeatBars: 4,
      position: "e",
    });
    expect(
      drill("tempo-switch-practice", {
        target: 120,
        bars: 3,
        click: "count-in",
      }),
    ).toEqual({
      drill: "switch",
      target: 120,
      switchBars: 3,
      click: "count-in",
    });
    // Play It as Written's Wait for me: its own mode and octave settings.
    expect(
      drill("wait-mode-play-along", {
        passage: "ode",
        hand: "left",
        mode: "time",
        octaves: false,
        input: "keys",
      }),
    ).toEqual({
      play: "wait",
      passage: "ode",
      hand: "left",
      waitMode: "time",
      octaves: false,
      input: "keys",
    });
  });

  // Template reduction round 3 (docs/plans/template-reduction-3.md).
  it("opens round 3's retired tools in their mode of the tool they joined", () => {
    const drill = (file: string, settings: Record<string, unknown> | null) =>
      drillSettings(
        newDrill(
          { kind: "template", file },
          "Drill",
          5,
          settings as Parameters<typeof newDrill>[3],
        ),
      );
    // Loop a Passage's My recording: Transcribe by Ear, and the two tools merged into it before.
    expect(
      drill("transcribe-helper", {
        speed: 60,
        gap: 2,
        focus: "low",
        transpose: -2,
      }),
    ).toEqual({
      source: "recording",
      speed: 60,
      recordingGap: 2,
      focus: "low",
      transpose: -2,
    });
    expect(drill("media-speed-trainer", { from: 50, gap: 0 })).toEqual({
      source: "recording",
      trainer: true,
      from: 50,
      recordingGap: 0,
    });
    // The Speed Trainer always sped up, from 60% by default: its routines still do.
    expect(drill("media-speed-trainer", null)).toEqual({
      source: "recording",
      trainer: true,
      from: 60,
    });
    expect(drill("transcribe-helper", null)).toEqual({ source: "recording" });
    // Tuner and Drone's Drone: Intonation Drone, its long tone renamed.
    expect(
      drill("intonation-drone", { root: "D", hold: 12, measure: true }),
    ).toEqual({ tool: "drone", root: "D", droneHold: 12, measure: true });
    // The Tuner's own routines (and Tuner & Long Tones') open the Tuner.
    expect(drill("tuner-long-tones", null)).toEqual({ hold: true });
    // Chord Play-Along with the chord shapes: Chord Voicing Lab's instrument is the shapes' instrument, and
    // a drill with no settings gets its old progression and tempo.
    expect(
      drill("chord-voicing-lab", {
        progression: "C F",
        instrument: "keyboard",
        smooth: false,
        bpm: 70,
      }),
    ).toEqual({
      shapes: "keyboard",
      progression: "C F",
      smooth: false,
      bpm: 70,
    });
    expect(drill("chord-voicing-lab", null)).toEqual({
      shapes: "guitar",
      progression: "Dm7 G7 Cmaj7 A7",
      bpm: 70,
    });
  });
});

describe("an edit laid over the routine as it is stored now", () => {
  const drill = (id: string, goal = "") => ({
    ...newDrill({ kind: "template", file: "interval-ear" }, id),
    id,
    goal,
  });
  const opened = { title: "Morning", drills: [drill("a"), drill("b")] };

  it("keeps a step added, and a goal changed, on another device", () => {
    const current = {
      title: "Morning",
      drills: [drill("a", "slowly"), drill("new"), drill("b")],
    };
    const edited = { title: "Evening", drills: [drill("a"), drill("b", "x")] };
    const next = applyRoutineEdit(current, opened, edited);
    expect(next.title).toBe("Evening");
    expect(next.drills.map((d) => [d.id, d.goal])).toEqual([
      ["a", "slowly"],
      ["new", ""],
      ["b", "x"],
    ]);
  });

  it("keeps this page's order, removals and additions", () => {
    const edited = { title: "Morning", drills: [drill("c"), drill("b")] };
    expect(
      applyRoutineEdit(opened, opened, edited).drills.map((d) => d.id),
    ).toEqual(["c", "b"]);
    const turned = { title: "Morning", drills: [drill("b"), drill("a")] };
    expect(
      applyRoutineEdit(opened, opened, turned).drills.map((d) => d.id),
    ).toEqual(["b", "a"]);
  });

  it("leaves the order made elsewhere, unless it was changed here", () => {
    const current = { title: "Morning", drills: [drill("b"), drill("a")] };
    const goal = { title: "Morning", drills: [drill("a", "x"), drill("b")] };
    expect(
      applyRoutineEdit(current, opened, goal).drills.map((d) => [d.id, d.goal]),
    ).toEqual([
      ["b", ""],
      ["a", "x"],
    ]);
  });

  it("doesn't bring back a step deleted elsewhere, unless it was changed here", () => {
    const current = { title: "Morning", drills: [drill("a")] };
    expect(applyRoutineEdit(current, opened, opened).drills).toHaveLength(1);
    const edited = { title: "Morning", drills: [drill("a"), drill("b", "x")] };
    expect(applyRoutineEdit(current, opened, edited).drills).toHaveLength(2);
  });
});

it("a merged template's drill still opens the same tool after its settings are changed", () => {
  const drill = newDrill(
    { kind: "template", file: "fretboard-finder" },
    "Fretboard Finder",
  );
  const shown = drillSettings(drill)!;
  expect(shown.tool).toBe("finder");
  const changed = {
    ...drill,
    ...withDrillSettings(drill.source, { ...shown, finderFrets: 7 }),
  };
  expect(changed.source).toEqual({
    kind: "template",
    file: currentTemplate("fretboard-finder"),
  });
  expect(drillSettings(changed)).toMatchObject({
    tool: "finder",
    finderFrets: 7,
  });
});

it("a lesson's plan item whose tool was deleted opens its template instead", () => {
  const lesson = newLesson({
    ownerId: "me",
    transcript: "Thirds.",
    lessonDate: "2026-12-30",
  });
  const item = {
    id: "i",
    title: "Thirds",
    details: "",
    minutes: 5,
    toolIdea: null,
    done: false,
    toolId: "gone",
    template: "interval-ear",
  } as unknown as (typeof lesson.plan)[number];
  const plan = { ...lesson, plan: [item] };
  expect(routineFromLesson("me", plan).drills[0]!.source).toEqual({
    kind: "tool",
    id: "gone",
  });
  expect(routineFromLesson("me", plan, () => false).drills[0]!.source).toEqual({
    kind: "template",
    file: "interval-ear",
  });
});

describe("a drill whose template was removed", () => {
  it("says the tool was removed, and still opens nothing", async () => {
    const source = { kind: "template", file: "practice-timer" } as const;
    expect(missingDrillMessage(source)).toBe(
      "This tool was removed from Practice Lab. Skip it, or take it out of the routine.",
    );
    expect(drillSettings({ source, settings: { minutes: 10 } })).toEqual({
      minutes: 10,
    });
    expect(
      missingDrillMessage({ kind: "template", file: "no-such-template" }),
    ).toBe("This drill's tool couldn't be found. Skip it, or fix the routine.");
    expect(missingDrillMessage({ kind: "tool", id: "gone" })).toBe(
      "This drill's tool couldn't be found. Skip it, or fix the routine.",
    );
  });
});

describe("a drill whose tool started again", () => {
  it("adds what it says now to what was there", () => {
    const before = {
      summary: "30 of 40",
      attempts: 40,
      correct: 30,
      measurements: { "top BPM": 100, streak: 9 },
      missed: ["minor 6th"],
      correctItems: ["octave"],
    };
    expect(
      joinResults(before, {
        summary: "1 of 1",
        attempts: 1,
        correct: 1,
        measurements: { "top BPM": 112 },
        correctItems: ["octave", "fifth"],
      }),
    ).toEqual({
      summary: "30 of 40; 1 of 1",
      attempts: 41,
      correct: 31,
      measurements: { "top BPM": 112, streak: 9 },
      missed: ["minor 6th"],
      correctItems: ["octave", "fifth"],
    });
  });

  it("works out a percentage only from the tries that were scored, whatever the order", () => {
    // Play It as Written: tunes (scored), Wait for me (runs only), then tunes again.
    const tunes = { attempts: 10, correct: 8 };
    const runs = { attempts: 5, reps: 5 };
    const more = { attempts: 10, correct: 7 };
    const join = (...results: SessionResult[]) =>
      results.reduce((before, now) => joinResults(before, now));
    expect(join(tunes, runs)).toEqual({ attempts: 10, correct: 8, reps: 5 });
    expect(join(runs, tunes)).toEqual({ attempts: 10, correct: 8, reps: 5 });
    for (const order of [
      [tunes, runs, more],
      [runs, tunes, more],
      [tunes, more, runs],
      [more, runs, tunes],
    ])
      expect(join(...order)).toEqual({ attempts: 20, correct: 15, reps: 5 });
    // Tries alone still add up, and nothing scored yet (0 of 0) doesn't make them wrong ones.
    expect(join(runs, runs, tunes)).toMatchObject(tunes);
    expect(join(runs, runs)).toEqual({ attempts: 10, reps: 10 });
    const none = { attempts: 0, correct: 0 };
    expect(join(none, runs)).toEqual({ attempts: 5, reps: 5 });
    expect(join(runs, none, runs)).toEqual({ attempts: 10, reps: 10 });
    expect(join(none, none)).toEqual(none);
  });

  it("is the tool's own result the first time, and stays a result that can be saved", () => {
    const now = { summary: "x".repeat(150), reps: 3 };
    expect(joinResults(undefined, now)).toBe(now);
    expect(SessionResultSchema.safeParse(joinResults(now, now)).success).toBe(
      true,
    );
  });
});

it("a result with nothing in it isn't one", () => {
  expect(saidSomething(null)).toBe(false);
  expect(saidSomething({ attempts: 0, correct: 0, missed: [] })).toBe(false);
  expect(saidSomething({ summary: "Drone on C" })).toBe(true);
});
