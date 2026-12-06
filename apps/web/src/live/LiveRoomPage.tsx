import { LESSON_LIMITS } from "@practice-lab/protocol";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import type { Firestore } from "firebase/firestore";
import { useServices } from "../app/services";
import { useAiOff } from "../app/settings";
import { usePageMeta } from "../app/page-meta";
import { classes } from "../app/classes";
import { useConfirm } from "../app/ConfirmDialog";
import type { AppUser } from "../services/auth";
import { newLesson } from "../services/lessons";
import {
  LIVE_KEEP_DAYS, addSegment, claimSession, clearSignals, endRoom, fetchRoom, handshakeState, joinRoom, newSessionId, restartSync, setRecordingBy, transcriptText,
  transcriptVtt, watchRoom, watchTranscript,
  type LiveRoom, type Role, type TranscriptSegment,
} from "../services/live";
import { deleteRecording, extensionFor, recordingBlob, recordingsForRoom, safeFileName, type RecordingInfo } from "../services/recordings";
import { downloadBlob } from "../services/download";
import { toDateKey } from "../services/calendar";
import { CleanupStatus, useLessonCleanup } from "../lessons/useCleanup";
import { LiveGate } from "./LivePage";
import { useCall, type CallStats, type CallStatus } from "./useCall";
import { useTranscriber } from "./useTranscriber";
import { useIceServers, type RelayOffer } from "./useIceServers";
import { toCredits } from "../app/Credits";
import { useSharedMetronome } from "./useSharedMetronome";
import { useFullScreen } from "./useFullScreen";
import { canRecord, canSaveToFolder, useRecorder } from "./useRecorder";
import styles from "./Live.module.css";
import { siteUrl } from "../platform";

const c = classes(styles);

export function LiveRoomPage() {
  usePageMeta("Live lesson | Practice Lab", "", { index: false });
  const { roomId = "" } = useParams();
  return <LiveGate>{(db, user) => <Room key={`${roomId}:${user.id}`} db={db} roomId={roomId} user={user} />}</LiveGate>;
}

/** The day a lesson happened, in the user's time zone, as YYYY-MM-DD. */
/** This tab's last session id for a room (kept across reloads), so a reload isn't mistaken for another device. */
const sessionKey = (roomId: string, userId: string) => `practice-lab:live-session:${roomId}:${userId}`;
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

