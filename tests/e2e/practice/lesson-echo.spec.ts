import { expect, test, type Browser, type Page } from "@playwright/test";

/**
 * "The other person hears an echo of themselves" in a real call between two pages: the lesson's own page and
 * WebRTC, with two things made up here. The room is simulated: each page's microphone is made in the page (a
 * tune), and the student's can be given what their page plays, as speakers in a room would. And the lesson's
 * record, which Firestore keeps, is kept in this file, so this needs neither accounts nor the emulator.
 * No sound is made. Chromium only: WebKit doesn't give a call's sound to Web Audio in tests.
 */
test.setTimeout(600_000);
/**
 * Six rounds of checks. On a busy computer the sound breaks up, each break can move the echo's delay by up to 40 ms, and
 * a round counts only if five of its seven checks agree on it: with the sound held up 400 ms every 6 s, two
 * rounds in three were lost, and the notice took 65 s instead of 23.
 */
const NOTICED = 200_000;

interface Signal {
  key: string;
  from: string;
  candidate: unknown;
}
interface State {
  version: number;
  room: Record<string, unknown>;
  signals: Signal[];
}
interface Change {
  room?: Record<string, unknown>;
  signal?: Signal;
  /** Drop the candidates of every connection but this one. */
  keep?: string;
}
interface Lab {
  /** How much of what the page plays reaches its microphone. */
  leak: (gain: number) => void;
  /** Every getUserMedia({ audio }) asked for. */
  asked: MediaTrackConstraints[];
  mics: string[];
  sending: () => (string | undefined)[];
  /** Who connected something to the speakers: the function's name. */
  toSpeakers: string[];
  recorders: number;
  checks: number[];
  /** What each found: how clear the match was, and how late (ms). */
  found: string[];
  longTasks: number[];
}
declare global {
  interface Window {
    __lab: Lab;
    /** The faked service (LIVE below): change the room, and be told of changes. */
    __room: (change: Change) => Promise<State>;
    __roomChanged?: (state: State) => void;
  }
}

