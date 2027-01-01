import {
  joinResults,
  type SessionResult,
  type Tool,
} from "@practice-lab/protocol";
import { SignInNudge } from "../app/account/SignInNudge";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { leavePage } from "../app/frame/leave-warning";
import { useServices, type Services } from "../app/services";
import { useUserSettings } from "../app/settings/settings";
import { useTheme } from "../app/settings/theme";
import { VideoResources } from "../videos/VideoResources";
import { hasVideoResources } from "../services/tools/youtube-library";
import { templateSource } from "../library/templates/templates";
import { ToolFrame } from "../sandbox/ToolFrame";
import {
  countedTime,
  drillSettings,
  formatSeconds,
  loadDrillTool,
  missingDrillMessage,
  newSession,
  newSessionId,
  percentRight,
  routineSessions,
  saidSomething,
  skipsDrill,
  suggestPickUp,
  type DrillOutcome,
  type DrillSource,
  type RoutineRecord,
  lastPickUp,
} from "../services/practice/routines/routines";
import { guestUser } from "../services/sign-in/auth";
import {
  dueReview,
  reviewedOutcome,
  type ScheduledItem,
} from "../services/practice/review";
import { wasPracticed } from "../services/practice/calendar/calendar";
import {
  QUIET_STATUS,
  READY_TIMER,
  addDrillSeconds,
  drillQuiet,
  drillTimer,
  guardedSeconds,
  timerCounting,
  timerStatus,
  type DrillGuard,
  type DrillTimer,
  answerCounts,
  TIME_UP_STATUS,
} from "../services/practice/drill-timer";
import { usePageMeta } from "../app/page-meta";
import { classes } from "../app/interaction/classes";
import { Badge, Button, Card, Field, Notice, PageHeader } from "../ui";
import styles from "./PlayRoutinePage.module.css";
import {
  recapFrom,
  sendRecap,
  sharingStopped,
} from "../services/practice/routines/shared-routines";
import { chime, readyChime } from "./chime";
import { deliverRecap, recapMissed } from "./deliver-recap";
import {
  finishPractice,
  scoresFrom,
  signedTime,
  startPractice,
} from "../services/practice/routines/completion-codes";
import { rememberOpened } from "../services/tools/recent";
import { FREE_API } from "../services/ai/builds/generation";
import { feel } from "../services/sound/haptics";
import { PageLoadFailed, PageLoading, pageRead, useSlow } from "../app/load";
import { MissingItem, deviceRoutine } from "../app/account/MissingItem";
import { ActionError, useAction, useSignIn } from "../app/interaction/action";
import { CopyButton } from "../app/interaction/CopyButton";
import { explainActionError } from "../app/load-state";
import { t } from "../i18n";
import { useConfirm } from "../app/interaction/dialogs/ConfirmDialog";
import { showNotice } from "../app/interaction/undo-and-retry/undo";
import {
  clearRoutineProgress,
  loadRoutineProgress,
  proofTokenOf,
  saveRoutineProgress,
  type RoutineProgress,
} from "../services/practice/routines/routine-progress";
import { WRITE_WAIT_MS, sentOrQueued } from "../services/firestore/queued-write";
import { routineScene } from "../art/pages";

const c = classes(styles);

/** The storage a routine is played from (Services, or this device's while signed in). */
type Home = Pick<Services, "routines" | "sessions" | "tools" | "progress"> & {
  ownerId: string;
  guest: boolean;
};

/** The person's routine; or, signed in, one still on this device, made or practiced before signing in. */
async function findRoutine(
  id: string,
  services: Services,
): Promise<{ found: RoutineRecord | null; home: Home }> {
  const { user, device, routines, sessions, tools, progress } = services;
  const own: Home = {
    routines,
    sessions,
    tools,
    progress,
    ownerId: user.id,
    guest: user.isGuest,
  };
  const found = await routines.get(id);
  if (found || user.isGuest) return { found, home: own };
  const local = await device.routines.get(id).catch(() => null);
  return local
    ? {
        found: local,
        home: { ...device, ownerId: guestUser().id, guest: true },
      }
    : { found: null, home: own };
}

async function readDrillTool(
  source: DrillSource,
  { tools }: Home,
): Promise<DrillTool> {
  try {
    const [tool, record] = await Promise.all([
      loadDrillTool(source, tools),
      source.kind === "tool" ? tools.get(source.id) : null,
    ]);
    return { tool, copy: record?.fromCommunity === true };
  } catch (error) {
    return { error };
  }
}

/** A drill's tool, once asked for: null when it's gone, or why it couldn't be read. */
type DrillTool = { tool: Tool | null; copy: boolean } | { error: unknown };

