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
import { useAiOff } from "../app/settings";
import { usePageMeta } from "../app/page-meta";
import { ShareMenu, messageLinks } from "../app/PageShare";
import { classes } from "../app/classes";
import { useConfirm } from "../app/ConfirmDialog";
import {
  setLiveCallInProgress,
  useLiveDock,
  type DockView,
} from "../app/live-dock";
import { FloatingCall } from "./FloatingCall";
import { Stage } from "./Stage";
import type { AppUser } from "../services/auth";
import { newLesson } from "../services/lessons";
import {
  LIVE_KEEP_DAYS,
  addSegment,
  claimSession,
  clearSignals,
  endRoom,
  fetchRoom,
  handshakeState,
  joinRoom,
  newSessionId,
  restartSync,
  setRecordingBy,
  transcriptText,
  transcriptVtt,
  watchRoom,
  watchTranscript,
  type LiveRoom,
  type Role,
  type TranscriptSegment,
} from "../services/live";
import {
  deleteRecording,
  extensionFor,
  recordingBlob,
  recordingsForRoom,
  safeFileName,
  type RecordingInfo,
} from "../services/recordings";
import { downloadBlob } from "../services/download";
import { toDateKey } from "../services/calendar";
import { CleanupStatus, useLessonCleanup } from "../lessons/useCleanup";
import { LiveGate } from "./LivePage";
import {
  SMOOTH_BUFFER_MS,
  useCall,
  type CallStats,
  type CallStatus,
} from "./useCall";
import { closeLiveAudio, liveAudio, resumeLiveAudio } from "./audio";
import { createScreenAwake } from "../sandbox/wake-lock";
import { DevicePicker, LevelMeter } from "./MicLevel";
import { PreCallCheck } from "./PreCallCheck";
import { useTranscriber } from "./useTranscriber";
import { useIceServers, type RelayOffer } from "./useIceServers";
import { toCredits } from "../app/Credits";
import { useSharedMetronome } from "./useSharedMetronome";
import { useFullScreen } from "./useFullScreen";
import { canRecord, canSaveToFolder, useRecorder } from "./useRecorder";
import { Button, ButtonLink, Card, Notice, PageHeader } from "../ui";
import { shouldAutoSave } from "./auto-save";
import styles from "./Live.module.css";
import { siteUrl } from "../platform";

const c = classes(styles);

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
 * The lesson's place on its page. The call itself is handed to the app's live dock (app/live-dock.tsx),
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
  }, [dock, key, db, roomId, user]);
  useLayoutEffect(() => {
    dock?.setSlot(key, slot);
    return () => dock?.setSlot(key, null);
  }, [dock, key, slot]);
  // Without the dock (a test rendering the page alone), the lesson lives and ends with the page.
  if (!dock)
    return <Room key={key} db={db} roomId={roomId} user={user} view={null} />;
  return <div ref={setSlot} style={{ display: "contents" }} />;
}

/** This tab's last session id for a room (kept across reloads), so a reload isn't mistaken for another device. */
const sessionKey = (roomId: string, userId: string) =>
  `practice-lab:live-session:${roomId}:${userId}`;