function Room({ db, roomId, user }: { db: Firestore; roomId: string; user: AppUser }) {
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
          setProblem(result.error === "full" ? "You can't join this lesson: it already has two people, it has ended, or the link has expired. Ask for a new link." : "This live lesson doesn't exist. Check the link.");
          return;
        }
        const current = result.role === "host" ? result.room.hostSession : result.room.guestSession;
        if (result.room.status === "open" && current && current !== lastSession(roomId, user.id) && !takeOver) {
          setElsewhere(result.role);
          return;
        }
        setElsewhere(null);
        setRole(result.role);
        setRoom(result.room);
        if (result.room.status === "open") {
          await claimSession(db, roomId, result.role, session);
          rememberSession(roomId, user.id, session);
        }
        if (live) setClaimed(true);
      })
      .catch((e: unknown) => live && setProblem(`Couldn't open the lesson: ${(e as Error).message}`));
    return () => { live = false; };
  }, [db, roomId, user, session, takeOver]);

  useEffect(() => {
    if (!role) return;
    const stopRoom = watchRoom(db, roomId, (next) => next && setRoom(next), (e) => setProblem(`Lost the connection to the lesson: ${e.message}`));
    const stopTranscript = watchTranscript(db, roomId, setSegments, () => {});
    return () => {
      stopRoom();
      stopTranscript();
    };
  }, [db, roomId, role]);

  const mySession = role === "host" ? room?.hostSession : room?.guestSession;
  const superseded = claimed && room?.status === "open" && mySession !== session;
  const ended = room?.status === "ended" || left;
  const active = Boolean(role && claimed && room && !ended && !superseded);

  const relay = useIceServers(roomId);
  const call = useCall({ db, room, role, uid: user.id, session, music, active, iceServers: relay.iceServers });
  useStaleSync({ db, roomId, room, setRoom, watching: Boolean(role), connected: call.status === "connected" || !active });
  const metronome = useSharedMetronome(call.channel, role);
  const [metroBpm, setMetroBpm] = useState(80);
  const onPhrase = useCallback((text: string) => void addSegment(db, roomId, user, text).catch(() => {}), [db, roomId, user]);
  const transcriber = useTranscriber(active && transcribe && call.micOn, onPhrase);
  const recorder = useRecorder({ local: call.local, remote: call.remote, title: room?.title ?? "Lesson", roomId });
  const callRef = useRef<HTMLDivElement>(null);
  const fullScreen = useFullScreen(callRef);

  // Recording starts only once the other person has been told: the notice is written first, and if
  // it can't be, nothing is recorded. When recording stops, the notice is cleared.
  const [recordError, setRecordError] = useState("");
  const startRecording = useCallback(async (mode: "folder" | "browser") => {
    setRecordError("");
    if (!(await confirm({
      title: "Start recording?",
      body: <p>The other person will see that you're recording, but they can't stop it. Ask them before you start.</p>,
      action: "Start recording",
      tone: "primary",
    }))) return;
    try {
      await setRecordingBy(db, roomId, user.name);
    } catch {
      setRecordError("Couldn't tell the other person you're recording, so recording didn't start. Check your connection and try again.");
      return;
    }
    await recorder.start(mode);
  }, [db, roomId, user.name, recorder, confirm]);
  const wasRecording = useRef(false);
  useEffect(() => {
    if (wasRecording.current && !recorder.recording) void setRecordingBy(db, roomId, null).catch(() => {});
    wasRecording.current = recorder.recording;
  }, [recorder.recording, db, roomId]);

  // Full screen ends with the call, so the lesson's end isn't hidden behind it.
  const exitFullScreen = fullScreen.exit;
  useEffect(() => {
    if (!active) void exitFullScreen();
  }, [active, exitFullScreen]);

  // The recording stops with the call.
  useEffect(() => {
    if (!active && recorder.recording) void recorder.stop();
  }, [active, recorder]);

  // --- Saving the transcript as a lesson ---
  const savedKey = `practice-lab:live-lesson:${roomId}:${user.id}`;
  const [lessonId, setLessonId] = useState<string | null>(() => localStorage.getItem(savedKey));
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const text = transcriptText(segments);
  const lessonDate = room ? toDateKey(new Date(room.createdAt)) : toDateKey(new Date());
  const lessonTitle = room?.title ?? "Live lesson";

  const save = useCallback(async (withAi: boolean) => {
    if (saving || !text.trim()) return;
    setSaving(true);
    setSaveError("");
    try {
      const result = withAi ? await cleanup.run(text) : null;
      if (withAi && !result) return;
      const lesson = await lessons.save(newLesson({ ownerId: user.id, transcript: text, lessonDate, title: lessonTitle, digest: result?.digest, usage: result?.usage }));
      localStorage.setItem(savedKey, lesson.id);
      setLessonId(lesson.id);
    } catch (e) {
      setSaveError(`Couldn't save the lesson: ${(e as Error).message}`);
    } finally {
      setSaving(false);
    }
  }, [saving, text, cleanup, lessons, user.id, lessonDate, lessonTitle, savedKey]);

  // When the lesson ends, its transcript goes into your Lessons as it is, so it isn't lost when the
  // room expires. Nothing is sent to an AI provider unless you choose "Save to Lessons with AI".
  const autoSaved = useRef(false);
  useEffect(() => {
    if (!ended || autoSaved.current || lessonId || !text.trim()) return;
    autoSaved.current = true;
    void save(false);
  }, [ended, lessonId, text, save]);

  /** Take the call back in this tab: a new session id makes the other side reconnect to it. */
  function rejoin() {
    setLeft(false);
    setTakeOver(true);
    setSession(newSessionId());
  }

  async function end() {
    if (recorder.recording) await recorder.stop();
    metronome.stop();
    if (role === "host") {
      await endRoom(db, roomId).catch((e: unknown) => setProblem(`Couldn't end the lesson: ${(e as Error).message}`));
      void clearSignals(db, roomId).catch(() => {});
    }
    else {
      call.hangUp();
      setLeft(true);
    }
  }

  if (problem && !room) {
    return (
      <main className={c("page narrow")}>
        <p className={c("crumbs")}><Link to="/live">Live lessons</Link></p>
        <h1>Live lesson</h1>
        <p className={c("error")} role="alert">{problem}</p>
      </main>
    );
  }
  if (elsewhere) {
    const side = elsewhere === "host" ? "the host" : "the guest";
    return (
      <main className={c("page narrow")} data-testid="live-elsewhere">
        <p className={c("crumbs")}><Link to="/live">Live lessons</Link></p>
        <h1>This lesson is already open with your account</h1>
        <p>
          You're signed in as <strong data-help-private>{user.email ?? user.name}</strong>, {side} of this lesson, and it's open
          on another device or tab with this account.
        </p>
        <p>
          Joining as the other person? Each person needs their own account: sign out here, then sign in with yours. If you
          just moved to this device, use it here instead.
        </p>
        <p className={c("row")}>
          <button type="button" className={c("primary")} data-testid="live-elsewhere-sign-out" onClick={() => void auth.signOut()}>
            Sign out to join as someone else
          </button>
          <button type="button" data-testid="live-elsewhere-take-over" onClick={() => setTakeOver(true)}>
            Use this device instead
          </button>
        </p>
      </main>
    );
  }
  if (!room || !role) {
    return (
      <main className={c("page narrow")}>
        <p className={c("busy")}><span className={c("spinner")} aria-hidden="true" /> Opening the lesson…</p>
      </main>
    );
  }

  const other = role === "host" ? room.guestName : room.hostName;
  const inviteLink = siteUrl(`/live/${room.id}`);

  return (
    <main className={c("page live-room")}>
      {dialog}
      <div className={c("row spread")}>
        <div>
          <p className={c("crumbs")}><Link to="/live">Live lessons</Link></p>
          <h1 data-help-private>{room.title}</h1>
          <p className={c("muted small")} data-help-private>{other ? `With ${other}` : role === "host" ? <>Waiting for the other person to join, signed in with their own account (not <span data-testid="live-account">{user.email ?? user.name}</span>).</> : ""}</p>
        </div>
        {!ended && <StatusLine status={call.status} stats={call.stats} />}
      </div>
      {!ended && <RelayNote relay={relay} failed={call.status === "failed"} />}

      {problem && <p className={c("error")} role="alert">{problem}</p>}
      {call.mediaError && <p className={c("error")} role="alert">{call.mediaError}</p>}

      {superseded && (
        <div className={c("banner")} data-testid="live-superseded">
          <span>
            This lesson is open in another tab or device with your account. To join as the other person, sign in with a
            different Google account there; two people can't share one account in a lesson.
          </span>
          <button type="button" onClick={rejoin}>Use it here instead</button>
        </div>
      )}

      {room.recordingBy && !recorder.recording && !ended && (
        <div className={c("banner recording")} role="status" data-testid="other-recording">
          <span className={c("rec-dot")} aria-hidden="true" /> <span data-help-private>{room.recordingBy}</span> is recording this lesson.
        </div>
      )}

      {role === "host" && !room.guestId && !ended && (
        <div className={c("banner")}>
          <span>Send this link to your student or teacher:</span>
          <span className={c("live-invite grow")}>
            <input readOnly value={inviteLink} aria-label="Lesson link" data-help-private onFocus={(event) => event.currentTarget.select()} />
            <button type="button" onClick={() => void navigator.clipboard.writeText(inviteLink)}>Copy</button>
          </span>
        </div>
      )}

      <div className={c("live-layout")}>
        <div className={c("side")}>
          {!ended ? (
            <>
              <div ref={callRef} className={c("call", fullScreen.on && "full")} data-testid="live-call" data-full-screen={fullScreen.mode}>
                {fullScreen.on && (
                  <button type="button" className={c("exit-full")} data-testid="live-exit-full-screen" title="Or press Esc" onClick={() => void fullScreen.exit()}>
                    Exit full screen
                  </button>
                )}
                {fullScreen.on && room.recordingBy && !recorder.recording && (
                  <div className={c("banner recording full-notice")} role="status">
                    <span className={c("rec-dot")} aria-hidden="true" /> <span data-help-private>{room.recordingBy}</span> is recording this lesson.
                  </div>
                )}
                <Stage remote={call.remote} local={call.local} cameraOn={call.cameraOn} status={call.status} other={other} />
                <div className={c("controls")}>
                  <button type="button" aria-pressed={call.micOn} onClick={call.toggleMic}>{call.micOn ? "Mute" : "Unmute"}</button>
                  <button type="button" aria-pressed={call.cameraOn} onClick={call.toggleCamera}>{call.cameraOn ? "Camera off" : "Camera on"}</button>
                  <button
                    type="button"
                    className={c(music && "on")}
                    aria-pressed={music}
                    title="Music mode sends full-range stereo without the speech filters that mute sustained notes. Both people need headphones."
                    onClick={() => setMusic(!music)}
                  >
                    {music ? "Music mode: on" : "Music mode: off"}
                  </button>
                  <button type="button" aria-pressed={transcribe} onClick={() => setTranscribe(!transcribe)} disabled={!transcriber.supported}>
                    {transcribe ? "Transcript: on" : "Transcript: off"}
                  </button>
                  <span className={c("grow")} />
                  <button
                    type="button"
                    className={c(fullScreen.on && "on")}
                    aria-pressed={fullScreen.on}
                    data-testid="live-full-screen"
                    title={fullScreen.on ? "Leave full screen (Esc)" : "Show the call and its controls on the whole screen"}
                    onClick={() => void fullScreen.toggle()}
                  >
                    Full screen
                  </button>
                  <button type="button" className={c("danger")} data-testid="live-end" onClick={() => void end()}>
                    {role === "host" ? "End lesson" : "Leave"}
                  </button>
                </div>
                <div className={c("controls")} data-testid="shared-metronome">
                  <span className={c("small")}>Shared metronome</span>
                  <input type="number" min={30} max={260} value={metroBpm} aria-label="Metronome tempo in BPM" style={{ width: 70 }}
                    onChange={(event) => setMetroBpm(Math.max(30, Math.min(260, Number(event.target.value) || 80)))} />
                  <span className={c("small")}>BPM</span>
                  {metronome.running ? (
                    <button type="button" onClick={metronome.stop}>Stop click</button>
                  ) : (
                    <button type="button" disabled={!metronome.available || !metronome.synced} onClick={() => metronome.start(metroBpm)}>Start click for both</button>
                  )}
                  <span className={c("muted small")}>
                    {!metronome.available ? "Available once connected" : !metronome.synced ? "Lining up clocks…" : "Each side plays its own click at the same moment"}
                  </span>
                </div>
              </div>
              {music && <p className={c("muted small")}>Music mode is on: wear headphones so your speakers don't echo back into the call.</p>}
              <p className={c("muted small")}>
                Talking and playing in turns works like being in the room. Playing at the same time as each other won't line
                up over the internet; use a shared backing track or metronome on each side instead.
              </p>
            </>
          ) : (
            <div className={c("banner")}>
              {room.status === "ended" ? "This lesson has ended." : "You left the lesson."}
              {room.status === "open" && <button type="button" onClick={rejoin}>Rejoin</button>}
            </div>
          )}
          <RecordingPanel recorder={recorder} roomId={roomId} active={active} start={startRecording} error={recordError} />
        </div>

        <div className={c("side")}>
          <section className={c("transcript")} aria-labelledby="transcript-heading">
            <div className={c("row spread")}>
              <h2 id="transcript-heading">Transcript</h2>
              {transcriber.listening && <span className={c("muted small")}>Listening</span>}
            </div>
            {!transcriber.supported && (
              <p className={c("muted small")}>This browser can't transcribe. The other person's words still appear if their browser can (Chrome, Edge or Safari).</p>
            )}
            {transcriber.error && <p className={c("error small")}>{transcriber.error}</p>}
            {!transcribe && transcriber.supported && !ended && (
              <div className={c("banner")} data-testid="transcript-offer">
                <p className={c("small")}>
                  <strong>Transcript is off.</strong> Turned on, your browser writes down what you say (in Chrome, your microphone
                  audio goes to Google's speech service to do it). The lines are stored with this lesson for {LIVE_KEEP_DAYS} days,
                  both of you see them, and they're saved to your Lessons when it ends. Nothing goes to an AI unless you choose it.
                </p>
                <button type="button" data-testid="transcript-on" onClick={() => setTranscribe(true)}>Turn on my transcript</button>
              </div>
            )}
            <TranscriptLines segments={segments} interim={transcriber.interim} me={user.name} />
            <p className={c("muted small")}>
              Each person's browser transcribes their own microphone; in Chrome that audio goes to Google's speech service.
            </p>
            <div className={c("row")}>
              <button type="button" className={c("small-button")} disabled={!text} onClick={() => void navigator.clipboard.writeText(text)}>Copy</button>
              <button type="button" className={c("small-button")} disabled={!text} onClick={() => downloadBlob(`${safeFileName(`${lessonDate} ${lessonTitle}`)}.txt`, new Blob([text], { type: "text/plain" }))}>.txt</button>
              <button type="button" className={c("small-button")} disabled={!text} onClick={() => downloadBlob(`${safeFileName(`${lessonDate} ${lessonTitle}`)}.vtt`, new Blob([transcriptVtt(segments)], { type: "text/vtt" }))}>Captions (.vtt)</button>
            </div>
            <div className={c("row")}>
              {lessonId ? (
                <Link to={`/lessons/${lessonId}`} className={c("button primary")} data-testid="live-open-lesson">Open the lesson notes</Link>
              ) : (
                <>
                  {!aiOff && (
                    <button type="button" className={c("primary")} disabled={!text || saving} data-testid="live-save-lesson" onClick={() => void save(true)}>
                      {ended ? "Save to Lessons with AI" : "Save to Lessons now"}
                    </button>
                  )}
                  <button type="button" className={c(aiOff ? "primary" : "")} disabled={!text || saving} onClick={() => void save(false)}>{aiOff ? "Save to Lessons" : "Save as is"}</button>
                </>
              )}
              <button
                type="button"
                className={c("link")}
                disabled={!text}
                onClick={() => navigate("/lessons/new", { state: { transcript: text, title: lessonTitle, lessonDate } })}
              >
                Edit first
              </button>
            </div>
            {!lessonId && text && (
              <p className={c("small")} data-testid="live-keep-note">
                The transcript here is deleted after {LIVE_KEEP_DAYS} days. <strong>Save it to Lessons</strong> to keep it, with notes and a practice plan you can turn into a routine.
              </p>
            )}
            <CleanupStatus state={cleanup.state} onReplace={cleanup.replaceRunning} />
            {saveError && <p className={c("error")} role="alert">{saveError}</p>}
            {text.length >= LESSON_LIMITS.transcript && <p className={c("muted small")}>The transcript is longer than one lesson holds; the start is kept.</p>}
          </section>
        </div>
      </div>
    </main>
  );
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
function useStaleSync({ db, roomId, room, setRoom, watching, connected }: {
  db: Firestore; roomId: string; room: LiveRoom | null; setRoom: (room: LiveRoom) => void; watching: boolean; connected: boolean;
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
    const onPageShow = (event: PageTransitionEvent) => { if (event.persisted) restart(); };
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
        new Promise<typeof timedOut>((resolve) => { wait = setTimeout(() => resolve(timedOut), STALE_READ_MS); }),
      ]);
      clearTimeout(wait);
      if (!live) return;
      if (server === timedOut) {
        behind = 0;
        await restart();
        return;
      }
      const local = roomRef.current;
      if (!server || !local || handshakeState(server) === handshakeState(local)) {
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
      void check().finally(() => { busy = false; });
    }, STALE_CHECK_MS);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [db, roomId, setRoom, watching, connected]);
}