/** Practice a routine: each drill in turn with its settings and a timer, then a recap. */
export function PlayRoutinePage() {
  usePageMeta("Practicing | Practice Lab", "Play through a practice routine.", {
    index: false,
  });
  const { routineId } = useParams();
  const services = useServices();
  const { routines, sessions, tools, user, analytics, profiles, db, auth } =
    services;
  // For a routine a teacher shared: whether to send them this recap (the student chooses; off by default).
  const [sendToTeacher, setSendToTeacher] = useState(false);
  /** The session is saved but its recap didn't reach the teacher: when it ended, and what to say. */
  const [unsent, setUnsent] = useState<{
    endedAt: number;
    message: string;
    /** The teacher isn't sharing the routine any more: trying again doesn't help. */
    stopped?: boolean;
  } | null>(null);
  const { signIn, error: signInError } = useSignIn();
  const { theme } = useTheme();
  const { settings: preferences } = useUserSettings();
  const navigate = useNavigate();
  const { confirm, dialog } = useConfirm();
  const [routine, setRoutine] = useState<RoutineRecord | null | undefined>(
    undefined,
  );
  /**
   * Whose storage the routine on screen is in. Someone who signs in part way (the recap asks them to) goes on
   * with the guest's routine, tools and progress until they leave; what they practiced is saved to the account.
   */
  const [home, setHome] = useState<Home | null>(null);
  /** Per drill, once read: its tool, and whether that's a copy of a Community tool (ToolRecord.fromCommunity). */
  const [drillTools, setDrillTools] = useState<(DrillTool | undefined)[]>([]);
  /** The note the last session of this routine left for now; shown with its first drill. */
  const [noted, setNoted] = useState<string | null>(null);
  /** Per drill: what to bring back this time, with each item's review box. */
  const [reviews, setReviews] = useState<ScheduledItem[][]>([]);
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<"practice" | "recap">("practice");
  /** Raised by Start over: the tool on screen starts again too, or its score would go on from before. */
  const [run, setRun] = useState(0);
  /** The recap, the drills again, a routine started over: a new page at the same address, begun at its top. */
  const page = useRef<HTMLElement>(null);
  const turned = useRef(false);
  useEffect(() => {
    if (!turned.current) return;
    turned.current = false;
    window.scrollTo(0, 0);
    const heading = page.current?.querySelector("h1");
    if (!heading) return;
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }, [phase, run]);
  // The current drill's timer waits until its tool starts playing (or Start drill is pressed).
  const [timer, setTimer] = useState<DrillTimer>(READY_TIMER);
  const counting = timerCounting(timer);
  // Free play's guards on the running timer (C-5): a hidden page, a quiet tool, the three-hour cap.
  const guard = useRef<DrillGuard>({
    hiddenAt:
      typeof document !== "undefined" && document.visibilityState === "hidden"
        ? performance.now()
        : null,
    soundAt: null,
  });
  // What keeps the current drill going besides sounds: a clock, the mic or a player, or the musician's
  // own Start drill or Resume. While either holds, sounds don't stop the count.
  const keptGoing = useRef({ tool: false, musician: false });
  const [quiet, setQuiet] = useState(false);
  const [seconds, setSeconds] = useState<number[]>([]);
  const [results, setResults] = useState<Record<string, SessionResult>>({});
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  const [pickUp, setPickUp] = useState("");
  /** The note this page last suggested: only that one is replaced by a newer suggestion. */
  const suggested = useRef("");
  // Save and finish: busy while it saves, and a failure is said beside it (pass 3, E-15).
  const saving = useAction();
  // A failed read says why and offers Retry, never an empty page (pass 3, B1).
  const [loadError, setLoadError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);
  const retry = () => setAttempt((n) => n + 1);
  const slow = useSlow(routine === undefined && !loadError, attempt);
  const [referencesOpen, setReferencesOpen] = useState(false);
  const startedAt = useRef(Date.now());
  /** When practice last counted (0: not yet). The recap may wait past midnight; the session ended here. */
  const practicedUntil = useRef(0);
  const endedAt = () => practicedUntil.current || Date.now();
  /** The current drill's result from before its tool last started: that one counts from nothing. */
  const resultBefore = useRef<SessionResult | undefined>(undefined);
  /** The id this practice is saved under, kept with it so a second save never adds a second session. */
  const sessionId = useRef("");
  // A shared routine: the Worker's start token, and the signed code once it's finished (decision 8).
  const proofStart = useRef<Promise<string | null> | null>(null);
  const [proof, setProof] = useState<{
    code: string;
    seconds: number;
    scores: number;
  } | null>(null);
  const proofToken = useRef<{ token: string; at: number } | undefined>(
    undefined,
  );
  /** The Worker had a start token but gave no code for it. */
  const [noProof, setNoProof] = useState(false);
  /** The code asked for at the last finish, until it comes. */
  const proofAsked = useRef<Promise<typeof proof> | null>(null);
  const chimed = useRef(new Set<number>());
  const shownRoutine = useRef<string | undefined>(undefined);
  // The routine in progress is kept on this device as it goes (D-3): a reload picks it up again.
  // `keeping` is off until the kept copy has been read, and again once the session is saved or discarded.
  const keeping = useRef(false);
  const owner = useRef(user.id);
  const toldFull = useRef(false);
  const [restored, setRestored] = useState(false);

  useEffect(() => {
    if (!routineId) return;
    // Signed in with the guest's routine on screen: it stays, and so does what was just practiced.
    if (home?.guest && routine?.id === routineId) return;
    let live = true;
    // Nothing is kept until this routine's own copy has been read.
    keeping.current = false;
    // Another routine, or one not found before signing in, shows the sketch; a re-read of this one keeps it on
    // screen.
    if (shownRoutine.current !== routineId || routine === null) {
      setRoutine(undefined);
      setDrillTools([]);
      setNoted(null);
    }
    shownRoutine.current = routineId;
    setLoadError(null);
    pageRead(() => findRoutine(routineId, services)).then(
      async ({ found, home: at }) => {
        if (!live) return;
        setHome(at);
        setRoutine(found);
        if (!found) return;
        owner.current = at.ownerId;
        const kept = loadRoutineProgress(at.ownerId, found);
        sessionId.current = kept?.sessionId ?? newSessionId();
        if (found.drills.length && !kept) analytics.count("routine_started");
        if (found.sharedFrom && !user.isGuest && !proofStart.current) {
          // After a reload, the one from when it was opened: a new one would count only from here. Not one too old
          // to be signed by the end.
          const earlier = kept ? proofTokenOf(kept) : undefined;
          const at = earlier?.at ?? Date.now();
          const token = earlier
            ? Promise.resolve(earlier.token)
            : auth
                .idToken()
                .then((idToken) =>
                  startPractice(FREE_API, idToken, found.sharedFrom!.id),
                )
                .catch(() => null);
          proofStart.current = token;
          void token.then((got) => {
            proofToken.current = got ? { token: got, at } : undefined;
          });
        }
        setSeconds(found.drills.map(() => 0));
        setSendToTeacher(kept?.sendToTeacher === true);
        setProof(kept?.proof ?? null);
        setUnsent(
          kept?.unsentEndedAt && found.sharedFrom
            ? {
                endedAt: kept.unsentEndedAt,
                message: recapMissed(found.sharedFrom.ownerName),
              }
            : null,
        );
        if (kept) {
          setIndex(kept.index);
          setSeconds(kept.seconds);
          setResults(kept.results);
          setSkipped(new Set(kept.skipped));
          setPhase(kept.phase);
          setPickUp(kept.pickUp);
          suggested.current = kept.suggested ?? "";
          startedAt.current = kept.startedAt;
          practicedUntil.current = kept.practicedUntil ?? 0;
          // A drill whose time was already up doesn't chime again.
          kept.seconds.forEach((value, i) => {
            if (value >= (found.drills[i]?.minutes ?? 0) * 60)
              chimed.current.add(i);
          });
          setRestored(true);
        }
        keeping.current = true;
        // One tool that can't be read says so on its own drill; an unread history only means nothing to bring back.
        const [loaded, history] = await Promise.all([
          Promise.all(found.drills.map((d) => readDrillTool(d.source, at))),
          at.sessions.list().catch(() => []),
        ]);
        if (!live) return;
        setReviews(
          found.drills.map((d, i) => {
            const read = loaded[i]!;
            return "tool" in read &&
              read.tool?.manifest.review &&
              d.review !== false
              ? dueReview(
                  routineSessions(history),
                  d.source,
                  undefined,
                  undefined,
                  d.id,
                )
              : [];
          }),
        );
        setNoted(lastPickUp(history, found.id));
        setDrillTools(loaded);
      },
      (error: unknown) => live && setLoadError(error ?? new Error("No answer")),
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- adding user.isGuest would load again at sign-in and count the start twice
  }, [routineId, routines, tools, sessions, attempt]);

  /** Read the current drill's tool again after it couldn't be. */
  function retryDrill(i: number, source: DrillSource) {
    if (!home) return;
    const put = (read: DrillTool | undefined) =>
      setDrillTools((now) => now.map((old, n) => (n === i ? read : old)));
    put(undefined);
    void readDrillTool(source, home).then(put);
  }

  // Practicing one of your tools counts as using it, the same as opening its page.
  useEffect(() => {
    if (phase !== "practice" || !routine) return;
    const drill = routine.drills[index];
    if (drill?.source.kind === "tool")
      rememberOpened(user.id, `/t/${drill.source.id}`, drill.title);
  }, [phase, routine, index, user.id]);

  // Count practice time for the current drill while its timer runs, never on the recap. `counted` is up to when.
  const counted = useRef<number | null>(null);
  const count = useRef(() => {});
  count.current = () => {
    if (counted.current === null) return;
    const now = performance.now();
    const delta = guardedSeconds(guard.current, counted.current, now);
    counted.current = now;
    setQuiet(drillQuiet(guard.current, now));
    if (delta <= 0) return;
    practicedUntil.current = Date.now();
    setSeconds((current) =>
      current.map((value, i) =>
        i === index ? addDrillSeconds(value, delta) : value,
      ),
    );
    // Skipped, then practiced after all.
    const id = routine?.drills[index]?.id;
    if (id && skipped.has(id))
      setSkipped((now) => new Set([...now].filter((other) => other !== id)));
  };

  useEffect(() => {
    const onVisibility = () => {
      // First the time up to now, under the guard that held: a browser that froze the hidden page would
      // otherwise count the whole time away on its next tick.
      count.current();
      guard.current = {
        ...guard.current,
        hiddenAt:
          document.visibilityState === "hidden" ? performance.now() : null,
      };
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  // Each drill starts with nothing keeping it going.
  useEffect(() => {
    keptGoing.current = { tool: false, musician: false };
    guard.current = { ...guard.current, soundAt: null };
    setQuiet(false);
  }, [index]);

  /** The tool started or stopped playing (`sound`: one sound, never stopped). */
  function toolActivity(change: "start" | "stop", source?: "sound") {
    if (source === "sound") {
      const alone = !keptGoing.current.tool && !keptGoing.current.musician;
      guard.current = {
        ...guard.current,
        soundAt: alone ? performance.now() : null,
      };
    } else {
      keptGoing.current.tool = change === "start";
      if (change === "start")
        guard.current = { ...guard.current, soundAt: null };
    }
    setQuiet(false);
    setTimer((t) =>
      drillTimer(t, change === "start" ? "tool-start" : "tool-stop"),
    );
  }

  /** Start drill, Pause or Resume. */
  function musicianTimer(event: "start" | "pause" | "resume") {
    if (event !== "pause") {
      keptGoing.current.musician = true;
      guard.current = { ...guard.current, soundAt: null };
      setQuiet(false);
    }
    setTimer((t) => drillTimer(t, event));
  }

  useEffect(() => {
    if (phase !== "practice" || !counting || !routine) return;
    counted.current = performance.now();
    const timer = window.setInterval(() => count.current(), 250);
    return () => {
      window.clearInterval(timer);
      counted.current = null;
    };
  }, [phase, counting, index, routine]);

  const toolAt = (i: number) => {
    const read = drillTools[i];
    return read && "tool" in read ? read.tool : null;
  };
  const drill = routine?.drills[index];
  const spent = seconds[index] ?? 0;
  const planned = (drill?.minutes ?? 0) * 60;
  const timeUp = drill !== undefined && spent >= planned;

  useEffect(() => {
    if (timeUp && phase === "practice" && !chimed.current.has(index)) {
      chimed.current.add(index);
      void chime();
    }
  }, [timeUp, index, phase]);

  // Any press here lets the chime sound later; the tool's own presses are in its frame, and don't count for this page.
  useEffect(() => {
    window.addEventListener("click", readyChime, true);
    window.addEventListener("keydown", readyChime, true);
    return () => {
      window.removeEventListener("click", readyChime, true);
      window.removeEventListener("keydown", readyChime, true);
    };
  }, []);

  const keep = useRef(() => {});
  keep.current = () => {
    if (!keeping.current || !routine) return;
    const progress: RoutineProgress = {
      v: 1,
      routineId: routine.id,
      drillIds: routine.drills.map((d) => d.id),
      index,
      seconds,
      results,
      skipped: [...skipped],
      phase,
      pickUp,
      suggested: suggested.current,
      startedAt: startedAt.current,
      practicedUntil: practicedUntil.current,
      savedAt: Date.now(),
      sessionId: sessionId.current,
      sendToTeacher,
      ...(unsent ? { unsentEndedAt: unsent.endedAt } : {}),
      ...(proof ? { proof } : {}),
      ...(proofToken.current
        ? {
            proofToken: proofToken.current.token,
            proofTokenAt: proofToken.current.at,
          }
        : {}),
    };
    // A full or blocked store: say so once, and practice goes on (it just won't survive a reload).
    if (!saveRoutineProgress(owner.current, progress) && !toldFull.current) {
      toldFull.current = true;
      showNotice(
        t(
          "This device's storage is full, so this practice can't be picked up again after a reload. Save it when you finish.",
        ),
      );
    }
  };
  // At each step at once; the running time every few seconds and when the page is hidden or closed.
  useEffect(() => {
    keep.current();
  }, [
    routine,
    index,
    results,
    skipped,
    phase,
    pickUp,
    sendToTeacher,
    unsent,
    proof,
  ]);
  useEffect(() => {
    const every = window.setInterval(() => keep.current(), 5000);
    const onHide = () => keep.current();
    const onVisibility = () => {
      if (document.visibilityState === "hidden") keep.current();
    };
    window.addEventListener("pagehide", onHide);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(every);
      window.removeEventListener("pagehide", onHide);
      document.removeEventListener("visibilitychange", onVisibility);
      onHide();
    };
  }, []);

  /** The session is saved or thrown away: nothing more to pick up. */
  function forget() {
    keeping.current = false;
    if (routine) clearRoutineProgress(owner.current, routine.id);
  }

  /** The tool goes from the page: the timer is ready again, with nothing keeping it going. */
  function waitForTool() {
    setTimer(READY_TIMER);
    keptGoing.current = { tool: false, musician: false };
    guard.current = { ...guard.current, soundAt: null };
    setQuiet(false);
  }

  /** Start over: the picked-up session goes, and the routine starts again from the first drill. */
  function startOver() {
    if (!routine) return;
    clearRoutineProgress(owner.current, routine.id);
    setIndex(0);
    setSeconds(routine.drills.map(() => 0));
    setResults({});
    setSkipped(new Set());
    turned.current = true;
    setPhase("practice");
    setRun((now) => now + 1);
    setPickUp("");
    suggested.current = "";
    setSendToTeacher(false);
    setUnsent(null);
    setProof(null);
    setNoProof(false);
    proofAsked.current = null;
    waitForTool();
    startedAt.current = Date.now();
    practicedUntil.current = 0;
    resultBefore.current = undefined;
    sessionId.current = newSessionId();
    chimed.current.clear();
    setRestored(false);
  }

  const back = { to: "/calendar", label: t("Back to the calendar") };
  if (loadError)
    return <PageLoadFailed error={loadError} onRetry={retry} back={back} />;
  if (routine === undefined) return <PageLoading slow={slow} onRetry={retry} />;
  if (routine === null)
    return (
      <MissingItem
        id={routineId}
        find={deviceRoutine}
        detail={t("This routine may have been deleted.")}
        onMoved={retry}
        back={back}
      />
    );
  if (routine && routine.drills.length === 0 && hasVideoResources(routine)) {
    return (
      <main className={c("page play-routine")}>
        <PageHeader
          art={routineScene}
          crumbs={[{ label: "Edit routine", to: `/routines/${routine.id}` }]}
          title={routine.title}
        />
        <VideoResources resources={routine} kind="routine" />
      </main>
    );
  }
  if (routine.drills.length === 0) {
    return (
      <main className={c("page narrow")}>
        <PageHeader
          art={routineScene}
          title="This routine has no drills"
          lede={<Link to={`/routines/${routine.id}`}>Add some drills</Link>}
        />
      </main>
    );
  }

  // `skippedNow` lets finish() see a skip React hasn't applied yet.
  const outcomes = (skippedNow: Set<string> = skipped): DrillOutcome[] =>
    routine.drills.map((d, i) => ({
      drillId: d.id,
      title: toolAt(i)?.manifest.title ?? d.title,
      source: d.source,
      plannedMinutes: d.minutes,
      ...countedTime(seconds[i] ?? 0, skippedNow.has(d.id)),
      result: results[d.id] ?? null,
      ...(reviews[i]?.length
        ? { reviewed: reviews[i]!.map((item) => item.item) }
        : {}),
    }));

  function advance(skipPressed: boolean) {
    if (!routine || !drill) return;
    const skip = skipPressed && skipsDrill(spent);
    // A step done (not skipped): a success tap you can feel in the app (services/sound/haptics.ts).
    if (!skip) feel("done");
    const nextSkipped = skip ? new Set(skipped).add(drill.id) : skipped;
    if (skip) setSkipped(nextSkipped);
    setTimer(READY_TIMER);
    if (index + 1 < routine.drills.length) setIndex(index + 1);
    else finish(nextSkipped);
  }

  /** Back to the drill before: its time and result go on from where they were. */
  function previous() {
    waitForTool();
    setIndex(index - 1);
  }

  function finish(skippedNow = skipped) {
    // A note the musician wrote stays, as does one written for a recap that didn't arrive.
    if (!unsent && (!pickUp.trim() || pickUp === suggested.current)) {
      suggested.current = suggestPickUp(outcomes(skippedNow));
      setPickUp(suggested.current);
    }
    // Back at the drills, the timer waits for the tool again: this one has gone from the page.
    waitForTool();
    turned.current = true;
    setPhase("recap");
    // More practice after a recap that didn't arrive: the session ends later than it said.
    setUnsent((now) => now && { ...now, endedAt: endedAt() });
    setNoProof(false);
    if (routine?.sharedFrom && proofStart.current) {
      const list = outcomes(skippedNow);
      const total = list.reduce((sum, o) => sum + o.seconds, 0);
      // Each drill's score as its tool reported it, signed into the code with the time.
      const scores = scoresFrom(list);
      // Asked again after more practice. The code there is stays if that fails, or if it would cover less.
      const asked: Promise<typeof proof> = proofStart.current
        .then(async (token) => {
          if (!token) return null;
          const done = await finishPractice(
            FREE_API,
            await auth.idToken().catch(() => null),
            token,
            total,
            routine.title,
            scores,
          );
          if (!done && proofAsked.current === asked) setNoProof(true);
          if (!done || done.seconds < (proof?.seconds ?? 0)) return null;
          const made = { ...done, scores: scores.length };
          if (proofAsked.current === asked) setProof(made);
          return made;
        })
        .catch(() => null);
      proofAsked.current = asked;
    }
  }

  /** Saves the session, then sends the recap when `send`. Safe to press again: both keep their ids. */
  async function save(send = sendToTeacher) {
    if (!routine) return;
    await saving.run(async () => {
      const session = {
        ...newSession(user.id, routine),
        id: sessionId.current,
        startedAt: startedAt.current,
        endedAt: unsent?.endedAt ?? endedAt(),
        drills: outcomes(),
        pickUp: pickUp.trim().slice(0, 2000),
      };
      const sent = await sentOrQueued(sessions.save(session));
      const practiced = wasPracticed(session);
      // The routine may have been deleted while it was played; the session is saved either way.
      const dated = practiced
        ? (home ?? services).routines
            .patch(routine.id, { lastPracticedAt: session.endedAt })
            .catch(() => {})
        : Promise.resolve();
      if (!unsent) {
        analytics.count("session_completed");
        if (session.drills.reduce((sum, o) => sum + o.seconds, 0) >= 60)
          analytics.practiced();
        if (practiced) void profiles.practiced(user).catch(() => {});
      }
      const teacher = routine.sharedFrom;
      if (send && teacher && db && !user.isGuest) {
        // Offline the recap waits with the session: it can't be looked up, and mustn't wait for the answer.
        if (sent && (await sharingStopped(db, teacher.id))) {
          setUnsent({
            endedAt: session.endedAt,
            message: t(
              "{teacher} isn't sharing this routine any more, so the recap can't be sent. Your practice is saved.",
              { teacher: teacher.ownerName },
            ),
            stopped: true,
          });
          return;
        }
        // The code may still be on its way when Save is pressed at once.
        const signed =
          (await Promise.race([
            proofAsked.current,
            new Promise<null>((done) => setTimeout(() => done(null), 3000)),
          ])) ?? proof;
        const recap = {
          ...recapFrom(session, user, user.name),
          ...(signed ? { proof: signed.code } : {}),
        };
        try {
          await deliverRecap(
            () => sendRecap(db, teacher.id, recap),
            teacher.ownerName,
            // While the session itself waits for the connection, the recap waits with it.
            sent ? WRITE_WAIT_MS : 0,
          );
        } catch (error) {
          // Stay here, with the note and the results, and say so.
          setUnsent({
            endedAt: session.endedAt,
            message: recapMissed(teacher.ownerName, error),
          });
          return;
        }
      }
      if (sent) await sentOrQueued(dated);
      forget();
      navigate("/calendar");
    }, t("Couldn't save this practice."));
  }

  if (phase === "recap") {
    const list = outcomes();
    const totalSeconds = list.reduce((sum, o) => sum + o.seconds, 0);
    return (
      <main className={c("page recap")} ref={page}>
        {dialog}
        <PageHeader
          art={routineScene}
          crumbs={[{ label: "Calendar", to: "/calendar" }]}
          title="Nice work"
          lede={`${routine.title}: ${formatSeconds(totalSeconds)} of practice.`}
        />
        <SignInNudge />
        {restored && (
          <Notice role="status" data-testid="practice-restored">
            {t("Picked up where you left off.")}{" "}
            <Button variant="link" data-testid="start-over" onClick={startOver}>
              {t("Start over")}
            </Button>
          </Notice>
        )}
        <ol className={c("recap-list")} data-testid="recap">
          {list.map((o) => (
            <Card
              as="li"
              pad="sm"
              key={o.drillId}
              className={c(o.skipped ? "skipped" : "")}
            >
              <div className={c("recap-head")}>
                <strong>{o.title}</strong>
                <span className={c("muted small")}>
                  {o.skipped
                    ? "Skipped"
                    : `${formatSeconds(o.seconds)} of ${o.plannedMinutes}:00`}
                </span>
              </div>
              {o.result?.summary && <p>{o.result.summary}</p>}
              {percentRight(o.result) !== null && (
                <p className={c("muted small")}>
                  {percentRight(o.result)}% right
                </p>
              )}
              {o.reviewed?.length && !o.skipped ? (
                <p className={c("small")} data-testid="reviewed">
                  Brought back: {o.reviewed.join(", ")}.{" "}
                  {(() => {
                    const { still, known, unasked } = reviewedOutcome(
                      o.reviewed,
                      o.result,
                    );
                    return (
                      <>
                        {still.length ? (
                          <>Still tricky: {still.join(", ")}. </>
                        ) : null}
                        {known.length ? (
                          <>
                            {t("Got right: {items}.", {
                              items: known.join(", "),
                            })}{" "}
                          </>
                        ) : null}
                        {unasked.length
                          ? t("Not asked this time: {items}.", {
                              items: unasked.join(", "),
                            })
                          : null}
                      </>
                    );
                  })()}
                </p>
              ) : null}
              {o.result?.missed?.length ? (
                <div className={c("row wrap")}>
                  {o.result.missed.slice(0, 8).map((m) => (
                    <Badge key={m}>{m}</Badge>
                  ))}
                </div>
              ) : null}
              {!o.skipped && !saidSomething(o.result) && (
                <p className={c("muted small")}>{t("No result this time.")}</p>
              )}
            </Card>
          ))}
        </ol>
        <Field label="Where to pick up next time">
          <textarea
            rows={3}
            maxLength={2000}
            value={pickUp}
            data-testid="pick-up-note"
            placeholder="e.g. Rhythm level 2 at 76 BPM; minor 6ths still shaky"
            onChange={(event) => setPickUp(event.target.value)}
          />
        </Field>
        {routine.sharedFrom && (
          <label className={c("row small")}>
            <input
              type="checkbox"
              checked={sendToTeacher}
              disabled={user.isGuest}
              data-testid="send-recap"
              onChange={(event) => setSendToTeacher(event.target.checked)}
            />
            {user.isGuest
              ? `Sign in to send this recap to ${routine.sharedFrom.ownerName}`
              : t(
                  "Send this recap to {teacher} (your name, drill titles, time, results and your note; not your saved progress)",
                  { teacher: routine.sharedFrom.ownerName },
                )}
          </label>
        )}
        {routine.sharedFrom && user.isGuest && services.auth.canSignIn && (
          <>
            <Button
              variant="link"
              data-testid="recap-sign-in"
              onClick={() => void signIn()}
            >
              Sign in
            </Button>
            <ActionError error={signInError} />
          </>
        )}
        {routine.sharedFrom && proof && (
          <div className={c("small")} data-testid="completion-code">
            <p>
              Completion code for {routine.sharedFrom.ownerName} (a signed time
              report): Practice Lab signed {signedTime(proof.seconds)} with this
              routine open
              {proof.scores
                ? ", and the scores your tools reported on this device, so they can't be edited afterwards"
                : ""}
              —not proof you practiced or how you played. It goes with your
              recap if you send it, or copy it to send another way.
            </p>
            <div className={c("row")}>
              <code className={c("proof-code")}>
                {proof.code.slice(0, 24)}…
              </code>
              <CopyButton text={proof.code} />
            </div>
          </div>
        )}
        {routine.sharedFrom && !proof && noProof && (
          <p className={c("muted small")} data-testid="no-completion-code">
            {t(
              "There's no completion code this time: it couldn't be signed. Your practice and your recap don't need it.",
            )}
          </p>
        )}
        <div className={c("row")}>
          <Button
            variant="primary"
            data-testid="save-session"
            disabled={saving.busy}
            onClick={() => void save()}
          >
            {saving.busy ? t("Saving…") : "Save and finish"}
          </Button>
          <Button
            onClick={() => {
              turned.current = true;
              setPhase("practice");
            }}
          >
            Back to the drills
          </Button>
          <Button
            data-testid="discard-session"
            // Already in the history: only the recap is left to send.
            disabled={unsent !== null}
            onClick={() =>
              void confirm({
                title: t("Discard this session?"),
                body: (
                  <p>
                    {t(
                      "What you just practiced won't be saved, and it won't count toward your history or your streak.",
                    )}
                  </p>
                ),
                action: t("Discard"),
              }).then((ok) => {
                if (!ok) return;
                forget();
                navigate("/calendar");
              })
            }
          >
            {t("Discard")}
          </Button>
        </div>
        {unsent && (
          <Notice
            tone="bad"
            role="alert"
            data-testid="recap-unsent"
            action={
              <span className={c("row")}>
                {!unsent.stopped && (
                  <Button
                    size="sm"
                    data-testid="resend-recap"
                    disabled={saving.busy}
                    onClick={() => void save(true)}
                  >
                    {t("Try again")}
                  </Button>
                )}
                <Button
                  size="sm"
                  disabled={saving.busy}
                  onClick={() => void save(false)}
                >
                  {t("Finish without sending")}
                </Button>
              </span>
            }
          >
            {unsent.message}
          </Notice>
        )}
        <ActionError error={saving.error} />
      </main>
    );
  }

  const tool = toolAt(index);
  const read = drillTools[index];
  return (
    <main className={c("page play-routine")} ref={page}>
      <div className={c("play-head")}>
        <div>
          <p className={c("crumbs")}>
            <Link to="/calendar">Calendar</Link> / {routine.title}
          </p>
          <h1 data-testid="drill-title">
            {tool?.manifest.title ?? drill!.title}
          </h1>
          <p className={c("muted small")}>
            Drill {index + 1} of {routine.drills.length}
            {drill!.goal ? (
              <>
                {" "}
                · <strong>Goal:</strong> {drill!.goal}
              </>
            ) : null}
          </p>
          {reviews[index]?.length ? (
            <p className={c("small review-note")} data-testid="review-note">
              Bringing back:{" "}
              {reviews[index]!.map((item) => item.item).join(", ")}
            </p>
          ) : null}
        </div>
        <div className={c("play-timer")}>
          <span
            className={c(
              `clock${timeUp ? " over" : ""}${counting && !quiet ? "" : " waiting"}`,
            )}
            data-testid="drill-timer"
          >
            {preferences.timerMode === "count-up"
              ? `${formatSeconds(spent)} / ${formatSeconds(planned)}`
              : timeUp
                ? `+${formatSeconds(spent - planned)}`
                : formatSeconds(planned - spent)}
          </span>
          {/* Always there, if empty: the tool under it must not move as it comes and goes. */}
          <p
            className={c(`small timer-status${timeUp ? "" : " muted"}`)}
            role="status"
            data-testid="drill-timer-status"
          >
            {timerStatus(timer) ??
              (quiet ? QUIET_STATUS : timeUp ? TIME_UP_STATUS : "\u00a0")}
          </p>
          <div className={c("row")}>
            {/* One button with other words, so the keyboard stays on it. */}
            <Button
              variant={timer.started ? undefined : "primary"}
              data-testid={timer.started ? "pause-drill" : "start-drill"}
              onClick={() =>
                musicianTimer(
                  !timer.started ? "start" : counting ? "pause" : "resume",
                )
              }
            >
              {!timer.started ? "Start drill" : counting ? "Pause" : "Resume"}
            </Button>
            <button
              type="button"
              onClick={() => leavePage(() => advance(true))}
            >
              Skip
            </button>
            <Button
              variant={timer.started ? "primary" : "secondary"}
              data-testid="next-drill"
              onClick={() => leavePage(() => advance(false))}
            >
              {index + 1 < routine.drills.length ? "Next drill" : "Finish"}
            </Button>
          </div>
        </div>
      </div>
      {restored && (
        <Notice role="status" data-testid="practice-restored">
          {t("Picked up where you left off.")}{" "}
          <Button variant="link" data-testid="start-over" onClick={startOver}>
            {t("Start over")}
          </Button>
        </Notice>
      )}
      {noted && index === 0 && read && (
        <Notice data-testid="last-pick-up">
          <strong>Last time</strong>, you noted: {noted}
        </Notice>
      )}
      <div className={c("drill-progress")} aria-hidden="true">
        {routine.drills.map((d, i) => (
          <span
            key={d.id}
            className={c(i < index ? "done" : i === index ? "current" : "")}
          />
        ))}
      </div>
      {hasVideoResources(routine) && (
        <details
          className={c("routine-references")}
          onToggle={(event) => setReferencesOpen(event.currentTarget.open)}
        >
          <summary>Routine videos and playlists</summary>
          {referencesOpen && (
            <VideoResources resources={routine} kind="routine" />
          )}
        </details>
      )}
      <div className={c("tool-stage")}>
        {tool ? (
          <ToolFrame
            key={`${run}:${drill!.id}`}
            tool={tool}
            theme={theme}
            progress={(home ?? services).progress}
            fromCommunity={read !== undefined && "copy" in read && read.copy}
            ownTemplate={templateSource(tool) !== undefined}
            settings={drillSettings(drill!)}
            review={reviews[index]}
            onEvent={(event) => {
              // Every "running" is a tool that starts afresh: one that stopped answering has been taken down.
              if (event.kind === "status" && event.status === "running")
                resultBefore.current = results[drill!.id];
              if (event.kind !== "result") return;
              const result = joinResults(resultBefore.current, event.result);
              const alone = guard.current.soundAt !== null;
              if (answerCounts(timer, alone, results[drill!.id], result))
                toolActivity("start", "sound");
              setResults((current) => ({ ...current, [drill!.id]: result }));
            }}
            onActivity={toolActivity}
          />
        ) : read && "error" in read ? (
          <div className={c("pg-stopped")} data-testid="drill-failed">
            <ActionError
              error={explainActionError(
                t("Couldn't load this drill's tool."),
                read.error,
              )}
            />
            <Button onClick={() => retryDrill(index, drill!.source)}>
              {t("Try again")}
            </Button>
          </div>
        ) : read ? (
          <div className={c("pg-stopped")}>
            <p data-testid="missing-drill">
              {missingDrillMessage(drill!.source)}
            </p>
          </div>
        ) : null}
      </div>
      <p className={c("muted small")}>
        {index > 0 && (
          <>
            <Button
              variant="link"
              data-testid="previous-drill"
              onClick={() => leavePage(previous)}
            >
              Previous drill
            </Button>
            {" · "}
          </>
        )}
        <Button variant="link" onClick={() => leavePage(() => finish())}>
          End the session now
        </Button>
      </p>
    </main>
  );
}