function lastSession(roomId: string, userId: string) {
  try {
    return sessionStorage.getItem(sessionKey(roomId, userId));
  } catch {
    return null;
  }
}
function rememberSession(roomId: string, userId: string, session: string) {
  try {
    sessionStorage.setItem(sessionKey(roomId, userId), session);
  } catch {
    // Without storage a reload asks once before taking over; nothing else changes.
  }
}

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
  const { lessons, auth } = useServices();
  const cleanup = useLessonCleanup();
  const aiOff = useAiOff();
  const [role, setRole] = useState<Role | null>(null);
  const [room, setRoom] = useState<LiveRoom | null>(null);
  const [problem, setProblem] = useState("");
  const [session, setSession] = useState(newSessionId);
  const [claimed, setClaimed] = useState(false);
  /** Whether this person has done the pre-call check (a tab that was already in the call has). */
  const [checked, setChecked] = useState(() =>
    Boolean(lastSession(roomId, user.id))
  );
  /**
   * Set when this account's side of the room is already open on another page (another device or tab):
   * usually someone opened the link signed in to the other person's account. This page asks before
   * taking over, instead of quietly becoming that side and leaving both pages waiting.
   */
  const [elsewhere, setElsewhere] = useState<Role | null>(null);
  const [takeOver, setTakeOver] = useState(false);
  const [left, setLeft] = useState(false);
  const [music, setMusic] = useState(true);
  // Off until someone turns it on: in Chrome it sends microphone audio to Google's speech service.
  const [transcribe, setTranscribe] = useState(false);
  const [segments, setSegments] = useState<TranscriptSegment[]>([]);

  // Join (or come back to) the room and claim this side of the call for this tab.
  useEffect(() => {
    let live = true;
    setClaimed(false);
    joinRoom(db, roomId, user)
      .then(async (result) => {
        if (!live) return;
        if ("error" in result) {
          setProblem(
            result.error === "full"
              ? "You can't join this lesson: it already has two people, it has ended, or the link has expired. Ask for a new link."
              : "This live lesson doesn't exist. Check the link."
          );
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
        setRole(result.role);
        setRoom(result.room);
        // The other side isn't offered a call until this person has checked their sound and joined.
        if (result.room.status === "open" && !checked) return;
        if (result.room.status === "open") {
          await claimSession(db, roomId, result.role, session);
          rememberSession(roomId, user.id, session);
        }
        if (live) setClaimed(true);
      })
      .catch(
        (e: unknown) =>
          live &&
          setProblem(`Couldn't open the lesson: ${(e as Error).message}`)
      );
    return () => {
      live = false;
    };
  }, [db, roomId, user, session, takeOver, checked]);

  useEffect(() => {
    if (!role) return;
    const stopRoom = watchRoom(
      db,
      roomId,
      (next) => next && setRoom(next),
      (e) => setProblem(`Lost the connection to the lesson: ${e.message}`)
    );
    const stopTranscript = watchTranscript(db, roomId, setSegments, () => {});
    return () => {
      stopRoom();
      stopTranscript();
    };
  }, [db, roomId, role]);

  const mySession = role === "host" ? room?.hostSession : room?.guestSession;
  const superseded =
    claimed && room?.status === "open" && mySession !== session;
  const ended = room?.status === "ended" || left;
  const active = Boolean(role && claimed && room && !ended && !superseded);

  const relay = useIceServers(roomId);
  const call = useCall({
    db,
    room,
    role,
    uid: user.id,
    session,
    music,
    active,
    iceServers: relay.iceServers,
  });
  useStaleSync({
    db,
    roomId,
    room,
    setRoom,
    watching: Boolean(role),
    connected: call.status === "connected" || !active,
  });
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
  const onPhrase = useCallback(
    (text: string) => void addSegment(db, roomId, user, text).catch(() => {}),
    [db, roomId, user]
  );
  const transcriber = useTranscriber(
    active && transcribe && call.micOn,
    onPhrase
  );
  const recorder = useRecorder({
    local: call.local,
    remote: call.remote,
    title: room?.title ?? "Lesson",
    roomId,
  });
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

  // M mutes, V turns the camera on and off (not while typing).
  const { toggleMic, toggleCamera } = call;
  useEffect(() => {
    if (!active || !onPage) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.repeat)
        return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable]")) return;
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
  const startRecording = useCallback(
    async (mode: "folder" | "browser") => {
      setRecordError("");
      if (
        !(await confirm({
          title: "Start recording?",
          body: (
            <p>
              The other person will see that you're recording, but they can't
              stop it. Ask them before you start.
            </p>
          ),
          action: "Start recording",
          tone: "primary",
        }))
      )
        return;
      try {
        await setRecordingBy(db, roomId, user.name);
      } catch {
        setRecordError(
          "Couldn't tell the other person you're recording, so recording didn't start. Check your connection and try again."
        );
        return;
      }
      await recorder.start(mode);
    },
    [db, roomId, user.name, recorder, confirm]
  );
  const wasRecording = useRef(false);
  useEffect(() => {
    if (wasRecording.current && !recorder.recording)
      void setRecordingBy(db, roomId, null).catch(() => {});
    wasRecording.current = recorder.recording;
  }, [recorder.recording, db, roomId]);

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
    localStorage.getItem(savedKey)
  );
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  // Worked out once per change, not on every render (the call re-renders often while it runs).
  const text = useMemo(() => transcriptText(segments), [segments]);
  const lessonDate = room
    ? toDateKey(new Date(room.createdAt))
    : toDateKey(new Date());
  const lessonTitle = room?.title ?? "Live lesson";

  const save = useCallback(
    async (withAi: boolean) => {
      if (saving || !text.trim()) return;
      setSaving(true);
      setSaveError("");
      try {
        const result = withAi ? await cleanup.run(text) : null;
        if (withAi && !result) return;
        const lesson = await lessons.save(
          newLesson({
            ownerId: user.id,
            transcript: text,
            lessonDate,
            title: lessonTitle,
            digest: result?.digest,
            usage: result?.usage,
          })
        );
        localStorage.setItem(savedKey, lesson.id);
        setLessonId(lesson.id);
      } catch (e) {
        setSaveError(`Couldn't save the lesson: ${(e as Error).message}`);
      } finally {
        setSaving(false);
      }
    },
    [saving, text, cleanup, lessons, user.id, lessonDate, lessonTitle, savedKey]
  );

  // When the lesson ends, its transcript goes into your Lessons as it is, so it isn't lost when the
  // room expires. Nothing is sent to an AI provider unless you choose "Save to Lessons with AI".
  const autoSaved = useRef(false);
  useEffect(() => {
    if (
      !shouldAutoSave({
        ended,
        saving,
        done: autoSaved.current,
        lessonId,
        text,
      })
    )
      return;
    autoSaved.current = true;
    void save(false);
  }, [ended, saving, lessonId, text, save]);

  /** Take the call back in this tab: a new session id makes the other side reconnect to it. */
  function rejoin() {
    setChecked(true);
    setLeft(false);
    setTakeOver(true);
    setSession(newSessionId());
  }

  async function end() {
    if (recorder.recording) await recorder.stop();
    metronome.stop();
    if (role === "host") {
      await endRoom(db, roomId).catch((e: unknown) =>
        setProblem(`Couldn't end the lesson: ${(e as Error).message}`)
      );
      void clearSignals(db, roomId).catch(() => {});
    } else {
      call.hangUp();
      setLeft(true);
    }
  }

  // --- Away from the lesson's page ---
  // A call that has started keeps going in a small window while you use the rest of the site (and
  // stays there after it ends, until closed, so the end isn't a surprise). Anything before that (the
  // sound check, a link that didn't work) just closes.
  const [wasActive, setWasActive] = useState(false);
  useEffect(() => {
    if (active) setWasActive(true);
  }, [active]);
  const inProgress = active || recorder.recording;
  useEffect(() => {
    setLiveCallInProgress(inProgress);
    return () => setLiveCallInProgress(false);
  }, [inProgress]);
  const closeRef = useRef(view?.close);
  closeRef.current = view?.close;
  const floating = !onPage && (wasActive || inProgress);
  useEffect(() => {
    if (!onPage && !wasActive && !inProgress) closeRef.current?.();
  }, [onPage, wasActive, inProgress]);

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

  if (!onPage) {
    if (!floating || !room || !role) return null;
    const otherName = role === "host" ? room.guestName : room.hostName;
    return createPortal(
      <>
        {dialog}
        <FloatingCall
          roomId={roomId}
          title={room.title}
          other={otherName}
          role={role}
          call={call}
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
          otherRecording={
            room.recordingBy && !recorder.recording ? room.recordingBy : null
          }
          metronome={
            metronome.running
              ? { bpm: metronome.bpm, stop: metronome.stop }
              : null
          }
          onEnd={() => void endFromWindow()}
          onClose={() => closeRef.current?.()}
        />
      </>,
      document.body
    );
  }
  // On the page, the lesson draws into the page's slot (until the slot is there, nothing).
  if (view && !view.slot) return null;
  const page = renderPage();
  return view?.slot ? createPortal(page, view.slot) : page;

  function renderPage() {
    if (problem && !room) {
      return (
        <main className={c("page narrow")}>
          <PageHeader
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
            crumbs={[{ label: "Live lessons", to: "/live" }]}
            title="This lesson is already open with your account"
          />
          <p>
            You're signed in as{" "}
            <strong data-help-private>{user.email ?? user.name}</strong>, {side}{" "}
            of this lesson, and it's open on another device or tab with this
            account.
          </p>
          <p>
            Joining as the other person? Each person needs their own account:
            sign out here, then sign in with yours. If you just moved to this
            device, use it here instead.
          </p>
          <p className={c("row")}>
            <Button
              variant="primary"
              data-testid="live-elsewhere-sign-out"
              onClick={() => void auth.signOut()}
            >
              Sign out to join as someone else
            </Button>
            <button
              type="button"
              data-testid="live-elsewhere-take-over"
              onClick={() => setTakeOver(true)}
            >
              Use this device instead
            </button>
          </p>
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
              <h1 data-help-private>{room.title}</h1>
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
            <h1 data-help-private>{room.title}</h1>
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
                status={call.status}
                stats={call.stats}
                other={other}
                everConnected={call.everConnected}
              />
            </div>
          )}
        </header>
        {!ended && (
          <RelayNote relay={relay} failed={call.status === "failed"} />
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
          <Notice tone="bad" role="alert">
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

        {room.recordingBy && !recorder.recording && !ended && (
          <Notice
            className={c("rec-notice")}
            role="status"
            data-testid="other-recording"
          >
            <span className={c("rec-dot")} aria-hidden="true" />{" "}
            <span data-help-private>{room.recordingBy}</span> is recording this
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
                  {fullScreen.on && room.recordingBy && !recorder.recording && (
                    <Notice
                      className={c("rec-notice full-notice")}
                      role="status"
                    >
                      <span className={c("rec-dot")} aria-hidden="true" />{" "}
                      <span data-help-private>{room.recordingBy}</span> is
                      recording this lesson.
                    </Notice>
                  )}
                  <Stage
                    remote={call.remote}
                    local={call.local}
                    cameraOn={call.cameraOn}
                    status={call.status}
                    other={other}
                    sharing={call.sharing}
                    volume={volume}
                    micOn={call.micOn}
                    onUnmute={call.toggleMic}
                  />
                  <div className={c("controls")}>
                    <button
                      type="button"
                      aria-pressed={!call.micOn}
                      title="M"
                      data-testid="live-mute"
                      onClick={call.toggleMic}
                    >
                      {call.micOn ? "Mute" : "Unmute"}
                    </button>
                    <button
                      type="button"
                      aria-pressed={!call.cameraOn}
                      title="V"
                      onClick={call.toggleCamera}
                    >
                      {call.cameraOn ? "Camera off" : "Camera on"}
                    </button>
                    {call.canShare && (
                      <button
                        type="button"
                        className={c(call.sharing && "on")}
                        aria-pressed={call.sharing}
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
                      aria-pressed={music}
                      title="Music mode sends full-range stereo without the speech filters that mute sustained notes. Both people need headphones."
                      onClick={() => setMusic(!music)}
                    >
                      {music ? "Music mode: on" : "Music mode: off"}
                    </button>
                    <button
                      type="button"
                      aria-pressed={transcribe}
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
                    <input
                      type="number"
                      min={30}
                      max={260}
                      value={metroBpm}
                      aria-label="Metronome tempo in BPM"
                      className={c("bpm")}
                      onChange={(event) =>
                        setMetroBpm(
                          Math.max(
                            30,
                            Math.min(260, Number(event.target.value) || 80)
                          )
                        )
                      }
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
                action={
                  room.status === "open" && (
                    <Button onClick={rejoin}>Rejoin</Button>
                  )
                }
              >
                {room.status === "ended"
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
                <Button
                  size="sm"
                  disabled={!text}
                  onClick={() => void navigator.clipboard.writeText(text)}
                >
                  Copy
                </Button>
                <Button
                  size="sm"
                  disabled={!text}
                  onClick={() =>
                    downloadBlob(
                      `${safeFileName(`${lessonDate} ${lessonTitle}`)}.txt`,
                      new Blob([text], { type: "text/plain" })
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
                      new Blob([transcriptVtt(segments)], { type: "text/vtt" })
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
                        {ended
                          ? "Save to Lessons with AI"
                          : "Save to Lessons now"}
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
                  <strong>Save it to Lessons</strong> to keep it, with notes and
                  a practice plan you can turn into a routine.
                </p>
              )}
              <CleanupStatus
                state={cleanup.state}
                onReplace={cleanup.replaceRunning}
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

/** How often a call that isn't connected yet checks the room on the server. */
const STALE_CHECK_MS = 4000;
/** A server read that takes longer than this means Firestore's connection has gone quiet. */
const STALE_READ_MS = 6000;

/**
 * Keep the room up to date when the live listener goes quiet. Phones pause a page in the background
 * (to send the link, say), and the page can come back with a Firestore connection that looks open
 * but delivers nothing: the host never sees the guest arrive, and the guest waits for an offer that
 * never comes. So the connection restarts when the page comes back or the network returns, and
 * until the call connects the room is read from the server every few seconds. Reads travel on the
 * same connection, so one that doesn't answer means it's dead; one that shows this page's copy is
 * behind twice running means the listener is. Either way the connection restarts.
 */
function useStaleSync({
  db,
  roomId,
  room,
  setRoom,
  watching,
  connected,
}: {
  db: Firestore;
  roomId: string;
  room: LiveRoom | null;
  setRoom: (room: LiveRoom) => void;
  watching: boolean;
  connected: boolean;
}) {
  const roomRef = useRef(room);
  roomRef.current = room;

  useEffect(() => {
    if (!watching) return;
    let hiddenAt = 0;
    const restart = () => void restartSync(db).catch(() => {});
    const onVisibility = () => {
      if (document.visibilityState === "hidden") hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt > 1000) {
        hiddenAt = 0;
        restart();
      }
    };
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) restart();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("online", restart);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("online", restart);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [db, watching]);

  useEffect(() => {
    if (!watching || connected) return;
    let live = true;
    let behind = 0;
    let busy = false;
    const restart = () => restartSync(db).catch(() => {});
    const check = async () => {
      const timedOut = Symbol("timed out");
      let wait: ReturnType<typeof setTimeout> | undefined;
      const server = await Promise.race([
        fetchRoom(db, roomId).catch(() => null),
        new Promise<typeof timedOut>((resolve) => {
          wait = setTimeout(() => resolve(timedOut), STALE_READ_MS);
        }),
      ]);
      clearTimeout(wait);
      if (!live) return;
      if (server === timedOut) {
        behind = 0;
        await restart();
        return;
      }
      const local = roomRef.current;
      if (
        !server ||
        !local ||
        handshakeState(server) === handshakeState(local)
      ) {
        behind = 0;
        return;
      }
      // Once can be ordinary delay (or this page's own write on its way); twice running is a stale listener.
      if (++behind < 2) return;
      behind = 0;
      setRoom(server);
      await restart();
    };
    const timer = setInterval(() => {
      if (busy || document.visibilityState === "hidden") return;
      busy = true;
      void check().finally(() => {
        busy = false;
      });
    }, STALE_CHECK_MS);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [db, roomId, setRoom, watching, connected]);
}

const relayCredits = (offer: RelayOffer) =>
  toCredits(offer.hourMicro, offer.creditsPerUsd).toLocaleString();

/**
 * Direct calls are free. When one can't connect, offer the paid relay with its price; while a bought
 * relay hour lasts, say until when.
 */
function RelayNote({
  relay,
  failed,
}: {
  relay: ReturnType<typeof useIceServers>;
  failed: boolean;
}) {
  if (relay.relayUntil) {
    const until = new Date(relay.relayUntil).toLocaleTimeString(undefined, {
      hour: "numeric",
      minute: "2-digit",
    });
    return (
      <p className={c("muted small")} data-testid="relay-active">
        Using the relay until {until}. After that, reload to connect directly
        again, or buy another hour.
      </p>
    );
  }
  if (!failed) return null;
  const offer = relay.offer;
  if (!offer?.available)
    return (
      <p className={c("muted small")}>
        Try another network, or ask the other person to.
      </p>
    );
  return (
    <Notice data-testid="relay-offer">
      <p>
        <strong>Connect through the relay?</strong> It routes the call through
        Cloudflare when a network blocks direct calls. One hour uses{" "}
        {relayCredits(offer)} credits, taken now (up to {offer.dailyHours} hours
        a day). Only one of you needs it.
      </p>
      <div className={c("row")}>
        <Button
          variant="primary"
          data-testid="relay-buy"
          disabled={relay.buying}
          onClick={() => void relay.buyRelay()}
        >
          {relay.buying
            ? "Connecting…"
            : `Use the relay for 1 hour (${relayCredits(offer)} credits)`}
        </Button>
        <Link to="/settings#billing">Buy credits</Link>
      </div>
      {relay.relayError && (
        <p className={c("error")} role="alert">
          {relay.relayError}
        </p>
      )}
    </Notice>
  );
}

const STATUS_LABEL: Record<CallStatus, string> = {
  starting: "Starting camera and microphone…",
  waiting: "Waiting for the other person",
  connecting: "Connecting…",
  connected: "Connected",
  reconnecting: "Reconnecting…",
  left: "The other person left. The call comes back when they return.",
  failed: "Couldn't connect. One of your networks may block direct calls.",
  ended: "Ended",
};

const QUALITY_LABEL = {
  good: "Good connection",
  fair: "Fair connection: some glitches",
  poor: "Poor connection: expect gaps",
} as const;

/**
 * Where the call stands, with the figures a musician can act on: the delay, glitches in the sound,
 * and the route. Memoized: the room page re-renders for every transcript phrase.
 */
const StatusLine = memo(function StatusLine({
  status,
  stats,
  other,
  everConnected,
}: {
  status: CallStatus;
  stats: CallStats | null;
  other: string | null;
  everConnected: boolean;
}) {
  const quality = status === "connected" ? stats?.quality ?? null : null;
  const tone =
    status === "connected"
      ? quality === "poor"
        ? "bad"
        : quality === "fair"
        ? "warn"
        : "good"
      : status === "failed"
      ? "bad"
      : status === "reconnecting" ||
        status === "connecting" ||
        status === "left"
      ? "warn"
      : "";
  const route =
    stats?.route === "host"
      ? "same network"
      : stats?.route === "relay"
      ? "relayed"
      : stats?.route
      ? "direct"
      : null;
  let label = STATUS_LABEL[status];
  if (status === "left" && other)
    label = `${other} left. The call comes back when they return.`;
  if (status === "failed" && everConnected)
    label =
      "Lost the connection. Check your internet; if it keeps happening, one of your networks may block direct calls.";
  if (status === "connected" && quality && quality !== "good")
    label = QUALITY_LABEL[quality];
  const glitches =
    stats && ((stats.lossPct ?? 0) >= 1 || (stats.glitchPct ?? 0) >= 1)
      ? Math.max(stats.lossPct ?? 0, stats.glitchPct ?? 0)
      : null;
  return (
    <div
      className={c("status")}
      role="status"
      data-testid="live-status"
      data-quality={quality ?? undefined}
    >
      <span className={c(`dot ${tone}`)} aria-hidden="true" />
      <span>
        {label}
        {status === "connected" && stats && (
          <span className={c("muted")}>
            {stats.rttMs !== null && ` · ${stats.rttMs} ms round trip`}
            {stats.bufferMs !== null && ` · ${stats.bufferMs} ms buffer`}
            {stats.audioKbps !== null && ` · audio ${stats.audioKbps} kbps`}
            {glitches !== null && ` · ${glitches}% audio lost`}
            {stats.videoIn &&
              ` · video ${stats.videoIn.height}p${
                stats.videoIn.fps ? ` ${stats.videoIn.fps} fps` : ""
              }`}
            {route && ` · ${route}`}
          </span>
        )}
      </span>
    </div>
  );
});

/** Microphone and camera pickers (an audio interface is often not the default), detail mode and their volume. */
function CallSettings({
  call,
  volume,
  setVolume,
}: {
  call: ReturnType<typeof useCall>;
  volume: number;
  setVolume: (v: number) => void;
}) {
  return (
    <details className={c("call-settings")} data-testid="live-settings">
      <summary>Microphone, camera and sound</summary>
      <div className={c("settings-grid")}>
        <DevicePicker
          label="Microphone"
          kind="audio"
          devices={call.devices}
          value={call.audioInput}
          onChange={call.setAudioInput}
        />
        <DevicePicker
          label="Camera"
          kind="video"
          devices={call.devices}
          value={call.videoInput}
          onChange={call.setVideoInput}
        />
        <label className={c("small")}>
          Their volume
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={volume}
            onChange={(event) => setVolume(Number(event.target.value))}
          />
        </label>
        {call.canSmooth && (
          <label className={c("small row")}>
            <input
              type="checkbox"
              checked={call.smooth}
              data-testid="live-smooth"
              onChange={(event) => call.setSmooth(event.target.checked)}
            />
            Smoother sound: hold their sound back a little (about{" "}
            {SMOOTH_BUFFER_MS} ms) to hide gaps on an uneven network
          </label>
        )}
        <label className={c("small row")}>
          <input
            type="checkbox"
            checked={call.detail}
            onChange={(event) => call.setDetail(event.target.checked)}
          />
          Show detail: keep the picture sharp (sheet music, fingering) and let
          the frame rate drop instead
        </label>
      </div>
    </details>
  );
}

/** A light on each beat of the shared click, timed by CSS from when beat one falls (no work per beat). */
function BeatLight({ startedAt, bpm }: { startedAt: number; bpm: number }) {
  const beat = 60 / bpm;
  const since = (Date.now() - startedAt) / 1000;
  const delay = since >= 0 ? -(since % beat) : -since;
  return (
    <span
      key={`${startedAt}:${bpm}`}
      className={c("beat-light")}
      aria-hidden="true"
      style={{ animationDuration: `${beat}s`, animationDelay: `${delay}s` }}
    />
  );
}

/**
 * Copy the invite link, or send it from here: the same Share menu as every page, with message targets
 * (text message, email, WhatsApp, Telegram, and the device's share sheet: Messages, AirDrop…), so the
 * host never has to leave the lesson to invite someone.
 */
function CopyLink({ link, title }: { link: string; title: string }) {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => setDone(false), 2000);
    return () => clearTimeout(timer);
  }, [done]);
  const invite = {
    title,
    url: link,
    text: `Join my live lesson "${title}" on Practice Lab:`,
  };
  return (
    <>
      <Button
        onClick={() =>
          void navigator.clipboard
            .writeText(link)
            .then(() => setDone(true))
            .catch(() => {})
        }
      >
        {done ? "Copied" : "Copy"}
      </Button>
      <ShareMenu
        page={invite}
        targets={messageLinks(invite)}
        panelLabel="Send the lesson link"
        toggleClassName=""
      />
    </>
  );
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
      aria-live="polite"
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

function useNow(running: boolean) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [running]);
  return now;
}

const formatBytes = (bytes: number) =>
  bytes > 1e9
    ? `${(bytes / 1e9).toFixed(2)} GB`
    : `${Math.round(bytes / 1e6)} MB`;
const formatElapsed = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

function RecordingPanel({
  recorder,
  roomId,
  active,
  start: startRecording,
  error: recordError,
}: {
  recorder: ReturnType<typeof useRecorder>;
  roomId: string;
  active: boolean;
  start: (mode: "folder" | "browser") => Promise<void>;
  error: string;
}) {
  const now = useNow(recorder.recording);
  const [stored, setStored] = useState<RecordingInfo[]>([]);
  const refresh = useCallback(
    () =>
      void recordingsForRoom(roomId)
        .then(setStored)
        .catch(() => {}),
    [roomId]
  );
  useEffect(refresh, [refresh, recorder.recording, recorder.saved]);

  if (!canRecord()) return null;

  async function download(info: RecordingInfo) {
    const blob = await recordingBlob(info.id);
    if (blob)
      downloadBlob(
        `${safeFileName(
          `${new Date(info.startedAt).toISOString().slice(0, 10)} ${info.title}`
        )}.${extensionFor(info.mimeType)}`,
        blob
      );
  }

  return (
    <Card
      as="section"
      pad="sm"
      className={c("recording")}
      aria-labelledby="recording-heading"
    >
      <h2 id="recording-heading">Recording</h2>
      {recorder.recording ? (
        <div className={c("row")}>
          <span className={c("rec-dot")} aria-hidden="true" />
          <span data-testid="recording-status">
            Recording{" "}
            {recorder.startedAt ? formatElapsed(now - recorder.startedAt) : ""}{" "}
            · {formatBytes(recorder.bytes)} saved
          </span>
          <button type="button" onClick={() => void recorder.stop()}>
            Stop recording
          </button>
        </div>
      ) : active ? (
        <>
          <div className={c("row")}>
            {canSaveToFolder() && (
              <button
                type="button"
                disabled={recorder.busy}
                data-testid="record-folder"
                onClick={() => void startRecording("folder")}
              >
                Record to a folder…
              </button>
            )}
            <button
              type="button"
              disabled={recorder.busy}
              data-testid="record-browser"
              onClick={() => void startRecording("browser")}
            >
              {canSaveToFolder() ? "Record in the browser" : "Record"}
            </button>
          </div>
          <p className={c("muted small")}>
            {canSaveToFolder()
              ? "Records both of you into one video. With a folder, every few seconds of video is written to your computer as you go, so nothing is lost if the browser closes."
              : "Records both of you into one video, saved in this browser every few seconds and downloaded when you stop."}{" "}
            The other person sees that you're recording; check that they're OK
            with it.
          </p>
        </>
      ) : (
        <p className={c("muted small")}>
          Recording is available during the call.
        </p>
      )}
      {recorder.busy && (
        <LoadingStatus>Finishing the video file…</LoadingStatus>
      )}
      {recorder.saved && (
        <p className={c("small")} role="status">
          {recorder.saved}
        </p>
      )}
      {recordError && (
        <p className={c("error small")} role="alert">
          {recordError}
        </p>
      )}
      {recorder.error && (
        <p className={c("error small")} role="alert">
          {recorder.error}
        </p>
      )}
      {!recorder.recording && stored.length > 0 && (
        <ul className={c("live-list")}>
          {stored.map((info) => (
            <li key={info.id}>
              <span className={c("small")}>
                {new Date(info.startedAt).toLocaleTimeString(undefined, {
                  timeStyle: "short",
                })}{" "}
                · {formatBytes(info.bytes)}
                {info.finishedAt ? "" : " · didn't finish (recovered)"}
              </span>
              <span className={c("row")}>
                <Button size="sm" onClick={() => void download(info)}>
                  Download
                </Button>
                <Button
                  size="sm"
                  onClick={() => void deleteRecording(info.id).then(refresh)}
                >
                  Delete from browser
                </Button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
