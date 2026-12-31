// Made-up content for the page pictures (polish.shots.ts): what a musician who has used the app for a while has.
const DAY = 86_400_000;
const now = Date.now();
const iso = (at: number) =>
  new Date(at - new Date(at).getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 10);

const TOOLS = [
  [
    "swing-eighths-abc123",
    "Swing Eighths Drill",
    "Practice swung eighths against a ride pattern.",
    "Rhythm",
  ],
  [
    "neapolitan-def456",
    "Neapolitan Sixth and Augmented Sixth Chord Recognition",
    "Hear the pre-dominant chords of the common-practice period in context and name each one before the cadence resolves.",
    "Ear training",
  ],
  ["drone-ghi789", "Drone", "A drone.", "Technique"],
  [
    "shell-voicings-jkl012",
    "Shell Voicings",
    "Play rootless voicings through all twelve keys.",
    "Theory",
  ],
] as const;

const toolOf = (
  id: string,
  title: string,
  description: string,
  category: string,
) => ({
  manifest: {
    id,
    version: 1,
    sdkVersion: "0",
    title,
    description,
    category,
    instructions: "Start slowly. Speed up once four bars in a row are clean.",
    permissions: [],
  },
  html: `<div class="lab-stack"><h2>${title}</h2><div class="lab-row"><lab-play-button></lab-play-button><lab-tempo></lab-tempo></div><button class="lab-pad" style="min-height:160px">Tap</button></div>`,
});

const drill = (id: string, file: string, title: string, minutes: number) => ({
  id,
  source: { kind: "template", file },
  title,
  minutes,
  settings: null,
  goal: id === "d1" ? "Clean at 90 before going up" : "",
});

const routine = (id: string, title: string, ago: number | null) => ({
  id,
  ownerId: "guest",
  title,
  drills: [
    drill("d1", "gap-click-ramp", "Gap Click Ramp", 5),
    drill("d2", "interval-ear", "Interval Ear Training", 10),
    drill("d3", "chord-play-along", "Chord Play-Along", 15),
  ],
  lessonId: null,
  createdAt: now - 20 * DAY,
  updatedAt: now - 2 * DAY,
  lastPracticedAt: ago === null ? null : now - ago * DAY,
});

const session = (i: number, ago: number) => ({
  id: `session-${i}`,
  ownerId: "guest",
  routineId: "routine-morning",
  routineTitle: "Morning warm-up",
  startedAt: now - ago * DAY - 1_800_000,
  endedAt: now - ago * DAY,
  updatedAt: now - ago * DAY,
  pickUp: "Start with the gap click at 84.",
  drills: [
    {
      drillId: "d1",
      title: "Gap Click Ramp",
      source: { kind: "template", file: "gap-click-ramp" },
      plannedMinutes: 5,
      seconds: 300,
      report: null,
      skipped: false,
    },
  ],
});