const relayCredits = (offer: RelayOffer) => toCredits(offer.hourMicro, offer.creditsPerUsd).toLocaleString();

/**
 * Direct calls are free. When one can't connect, offer the paid relay with its price; while a bought
 * relay hour lasts, say until when.
 */
function RelayNote({ relay, failed }: { relay: ReturnType<typeof useIceServers>; failed: boolean }) {
  if (relay.relayUntil) {
    const until = new Date(relay.relayUntil).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
    return <p className={c("muted small")} data-testid="relay-active">Using the relay until {until}. After that, reload to connect directly again, or buy another hour.</p>;
  }
  if (!failed) return null;
  const offer = relay.offer;
  if (!offer?.available) return <p className={c("muted small")}>Try another network, or ask the other person to.</p>;
  return (
    <div className={c("banner")} data-testid="relay-offer">
      <p>
        <strong>Connect through the relay?</strong> It routes the call through Cloudflare when a network blocks direct calls.
        One hour uses {relayCredits(offer)} credits, taken now (up to {offer.dailyHours} hours a day). Only one of you needs it.
      </p>
      <div className={c("row")}>
        <button type="button" className={c("primary")} data-testid="relay-buy" disabled={relay.buying} onClick={() => void relay.buyRelay()}>
          {relay.buying ? "Connecting…" : `Use the relay for 1 hour (${relayCredits(offer)} credits)`}
        </button>
        <Link to="/settings#billing">Buy credits</Link>
      </div>
      {relay.relayError && <p className={c("error")} role="alert">{relay.relayError}</p>}
    </div>
  );
}

