import { DEFAULT_PLANNER_MODEL, ModelIdSchema } from "@practice-lab/protocol";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { useAi } from "../app/ai";
import { useServices } from "../app/services";
import { useUserSettings } from "../app/settings";
import { MAX_CHAT, addDays, emptyWeek, weekId, type CalendarWeek, type PlannerChatMessage } from "../services/calendar";
import { applyPlannerAction, buildPlannerContext, describeAction } from "../services/planner";
import type { RoutineRecord } from "../services/routines";
import { modelName } from "../app/free-ai";

const SUGGESTIONS = ["Plan my week", "What should I work on today?", "I only have 15 minutes tomorrow"];

interface PlannerChatProps {
  today: string;
  /** The week on screen; the conversation is kept with it. */
  week: CalendarWeek | null;
  onWeekChange: (week: CalendarWeek) => void;
  /** Something the planner changed (calendar days, routines): reload them. */
  onDataChange: () => void;
  routines: RoutineRecord[];
}

/**
 * Chat with the AI practice planner. It reads a summary of your routines, sessions, lessons and
 * calendar, and proposes changes as cards; nothing changes until you accept one.
 */
export function PlannerChat({ today, week, onWeekChange, onDataChange, routines }: PlannerChatProps) {
  const services = useServices();
  const { calendar, user } = services;
  const ai = useAi();
  const { settings } = useUserSettings();
  const navigate = useNavigate();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const abort = useRef<AbortController | null>(null);
  const list = useRef<HTMLOListElement>(null);
  const chat = week?.chat ?? [];

  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight }); }, [chat.length, busy]);
  useEffect(() => () => abort.current?.abort(), []);

  /** Save a change to this week's conversation on top of the freshest copy of the week. */
  async function saveChat(change: (chat: PlannerChatMessage[]) => PlannerChatMessage[]) {
    if (!week) return;
    const fresh = (await calendar.get(week.id)) ?? emptyWeek(week.id, user.id);
    const saved = await calendar.save({ ...fresh, chat: change(fresh.chat ?? []).slice(-MAX_CHAT) });
    onWeekChange(saved);
    return saved;
  }

  async function send(message = text) {
    const question = message.trim();
    if (!question || !week || busy) return;
    const generator = ai.assistGenerator();
    if (!generator) return ai.openKeySettings();
    const model = settings.plannerModel ?? DEFAULT_PLANNER_MODEL;
    if (!ModelIdSchema.safeParse(model).success) return setError(`"${model}" isn't a valid OpenRouter model id. Change the planner model in Settings.`);
    setText("");
    setError("");
    const asked: PlannerChatMessage = { role: "user", text: question.slice(0, 4000), at: Date.now() };
    const history = [...chat, asked];
    await saveChat(() => history);
    setBusy("Reading your practice…");
    const controller = new AbortController();
    abort.current = controller;
    try {
      // What the planner reads: routines, recent sessions, lessons, the next four weeks, your tools.
      const weekIds = [0, 7, 14, 21].map((days) => weekId(addDays(today, days)));
      const [allRoutines, sessions, lessons, tools, ...weeks] = await Promise.all([
        services.routines.list(), services.sessions.list(), services.lessons.list(), services.tools.list(),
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
      const { plan } = await generator.plan(
        { messages: history.slice(-20).map((m) => ({ role: m.role, text: m.text })), context, model, effort: "low" },
        (event) => { if (event.type === "status") setBusy(event.message); },
        controller.signal,
      );
      await saveChat((current) => [...current, {
        role: "assistant",
        text: plan.reply,
        at: Date.now(),
        ...(plan.actions.length ? { actions: plan.actions.map((action) => ({ action, status: "proposed" as const })) } : {}),
      }]);
    } catch (e) {
      setError(controller.signal.aborted ? "Cancelled." : (e as Error).message);
    } finally {
      setBusy(null);
      abort.current = null;
      if (generator.kind === "free") ai.refreshFree();
    }
  }

  /** Accept or skip one proposal (or every open one in a message). */
  async function decide(messageAt: number, indexes: number[], accept: boolean) {
    const message = chat.find((m) => m.at === messageAt);
    if (!message?.actions || !week) return;
    setBusy(accept ? "Applying…" : null);
    const outcomes = new Map<number, { status: "accepted" | "skipped" | "failed"; detail?: string }>();
    let goTo: { path: string; state?: unknown } | undefined;
    for (const index of indexes) {
      const proposal = message.actions[index];
      if (!proposal || proposal.status !== "proposed") continue;
      if (!accept) {
        outcomes.set(index, { status: "skipped" });
        continue;
      }
      try {
        const result = await applyPlannerAction(proposal.action, { ownerId: user.id, calendar, routines: services.routines, tools: services.tools }, today);
        outcomes.set(index, result.ok ? { status: "accepted", detail: result.detail } : { status: "failed", detail: result.detail });
        if (result.ok && result.navigateTo) goTo = result.navigateTo;
      } catch (e) {
        outcomes.set(index, { status: "failed", detail: (e as Error).message });
      }
    }
    await saveChat((current) => current.map((m) => (m.at !== messageAt || !m.actions ? m : {
      ...m,
      actions: m.actions.map((a, i) => (outcomes.has(i) ? { ...a, ...outcomes.get(i)! } : a)),
    })));
    setBusy(null);
    if (accept) onDataChange();
    if (goTo) navigate(goTo.path, { state: goTo.state });
  }

  return (
    <aside className="planner" aria-labelledby="planner-title" data-testid="planner">
      <div className="planner-head">
        <h2 id="planner-title">Practice planner</h2>
        <span className="muted small">AI · {settings.plannerModel ?? DEFAULT_PLANNER_MODEL}</span>
      </div>
      <ol className="planner-messages" ref={list}>
        {chat.length === 0 && (
          <li className="muted small">
            Ask me to plan your week, work toward a recital, or fit practice into a busy day. I'll suggest changes you can accept or skip.
          </li>
        )}
        {chat.map((message) => (
          <li key={message.at} className={`planner-message ${message.role}`}>
            <p>{message.text}</p>
            {message.actions && (
              <div className="proposals">
                {message.actions.map((proposal, index) => (
                  <div key={index} className={`proposal ${proposal.status}`} data-testid="proposal">
                    <span>{describeAction(proposal.action, routines)}</span>
                    {proposal.status === "proposed" ? (
                      <div className="row">
                        <button type="button" className="primary small-button" disabled={busy !== null} onClick={() => void decide(message.at, [index], true)}>Accept</button>
                        <button type="button" className="small-button" disabled={busy !== null} onClick={() => void decide(message.at, [index], false)}>Skip</button>
                      </div>
                    ) : (
                      <span className={`proposal-status ${proposal.status}`}>
                        {proposal.status === "accepted" ? "✓ Done" : proposal.status === "skipped" ? "Skipped" : "Couldn't do this"}
                        {proposal.detail ? `: ${proposal.detail}` : ""}
                      </span>
                    )}
                  </div>
                ))}
                {message.actions.filter((a) => a.status === "proposed").length > 1 && (
                  <button type="button" className="small-button" data-testid="accept-all" disabled={busy !== null}
                    onClick={() => void decide(message.at, message.actions!.map((_, i) => i), true)}>
                    Accept all
                  </button>
                )}
              </div>
            )}
          </li>
        ))}
        {busy && <li className="busy small"><span className="spinner" aria-hidden="true" /> {busy}</li>}
      </ol>
      {error && <p className="error small" role="alert">{error}</p>}
      {ai.ready && ai.assistSource === "none" ? (
        <p className="muted small" data-testid="planner-needs">{ai.assistMessage ?? "The planner needs an OpenRouter key."} <button type="button" className="link" onClick={ai.openKeySettings}>Add a key</button></p>
      ) : (
        <>
          {ai.assistSource === "free" && ai.free && (
            <p className="muted small" data-testid="planner-free">Free AI request on {modelName(ai.free.assists.model)} · {ai.free.assists.remaining} of {ai.free.assists.limit} left for lessons and the planner.</p>
          )}
          <div className="ideas planner-ideas">
            {SUGGESTIONS.map((s) => <button key={s} type="button" className="chip" disabled={busy !== null || !week} onClick={() => void send(s)}>{s}</button>)}
          </div>
          <form className="planner-form" onSubmit={(event) => { event.preventDefault(); void send(); }}>
            <textarea rows={2} value={text} placeholder="e.g. I have a recital in three weeks: Bb minor with fast arpeggios" aria-label="Message the planner" data-testid="planner-input"
              onChange={(event) => setText(event.target.value)}
              onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void send(); } }} />
            {busy && abort.current ? (
              <button type="button" onClick={() => abort.current?.abort()}>Cancel</button>
            ) : (
              <button type="submit" className="primary" data-testid="planner-send" disabled={!text.trim() || busy !== null || !week}>Send</button>
            )}
          </form>
        </>
      )}
    </aside>
  );
}