/** A Settings › Restore file. */
export const backup = () =>
  JSON.stringify({
    format: "practice-lab-export",
    version: 1,
    exportedAt: new Date(now).toISOString(),
    tools: TOOLS.map(([id, title, description, category], i) => ({
      record: {
        id,
        ownerId: "guest",
        title,
        description,
        category,
        createdAt: now - (i + 3) * DAY,
        updatedAt: now - i * DAY,
        currentVersionId: `${id}-v1`,
        versionCount: 1,
      },
      versions: [
        {
          id: `${id}-v1`,
          toolId: id,
          number: 1,
          label: "First version",
          kind: "manual",
          tool: toolOf(id, title, description, category),
          createdAt: now - i * DAY,
        },
      ],
    })),
    progress: [],
    lessons: [
      {
        id: "lesson-one",
        ownerId: "guest",
        title: "Shifting between third and fifth position",
        lessonDate: iso(now - 3 * DAY),
        summary:
          "Worked on relaxed shifts, a steadier bow on long notes and the opening of the Bach.",
        topics: ["Shifting", "Bow speed", "Bach Sonata No. 1"],
        notes:
          "## Shifting\n\n- Let the thumb go first.\n- Practice each shift without the bow, then with it.\n\n## Bach\n\nKeep the opening chords broken from the bass up.",
        transcript: "",
        plan: [
          {
            id: "p1",
            title: "Slow shifts on the G string",
            details: "Third to fifth position, four beats each.",
            minutes: 10,
            toolIdea: "A drone with a slow click for position shifts",
            template: "chromatic-tuner",
            toolId: null,
            done: true,
          },
          {
            id: "p2",
            title: "Opening of the Bach at 60",
            details: "Two bars at a time.",
            minutes: 15,
            toolIdea: "A two-bar loop with a slow click",
            template: null,
            toolId: null,
            done: false,
          },
        ],
        cleaned: true,
        usage: null,
        createdAt: now - 3 * DAY,
        updatedAt: now - 3 * DAY,
      },
      {
        id: "lesson-two",
        ownerId: "guest",
        title: "Blues phrasing",
        lessonDate: iso(now - 10 * DAY),
        summary: "Call and response over a slow shuffle.",
        topics: ["Phrasing"],
        notes: "Leave space.",
        transcript: "",
        plan: [],
        cleaned: false,
        usage: null,
        createdAt: now - 10 * DAY,
        updatedAt: now - 10 * DAY,
      },
    ],
    routines: [
      routine("routine-morning", "Morning warm-up", 1),
      routine(
        "routine-recital",
        "Recital preparation for the spring concert",
        null,
      ),
    ],
    sessions: [session(1, 1), session(2, 2), session(3, 5)],
    calendar: [],
    videos: [
      ["dQw4w9WgXcQ", "Slow bow exercises for violin", "Technique"],
      ["9bZkp7q19f0", "Jazz comping: shell voicings explained", "Harmony"],
    ].map(([videoId, title, category]) => ({
      id: `youtube-${videoId}`,
      ownerId: "guest",
      videoId,
      title,
      category,
      updatedAt: now,
    })),
    playlists: [],
    settings: null,
  });

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };
const encode = (value: Json): object => {
  if (value === null) return { nullValue: null };
  if (typeof value === "string") return { stringValue: value };
  if (typeof value === "boolean") return { booleanValue: value };
  if (typeof value === "number") return { integerValue: String(value) };
  if (Array.isArray(value))
    return { arrayValue: { values: value.map(encode) } };
  return { mapValue: { fields: fields(value) } };
};
const fields = (value: { [key: string]: Json }) =>
  Object.fromEntries(Object.entries(value).map(([k, v]) => [k, encode(v)]));

/** Writes straight into the Firestore emulator, past the rules. Never reaches the real project. */
async function put(path: string, value: { [key: string]: Json }) {
  const answer = await fetch(
    `http://127.0.0.1:8080/v1/projects/demo-practice-lab/databases/(default)/documents/${path}`,
    {
      method: "PATCH",
      headers: {
        Authorization: "Bearer owner",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ fields: fields(value) }),
    },
  );
  if (!answer.ok) throw new Error(`${path}: ${await answer.text()}`);
}

export async function seedCommunity() {
  const people = ["Sam", "Maximiliana Featherstonehaugh", "Lee", "Ana"];
  for (const [i, [toolId, title, description, category]] of TOOLS.entries()) {
    const ownerId = `someone-${i}`;
    const id = `${ownerId}_${toolId}`;
    await put(`community/${id}`, {
      id,
      ownerId,
      ownerName: people[i]!,
      toolId,
      version: 1,
      title,
      description,
      category,
      ...(i % 2 ? { instrument: "piano and keys", level: "intermediate" } : {}),
      tool: toolOf(toolId, title, description, category),
      publishedAt: now - (i + 2) * DAY,
      updatedAt: now - (i + 1) * DAY,
    });
    for (const uid of ["a", "b"].slice(0, i % 3))
      await put(`reviews/community:${id}__${uid}`, {
        id: `community:${id}__${uid}`,
        toolKey: `community:${id}`,
        uid,
        name: "Kim",
        rating: 9,
        text: "Exactly what my students needed for swing feel.",
        createdAt: now - DAY,
        updatedAt: now - DAY,
      });
  }
  await put("publicProfiles/someone-0", {
    uid: "someone-0",
    username: "sam-drums",
    displayName: "Sam",
    bio: "Drummer and teacher. I make small tools for swing feel.",
    instruments: ["drums and percussion"],
    level: "advanced",
    city: "Leeds",
    links: ["https://example.com"],
    createdAt: now - 40 * DAY,
    updatedAt: now - DAY,
  });
  await put("usernames/sam-drums", { uid: "someone-0" });
  await put("posts/post-one", {
    id: "post-one",
    uid: "someone-0",
    username: "sam-drums",
    displayName: "Sam",
    title: "How I practice swing with a sparse click",
    body: "Put the click on 4 only. Then take it away for two bars.\n\nRecord yourself and listen back once.",
    toolIds: ["someone-0_swing-eighths-abc123"],
    youtube: "",
    status: "published",
    createdAt: now - 2 * DAY,
    updatedAt: now - 2 * DAY,
  });
}