function StatusLine({ status, stats }: { status: CallStatus; stats: CallStats | null }) {
  const label: Record<CallStatus, string> = {
    starting: "Starting camera and microphone…",
    waiting: "Waiting for the other person",
    connecting: "Connecting…",
    connected: "Connected",
    reconnecting: "Reconnecting…",
    failed: "Couldn't connect. One of your networks may block direct calls.",
    ended: "Ended",
  };
  const tone = status === "connected" ? "good" : status === "failed" ? "bad" : status === "reconnecting" || status === "connecting" ? "warn" : "";
  const route = stats?.route === "host" ? "same network" : stats?.route === "relay" ? "relayed" : stats?.route ? "direct" : null;
  return (
    <div className={c("status")} role="status" data-testid="live-status">
      <span className={c(`dot ${tone}`)} aria-hidden="true" />
      <span>
        {label[status]}
        {status === "connected" && stats && (
          <span className={c("muted")}>
            {stats.rttMs !== null && ` · ${stats.rttMs} ms round trip`}
            {stats.bufferMs !== null && ` · ${stats.bufferMs} ms buffer`}
            {stats.audioKbps !== null && ` · audio ${stats.audioKbps} kbps`}
            {route && ` · ${route}`}
          </span>
        )}
      </span>
    </div>
  );
}