/** A made-up microphone and room, in the page before the app starts. */
function simulatedRoom(seed: number) {
  const { connect } = AudioNode.prototype;
  /** The browser's own connect, past the one below. */
  const join = connect as (this: AudioNode, to: AudioNode) => unknown;
  const room = new AudioContext({ sampleRate: 48_000 });
  const mic = room.createGain();
  // The way from the speakers: 70 ms late, 10 dB down, no bass.
  const speakers = room.createGain();
  speakers.gain.value = 0;
  const way = room.createDelay(1);
  way.delayTime.value = 0.07;
  const small = room.createBiquadFilter();
  small.type = "highpass";
  small.frequency.value = 220;
  join.call(speakers, way);
  join.call(way, small);
  join.call(small, mic);
  // What this person plays: a plucked tune, over and over, on the first person's side only.
  const length = 48_000 * 7;
  const tune = room.createBuffer(1, length, 48_000);
  const x = tune.getChannelData(0);
  let r = seed * 7919 + 1;
  const next = () => (r = (Math.imul(r, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  for (let i = 0; i < length; i++) x[i] = (next() - 0.5) * 0.002;
  if (seed === 1)
    for (let at = 0; at < 6.8; at += 0.24) {
      const hz = 220 * 2 ** (Math.floor(next() * 15) / 12);
      const start = Math.round(at * 48_000);
      for (let i = 0; i < 19_200 && start + i < length; i++)
        for (let k = 1; k <= 7; k++)
          x[start + i]! +=
            ((0.07 * Math.min(1, i / 60)) / k) *
            Math.exp((-i * (3 + k)) / 48_000) *
            Math.sin((2 * Math.PI * hz * k * i) / 48_000);
    }
  const player = room.createBufferSource();
  player.buffer = tune;
  player.loop = true;
  join.call(player, mic);
  player.start();

  const lab: Lab = {
    leak: (gain) => speakers.gain.setValueAtTime(gain, room.currentTime),
    asked: [],
    mics: [],
    sending: () =>
      peers
        .at(-1)!
        .getSenders()
        .filter((s) => s.track?.kind === "audio")
        .map((s) => s.track?.id),
    toSpeakers: [],
    recorders: 0,
    checks: [],
    found: [],
    longTasks: [],
  };
  window.__lab = lab;

  // Everything the page plays also goes to the room: Web Audio, and the call's sound.
  const taps = new WeakMap<BaseAudioContext, AudioNode>();
  AudioNode.prototype.connect = function (
    this: AudioNode,
    target: AudioNode | AudioParam,
    ...rest: number[]
  ) {
    if (
      target instanceof AudioDestinationNode &&
      target.context instanceof AudioContext &&
      target.context !== room
    ) {
      lab.toSpeakers.push(
        /at (\w+)/.exec(new Error().stack!.split("\n")[2]!)?.[1] ?? "",
      );
      let tap = taps.get(target.context);
      if (!tap) {
        const out = target.context.createMediaStreamDestination();
        join.call(room.createMediaStreamSource(out.stream), speakers);
        taps.set(target.context, (tap = out));
      }
      join.call(this, tap);
    }
    return (connect as (...all: unknown[]) => AudioNode).call(
      this,
      target,
      ...rest,
    );
  } as typeof connect;
  const peers: RTCPeerConnection[] = [];
  const Peer = window.RTCPeerConnection;
  window.RTCPeerConnection = class extends Peer {
    constructor(config?: RTCConfiguration) {
      super(config);
      peers.push(this);
      this.addEventListener("track", ({ track }) => {
        if (track.kind === "audio")
          join.call(
            room.createMediaStreamSource(new MediaStream([track])),
            speakers,
          );
      });
    }
  };
  const devices = navigator.mediaDevices;
  const open = devices.getUserMedia.bind(devices);
  devices.getUserMedia = async (wanted) => {
    void room.resume();
    const stream = await open(wanted);
    if (!wanted?.audio) return stream;
    lab.asked.push(wanted.audio as MediaTrackConstraints);
    for (const track of stream.getAudioTracks()) {
      track.stop();
      stream.removeTrack(track);
    }
    const out = room.createMediaStreamDestination();
    join.call(mic, out);
    const track = out.stream.getAudioTracks()[0]!;
    lab.mics.push(track.id);
    stream.addTrack(track);
    return stream;
  };

  // How often it listens, how long a check takes, and whether the page ever stalls.
  const Recorder = window.AudioWorkletNode;
  window.AudioWorkletNode = class extends Recorder {
    constructor(
      context: BaseAudioContext,
      name: string,
      options?: AudioWorkletNodeOptions,
    ) {
      super(context, name, options);
      if (name === "lesson-echo") lab.recorders++;
    }
  };
  const Checker = window.Worker;
  window.Worker = class extends Checker {
    constructor(url: string | URL, options?: WorkerOptions) {
      super(url, options);
      if (!String(url).includes("echo-worker")) return;
      const { postMessage } = Checker.prototype;
      let sent = 0;
      this.postMessage = (...all: unknown[]) => {
        sent = performance.now();
        (postMessage as (...all: unknown[]) => void).apply(this, all);
      };
      this.addEventListener("message", ({ data: { check } }) => {
        lab.checks.push(Math.round(performance.now() - sent));
        lab.found.push(
          check.quiet
            ? "quiet"
            : `${check.clear.toFixed(0)}x ${(check.delay * 1000).toFixed(1)}${check.theirs ? " theirs" : ""}`,
        );
      });
    }
  };
  new PerformanceObserver((list) => {
    for (const each of list.getEntries())
      lab.longTasks.push(Math.round(each.duration));
  }).observe({ type: "longtask" });
}

const ROOM = "echo-lesson";

/** services/lessons/live.ts with the lesson kept by the test: what the page calls during a lesson, and nothing else. */
const LIVE = `
export * from "/src/services/lessons/live.ts?real";
let state;
const watchers = new Set();
const update = (next) => {
  if (state && next.version <= state.version) return;
  state = next;
  for (const watcher of [...watchers]) watcher();
};
window.__roomChanged = update;
const send = async (change) => { const next = await window.__room(change); update(next); return next; };
const watch = (watcher) => {
  watchers.add(watcher);
  if (state) queueMicrotask(watcher);
  return () => watchers.delete(watcher);
};
export async function joinRoom(db, id, user) {
  let { room } = await send({});
  if (!room.hostId) ({ room } = await send({ room: { hostId: user.id, hostName: user.name } }));
  if (room.hostId === user.id) return { room, role: "host" };
  if (!room.guestId) ({ room } = await send({ room: { guestId: user.id, guestName: user.name } }));
  return { room, role: "guest" };
}
export const watchRoom = (db, id, onRoom) => watch(() => onRoom({ ...state.room }));
export const fetchRoom = async () => (await send({})).room;
export const restartSync = async () => {};
export const claimSession = (db, id, role, session) => send({ room: { [role + "Session"]: session } });
export const setOffer = (db, id, offer) => send({ room: { offer } });
export const setAnswer = (db, id, answer) => send({ room: { answer } });
export const endRoom = () => send({ room: { status: "ended", endedAt: Date.now() } });
export const setRecordingBy = (db, id, recordingBy) => send({ room: { recordingBy } });
export const addSignal = (db, id, { key, from, candidate }) =>
  send({ signal: { key, from, candidate: JSON.parse(JSON.stringify(candidate)) } });
export const clearSignals = (db, id, keep = "") => send({ keep });
export function watchSignals(db, id, key, from, onCandidate) {
  const given = new Set();
  return watch(() => {
    for (const signal of state.signals) {
      const text = JSON.stringify(signal.candidate);
      if (signal.key !== key || signal.from !== from || given.has(text)) continue;
      given.add(text);
      onCandidate(signal.candidate);
    }
  });
}
export const watchTranscript = () => () => {};
export const addSegment = async () => {};
`;

/** The page's gate (sign-in and Firestore) opened for this browser's guest, as if signed in. */
const gate = (name: string) => `
export * from "/src/live/LivePage.tsx?real";
import { useServices } from "/src/app/services.tsx";
let user;
const db = {};
export function LiveGate({ children }) {
  const guest = useServices().user;
  user ??= { ...guest, name: "${name}", isGuest: false };
  return children(db, user);
}
`;

/** A lesson that people can open (the first is its host); every page in it hears of each change. */
function lessonRoom() {
  const pages = new Set<Page>();
  const state: State = {
    version: 1,
    room: {
      id: ROOM,
      title: "Echo lesson",
      hostId: null,
      hostName: null,
      guestId: null,
      guestName: null,
      hostSession: null,
      guestSession: null,
      offer: null,
      answer: null,
      status: "open",
      createdAt: Date.now(),
      endedAt: null,
      recordingBy: null,
    },
    signals: [],
  };
  const change = ({ room, signal, keep }: Change) => {
    if (!room && !signal && keep === undefined) return state;
    state.version++;
    Object.assign(state.room, room);
    if (signal) state.signals.push(signal);
    if (keep !== undefined)
      state.signals = state.signals.filter((s) => s.key === keep);
    for (const page of pages)
      // A page that is loading asks for the room itself once it's there.
      void page
        .evaluate((now) => window.__roomChanged?.(now), state)
        .catch(() => {});
    return state;
  };
  return async (browser: Browser, name: string, seed: number) => {
    const context = await browser.newContext({
      permissions: ["camera", "microphone"],
    });
    await context.exposeFunction("__room", change);
    await context.addInitScript(simulatedRoom, seed);
    const script = (body: string) => ({
      contentType: "application/javascript",
      body,
    });
    await context.route(/\/src\/services\/lessons\/live\.ts$/, (route) =>
      route.fulfill(script(LIVE)),
    );
    await context.route(/\/src\/live\/LivePage\.tsx$/, (route) =>
      route.fulfill(script(gate(name))),
    );
    // The same checks with shorter waits in between: a lesson can take its time, a test can't.
    await context.route(/\/src\/live\/echo\/useEchoWatch\.ts$/, async (route) => {
      const response = await route.fetch();
      const usual = await response.text();
      const quick = usual.replace(
        /const PAUSE = \{[^}]*\}/,
        "const PAUSE = { first: 500, usual: 1500, again: 200, showing: 500 }",
      );
      if (quick === usual) throw new Error("PAUSE moved: change this test");
      await route.fulfill({ response, body: quick });
    });
    const page = await context.newPage();
    pages.add(page);
    page.on("pageerror", (error) => console.log(`[${name}] ${error.message}`));
    await page.goto(`/live/${ROOM}`);
    await expect(page.getByTestId("live-precall")).toBeVisible();
    return page;
  };
}
async function joinCall(page: Page) {
  await page.getByTestId("live-join").click();
  await expect(page.getByTestId("live-precall")).toHaveCount(0);
}
const connected = (page: Page) =>
  expect(page.getByTestId("live-status")).toContainText("Connected", {
    timeout: 30_000,
  });
/** A teacher who plays, and a student whose speakers can leak. */
async function lesson(browser: Browser) {
  const open = lessonRoom();
  const teacher = await open(browser, "Teacher", 1);
  await joinCall(teacher);
  const student = await open(browser, "Student", 2);
  await joinCall(student);
  await connected(teacher);
  await connected(student);
  return { teacher, student };
}
const leak = (page: Page, gain: number) =>
  page.evaluate((g) => window.__lab.leak(g), gain);
const notice = (page: Page) => page.getByTestId("live-echo");
/** The notice comes, and if it doesn't, what the checks heard is in the log. */
async function noticed(page: Page) {
  await expect(notice(page))
    .toBeVisible({ timeout: NOTICED })
    .catch(async (error: unknown) => {
      console.log(
        "echo checks found:",
        await page.evaluate(() => window.__lab.found.join(" | ")),
      );
      throw error;
    });
}

test("speakers that leak are noticed on their own side, cleared when they stop, and dismissed for good", async ({
  browser,
}) => {
  const { teacher, student } = await lesson(browser);
  // Nothing leaks: the checks run and say nothing, and the call carries what it did without them.
  await expect
    .poll(() => student.evaluate(() => window.__lab.checks.length), {
      timeout: 30_000,
    })
    .toBeGreaterThan(0);
  await expect(notice(student)).toHaveCount(0);
  for (const page of [teacher, student]) {
    const call = await page.evaluate(() => ({
      asked: window.__lab.asked.at(-1),
      mic: window.__lab.mics.at(-1),
      sending: window.__lab.sending(),
      toSpeakers: window.__lab.toSpeakers,
      volume: document.querySelector<HTMLVideoElement>(
        '[data-testid="remote-video"]',
      )!.volume,
    }));
    // The microphone's own track is what is sent: nothing sits in between.
    expect(call.sending).toEqual([call.mic]);
    expect(call.asked).toMatchObject({ echoCancellation: false });
    // The click's bus is the lesson's one way to the speakers; their sound still plays in its video.
    expect(new Set(call.toSpeakers)).toEqual(new Set(["liveAudio"]));
    expect(call.volume).toBe(1);
  }

  await leak(student, 0.3);
  await noticed(student);
  await expect(notice(student)).toContainText("hears an echo of themselves");
  await expect(notice(teacher)).toHaveCount(0);

  await leak(student, 0);
  await expect(notice(student)).toHaveCount(0, { timeout: NOTICED });

  await leak(student, 0.3);
  await noticed(student);
  console.log(
    "echo checks (ms):",
    await student.evaluate(() => JSON.stringify(window.__lab.checks)),
    "long tasks (ms):",
    await student.evaluate(() => JSON.stringify(window.__lab.longTasks)),
  );
  await notice(student).getByRole("button", { name: "Dismiss" }).click();
  await expect(notice(student)).toHaveCount(0);
  // It stops listening altogether, also after a reload.
  const before = await student.evaluate(() => window.__lab.recorders);
  await student.waitForTimeout(3000);
  expect(await student.evaluate(() => window.__lab.recorders)).toBe(before);
  await student.reload();
  await leak(student, 0.3);
  await expect(student.getByTestId("live-status")).toContainText("Connected", {
    timeout: 30_000,
  });
  await student.waitForTimeout(3000);
  expect(await student.evaluate(() => window.__lab.recorders)).toBe(0);
});

test("the notice turns music mode off, and nothing listens while muted or in speech mode", async ({
  browser,
}) => {
  const { student } = await lesson(browser);
  await student.getByTestId("live-mute").click();
  await leak(student, 0.3);
  const muted = await student.evaluate(() => window.__lab.recorders);
  await student.waitForTimeout(3000);
  expect(await student.evaluate(() => window.__lab.recorders)).toBe(muted);
  await student.getByTestId("live-mute").click();
  await noticed(student);
  // Away from the lesson's page, the small window says it too.
  await student.getByRole("link", { name: "Lessons" }).first().click();
  await expect(notice(student)).toBeVisible();
  await student.getByTestId("live-float-back").click();

  await notice(student)
    .getByRole("button", { name: "Turn music mode off" })
    .click();
  await expect(notice(student)).toHaveCount(0);
  await expect(
    student.getByRole("button", { name: "Music mode: off" }),
  ).toBeVisible();
  await expect
    .poll(() => student.evaluate(() => window.__lab.asked.at(-1)))
    .toMatchObject({ echoCancellation: true });
  const before = await student.evaluate(() => window.__lab.recorders);
  await student.waitForTimeout(3000);
  expect(await student.evaluate(() => window.__lab.recorders)).toBe(before);
});

test("the test sound before a lesson says whether it came through the speakers", async ({
  browser,
}) => {
  const page = await lessonRoom()(browser, "Teacher", 2);
  const play = page.getByRole("button", { name: "Play a test sound" });
  const heard = page.getByTestId("live-test-heard");
  // The level meter runs once the microphone is open.
  await expect
    .poll(() => page.evaluate(() => window.__lab.mics.length))
    .toBeGreaterThan(0);
  await page.waitForTimeout(500);
  await play.click();
  await expect(heard).toHaveAttribute("data-heard", "nothing");
  await expect(heard).toContainText("didn't pick up the test sound");
  await leak(page, 0.4);
  await play.click();
  await expect(heard).toHaveAttribute("data-heard", "speakers");
  await expect(heard).toContainText("came out of your speakers");
  // In speech mode the browser takes it out, so there is nothing to say.
  await page.getByRole("checkbox", { name: /Music mode/ }).uncheck();
  await expect(heard).toHaveAttribute("data-heard", "");
});
