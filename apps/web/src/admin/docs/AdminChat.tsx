import { isEnter } from "@practice-lab/protocol";
import { LoadingStatus } from "../../ui/LoadingStatus";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { useServices } from "../../app/services";
import { Text } from "../../app/text/RichText";
import { classes } from "../../app/interaction/classes";
import { Card, Dictation } from "../../ui";
import {
  adminChatInfo,
  askAdminChat,
  type AdminChatInfo,
  type AdminChatUsage,
} from "../../services/ai/admin-chat";
import { markdownBlocks } from "../../app/text/markdown";
import styles from "./AdminChat.module.css";
import admin from "../AdminPage.module.css";

const c = classes(styles, admin);

const STORE_KEY = "practice-lab:admin-chat";
const MODEL_KEY = "practice-lab:admin-chat-model";

interface Turn {
  role: "user" | "assistant";
  text: string;
  model?: string;
  usage?: AdminChatUsage;
  error?: boolean;
}

const money = (n: number) =>
  n < 0.1 ? `${(n * 100).toFixed(1)}¢` : `$${n.toFixed(2)}`;
const k = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));

function savedTurns(): Turn[] {
  try {
    const saved = JSON.parse(
      sessionStorage.getItem(STORE_KEY) ?? "[]",
    ) as Turn[];
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

/**
 * Ask AI (staff only): questions about the website, answered by a model that has the repo's docs
 * (architecture, integrations, where things stand) as of the last Worker deploy. Spends the paid
 * OpenRouter key, within a monthly cap set on the Worker.
 */
export function AdminChat() {
  const { auth } = useServices();
  const [info, setInfo] = useState<AdminChatInfo | null>(null);
  const [turns, setTurns] = useState<Turn[]>(savedTurns);
  const [draft, setDraft] = useState("");
  const [model, setModel] = useState(
    () => localStorage.getItem(MODEL_KEY) ?? "",
  );
  const [busy, setBusy] = useState<{ chars: number } | null>(null);
  const abort = useRef<AbortController | null>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let live = true;
    void auth
      .idToken()
      .then((token) =>
        token
          ? adminChatInfo(token)
          : ({ enabled: false, reason: "staff_only" } as const),
      )
      .catch(
        (error: Error) =>
          ({
            enabled: false,
            reason: "error",
            message: error.message,
          }) as const,
      )
      .then((answer) => live && setInfo(answer));
    return () => {
      live = false;
    };
  }, [auth]);

  useEffect(() => {
    sessionStorage.setItem(STORE_KEY, JSON.stringify(turns.slice(-40)));
  }, [turns]);
  useEffect(() => {
    if (model) localStorage.setItem(MODEL_KEY, model);
  }, [model]);
  // Braces matter: scrollIntoView returns a promise in newer browsers, and an effect may only return a cleanup.
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [turns.length, busy]);

  const models = info?.enabled ? info.models : [];
  const chosen = models.includes(model) ? model : (models[0] ?? "");

  async function send(question: string) {
    if (!question.trim() || busy || !info?.enabled) return;
    const history = [
      ...turns.filter((t) => !t.error),
      { role: "user" as const, text: question.trim() },
    ];
    setTurns([...turns, { role: "user", text: question.trim() }]);
    setDraft("");
    setBusy({ chars: 0 });
    const controller = new AbortController();
    abort.current = controller;
    try {
      const token = await auth.idToken();
      if (!token) throw new Error("Sign in again to use the admin chat.");
      const answer = await askAdminChat(
        {
          messages: history
            .slice(-40)
            .map(({ role, text }) => ({ role, text: text.slice(0, 12_000) })),
          model: chosen,
        },
        token,
        controller.signal,
        (event) => {
          if (event.type === "progress") setBusy({ chars: event.chars });
        },
      );
      setTurns((current) => [
        ...current,
        {
          role: "assistant",
          text: answer.text || "(No answer.)",
          model: answer.model,
          ...(answer.usage ? { usage: answer.usage } : {}),
        },
      ]);
      setInfo((current) =>
        current?.enabled
          ? { ...current, monthSpentUsd: answer.monthSpentUsd }
          : current,
      );
    } catch (error) {
      const text = controller.signal.aborted
        ? "Stopped."
        : (error as Error).message;
      setTurns((current) => [
        ...current,
        { role: "assistant", text, error: true },
      ]);
    } finally {
      abort.current = null;
      setBusy(null);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void send(draft);
  }

  function onKey(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (isEnter(event) && !event.shiftKey) {
      event.preventDefault();
      void send(draft);
    }
  }

  return (
    <Card
      as="section"
      pad="lg"
      id="chat"
      className={c("admin-card")}
      aria-labelledby="chat-title"
      data-testid="admin-chat"
    >
      <h2 id="chat-title">Ask AI</h2>
      <p className={c("muted small")}>
        Questions about the website, its code and its integrations. The AI has
        the repo's docs (architecture, features, integrations, the session
        handoff) as of the last Worker deploy, not live data. It spends the paid
        OpenRouter key.
      </p>

      {info === null ? (
        <p className={c("muted")}>…</p>
      ) : !info.enabled ? (
        <p className={c("muted small")} data-testid="admin-chat-off">
          {info.reason === "no_worker"
            ? "Not available: this build has no Worker (VITE_FREE_API)."
            : info.reason === "staff_only"
              ? "Only staff accounts (STAFF_UIDS on the Worker) can use the admin chat."
              : info.reason === "not_configured"
                ? "The Worker has no paid OpenRouter key (OPENROUTER_PAID_KEY), so the admin chat is off."
                : `Couldn't reach the admin chat: ${info.message ?? "unknown error"}. The Worker may need deploying.`}
        </p>
      ) : (
        <>
          <div className={c("chat-meta small muted")}>
            <span data-testid="admin-chat-spend">
              This month: {money(info.monthSpentUsd)} of ${info.monthlyCapUsd}
            </span>
            <details>
              <summary>
                What it knows (~{k(info.context.approxTokens)} tokens)
              </summary>
              <ul>
                {info.context.included.map((path) => (
                  <li key={path}>
                    <code>{path}</code>
                  </li>
                ))}
              </ul>
              {info.context.skipped.length > 0 && (
                <p>
                  Left out to stay within budget:{" "}
                  {info.context.skipped.map((p) => (
                    <code key={p}>{p} </code>
                  ))}
                </p>
              )}
              <p>
                Bundled from the repo when the Worker is built, so it refreshes
                with each Worker deploy (
                <code>apps/worker/src/admin/admin-docs.ts</code>).
              </p>
            </details>
          </div>

          <div
            className={c("chat-log")}
            data-testid="admin-chat-log"
            aria-live="polite"
          >
            {turns.length === 0 && (
              <p className={c("muted small")}>
                Try: "How does a free AI build reach OpenRouter?" or "What
                happens when a Stripe webhook arrives?"
              </p>
            )}
            {turns.map((turn, i) =>
              turn.role === "user" ? (
                <p
                  key={i}
                  className={c("chat-question")}
                  data-testid="admin-chat-question"
                >
                  {turn.text}
                </p>
              ) : (
                <div
                  key={i}
                  className={c(
                    turn.error ? "chat-answer chat-error" : "chat-answer",
                  )}
                  data-testid="admin-chat-answer"
                >
                  <Answer text={turn.text} />
                  {turn.usage && (
                    <p className={c("chat-cost")}>
                      {turn.model?.split("/").pop()} ·{" "}
                      {turn.usage.cost !== undefined
                        ? money(turn.usage.cost)
                        : "cost unknown"}{" "}
                      · {k(turn.usage.promptTokens)} in (
                      {k(turn.usage.cachedTokens)} cached) ·{" "}
                      {k(turn.usage.completionTokens)} out
                    </p>
                  )}
                </div>
              ),
            )}
            {busy && (
              <LoadingStatus>
                Thinking…
                {busy.chars ? ` ${busy.chars.toLocaleString()} characters` : ""}
              </LoadingStatus>
            )}
            <div ref={end} />
          </div>

          <form className={c("chat-form")} onSubmit={submit}>
            <Dictation
              value={draft}
              onChange={setDraft}
              label="Speak your question"
            >
              <textarea
                rows={3}
                maxLength={12_000}
                value={draft}
                placeholder="Ask about the website…"
                aria-label="Question for the admin chat"
                data-testid="admin-chat-input"
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={onKey}
              />
            </Dictation>
            <div className={c("row")}>
              <label className={c("row small")}>
                <span>Model</span>
                <select
                  value={chosen}
                  onChange={(event) => setModel(event.target.value)}
                  data-testid="admin-chat-model"
                >
                  {models.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </label>
              {busy ? (
                <button type="button" onClick={() => abort.current?.abort()}>
                  Stop
                </button>
              ) : (
                <button
                  type="submit"
                  className={c("primary")}
                  disabled={!draft.trim()}
                  data-testid="admin-chat-send"
                >
                  Ask
                </button>
              )}
              {turns.length > 0 && !busy && (
                <button
                  type="button"
                  className={c("link")}
                  onClick={() => setTurns([])}
                >
                  New conversation
                </button>
              )}
            </div>
          </form>
        </>
      )}
    </Card>
  );
}

function Answer({ text }: { text: string }) {
  return (
    <>
      {markdownBlocks(text).map((block, i) => {
        switch (block.kind) {
          case "h":
            return (
              <h4 key={i}>
                <Text>{block.text}</Text>
              </h4>
            );
          case "p":
            return (
              <p key={i}>
                <Text>{block.text}</Text>
              </p>
            );
          case "code":
            return (
              <pre key={i} className={c("chat-code")}>
                <code>{block.text}</code>
              </pre>
            );
          case "ul":
            return (
              <ul key={i}>
                {block.items.map((item, j) => (
                  <li key={j}>
                    <Text>{item}</Text>
                  </li>
                ))}
              </ul>
            );
          case "ol":
            return (
              <ol key={i}>
                {block.items.map((item, j) => (
                  <li key={j}>
                    <Text>{item}</Text>
                  </li>
                ))}
              </ol>
            );
        }
      })}
    </>
  );
}
