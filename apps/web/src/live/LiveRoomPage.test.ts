import type { ReactElement } from "react";
import { beforeEach, expect, it, vi } from "vitest";
import { mount } from "../testing/mini-react";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../testing/mini-react")).hooks,
}));
vi.mock("react-router", async (original) => ({
  ...(await original<typeof import("react-router")>()),
  useParams: () => ({ roomId: "r1" }),
  useNavigate: () => () => {},
}));
const { lessons, live } = vi.hoisted(() => ({
  lessons: { get: vi.fn(), update: vi.fn() },
  live: {
    joinRoom: vi.fn(),
    watchTranscript: vi.fn(),
  },
}));
vi.mock("../app/services", () => ({ useServices: () => ({ lessons }) }));
vi.mock("../app/interaction/dialogs/ConfirmDialog", () => ({
  useConfirm: () => ({ confirm: async () => true, dialog: null }),
}));
vi.mock("../app/page-meta", () => ({ usePageMeta: () => {} }));
vi.mock("../app/interaction/action", () => ({
  ActionError: () => null,
  useSignOut: () => ({}),
}));
vi.mock("../lessons/useCleanup", () => ({
  CleanupStatus: () => null,
  useLessonCleanup: () => ({ state: {}, run: vi.fn() }),
}));
vi.mock("../services/lessons/live", async (original) => ({
  ...(await original<typeof import("../services/lessons/live")>()),
  ...live,
  watchRoom: () => () => {},
}));
vi.mock("./call/useCall", () => ({ useCall: () => ({ status: "ended" }) }));
vi.mock("./call/useStaleSync", () => ({ useStaleSync: () => {} }));
vi.mock("./call/useIceServers", () => ({ useIceServers: () => ({}) }));
vi.mock("./metronome/useSharedMetronome", () => ({
  useSharedMetronome: () => ({ running: false, bpm: 80, offsetMs: 0 }),
}));
vi.mock("./recording/useTranscriber", () => ({
  useTranscriber: () => ({ finish() {} }),
}));
vi.mock("./recording/useRecorder", () => ({
  canRecord: () => false,
  canSaveToFolder: () => false,
  useRecorder: () => ({ recording: false, busy: false, error: "" }),
}));
vi.mock("./echo/useEchoWatch", () => ({ useEchoWatch: () => ({}) }));
vi.mock("./call/useFullScreen", () => ({
  useFullScreen: () => ({ exit: async () => {} }),
}));

import { newLesson, type LessonRecord } from "../services/lessons/lessons";
import { transcriptText } from "../services/lessons/live";
import { lessonIdForRoom } from "./recording/auto-save";
import { LiveRoomPage } from "./LiveRoomPage";

const me = { id: "u1", name: "Ana" };
const KEY = "practice-lab:live-lesson:r1:u1";
const said = [
  {
    id: "1",
    speakerId: "u1",
    speakerName: "Ana",
    text: "Private words.",
    at: 1_000,
  },
  {
    id: "2",
    speakerId: "u1",
    speakerName: "Ana",
    text: "Play it slowly.",
    at: 2_000,
  },
];
let stored: Map<string, string>;
let lesson: LessonRecord;

beforeEach(() => {
  lessons.update.mockReset();
  stored = new Map([["practice-lab:live-joined:r1:u1", "1"]]);
  const storage = {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => void stored.set(key, value),
    removeItem: (key: string) => void stored.delete(key),
  };
  vi.stubGlobal("localStorage", storage);
  vi.stubGlobal("sessionStorage", storage);
  vi.stubGlobal("window", {
    addEventListener() {},
    removeEventListener() {},
  });
  live.joinRoom.mockResolvedValue({
    role: "host",
    room: {
      id: "r1",
      hostId: "u1",
      hostName: "Ana",
      status: "ended",
      createdAt: 0,
    },
  });
  live.watchTranscript.mockImplementation(
    (_db, _room, next: (segments: typeof said) => void) => {
      next(said);
      return () => {};
    },
  );
  lessons.get.mockImplementation(async () => lesson);
  lessons.update.mockImplementation(
    async (_id: string, change: (now: LessonRecord) => LessonRecord) =>
      (lesson = change(lesson)),
  );
});

type AnyElement = ReactElement<Record<string, unknown>> & {
  type: (props: unknown) => AnyElement;
};

/** The ended lesson's page, opened (or reloaded) and left once everything it does by itself is done. */
async function openRoom() {
  const gate = LiveRoomPage() as unknown as AnyElement;
  const slot = (
    gate.props.children as (db: unknown, user: unknown) => AnyElement
  )({}, me);
  let room!: AnyElement;
  mount(() => void (room = slot.type(slot.props)));
  const page = mount(() => room.type(room.props));
  for (let i = 0; i < 5; i++) await page.settle();
  page.unmount();
}

const saved = (transcript: string) => ({
  ...newLesson({ ownerId: "u1", transcript, lessonDate: "2026-12-30" }),
  id: lessonIdForRoom("r1"),
});

it("keeps the words cut with Edit first, each time the ended lesson is opened again", async () => {
  lesson = saved("Ana: Play it slowly.");
  await openRoom();
  expect(stored.get(KEY)).toBe(lesson.id);
  await openRoom();
  expect(lesson.transcript).toBe("Ana: Play it slowly.");
  expect(lessons.update).not.toHaveBeenCalled();
});

it("still adds what was said later to a lesson saved here, also one noted before the mark existed", async () => {
  lesson = saved("Something shorter.");
  stored.set(KEY, lesson.id);
  await openRoom();
  expect(lesson.transcript).toBe(transcriptText(said));
});