function Stage({ remote, local, cameraOn, status, other }: { remote: MediaStream | null; local: MediaStream | null; cameraOn: boolean; status: CallStatus; other: string | null }) {
  const remoteRef = useRef<HTMLVideoElement>(null);
  const localRef = useRef<HTMLVideoElement>(null);
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    const video = remoteRef.current;
    if (!video || video.srcObject === remote) return;
    video.srcObject = remote;
    if (remote) video.play().then(() => setBlocked(false)).catch(() => setBlocked(true));
  }, [remote]);

  useEffect(() => {
    const video = localRef.current;
    if (video && video.srcObject !== local) video.srcObject = local;
  }, [local]);

  return (
    <div className={c("stage")}>
      <video ref={remoteRef} autoPlay playsInline data-testid="remote-video" />
      {!remote && (
        <div className={c("stage-empty")}>
          {status === "waiting" ? <>Waiting for <span data-help-private>{other ?? "the other person"}</span> to join…</> : status === "starting" ? "Starting your camera…" : "Connecting…"}
        </div>
      )}
      {blocked && (
        <div className={c("play-blocked")}>
          <button type="button" className={c("primary")} onClick={() => remoteRef.current?.play().then(() => setBlocked(false)).catch(() => {})}>
            Click to hear <span data-help-private>{other ?? "the other person"}</span>
          </button>
        </div>
      )}
      <div className={c("self")} hidden={!local || !cameraOn}>
        <video ref={localRef} autoPlay playsInline muted />
      </div>
    </div>
  );
}

