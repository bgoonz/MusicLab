import { AiProgress, PickedModel } from "../app/ai/AiProgress";
import {
  RECONNECTING,
  friendlyError,
  waitForRun,
  withRecovery,
} from "../services/ai/builds/run-recovery";
import {
  heldRuns,
  holdRun,
  liveRuns,
} from "../services/ai/builds/build-history";
import { afterCancel, noteCancel } from "../services/ai/after-cancel";
import type { ToolGenerator } from "../services/ai/builds/generation";
import {
  forgetRequest,
  openRequest,
  rememberRequest,
} from "../services/ai/open-request";
import {
  AUTO_MODEL,
  cantSend,
  isAuto,
  modelFields,
  progressAfter,
  startProgress,
  type AiProgressState,
} from "../app/ai/ai-progress";
import { focusIfLost } from "../app/interaction/motion";
import { Icon } from "../app/frame/icons";
import {
  DEFAULT_PLANNER_EFFORT,
  DEFAULT_PLANNER_MODEL,
  ModelIdSchema,
  type PlannerReply,
  isEnter,
} from "@practice-lab/protocol";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { useAi } from "../app/ai/ai";
import { useServices } from "../app/services";
import { useUserSettings } from "../app/settings/settings";
import {
  MAX_CHAT,
  addDays,
  changeWeek,
  weekId,
  type CalendarWeek,
  type PlannerChatMessage,
} from "../services/practice/calendar/calendar";
import {
  applyPlannerAction,
  buildPlannerContext,
  describeAction,
} from "../services/ai/planner";
import type { RoutineRecord } from "../services/practice/routines/routines";
import { AiOptions } from "../app/ai/AiOptions";
import { AiUsage } from "../app/ai/free-ai";
import { RequestError } from "../app/ai/RequestError";
import { explainActionError, plainMessage } from "../app/load-state";
import { t } from "../i18n";
import { ServerError } from "../services/credits/paid-limit";
import { classes } from "../app/interaction/classes";
import { Button, Card, Dictation, TryAgain } from "../ui";
import styles from "./PlannerChat.module.css";

const c = classes(styles);

const SUGGESTIONS = [
  "Plan my week",
  "What should I work on today?",
  "I only have 15 minutes tomorrow",
];

interface PlannerChatProps {
  today: string;
  /** The week on screen; the conversation is kept with it. */
  week: CalendarWeek | null;
  onWeekChange: (week: CalendarWeek) => void;
  /** Something the planner changed (calendar days, routines): reload them. */
  onDataChange: () => void;
  routines: RoutineRecord[];
}

interface UnsavedAnswer {
  conversation: string;
  reply: PlannerChatMessage;
  message: string;
  saving?: boolean;
  /** It is saved: nothing is left to collect. */
  saved: () => void;
}

/**
 * The questions being answered now, by whose week they're in: they go on when the page is left. Each ends with
 * what went wrong, or "" when it was answered.
 */
const answering = new Map<string, Promise<string>>();

/** The planner's answer in a finished run's last event. */
const planOf = (event: unknown): { plan: PlannerReply } | undefined => {
  const e = event as { type?: string; plan?: PlannerReply } | undefined;
  return e?.type === "plan" && e.plan ? { plan: e.plan } : undefined;
};

/**
 * Chat with the AI practice planner. It reads a summary of your routines, sessions, lessons and
 * calendar, and proposes changes as cards; nothing changes until you accept one.
 */
