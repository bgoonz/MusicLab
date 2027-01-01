import { LoadingStatus } from "../ui/LoadingStatus";
import { LESSON_LIMITS } from "@practice-lab/protocol";
import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate, useParams } from "react-router";
import type { Firestore } from "firebase/firestore";
import { useServices } from "../app/services";
import { useAiOff } from "../app/settings/settings";
import { usePageMeta } from "../app/page-meta";
import { classes } from "../app/interaction/classes";
import { useConfirm } from "../app/interaction/dialogs/ConfirmDialog";
import {
  setLiveCallInProgress,
  useLessonStopped,
  useLiveDock,
  type DockView,
} from "../app/frame/live-dock";
import { FloatingCall } from "./call/FloatingCall";
import { Stage } from "./call/Stage";
import type { AppUser } from "../services/sign-in/auth";
import { changeLesson, newLesson } from "../services/lessons/lessons";
import {
  LIVE_KEEP_DAYS,
  addSegment,
  claimSession,
  clearSignals,
  displayName,
  endRoom,
  fetchRoom,
  joinRoom,
  newSessionId,
  releaseSession,
  savedTitle,
  setRecordingBy,
  transcriptText,
  transcriptVtt,
  watchRoom,
  watchTranscript,
  type LiveRoom,
  type Role,
  type TranscriptSegment,
} from "../services/lessons/live";
import { safeFileName } from "../services/lessons/recordings";
import { downloadBlob } from "../services/files/download";
import { LESSONS } from "../files/layout";
import { toDateKey } from "../services/practice/calendar/calendar";
import { CleanupStatus, useLessonCleanup } from "../lessons/useCleanup";
import { LiveGate } from "./LivePage";
import { useCall, type CallStatus } from "./call/useCall";
import { closeLiveAudio, keepLiveAudio, resumeLiveAudio } from "./mic-and-camera/audio";
import { createScreenAwake } from "../sandbox/tool-view/wake-lock";
import { PreCallCheck } from "./mic-and-camera/PreCallCheck";
import { spokenLanguage } from "../services/lessons/speech";
import { useTranscriber } from "./recording/useTranscriber";
import { CopyButton } from "../app/interaction/CopyButton";
import { useIceServers } from "./call/useIceServers";
import { useSharedMetronome } from "./metronome/useSharedMetronome";
import { useFullScreen } from "./call/useFullScreen";
import { useRecorder } from "./recording/useRecorder";
import { useEchoWatch } from "./echo/useEchoWatch";
import { EchoNotice } from "./echo/EchoNotice";
import { Button, ButtonLink, Card, Notice, PageHeader, TryAgain } from "../ui";
import { BoundedNumber } from "../ui/BoundedNumber";
import {
  lessonIdForRoom,
  shouldAutoSave,
  withWholeTranscript,
} from "./recording/auto-save";
import { noticeIsMine, whoRecords } from "./recording/recording";
import { nameSpeakers } from "./side-names";
import { sentOrQueued } from "../services/firestore/queued-write";
import { ActionError, useSignOut } from "../app/interaction/action";
import { NotFoundPage, PageLoadFailed, pageRead } from "../app/load";
import { explainActionError } from "../app/load-state";
import { t } from "../i18n";
import styles from "./Live.module.css";
import { siteUrl } from "../platform";
import { useStaleSync } from "./call/useStaleSync";
import {
  forgetSession,
  lastMedia,
  lastSession,
  rememberMedia,
  rememberSession,
} from "./this-tab";
import { RelayNote } from "./call/RelayNote";
import { StatusLine } from "./call/StatusLine";
import { CallSettings } from "./call/CallSettings";
import { BeatLight } from "./metronome/BeatLight";
import { CopyLink } from "./call/CopyLink";
import { RecordingPanel } from "./recording/RecordingPanel";
import { liveScene } from "../art/pages";

const c = classes(styles);

const refused = (error: unknown) =>
  (error as { code?: string } | null)?.code === "permission-denied";

export function LiveRoomPage() {
  usePageMeta("Live lesson | Practice Lab", "", { index: false });
  const { roomId = "" } = useParams();
  return (
    <LiveGate>
      {(db, user) => <RoomSlot db={db} roomId={roomId} user={user} />}
    </LiveGate>
  );
}

/**
 * The lesson's place on its page. The call itself is handed to the app's live dock (app/frame/live-dock.tsx),
 * which keeps it going when you go to another page; there it shows as a small window you can move.
 * Coming back draws it here again, with nothing lost.
 */
function RoomSlot({
  db,
  roomId,
  user,
}: {
  db: Firestore;
  roomId: string;
  user: AppUser;
}) {
  const dock = useLiveDock();
  const key = `${roomId}:${user.id}`;
  const [slot, setSlot] = useState<HTMLDivElement | null>(null);
  const stopped = useLessonStopped(key);
  const [opened, setOpened] = useState(0);
  useLayoutEffect(() => {
    if (!dock) return;
    dock.open({
      key,
      userId: user.id,
      render: (view) => (
        <Room key={key} db={db} roomId={roomId} user={user} view={view} />
      ),
    });
    return () => dock.leave(key);
  }, [dock, key, db, roomId, user, opened]);
  useLayoutEffect(() => {
    dock?.setSlot(key, slot);
    return () => dock?.setSlot(key, null);
  }, [dock, key, slot]);
  // Without the dock (a test rendering the page alone), the lesson lives and ends with the page.
  if (!dock)
    return <Room key={key} db={db} roomId={roomId} user={user} view={null} />;
  if (stopped)
    return (
      <main className={c("page narrow")}>
        <PageHeader
          art={liveScene}
          crumbs={[{ label: "Live lessons", to: "/live" }]}
          title="Live lesson"
        />
        <Notice
          tone="bad"
          role="alert"
          data-testid="live-stopped"
          action={
            <Button onClick={() => setOpened((n) => n + 1)}>
              Open it again
            </Button>
          }
        >
          The lesson stopped working on this page. The other person can stay:
          the call comes back when you open it again.
        </Notice>
      </main>
    );
  return <div ref={setSlot} style={{ display: "contents" }} />;
}