function TranscriptLines({ segments, interim, me }: { segments: TranscriptSegment[]; interim: string; me: string }) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [segments.length, interim]);
  if (!segments.length && !interim) return <p className={c("muted small")}>What you both say appears here.</p>;
  return (
    <div className={c("lines")} data-testid="transcript-lines" aria-live="polite" data-help-private>
      {segments.map((segment) => (
        <p key={segment.id}><strong>{segment.speakerName}:</strong> {segment.text}</p>
      ))}
      {interim && <p className={c("interim")}><strong>{me}:</strong> {interim}</p>}
      <div ref={end} />
    </div>
  );
}

function useNow(running: boolean) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [running]);
  return now;
}

const formatBytes = (bytes: number) => (bytes > 1e9 ? `${(bytes / 1e9).toFixed(2)} GB` : `${Math.round(bytes / 1e6)} MB`);
const formatElapsed = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

function RecordingPanel({ recorder, roomId, active, start: startRecording, error: recordError }: { recorder: ReturnType<typeof useRecorder>; roomId: string; active: boolean; start: (mode: "folder" | "browser") => Promise<void>; error: string }) {
  const now = useNow(recorder.recording);
  const [stored, setStored] = useState<RecordingInfo[]>([]);
  const refresh = useCallback(() => void recordingsForRoom(roomId).then(setStored).catch(() => {}), [roomId]);
  useEffect(refresh, [refresh, recorder.recording, recorder.saved]);

  if (!canRecord()) return null;

  async function download(info: RecordingInfo) {
    const blob = await recordingBlob(info.id);
    if (blob) downloadBlob(`${safeFileName(`${new Date(info.startedAt).toISOString().slice(0, 10)} ${info.title}`)}.${extensionFor(info.mimeType)}`, blob);
  }

  return (
    <section className={c("recording")} aria-labelledby="recording-heading">
      <h2 id="recording-heading">Recording</h2>
      {recorder.recording ? (
        <div className={c("row")}>
          <span className={c("rec-dot")} aria-hidden="true" />
          <span data-testid="recording-status">
            Recording {recorder.startedAt ? formatElapsed(now - recorder.startedAt) : ""} · {formatBytes(recorder.bytes)} saved
          </span>
          <button type="button" onClick={() => void recorder.stop()}>Stop recording</button>
        </div>
      ) : active ? (
        <>
          <div className={c("row")}>
            {canSaveToFolder() && (
              <button type="button" disabled={recorder.busy} data-testid="record-folder" onClick={() => void startRecording("folder")}>Record to a folder…</button>
            )}
            <button type="button" disabled={recorder.busy} data-testid="record-browser" onClick={() => void startRecording("browser")}>
              {canSaveToFolder() ? "Record in the browser" : "Record"}
            </button>
          </div>
          <p className={c("muted small")}>
            {canSaveToFolder()
              ? "Records both of you into one video. With a folder, every few seconds of video is written to your computer as you go, so nothing is lost if the browser closes."
              : "Records both of you into one video, saved in this browser every few seconds and downloaded when you stop."}{" "}
            The other person sees that you're recording; check that they're OK with it.
          </p>
        </>
      ) : (
        <p className={c("muted small")}>Recording is available during the call.</p>
      )}
      {recorder.busy && <p className={c("busy small")}><span className={c("spinner")} aria-hidden="true" /> Finishing the video file…</p>}
      {recorder.saved && <p className={c("small")} role="status">{recorder.saved}</p>}
      {recordError && <p className={c("error small")} role="alert">{recordError}</p>}
      {recorder.error && <p className={c("error small")} role="alert">{recorder.error}</p>}
      {!recorder.recording && stored.length > 0 && (
        <ul className={c("live-list")}>
          {stored.map((info) => (
            <li key={info.id}>
              <span className={c("small")}>
                {new Date(info.startedAt).toLocaleTimeString(undefined, { timeStyle: "short" })} · {formatBytes(info.bytes)}
                {info.finishedAt ? "" : " · didn't finish (recovered)"}
              </span>
              <span className={c("row")}>
                <button type="button" className={c("small-button")} onClick={() => void download(info)}>Download</button>
                <button type="button" className={c("small-button")} onClick={() => void deleteRecording(info.id).then(refresh)}>Delete from browser</button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