export function PlannerChat({
  today,
  week,
  onWeekChange,
  onDataChange,
  routines,
}: PlannerChatProps) {
  const services = useServices();
  const { calendar, user } = services;
  const ai = useAi();
  const { settings } = useUserSettings();
  const navigate = useNavigate();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  // Characters, time and Auto's pick for the request that's running (or the last one).
  const [progress, setProgress] = useState<AiProgressState>({});
  // What went wrong, with the conversation it went wrong in: another week's isn't shown here, nor acted on.
  const [problem, setProblem] = useState<{
    conversation: string;
    message: string;
    /** A request is already running, and this one can take its place. */
    replaceable?: boolean;
    /** The question that got no answer, to ask again. */
    history?: PlannerChatMessage[];
  } | null>(null);
  // Answers that arrived and couldn't be saved, oldest first: they stay on screen with their week's conversation, to
  // save again without another request.
  const [unsaved, setUnsaved] = useState<UnsavedAnswer[]>([]);
  const unsavedNow = useRef(unsaved);
  unsavedNow.current = unsaved;
  const mounted = useRef(true);
  // The runs whose answer waits above: held, so another tab doesn't collect one too, until this page is left.
  const holding = useRef(new Set<() => void>());
  useEffect(() => {
    const held = holding.current;
    mounted.current = true;
    return () => {
      mounted.current = false;
      for (const release of held) release();
      held.clear();
    };
  }, []);
  const abort = useRef<AbortController | null>(null);
  // The Worker request that's running, so Stop also stops it there after its stream broke.
  const running = useRef<{
    runId: string;
    cancel?: ToolGenerator["cancelRun"];
  } | null>(null);
  const list = useRef<HTMLOListElement>(null);
  const chat = week?.chat ?? [];
  // The names of the musician's own tools, read once a proposal uses one.
  const [toolTitles, setToolTitles] = useState<ReadonlyMap<string, string>>(
    new Map(),
  );
  const namesTools = chat.some((message) =>
    message.actions?.some(
      ({ action }) =>
        action.type === "create_routine" && action.drills.some((d) => d.toolId),
    ),
  );
  useEffect(() => {
    if (!namesTools) return;
    let live = true;
    services.tools
      .list()
      .then(
        (tools) =>
          live && setToolTitles(new Map(tools.map((t) => [t.id, t.title]))),
      )
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [namesTools, services.tools]);

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [chat.length, busy, unsaved.length]);
  // Leaving the calendar doesn't stop the planner: its answer is saved in the week's conversation, and this waits
  // for one asked before the page was left.
  const conversation = week ? `${user.id}:${week.id}` : "";
  const setError = (message: string) =>
    setProblem(message ? { conversation, message } : null);
  const shown = problem?.conversation === conversation ? problem : null;
  const waiting = unsaved.filter((a) => a.conversation === conversation);
  const saving = waiting.some((a) => a.saving);
  const latest = useRef(onWeekChange);
  latest.current = onWeekChange;
  useEffect(() => {
    const going = answering.get(conversation);
    if (!going || abort.current) return;
    let live = true;
    setBusy(RECONNECTING);
    void going.then(async (failed) => {
      if (!live) return;
      setBusy(null);
      if (failed) setProblem({ conversation, message: failed });
      // The answer came and only saving it failed: collected again.
      const kept = failed && openRequest(user.id, "plan", conversation);
      if (kept) return void collectLatest.current(kept.runId);
      const [, id = ""] = conversation.split(":");
      const found = await calendar.get(id).catch(() => null);
      if (live && found) latest.current(found);
    });
    return () => {
      live = false;
      setBusy(null);
    };
  }, [conversation, calendar, user.id]);

  // Asked before the page was reloaded (a phone can drop one in the background): the Worker went on with it, and it
  // counts or costs the same, so its answer is collected. Not one another tab still waits for.
  const canLookUp = ai.ready && ai.runLookup() !== null;
  const collectLatest = useRef(collectAnswer);
  collectLatest.current = collectAnswer;
  useEffect(() => {
    if (!conversation || !canLookUp) return;
    const open = openRequest(user.id, "plan", conversation);
    if (!open) return;
    let live = true;
    void heldRuns().then((elsewhere) => {
      if (
        live &&
        !elsewhere.has(open.runId) &&
        !liveRuns.has(open.runId) &&
        !answering.has(conversation)
      )
        void collectLatest.current(open.runId);
    });
    return () => {
      live = false;
    };
  }, [conversation, canLookUp, user.id]);

  async function collectAnswer(runId: string) {
    const generator = ai.runLookup();
    if (!generator?.runStatus || abort.current) return;
    setBusy(RECONNECTING);
    const controller = new AbortController();
    abort.current = controller;
    running.current = { runId, cancel: generator.cancelRun };
    await answer(controller, runId, () =>
      waitForRun({
        runId,
        lookup: { status: generator.runStatus! },
        result: planOf,
        signal: controller.signal,
      }),
    );
    if (generator.kind === "free") ai.refreshFree();
  }

  /** Wait for the planner's answer and put it in the conversation, or say what went wrong. */
  async function answer(
    controller: AbortController,
    runId: string | undefined,
    ask: () => Promise<{ plan: PlannerReply }>,
    history?: PlannerChatMessage[],
  ) {
    let answered = (_failed: string) => {};
    let failed = "";
    let kept = false;
    answering.set(
      conversation,
      new Promise<string>((done) => (answered = done)),
    );
    const release = runId ? holdRun(runId) : () => {};
    const forget = () => {
      if (runId) forgetRequest(user.id, runId);
      release();
    };
    try {
      const { plan } = await ask();
      const reply: PlannerChatMessage = {
        role: "assistant",
        text: plan.reply,
        at: Date.now(),
        ...(plan.actions.length
          ? {
              actions: plan.actions.map((action) => ({
                action,
                status: "proposed" as const,
              })),
            }
          : {}),
      };
      try {
        // With any answer before it that still waits to be saved.
        await saveWaiting((current) => [...current, reply]);
        setProblem((now) => (now?.conversation === conversation ? null : now));
      } catch (e) {
        // The request is kept too: after a reload, or on coming back, its answer is collected again.
        kept = true;
        failed = explainActionError(t("This answer couldn't be saved."), e);
        setProblem(null);
        if (mounted.current) {
          holding.current.add(release);
          const answer: UnsavedAnswer = {
            conversation,
            reply,
            message: failed,
            saved: () => {
              holding.current.delete(release);
              forget();
            },
          };
          setUnsaved((now) => [...now, answer]);
        } else release();
      }
    } catch (e) {
      failed = controller.signal.aborted
        ? "Cancelled."
        : friendlyError((e as Error).message);
      setProblem({
        conversation,
        message: failed,
        replaceable:
          !controller.signal.aborted &&
          e instanceof ServerError &&
          e.replaceable,
        history,
      });
    } finally {
      setBusy(null);
      abort.current = null;
      running.current = null;
      if (!kept) forget();
      answering.delete(conversation);
      answered(failed);
    }
  }

  /** Save a change to this week's conversation on top of the freshest copy of the week. */
  async function saveChat(
    change: (chat: PlannerChatMessage[]) => PlannerChatMessage[],
  ) {
    if (!week) return;
    const saved = await changeWeek(calendar, week.id, user.id, (fresh) => ({
      ...fresh,
      chat: change(fresh.chat ?? []).slice(-MAX_CHAT),
    }));
    onWeekChange(saved);
    return saved;
  }

  const waitingNow = () =>
    unsavedNow.current.filter((a) => a.conversation === conversation);
  /** The conversation with the answers that couldn't be saved, each once. */
  const withWaiting = (
    current: PlannerChatMessage[],
    answers: readonly UnsavedAnswer[] = waitingNow(),
  ) => [
    ...current,
    ...answers
      .map(({ reply }) => reply)
      .filter(
        (reply) =>
          !current.some((m) => m.at === reply.at && m.role === reply.role),
      ),
  ];

  /** Save the answers that couldn't be saved, and then `change`, in one go. */
  async function saveWaiting(
    change: (chat: PlannerChatMessage[]) => PlannerChatMessage[] = (chat) =>
      chat,
  ) {
    const answers = waitingNow();
    const week = await saveChat((current) =>
      change(withWaiting(current, answers)),
    );
    for (const answer of answers) answer.saved();
    const saved = answers.map((a) => a.reply);
    setUnsaved((now) => now.filter((a) => !saved.includes(a.reply)));
    return week;
  }

  /** Save the answers that couldn't be saved; nothing is asked again. */
  async function saveAgain() {
    const answers = waitingNow();
    if (!answers.length || answers.some((a) => a.saving)) return;
    const replies = answers.map((a) => a.reply);
    const change = (to: Partial<UnsavedAnswer>) =>
      setUnsaved((now) =>
        now.map((a) => (replies.includes(a.reply) ? { ...a, ...to } : a)),
      );
    change({ saving: true });
    try {
      await saveWaiting();
    } catch (e) {
      change({
        saving: false,
        message: explainActionError(t("This answer couldn't be saved."), e),
      });
    }
  }

  async function ask(history: PlannerChatMessage[], replace = false) {
    if (!week) return;
    const generator = ai.assistGenerator();
    if (!generator) return ai.askForAi();
    // No saved planner model is Auto; Claude Haiku 5.5 is the default if Auto can't choose.
    const model = settings.plannerModel ?? AUTO_MODEL;
    if (!isAuto(model) && !ModelIdSchema.safeParse(model).success) {
      setError(
        `"${model}" isn't a valid OpenRouter model id. Change the planner model in Settings.`,
      );
      return;
    }
    const offline = cantSend();
    if (offline) {
      setProblem({ conversation, message: offline, history });
      return;
    }
    setError("");
    setBusy("Reading your practice…");
    setProgress(startProgress(Date.now(), "Reading your practice…"));
    const controller = new AbortController();
    abort.current = controller;
    const runId = generator.runStatus ? crypto.randomUUID() : undefined;
    await answer(
      controller,
      runId,
      async () => {
        // What the planner reads: routines, recent sessions, lessons, the next four weeks, your tools.
        const weekIds = [0, 7, 14, 21, 27].map((days) =>
          weekId(addDays(today, days)),
        );
        const [allRoutines, sessions, lessons, tools, ...weeks] =
          await Promise.all([
            services.routines.list(),
            services.sessions.list(),
            services.lessons.list(),
            services.tools.list(),
            ...weekIds.map((id) => calendar.get(id)),
          ]);
        const context = buildPlannerContext({
          today,
          settings,
          routines: allRoutines,
          sessions,
          lessons,
          tools,
          weeks: weeks.filter((w): w is CalendarWeek => w !== null),
        });
        if (runId) {
          running.current = { runId, cancel: generator.cancelRun };
          rememberRequest(user.id, {
            runId,
            kind: "plan",
            about: conversation,
            at: Date.now(),
          });
        }
        return withRecovery(
          (signal) =>
            afterCancel(signal, () =>
              generator.plan(
                {
                  messages: history
                    .slice(-20)
                    .map((m) => ({ role: m.role, text: m.text })),
                  context,
                  ...modelFields(model, DEFAULT_PLANNER_MODEL),
                  effort: settings.effort ?? DEFAULT_PLANNER_EFFORT,
                },
                (event) => {
                  if (event.type === "status") setBusy(event.message);
                  setProgress((p) => progressAfter(p, event, Date.now()));
                },
                signal,
                {
                  ...(replace ? { replace: true } : {}),
                  ...(runId ? { runId } : {}),
                  onOwnKey: () => {
                    if (runId) forgetRequest(user.id, runId);
                  },
                },
              ),
            ),
          {
            runId,
            ...(generator.runStatus
              ? { lookup: { status: generator.runStatus } }
              : {}),
            result: planOf,
            signal: controller.signal,
            onReconnecting: () => setBusy(RECONNECTING),
          },
        );
      },
      history,
    );
    if (generator.kind === "free") ai.refreshFree();
  }

  async function send(message = text) {
    const question = message.trim();
    if (!question || !week || busy || saving) return;
    const generator = ai.assistGenerator();
    if (!generator) return ai.askForAi();
    const model = settings.plannerModel ?? AUTO_MODEL;
    if (!isAuto(model) && !ModelIdSchema.safeParse(model).success)
      return setError(
        `"${model}" isn't a valid OpenRouter model id. Change the planner model in Settings.`,
      );
    // The question stays in the box.
    const offline = cantSend();
    if (offline) return setError(offline);
    setText("");
    setError("");
    const asked: PlannerChatMessage = {
      role: "user",
      text: question.slice(0, 4000),
      at: Date.now(),
    };
    let history = [...withWaiting(chat), asked];
    try {
      // On top of the conversation as stored: another device may have gone on with it.
      const saved = await saveWaiting((current) => [...current, asked]);
      history = saved?.chat ?? history;
    } catch (e) {
      // Not sent: give the question back so it isn't lost.
      setText(message);
      setError(explainActionError(t("Couldn't send your message."), e));
      return;
    }
    await ask(history);
  }

  /** Accept or skip one proposal (or every open one in a message). */
  async function decide(messageAt: number, indexes: number[], accept: boolean) {
    const message = chat.find((m) => m.at === messageAt);
    if (!message?.actions || !week) return;
    setBusy(accept ? "Applying…" : null);
    // Not the last answer's characters and time.
    setProgress({});
    const outcomes = new Map<
      number,
      { status: "accepted" | "skipped" | "failed"; detail?: string }
    >();
    let goTo: { path: string; state?: unknown } | undefined;
    // Accepted or skipped on another device since this was drawn: not again.
    const stored = await calendar.get(week.id).catch(() => null);
    const now =
      stored?.chat?.find((m) => m.at === messageAt)?.actions ?? message.actions;
    for (const index of indexes) {
      const proposal = now[index];
      if (!proposal || proposal.status !== "proposed") continue;
      if (!accept) {
        outcomes.set(index, { status: "skipped" });
        continue;
      }
      // Building a tool opens another page, one at a time: the next idea waits here for its own Accept.
      if (goTo && proposal.action.type === "build_tool") continue;
      try {
        const result = await applyPlannerAction(
          proposal.action,
          {
            ownerId: user.id,
            calendar,
            routines: services.routines,
            tools: services.tools,
          },
          today,
        );
        outcomes.set(
          index,
          result.ok
            ? { status: "accepted", detail: result.detail }
            : { status: "failed", detail: result.detail },
        );
        if (result.ok && result.navigateTo) goTo = result.navigateTo;
      } catch (e) {
        outcomes.set(index, { status: "failed", detail: plainMessage(e) });
      }
    }
    try {
      await saveChat((current) =>
        current.map((m) =>
          m.at !== messageAt || !m.actions
            ? m
            : {
                ...m,
                actions: m.actions.map((a, i) =>
                  outcomes.has(i) ? { ...a, ...outcomes.get(i)! } : a,
                ),
              },
        ),
      );
    } catch (e) {
      // The changes themselves were made; only marking them in the conversation failed.
      setError(explainActionError(t("Couldn't save the conversation."), e));
    }
    setBusy(null);
    // Accept and Skip have gone: the message's next suggestion, else the conversation.
    focusIfLost(
      () =>
        list.current?.querySelector<HTMLElement>(
          `[data-message="${messageAt}"] button`,
        ) ?? list.current,
      { preventScroll: true },
    );
    if (accept) onDataChange();
    if (goTo) navigate(goTo.path, { state: goTo.state });
  }

  return (
    <Card
      as="aside"
      tone="panel"
      pad="lg"
      className={c("planner")}
      aria-labelledby="planner-title"
      data-testid="planner"
    >
      <div className={c("planner-head")}>
        <h2 id="planner-title">
          <Icon name="planner" size={22} /> Practice planner
        </h2>
        <AiOptions kind="assist" model="planner" />
      </div>
      <ol
        className={c("planner-messages")}
        ref={list}
        tabIndex={-1}
        aria-live="polite"
      >
        {chat.length === 0 && (
          <li className={c("muted small")}>
            Ask me to plan your week, work toward a recital, or fit practice
            into a busy day. I'll suggest changes you can accept or skip.
          </li>
        )}
        {chat.map((message) => (
          <li
            key={message.at}
            className={c(`planner-message ${message.role}`)}
            data-message={message.at}
          >
            <p>{message.text}</p>
            {message.actions && (
              <div className={c("proposals")}>
                {message.actions.map((proposal, index) => (
                  <div
                    key={index}
                    className={c(`proposal ${proposal.status}`)}
                    data-testid="proposal"
                  >
                    <span>
                      {describeAction(proposal.action, routines, toolTitles)}
                    </span>
                    {proposal.status === "proposed" ? (
                      <div className={c("row")}>
                        <Button
                          variant="primary"
                          size="sm"
                          disabled={busy !== null}
                          onClick={() => void decide(message.at, [index], true)}
                        >
                          Accept
                        </Button>
                        <Button
                          size="sm"
                          disabled={busy !== null}
                          onClick={() =>
                            void decide(message.at, [index], false)
                          }
                        >
                          Skip
                        </Button>
                      </div>
                    ) : (
                      <span className={c(`proposal-status ${proposal.status}`)}>
                        {proposal.status === "accepted"
                          ? "✓ Done"
                          : proposal.status === "skipped"
                            ? "Skipped"
                            : "Couldn't do this"}
                        {proposal.detail ? `: ${proposal.detail}` : ""}
                      </span>
                    )}
                  </div>
                ))}
                {message.actions.filter((a) => a.status === "proposed").length >
                  1 && (
                  <Button
                    size="sm"
                    data-testid="accept-all"
                    disabled={busy !== null}
                    onClick={() =>
                      void decide(
                        message.at,
                        message.actions!.map((_, i) => i),
                        true,
                      )
                    }
                  >
                    Accept all
                  </Button>
                )}
              </div>
            )}
          </li>
        ))}
        {waiting.map(({ reply }) => (
          <li
            key={reply.at}
            className={c("planner-message assistant")}
            data-testid="planner-unsaved"
          >
            <p>{reply.text}</p>
            {reply.actions && (
              <div className={c("proposals")}>
                {reply.actions.map(({ action }, index) => (
                  <div key={index} className={c("proposal")}>
                    <span>{describeAction(action, routines, toolTitles)}</span>
                  </div>
                ))}
              </div>
            )}
          </li>
        ))}
        {busy && (
          <li>
            <span role="status" className="ai-progress-block">
              {progress.startedAt ? (
                <AiProgress
                  progress={{ ...progress, message: busy }}
                  testId="planner-progress"
                />
              ) : (
                <span className="busy">
                  <span className="spinner" aria-hidden="true" /> {busy}
                </span>
              )}
              {progress.pick && <PickedModel pick={progress.pick} />}
            </span>
          </li>
        )}
      </ol>
      {waiting.length > 0 && (
        <p className={c("error small")} role="alert">
          {waiting.at(-1)!.message}{" "}
          <TryAgain
            variant="link"
            reads={false}
            disabled={saving || busy !== null}
            data-testid="planner-save-again"
            onRetry={() => void saveAgain()}
          />
        </p>
      )}
      {shown && (
        <p className={c("error small")} role="alert">
          <RequestError
            message={shown.message}
            replaceable={shown.replaceable}
            onReplace={() => {
              if (shown.history) void ask(shown.history, true);
            }}
          />{" "}
          {shown.history && !shown.replaceable && (
            <TryAgain
              variant="link"
              reads={false}
              disabled={busy !== null}
              data-testid="planner-again"
              onRetry={() => void ask(shown.history!)}
            />
          )}
        </p>
      )}
      <AiUsage kind="assist" />
      {ai.ready && ai.assistSource === "none" ? null : (
        <>
          <div className={c("ideas planner-ideas")}>
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                className={c("chip")}
                disabled={busy !== null || !week}
                onClick={() => void send(s)}
              >
                {s}
              </button>
            ))}
          </div>
          <form
            className={c("planner-form")}
            onSubmit={(event) => {
              event.preventDefault();
              void send();
            }}
          >
            <Dictation
              value={text}
              onChange={setText}
              label="Speak to the planner"
            >
              <textarea
                rows={2}
                value={text}
                placeholder="e.g. I have a recital in three weeks: Bb minor with fast arpeggios"
                aria-label="Message the planner"
                data-testid="planner-input"
                onChange={(event) => setText(event.target.value)}
                onKeyDown={(event) => {
                  if (isEnter(event) && !event.shiftKey) {
                    event.preventDefault();
                    void send();
                  }
                }}
              />
            </Dictation>
            {busy && abort.current ? (
              <Button
                onClick={() => {
                  abort.current?.abort();
                  const run = running.current;
                  if (!run?.cancel) return;
                  noteCancel();
                  void run.cancel(run.runId);
                }}
              >
                Cancel
              </Button>
            ) : (
              <Button
                type="submit"
                variant="primary"
                data-testid="planner-send"
                disabled={!text.trim() || busy !== null || !week}
              >
                Send
              </Button>
            )}
          </form>
        </>
      )}
    </Card>
  );
}