/** Set in this browser once this person has been in the call here, so the end of it is saved from here. */
const joinedKey = (roomId: string, userId: string) =>
  `practice-lab:live-joined:${roomId}:${userId}`;
function joinedHere(roomId: string, userId: string) {
  try {
    return localStorage.getItem(joinedKey(roomId, userId)) !== null;
  } catch {
    return false;
  }
}
function rememberJoined(roomId: string, userId: string) {
  try {
    localStorage.setItem(joinedKey(roomId, userId), "1");
  } catch {
    // Without storage a lesson that ended while this page was closed is saved with the button.
  }
}

/** The lesson this browser saved the room as. Only a note: without storage the lesson is looked up when saving. */
export function savedHere(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Beside it: that lesson was found already saved ("Edit first", another device), so its words may be the musician's. */
const foundKey = (key: string) => `${key}:found`;

export function rememberSaved(key: string, lessonId: string, found = false) {
  try {
    // The mark first: with room for only one, the lesson is looked up again and found again.
    if (found) localStorage.setItem(foundKey(key), "1");
    else localStorage.removeItem(foundKey(key));
    localStorage.setItem(key, lessonId);
  } catch {
    // Storage full or blocked: the lesson is saved all the same.
  }
}

const FULL =
  "You can't join this lesson: it already has two people, it has ended, or the link has expired. Ask for a new link.";

function Room({
  db,
  roomId,
  user,
  view,
}: {
  db: Firestore;
  roomId: string;
  user: AppUser;
  view: DockView | null;
}) {
  const onPage = view?.onPage ?? true;
  const { confirm, dialog } = useConfirm();
  const navigate = useNavigate();
  const { lessons } = useServices();
  // A failed sign-out is said beside its button (pass 3, E-7).
  const signingOut = useSignOut();
  const cleanup = useLessonCleanup();
  const aiOff = useAiOff();
  const [role, setRole] = useState<Role | null>(null);
  const [room, setRoom] = useState<LiveRoom | null>(null);
  const [problem, setProblem] = useState("");
  // Opening the room failed (offline, unreachable): why, with Retry (pass 3, B1). Not found is its own page.
  const [openError, setOpenError] = useState<unknown>(null);
  const [missing, setMissing] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [session, setSession] = useState(newSessionId);
  const [claimed, setClaimed] = useState(false);
  /** In the room for good: its host, or its guest once Join was pressed. Before that the free seat is anyone's. */
  const [seated, setSeated] = useState(false);
  const seatedNow = useRef(false);
  const takeSeat = useCallback((yes: boolean) => {
    seatedNow.current = yes;
    setSeated(yes);
  }, []);
  /** The seat went to someone else, or the lesson ended, while this person was checking their sound. */
  const turnedAway = useCallback(() => {
    setProblem(FULL);
    if (seatedNow.current) return;
    setRole(null);
    setRoom(null);
  }, []);
  /** Whether this person has done the pre-call check (a tab that was already in the call has). */
  const [checked, setChecked] = useState(() =>
    Boolean(lastSession(roomId, user.id)),
  );
  /** Back in the call without that check: what was off stays off. */
  const [startWith] = useState(() =>
    checked
      ? lastMedia(roomId, user.id)
      : { mic: true, camera: true, music: true },
  );
  /**
   * Set when this account's side of the room is already open on another page (another device or tab):
   * usually someone opened the link signed in to the other person's account. This page asks before
   * taking over, instead of quietly becoming that side and leaving both pages waiting.
   */
  const [elsewhere, setElsewhere] = useState<Role | null>(null);
  const [takeOver, setTakeOver] = useState(false);
  const [left, setLeft] = useState(false);
  const leftNow = useRef(false);
  const [music, setMusic] = useState(startWith.music);
  // Off until someone turns it on: in Chrome it sends microphone audio to Google's speech service.
  const [transcribe, setTranscribe] = useState(false);
  const [written, setWritten] = useState<TranscriptSegment[]>([]);

  // Join (or come back to) the room and claim this side of the call for this tab.
  useEffect(() => {
    let live = true;
    setClaimed(false);
    setOpenError(null);
    pageRead(() => joinRoom(db, roomId, user, checked))
      .then(async (result) => {
        if (!live) return;
        if ("error" in result) {
          if (result.error === "full") turnedAway();
          else setMissing(true);
          return;
        }
        const current =
          result.role === "host"
            ? result.room.hostSession
            : result.room.guestSession;
        if (
          result.room.status === "open" &&
          current &&
          current !== lastSession(roomId, user.id) &&
          !takeOver
        ) {
          setElsewhere(result.role);
          return;
        }
        setElsewhere(null);
        takeSeat(result.role === "host" || result.room.guestId === user.id);
        setRole(result.role);
        setRoom(result.room);
        // The other side isn't offered a call until this person has checked their sound and joined.
        if (result.room.status === "open" && !checked) return;
        if (result.room.status === "open") {
          await claimSession(db, roomId, result.role, session);
          if (leftNow.current) {
            // Leave was pressed meanwhile: the seat goes back.
            void releaseSession(db, roomId, result.role).catch(() => {});
            return;
          }
          rememberSession(roomId, user.id, session);
          rememberJoined(roomId, user.id);
          // Reloaded or closed while recording: nothing is recorded from here now, so the notice goes.
          if (noticeIsMine(result.room, result.role, displayName(user)))
            void setRecordingBy(db, roomId, null).catch(() => {});
        }
        if (live) setClaimed(true);
      })
      .catch((e: unknown) => live && setOpenError(e ?? new Error("No answer")));
    return () => {
      live = false;
    };
  }, [
    db,
    roomId,
    user,
    session,
    takeOver,
    checked,
    attempt,
    takeSeat,
    turnedAway,
  ]);

  useEffect(() => {
    if (!role) return;
    // Deleted with its host's account while it was open here: over, as with End.
    const gone = () => setRoom((now) => now && { ...now, status: "ended" });
    return watchRoom(
      db,
      roomId,
      (next) => (next ? setRoom(next) : gone()),
      (e) => {
        if (!seatedNow.current) return turnedAway();
        const lost = () =>
          setProblem(
            explainActionError(t("Lost the connection to the lesson."), e),
          );
        // The two people in it may always read it: refused twice, it was deleted.
        if (!refused(e)) return lost();
        fetchRoom(db, roomId).then(lost, (again: unknown) =>
          refused(again) ? gone() : lost(),
        );
      },
    );
  }, [db, roomId, role, turnedAway]);

  // Only the two people in the room may read it.
  useEffect(() => {
    if (!seated) return;
    // Lines only ever come: none at all, after some, is the room being deleted. What was said is still saved here.
    const keep = (next: TranscriptSegment[]) =>
      setWritten((now) => (next.length ? next : now));
    return watchTranscript(db, roomId, keep, () => {});
  }, [db, roomId, seated]);

  const mySession = role === "host" ? room?.hostSession : room?.guestSession;
  // After Leave the seat is given back, which isn't another page taking it.
  const superseded =
    claimed && !left && room?.status === "open" && mySession !== session;
  const ended = room?.status === "ended" || left;
  const active = Boolean(role && claimed && room && !ended && !superseded);
  const [wasActive, setWasActive] = useState(false);
  useEffect(() => {
    if (active) setWasActive(true);
  }, [active]);

  const stopRecording = useRef(async () => {});
  /** Sends what is still being transcribed here, before the host's End takes no more. */
  const lastWords = useRef(async () => {});
  const relay = useIceServers(roomId, () => stopRecording.current());
  const call = useCall({
    db,
    room,
    role,
    uid: user.id,
    session,
    music,
    active,
    startWith,
    iceServers: relay.iceServers,
    onEnding: () => lastWords.current(),
  });
  useStaleSync({
    db,
    roomId,
    room,
    setRoom,
    watching: Boolean(role),
    connected: call.status === "connected" || !active,
  });
  // For a reload, also the one after buying the relay hour.
  const { micOn, cameraWanted } = call;
  useEffect(() => {
    if (active)
      rememberMedia(roomId, user.id, {
        mic: micOn,
        camera: cameraWanted,
        music,
      });
  }, [active, roomId, user.id, micOn, cameraWanted, music]);
  const metronome = useSharedMetronome(call.channel, role);
  const [metroBpm, setMetroBpm] = useState(80);
  /** How loud the other person is here (their video element's volume), to balance against your own instrument. */
  const [volume, setVolume] = useState(1);
  // Tempo changes while the click runs land on its next beat, once typing pauses.
  const {
    running: metroRunning,
    bpm: runningBpm,
    start: startMetronome,
  } = metronome;
  // A click started or changed by the other side shows its tempo here. Without this, the box's
  // old tempo looked like an edit and was sent back, and the two sides swapped tempos forever.
  useEffect(() => {
    if (metroRunning) setMetroBpm(runningBpm);
  }, [metroRunning, runningBpm]);
  useEffect(() => {
    if (!metroRunning || runningBpm === metroBpm) return;
    const timer = setTimeout(() => startMetronome(metroBpm), 400);
    return () => clearTimeout(timer);
  }, [metroRunning, runningBpm, metroBpm, startMetronome]);
  /** The host's clock minus this one, once the call has measured it: every line's time is in the host's clock. */
  const hostAhead = useRef(0);
  hostAhead.current = metronome.offsetMs;
  const phraseSent = useRef<Promise<void>>(Promise.resolve());
  const onPhrase = useCallback(
    (text: string) => {
      phraseSent.current = addSegment(
        db,
        roomId,
        user,
        text,
        Date.now() + hostAhead.current,
      ).catch(() => {});
    },
    [db, roomId, user],
  );
  const transcriber = useTranscriber(
    active && transcribe && call.micOn,
    onPhrase,
    spokenLanguage(),
  );
  lastWords.current = () => {
    transcriber.finish();
    return phraseSent.current;
  };
  const recorder = useRecorder({
    local: call.local,
    remote: call.remote,
    title: room ? savedTitle(room, user.id) : "Lesson",
    roomId,
  });
  stopRecording.current = async () => {
    if (recorder.recording) await recorder.stop();
  };
  // Only in music mode: otherwise the browser takes the echo out itself.
  const echo = useEchoWatch({
    roomId,
    watching: active && music && call.micOn && call.status === "connected",
    local: call.local,
    remote: call.remote,
  });
  const musicOff = useCallback(() => setMusic(false), []);
  const callRef = useRef<HTMLDivElement>(null);
  const fullScreen = useFullScreen(callRef);

  // The screen stays on during the call: a tablet on a music stand shouldn't dim mid-lesson.
  useEffect(() => {
    if (!active) return;
    const awake = createScreenAwake();
    awake.set(true);
    return () => awake.dispose();
  }, [active]);

  // The lesson's shared audio context goes with the page.
  useEffect(() => () => closeLiveAudio(), []);
  const microphone = call.local?.getAudioTracks()[0] ?? null;
  useEffect(
    () => (active ? keepLiveAudio(microphone) : undefined),
    [active, microphone],
  );

  // M mutes, V turns the camera on and off (not while typing; a volume slider or a tick box isn't).
  const { toggleMic, toggleCamera } = call;
  useEffect(() => {
    if (!active || !onPage) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.repeat)
        return;
      const target = event.target as HTMLElement | null;
      if (
        target?.closest(
          "input:not([type=range], [type=checkbox], [type=radio]), textarea, select, [contenteditable]",
        )
      )
        return;
      if (event.key === "m" || event.key === "M") toggleMic();
      else if (event.key === "v" || event.key === "V") toggleCamera();
      else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, onPage, toggleMic, toggleCamera]);

  // Recording starts only once the other person has been told: the notice is written first, and if
  // it can't be, nothing is recorded. When recording stops, the notice is cleared.
  const [recordError, setRecordError] = useState("");
  const myName = displayName(user);
  const noticeRef = useRef(room?.recordingBy);
  noticeRef.current = room?.recordingBy;
  /** Unless the line names the other person by now: they are recording too. */
  const clearNotice = useCallback(() => {
    if (noticeRef.current === myName)
      void setRecordingBy(db, roomId, null).catch(() => {});
  }, [db, roomId, myName]);
  const startingRecording = useRef(false);
  /** From pressing Record until the line no longer holds this person's name: it is this page's own. */
  const [told, setTold] = useState(false);
  const line = room?.recordingBy ?? null;
  useEffect(() => {
    if (!startingRecording.current && !recorder.recording && line !== myName)
      setTold(false);
  }, [recorder.recording, line, myName]);
  const startRecording = useCallback(
    async (mode: "folder" | "browser") => {
      if (startingRecording.current || recorder.recording) return;
      startingRecording.current = true;
      setTold(true);
      setRecordError("");
      // One press does it: the line beside the button says the other person sees it and should be asked.
      try {
        // Offline the notice only waits to be sent: not told in time is not told.
        const told = await sentOrQueued(
          setRecordingBy(db, roomId, myName),
        ).catch(() => false);
        if (!told) {
          setRecordError(
            "Couldn't tell the other person you're recording, so recording didn't start. Check your connection and try again.",
          );
          clearNotice();
          return;
        }
        // The folder picker was closed, or it failed: nobody is being recorded.
        if (!(await recorder.start(mode))) clearNotice();
      } finally {
        startingRecording.current = false;
      }
    },
    [db, roomId, myName, recorder, clearNotice],
  );
  const wasRecording = useRef(false);
  useEffect(() => {
    if (wasRecording.current && !recorder.recording) clearNotice();
    wasRecording.current = recorder.recording;
  }, [recorder.recording, clearNotice]);
  // Both can record at once, and the room has one line for it. When the other person stops, theirs is cleared:
  // this one says again that it's still recording. Only on an empty line, or the two would replace each other for ever.
  const noNotice = room !== null && !room.recordingBy;
  useEffect(() => {
    if (active && recorder.recording && noNotice)
      void setRecordingBy(db, roomId, myName).catch(() => {});
  }, [active, recorder.recording, noNotice, db, roomId, myName]);

  // Full screen ends with the call, so the lesson's end isn't hidden behind it.
  const exitFullScreen = fullScreen.exit;
  useEffect(() => {
    if (!active || !onPage) void exitFullScreen();
  }, [active, onPage, exitFullScreen]);

  // The recording stops with the call.
  useEffect(() => {
    if (!active && recorder.recording) void recorder.stop();
  }, [active, recorder]);

  // --- Saving the transcript as a lesson ---
  const savedKey = `practice-lab:live-lesson:${roomId}:${user.id}`;
  const [lessonId, setLessonId] = useState<string | null>(() =>
    savedHere(savedKey),
  );
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  /** One lesson per room, whichever device saves it. Set when it was already there, saved somewhere else. */
  const roomLessonId = lessonIdForRoom(roomId);
  const [foundBefore] = useState(() => savedHere(foundKey(savedKey)) !== null);
  const foundSaved = useRef(foundBefore);
  const [joined] = useState(() => joinedHere(roomId, user.id));
  // Worked out once per change, not on every render (the call re-renders often while it runs).
  const { hostId, hostName, guestName = null } = room ?? {};
  const segments = useMemo(
    () =>
      hostId && hostName
        ? nameSpeakers(written, { hostId, hostName, guestName })
        : [],
    [written, hostId, hostName, guestName],
  );
  const text = useMemo(() => transcriptText(segments), [segments]);
  // The day it took place: a link can be made days before. Until someone speaks, the day the link was made.
  const lessonDate = toDateKey(
    new Date(segments[0]?.at ?? room?.createdAt ?? Date.now()),
  );
  const lessonTitle = room ? savedTitle(room, user.id) : "Live lesson";

  /** The AI's notes, kept until they are saved: a save that failed doesn't cost a second request. */
  const digested = useRef<{
    text: string;
    result: NonNullable<Awaited<ReturnType<typeof cleanup.run>>>;
  } | null>(null);
  const save = useCallback(
    async (withAi: boolean, replace = false) => {
      if (saving || !text.trim()) return;
      setSaving(true);
      setSaveError("");
      try {
        // Undefined when that can't be looked up (offline): then it's saved beside it, never over it.
        const there = await lessons.get(roomLessonId).catch(() => undefined);
        if (there) {
          foundSaved.current = true;
          rememberSaved(savedKey, roomLessonId, true);
          setLessonId(roomLessonId);
          return;
        }
        const result = withAi
          ? digested.current?.text === text
            ? digested.current.result
            : await cleanup.run(text, replace)
          : null;
        if (withAi && !result) return;
        if (result) digested.current = { text, result };
        const fresh = newLesson({
          ownerId: user.id,
          transcript: text,
          lessonDate,
          title: lessonTitle,
          digest: result?.digest,
          usage: result?.usage,
        });
        // Asked again after the AI, which takes a while: the page may have been saved from another device meanwhile,
        // and that lesson isn't replaced. These notes are saved beside it.
        const free =
          there === null &&
          (!result ||
            (await lessons.get(roomLessonId).catch(() => undefined)) === null);
        const lesson = free ? { ...fresh, id: roomLessonId } : fresh;
        // Offline it is on this device at once, and goes to the account when it can.
        await sentOrQueued(lessons.save(lesson));
        rememberSaved(savedKey, lesson.id);
        setLessonId(lesson.id);
      } catch (e) {
        setSaveError(explainActionError(t("Couldn't save the lesson."), e));
      } finally {
        setSaving(false);
      }
    },
    [
      saving,
      text,
      cleanup,
      lessons,
      user.id,
      lessonDate,
      lessonTitle,
      savedKey,
      roomLessonId,
    ],
  );

  // When the lesson ends, its transcript goes into your Lessons as it is, so it isn't lost when the
  // room expires. Nothing is sent to an AI provider unless you choose "Save to Lessons with AI".
  const autoSaved = useRef(false);
  useEffect(() => {
    if (
      !shouldAutoSave({
        ended,
        saving,
        here: wasActive || joined,
        done: autoSaved.current,
        lessonId,
        text,
      })
    )
      return;
    autoSaved.current = true;
    void save(false);
  }, [ended, saving, wasActive, joined, lessonId, text, save]);

  // A lesson that was only ever open on another device: the notes saved there open from here too. If there
  // are none (or they were deleted), saving is up to the buttons.
  const elsewhereOnly = ended && !lessonId && !wasActive && !joined;
  useEffect(() => {
    if (!elsewhereOnly) return;
    let live = true;
    lessons
      .get(roomLessonId)
      .then((lesson) => {
        if (!live || !lesson) return;
        foundSaved.current = true;
        setLessonId(roomLessonId);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [elsewhereOnly, lessons, roomLessonId]);

  // Saved before the end (a button during the lesson, or left and rejoined): what was said since is added to
  // that lesson, one change after another (the last phrases can arrive after the end). A lesson deleted
  // since stays deleted.
  const topUps = useRef(Promise.resolve());
  useEffect(() => {
    if (!ended || saving || !lessonId || !text.trim()) return;
    topUps.current = topUps.current.then(async () => {
      try {
        const lesson = await lessons.get(lessonId);
        if (!lesson || !withWholeTranscript(lesson, text)) return;
        // Saved from "Edit first" or another device: words the musician changed there stay as they are.
        if (foundSaved.current && !text.startsWith(lesson.transcript)) {
          const savedAt = lesson.createdAt + hostAhead.current;
          if (segments.some((segment) => segment.at > savedAt))
            setSaveError(
              t(
                "What was said after you saved the lesson isn't in it, because you changed its transcript. Copy it from here.",
              ),
            );
          return;
        }
        await changeLesson(
          lessons,
          lesson,
          (now) => withWholeTranscript(now, text) ?? now,
        );
      } catch (e) {
        setSaveError(explainActionError(t("Couldn't save the lesson."), e));
      }
    });
  }, [ended, saving, lessonId, text, segments, lessons]);

  /** Take the call back in this tab: a new session id makes the other side reconnect to it. */
  function rejoin() {
    setChecked(true);
    leftNow.current = false;
    setLeft(false);
    setTakeOver(true);
    setSession(newSessionId());
  }

  async function end() {
    // It stops at once; putting the file together carries on after the call, which must not wait for it.
    if (recorder.recording) void recorder.stop();
    metronome.stop();
    // The last words go in before the lesson ends and takes no more.
    transcriber.finish();
    if (role === "host") {
      await call.askLastWords();
      await endRoom(db, roomId).catch((e: unknown) => {
        setTranscribe(false);
        setProblem(explainActionError(t("Couldn't end the lesson."), e));
      });
      void clearSignals(db, roomId).catch(() => {});
    } else {
      call.hangUp();
      leftNow.current = true;
      setLeft(true);
      forgetSession(roomId, user.id);
      if (role && mySession === session)
        void releaseSession(db, roomId, role).catch(() => {});
    }
  }

  // --- Away from the lesson's page ---
  // A call that has started keeps going in a small window while you use the rest of the site (and
  // stays there after it ends while away from the page, until closed, so the end isn't a surprise). Anything before that (the
  // sound check, a link that didn't work) just closes.
  // A recording still being put together counts: a reload would leave it in pieces.
  const inProgress = active || recorder.recording || recorder.busy;
  useEffect(() => {
    setLiveCallInProgress(inProgress);
    return () => setLiveCallInProgress(false);
  }, [inProgress]);
  // The end was seen on the lesson's own page: no window about it follows to the next ones.
  const [endSeen, setEndSeen] = useState(false);
  useEffect(() => {
    if (active) setEndSeen(false);
    else if (ended && onPage) setEndSeen(true);
  }, [active, ended, onPage]);
  const over = !wasActive || (endSeen && !saving);
  const closeRef = useRef(view?.close);
  closeRef.current = view?.close;
  const floating = !onPage && (!over || inProgress);
  useEffect(() => {
    if (!onPage && over && !inProgress) closeRef.current?.();
  }, [onPage, over, inProgress]);

  async function endFromWindow() {
    if (
      role === "host" &&
      !(await confirm({
        title: "End the lesson?",
        body: <p>This ends the lesson for both of you.</p>,
        action: "End lesson",
        tone: "danger",
      }))
    )
      return;
    await end();
  }

  // Taking the call back (Reconnect, Rejoin) isn't the end of it.
  const status: CallStatus =
    active || ended || superseded
      ? call.status
      : openError
        ? "failed"
        : "starting";
  const reconnect =
    call.status === "failed"
      ? rejoin
      : status === "failed"
        ? () => setAttempt((n) => n + 1)
        : null;
  // Someone who has gone isn't recording any more, even if their page closed before it could say so.
  const othersNotice =
    room && role && call.status !== "left"
      ? whoRecords(room, role, told ? myName : null)
      : null;

  if (!onPage) {
    if (!floating || !room || !role) return null;
    const otherName = role === "host" ? room.guestName : room.hostName;
    return createPortal(
      <>
        {dialog}
        <FloatingCall
          roomId={roomId}
          title={lessonTitle}
          other={otherName}
          role={role}
          call={{ ...call, status }}
          active={active}
          ended={
            room.status === "ended"
              ? "ended"
              : left
                ? "left"
                : superseded
                  ? "elsewhere"
                  : null
          }
          volume={volume}
          recording={recorder.recording}
          recordingError={recorder.error}
          otherRecording={othersNotice}
          metronome={
            metronome.running
              ? { bpm: metronome.bpm, stop: metronome.stop }
              : null
          }
          echo={echo.leaking ? { musicOff, dismiss: echo.dismiss } : null}
          onEnd={() => void endFromWindow()}
          onReconnect={reconnect}
          onClose={() => closeRef.current?.()}
        />
      </>,
      document.body,
    );
  }
  // On the page, the lesson draws into the page's slot (until the slot is there, nothing).
  if (view && !view.slot) return null;
  const page = renderPage();
  return view?.slot ? createPortal(page, view.slot) : page;

  function renderPage() {
    const back = { to: "/live", label: t("Back to live lessons") };
    if (missing && !room)
      return (
        <NotFoundPage
          detail={t("This live lesson doesn't exist. Check the link.")}
          back={back}
        />
      );
    if (openError && !room)
      return (
        <PageLoadFailed
          error={openError}
          onRetry={() => setAttempt((n) => n + 1)}
          back={back}
        />
      );
    if (problem && !room) {
      return (
        <main className={c("page narrow")}>
          <PageHeader
            art={liveScene}
            crumbs={[{ label: "Live lessons", to: "/live" }]}
            title="Live lesson"
          />
          <Notice tone="bad" role="alert">
            {problem}
          </Notice>
        </main>
      );
    }
    if (elsewhere) {
      const side = elsewhere === "host" ? "the host" : "the guest";
      return (
        <main className={c("page narrow")} data-testid="live-elsewhere">
          <PageHeader
            art={liveScene}
            crumbs={[{ label: "Live lessons", to: "/live" }]}
            title="This lesson was already opened with your account"
          />
          <p>
            You're signed in as{" "}
            <strong data-help-private>{user.email ?? user.name}</strong>, {side}{" "}
            of this lesson. It's open, or was left open, on another device or
            tab with this account.
          </p>
          <p>
            If that was you, use this device: the lesson moves here. Joining as
            the other person? Each person needs their own account: sign out
            here, then sign in with yours.
          </p>
          <p className={c("row")}>
            <Button
              variant="primary"
              data-testid="live-elsewhere-take-over"
              onClick={() => setTakeOver(true)}
            >
              Use this device
            </Button>
            <Button
              data-testid="live-elsewhere-sign-out"
              disabled={signingOut.busy}
              onClick={() => void signingOut.signOut()}
            >
              Sign out to join as someone else
            </Button>
          </p>
          <ActionError error={signingOut.error} />
        </main>
      );
    }
    if (!room || !role) {
      return (
        <main className={c("page narrow")}>
          <LoadingStatus>Opening the lesson…</LoadingStatus>
        </main>
      );
    }

    const other = role === "host" ? room.guestName : room.hostName;
    const inviteLink = siteUrl(`/live/${room.id}`);

    if (room.status === "open" && !checked && !left) {
      return (
        <main className={c("page live-room")}>
          {dialog}
          <header className={c("page-header")}>
            <div className={c("page-header-text")}>
              <p className={c("crumbs")}>
                <Link to="/live">Live lessons</Link>
              </p>
              <h1 data-help-private>{lessonTitle}</h1>
            </div>
            {/* The host can close a lesson before it starts (one made by mistake, or no longer needed). */}
            {role === "host" && (
              <div className={c("page-header-actions")}>
                <Button
                  variant="danger"
                  size="sm"
                  data-testid="live-end-before"
                  onClick={() => void endFromWindow()}
                >
                  End lesson
                </Button>
              </div>
            )}
          </header>
          {role === "host" && !room.guestId && (
            <Notice
              action={
                <span className={c("live-invite grow")}>
                  <input
                    readOnly
                    value={inviteLink}
                    aria-label="Lesson link"
                    data-help-private
                    onFocus={(event) => event.currentTarget.select()}
                  />
                  <CopyLink link={inviteLink} title={room.title} />
                </span>
              }
            >
              Send this link to your student or teacher:
            </Notice>
          )}
          <PreCallCheck
            room={room}
            role={role}
            account={user.email ?? user.name}
            music={music}
            setMusic={setMusic}
            audioInput={call.audioInput}
            videoInput={call.videoInput}
            setAudioInput={call.setAudioInput}
            setVideoInput={call.setVideoInput}
            onJoin={() => setChecked(true)}
          />
        </main>
      );
    }

    return (
      <main className={c("page live-room")}>
        {dialog}
        {/* The .page-header classes, written out: the h1 has to carry data-help-private itself (help/private-areas.test.ts). */}
        <header className={c("page-header")}>
          <div className={c("page-header-text")}>
            <p className={c("crumbs")}>
              <Link to="/live">Live lessons</Link>
            </p>
            <h1 data-help-private>{lessonTitle}</h1>
            <p className={c("muted small")} data-help-private>
              {other ? (
                `With ${other}`
              ) : role === "host" ? (
                <>
                  Waiting for the other person to join, signed in with their own
                  account (not{" "}
                  <span data-testid="live-account">
                    {user.email ?? user.name}
                  </span>
                  ).
                </>
              ) : (
                ""
              )}
            </p>
          </div>
          {!ended && (
            <div className={c("page-header-actions")}>
              <StatusLine
                status={status}
                stats={call.stats}
                other={other}
                everConnected={call.everConnected}
              />
            </div>
          )}
        </header>
        {!ended && call.status === "failed" && (
          <Notice
            tone="warn"
            data-testid="live-reconnect"
            action={
              <Button
                variant={call.everConnected ? "primary" : "secondary"}
                onClick={rejoin}
              >
                Reconnect
              </Button>
            }
          >
            {call.everConnected
              ? "The call was working, so it's worth trying again first."
              : "Trying again sometimes helps."}
          </Notice>
        )}
        {!ended && (
          <RelayNote relay={relay} failed={call.status === "failed"} />
        )}
        {openError !== null && !claimed && (
          <Notice
            tone="bad"
            role="alert"
            action={
              <Button onClick={() => setAttempt((n) => n + 1)}>
                Try again
              </Button>
            }
          >
            {explainActionError("Couldn't reconnect.", openError)}
          </Notice>
        )}
        {!ended &&
          call.canSmooth &&
          !call.smooth &&
          call.status === "connected" &&
          (call.stats?.glitchPct ?? 0) > 2 && (
            <p
              className={c("muted small")}
              role="status"
              data-testid="live-smooth-tip"
            >
              Their sound breaking up? Turn on <strong>Smoother sound</strong>{" "}
              under Microphone, camera and sound: it adds a little delay.
            </p>
          )}
        {!ended && call.videoReduced && (
          <p
            className={c("muted small")}
            role="status"
            data-testid="live-video-reduced"
          >
            Your video is being sent smaller for now, so the sound stays clear.
          </p>
        )}

        {problem && (
          <Notice tone="bad" role="alert">
            {problem}
          </Notice>
        )}
        {call.mediaError && (
          <Notice
            tone="bad"
            role="alert"
            action={
              call.mediaFailed && (
                <TryAgain reads={false} onRetry={call.retryMedia} />
              )
            }
          >
            {call.mediaError}
          </Notice>
        )}

        {superseded && (
          <Notice
            tone="warn"
            data-testid="live-superseded"
            action={<Button onClick={rejoin}>Use it here instead</Button>}
          >
            This lesson is open in another tab or device with your account. To
            join as the other person, sign in with a different Google account
            there; two people can't share one account in a lesson.
          </Notice>
        )}

        {othersNotice && !ended && (
          <Notice
            className={c("rec-notice")}
            role="status"
            data-testid="other-recording"
          >
            <span className={c("rec-dot")} aria-hidden="true" />{" "}
            <span data-help-private>{othersNotice}</span> is recording this
            lesson.
          </Notice>
        )}

        {role === "host" && !room.guestId && !ended && (
          <Notice
            action={
              <span className={c("live-invite grow")}>
                <input
                  readOnly
                  value={inviteLink}
                  aria-label="Lesson link"
                  data-help-private
                  onFocus={(event) => event.currentTarget.select()}
                />
                <CopyLink link={inviteLink} title={room.title} />
              </span>
            }
          >
            Send this link to your student or teacher:
          </Notice>
        )}

        <div className={c("live-layout")}>
          <div className={c("side")}>
            {!ended ? (
              <>
                <div
                  ref={callRef}
                  className={c("call", fullScreen.on && "full")}
                  data-testid="live-call"
                  data-full-screen={fullScreen.mode}
                >
                  {fullScreen.on && (
                    <Button
                      className={c("exit-full")}
                      data-testid="live-exit-full-screen"
                      title="Or press Esc"
                      onClick={() => void fullScreen.exit()}
                    >
                      Exit full screen
                    </Button>
                  )}
                  {fullScreen.on && othersNotice && (
                    <Notice
                      className={c("rec-notice full-notice")}
                      role="status"
                    >
                      <span className={c("rec-dot")} aria-hidden="true" />{" "}
                      <span data-help-private>{othersNotice}</span> is recording
                      this lesson.
                    </Notice>
                  )}
                  <Stage
                    remote={call.remote}
                    local={call.local}
                    cameraOn={call.cameraOn}
                    status={status}
                    other={other}
                    sharing={call.sharing}
                    volume={volume}
                    micOn={call.micOn}
                    onUnmute={call.toggleMic}
                    keys
                  />
                  {echo.leaking && (
                    <EchoNotice
                      other={other}
                      onMusicOff={musicOff}
                      onDismiss={echo.dismiss}
                    />
                  )}
                  <div className={c("controls")}>
                    <button
                      type="button"
                      title="M"
                      data-testid="live-mute"
                      onClick={call.toggleMic}
                    >
                      {call.micOn ? "Mute" : "Unmute"}
                    </button>
                    <button type="button" title="V" onClick={call.toggleCamera}>
                      {call.cameraOn ? "Camera off" : "Camera on"}
                    </button>
                    {call.canShare && (
                      <button
                        type="button"
                        className={c(call.sharing && "on")}
                        data-testid="live-share"
                        title="Show your screen (sheet music, a score, a DAW) instead of your camera"
                        disabled={
                          !call.local?.getVideoTracks().length && !call.sharing
                        }
                        onClick={() => void call.toggleShare()}
                      >
                        {call.sharing ? "Stop sharing" : "Share screen"}
                      </button>
                    )}
                    <button
                      type="button"
                      className={c(music && "on")}
                      title="Music mode sends full-range stereo without the speech filters that mute sustained notes. Both people need headphones."
                      onClick={() => setMusic(!music)}
                    >
                      {music ? "Music mode: on" : "Music mode: off"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setTranscribe(!transcribe)}
                      disabled={!transcriber.supported}
                    >
                      {transcribe ? "Transcript: on" : "Transcript: off"}
                    </button>
                    <span className={c("grow")} />
                    <button
                      type="button"
                      className={c(fullScreen.on && "on")}
                      aria-pressed={fullScreen.on}
                      data-testid="live-full-screen"
                      title={
                        fullScreen.on
                          ? "Leave full screen (Esc)"
                          : "Show the call and its controls on the whole screen"
                      }
                      onClick={() => void fullScreen.toggle()}
                    >
                      Full screen
                    </button>
                    <Button
                      variant="danger"
                      data-testid="live-end"
                      onClick={() => void end()}
                    >
                      {role === "host" ? "End lesson" : "Leave"}
                    </Button>
                  </div>
                  <div className={c("controls")} data-testid="shared-metronome">
                    <span className={c("small")}>Shared metronome</span>
                    <BoundedNumber
                      min={30}
                      max={260}
                      value={metroBpm}
                      aria-label="Metronome tempo in BPM"
                      className={c("bpm")}
                      onCommit={setMetroBpm}
                    />
                    <span className={c("small")}>BPM</span>
                    {metronome.running ? (
                      <button type="button" onClick={metronome.stop}>
                        Stop click
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!metronome.available || !metronome.synced}
                        onClick={() => {
                          resumeLiveAudio();
                          metronome.start(metroBpm);
                        }}
                      >
                        Start click for both
                      </button>
                    )}
                    {metronome.running && metronome.startedAt !== null && (
                      <BeatLight
                        startedAt={metronome.startedAt}
                        bpm={metronome.bpm}
                      />
                    )}
                    <label className={c("small row")}>
                      Click volume
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={metronome.volume}
                        aria-label="Click volume"
                        onChange={(event) =>
                          metronome.setVolume(Number(event.target.value))
                        }
                      />
                    </label>
                    <span className={c("muted small")}>
                      {!metronome.available
                        ? "Available once connected"
                        : !metronome.synced
                          ? "Lining up clocks…"
                          : "Each side plays its own click at the same moment"}
                    </span>
                  </div>
                </div>
                <CallSettings
                  call={call}
                  volume={volume}
                  setVolume={setVolume}
                />
                {music && (
                  <p className={c("muted small")}>
                    Music mode is on: wear headphones so your speakers don't
                    echo back into the call.
                  </p>
                )}
                <p className={c("muted small")}>
                  Talking and playing in turns works like being in the room.
                  Playing at the same time as each other won't line up over the
                  internet; use a shared backing track or metronome on each side
                  instead.
                </p>
              </>
            ) : (
              <Notice
                role="status"
                action={
                  room.status === "open" && (
                    <Button onClick={rejoin}>Rejoin</Button>
                  )
                }
              >
                {room.expired
                  ? t("This link has expired. Start a new lesson.")
                  : room.status === "ended"
                    ? "This lesson has ended."
                    : "You left the lesson."}
              </Notice>
            )}
            <RecordingPanel
              recorder={recorder}
              roomId={roomId}
              active={active}
              start={startRecording}
              error={recordError}
            />
          </div>

          <div className={c("side")}>
            <Card
              as="section"
              pad="sm"
              className={c("transcript")}
              aria-labelledby="transcript-heading"
            >
              <div className={c("row spread")}>
                <h2 id="transcript-heading">Transcript</h2>
                {transcriber.listening && (
                  <span className={c("muted small")}>Listening</span>
                )}
              </div>
              {!transcriber.supported && (
                <p className={c("muted small")}>
                  This browser can't transcribe. The other person's words still
                  appear if their browser can (Chrome, Edge or Safari).
                </p>
              )}
              {transcriber.error && (
                <p className={c("error small")}>{transcriber.error}</p>
              )}
              {!transcribe && transcriber.supported && !ended && (
                <Notice
                  data-testid="transcript-offer"
                  action={
                    <Button
                      data-testid="transcript-on"
                      onClick={() => setTranscribe(true)}
                    >
                      Turn on my transcript
                    </Button>
                  }
                >
                  <p className={c("small")}>
                    <strong>Transcript is off.</strong> Turned on, your browser
                    writes down what you say (in Chrome, your microphone audio
                    goes to Google's speech service to do it). The lines are
                    stored with this lesson for {LIVE_KEEP_DAYS} days, both of
                    you see them, and they're saved to your Lessons when it
                    ends. Nothing goes to an AI unless you choose it.
                  </p>
                </Notice>
              )}
              <TranscriptLines
                segments={segments}
                interim={transcriber.interim}
                me={user.name}
              />
              <p className={c("muted small")}>
                Each person's browser transcribes their own microphone; in
                Chrome that audio goes to Google's speech service.
              </p>
              <div className={c("row")}>
                <CopyButton size="sm" disabled={!text} text={text} />
                <Button
                  size="sm"
                  disabled={!text}
                  onClick={() =>
                    downloadBlob(
                      `${safeFileName(`${lessonDate} ${lessonTitle}`)}.txt`,
                      new Blob([text], { type: "text/plain" }),
                      { hint: { folder: "recordings", sub: LESSONS } },
                    )
                  }
                >
                  .txt
                </Button>
                <Button
                  size="sm"
                  disabled={!text}
                  onClick={() =>
                    downloadBlob(
                      `${safeFileName(`${lessonDate} ${lessonTitle}`)}.vtt`,
                      new Blob([transcriptVtt(segments)], { type: "text/vtt" }),
                      { hint: { folder: "recordings", sub: LESSONS } },
                    )
                  }
                >
                  Captions (.vtt)
                </Button>
              </div>
              <div className={c("row")}>
                {lessonId ? (
                  <ButtonLink
                    variant="primary"
                    to={`/lessons/${lessonId}`}
                    data-testid="live-open-lesson"
                  >
                    Open the lesson notes
                  </ButtonLink>
                ) : (
                  <>
                    {!aiOff && (
                      <Button
                        variant="primary"
                        disabled={!text || saving}
                        data-testid="live-save-lesson"
                        onClick={() => void save(true)}
                      >
                        Save to Lessons with AI
                      </Button>
                    )}
                    <Button
                      variant={aiOff ? "primary" : "secondary"}
                      disabled={!text || saving}
                      onClick={() => void save(false)}
                    >
                      {aiOff ? "Save to Lessons" : "Save as is"}
                    </Button>
                  </>
                )}
                <Button
                  variant="link"
                  disabled={!text}
                  onClick={() =>
                    navigate("/lessons/new", {
                      state: {
                        transcript: text,
                        title: lessonTitle,
                        lessonDate,
                        lessonId: roomLessonId,
                      },
                    })
                  }
                >
                  Edit first
                </Button>
              </div>
              {!lessonId && text && (
                <p className={c("small")} data-testid="live-keep-note">
                  The transcript here is deleted after {LIVE_KEEP_DAYS} days.{" "}
                  <strong>Save it to Lessons</strong> to keep it.
                  {!aiOff &&
                    " With AI, you also get notes and a practice plan you can turn into a routine."}
                </p>
              )}
              <CleanupStatus
                state={cleanup.state}
                onReplace={() => void save(true, true)}
              />
              {saveError && (
                <Notice tone="bad" role="alert">
                  {saveError}
                </Notice>
              )}
              {text.length >= LESSON_LIMITS.transcript && (
                <p className={c("muted small")}>
                  The transcript is longer than one lesson holds; the start is
                  kept.
                </p>
              )}
            </Card>
          </div>
        </div>
      </main>
    );
  }
}

/**
 * The transcript, following new lines only while you're reading the end: scrolled up to read back,
 * it stays put. It scrolls its own box, never the page.
 */
const TranscriptLines = memo(function TranscriptLines({
  segments,
  interim,
  me,
}: {
  segments: TranscriptSegment[];
  interim: string;
  me: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  useEffect(() => {
    const el = box.current;
    if (el && following.current) el.scrollTop = el.scrollHeight;
  }, [segments.length, interim]);
  if (!segments.length && !interim)
    return <p className={c("muted small")}>What you both say appears here.</p>;
  return (
    <div
      ref={box}
      className={c("lines")}
      data-testid="transcript-lines"
      data-help-private
      onScroll={(event) => {
        const el = event.currentTarget;
        following.current =
          el.scrollHeight - el.scrollTop - el.clientHeight < 40;
      }}
    >
      {segments.map((segment) => (
        <p key={segment.id}>
          <strong>{segment.speakerName}:</strong> {segment.text}
        </p>
      ))}
      {interim && (
        <p className={c("interim")}>
          <strong>{me}:</strong> {interim}
        </p>
      )}
    </div>
  );
});
