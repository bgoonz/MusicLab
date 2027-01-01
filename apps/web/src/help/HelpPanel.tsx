import {
  useCallback,
  useEffect,
  useReducer,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { useLocation } from "react-router";
import {
  HELP_MAX_MESSAGE,
  HELP_MAX_TURNS,
  HELP_NEEDS_CREDITS,
  type HelpRequest,
  isEnter,
} from "@practice-lab/protocol";
import { useServices } from "../app/services";
import { useUserSettings } from "../app/settings/settings";
import { useHelpOffered } from "./offered";
import { useWarmAppCheck } from "../app/account/useWarmAppCheck";
import { ServerError } from "../services/credits/paid-limit";
import { askHelp, fetchCredits, helpAvailable } from "../services/ai/help";
import { classes } from "../app/interaction/classes";
import { Button, ButtonLink, Card, Dictation, IconButton } from "../ui";
import { Answer } from "./Answer";
import { ActionError, useSignIn } from "../app/interaction/action";
import { explainError } from "../app/load-state";
import { toolsForHelp } from "./context";
import { readPage } from "./snapshot";
import {
  addMessage,
  clearHelp,
  closeHelp,
  helpForUser,
  helpState,
  takePending,
  useHelp,
  type HelpMessage,
} from "./store";
import styles from "./HelpPanel.module.css";

const c = classes(styles);

/** Why a request is let go when its conversation is gone: its answer belongs to nobody on screen. */
const FORGET = "forget";

export { useHelpOffered } from "./offered";

/**
 * Page help (docs/plans/product/page-help-chat.md): a panel that answers questions about the page you're on.
 * It stays open while you move between pages; each question reads the page as it is right then.
 * Paid with credits only.
 */
export function HelpPanel() {
  const offered = useHelpOffered();
  const { open, messages, pending } = useHelp();
  const { pathname } = useLocation();
  const { auth, user } = useServices();
  // Page help is paid with credits, so each question needs an App Check token.
  useWarmAppCheck(open && !user.isGuest);
  const { settings } = useUserSettings();
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const { signIn, error: signInError } = useSignIn();
  /** Credits left, or null while unknown. */
  const [credits, setCredits] = useState<number | null>(null);
  const [shared, setShared] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  const refs = useRef<Map<number, Element>>(new Map());
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  // Before anything is sent: another account signed in on this tab starts a fresh conversation.
  useEffect(() => {
    if (helpForUser(user.id)) abort.current?.abort(FORGET);
  }, [user.id]);

  const refreshCredits = useCallback(async () => {
    if (user.isGuest || !helpAvailable()) return setCredits(null);
    const token = await auth.idToken().catch(() => null);
    setCredits(token ? await fetchCredits(token) : null);
  }, [auth, user]);

  useEffect(() => {
    if (open) void refreshCredits();
  }, [open, refreshCredits]);
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [messages, busy]);
  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);
  useEffect(() => {
    setShared(null);
  }, [pathname]);

  // Wide screens make room for the panel instead of covering the page.
  useEffect(() => {
    const root = document.documentElement;
    if (open && offered) root.dataset.help = "open";
    else delete root.dataset.help;
    return () => {
      delete root.dataset.help;
    };
  }, [open, offered]);

  const outline = useCallback(
    () =>
      readPage(
        document,
        {
          path: pathname,
          title: document.title.replace(/\s*\|\s*Practice Lab$/, ""),
          signedIn: !user.isGuest,
          aiOff: settings.aiOff,
        },
        toolsForHelp(),
      ),
    [pathname, user, settings.aiOff],
  );

  const send = useCallback(
    async (question: string) => {
      const text = question.trim().slice(0, HELP_MAX_MESSAGE);
      if (!text || busy) return;
      const before = helpState().messages;
      const lastPath = [...before].reverse().find((m) => m.path)?.path;
      if (lastPath && lastPath !== pathname)
        addMessage({
          role: "divider",
          text: `Now on ${pageName()}`,
          path: pathname,
        });
      addMessage({ role: "user", text, path: pathname });
      setDraft("");

      if (!helpAvailable())
        return addMessage({
          role: "card",
          card: "unavailable",
          text: "Page help isn't available on this copy of Practice Lab.",
        });
      // The question goes back in the box, to send once signed in or connected again.
      const giveBack = () => setDraft((typed) => typed || text);
      let token: string | null;
      try {
        token = user.isGuest ? null : await auth.idToken();
      } catch (error) {
        // Signed in, but it couldn't be checked: signing in again isn't what helps.
        giveBack();
        return addMessage({
          role: "card",
          card: "error",
          text: explainError(error),
        });
      }
      if (!token) {
        giveBack();
        return addMessage({
          role: "card",
          card: "sign-in",
          text: "Page help uses credits. Sign in, then add credits in Settings.",
        });
      }

      const page = outline();
      const turns = before
        .filter(
          (m): m is HelpMessage & { role: "user" | "assistant" } =>
            m.role === "user" || m.role === "assistant",
        )
        .slice(-(HELP_MAX_TURNS - 1))
        .map((m) => ({
          role: m.role,
          // Its "show" marks count the controls of the page as it was then.
          // One that was only a mark still needs words: an empty turn is refused.
          text:
            m.text
              .replace(/\[\[show:\d+\]\]/g, "")
              .trim()
              .slice(0, HELP_MAX_MESSAGE) || "(Pointed at it on the page.)",
        }));
      // Asked again after a failed answer: once is enough.
      const last = turns.at(-1);
      if (last?.role === "user" && last.text === text) turns.pop();
      // The history must start with a question.
      while (turns[0]?.role === "assistant") turns.shift();
      const request: HelpRequest = {
        messages: [...turns, { role: "user", text }],
        path: pathname,
        page: page.text,
        aiOff: settings.aiOff,
      };

      const controller = new AbortController();
      abort.current = controller;
      setBusy("Thinking…");
      try {
        const answer = await askHelp(
          request,
          token,
          controller.signal,
          (event) => {
            if (event.type === "status") setBusy(event.message);
          },
        );
        if (controller.signal.reason === FORGET) return;
        refs.current = page.refs;
        addMessage({
          role: "assistant",
          text: answer.text,
          path: pathname,
          ...(answer.credits !== undefined ? { credits: answer.credits } : {}),
        });
      } catch (error) {
        // Cleared, or another person's conversation by now: nothing to say in it.
        if (controller.signal.reason === FORGET) return;
        if (!controller.signal.aborted) giveBack();
        addMessage(failureCard(error, controller.signal.aborted));
      } finally {
        abort.current = null;
        setBusy(null);
        void refreshCredits();
      }
    },
    [auth, busy, outline, pathname, refreshCredits, settings.aiOff, user],
  );

  // A question typed into the "?" box.
  useEffect(() => {
    if (!open || busy) return;
    const question = takePending();
    if (question) void send(question);
  }, [open, busy, send, pending]);

  if (!offered || !open) return null;

  function submit(event: FormEvent) {
    event.preventDefault();
    void send(draft);
  }

  /** Closed from inside: the keyboard goes back to the "?" it came from. */
  function leave() {
    closeHelp();
    document.querySelector<HTMLElement>(".page-tip-mark")?.focus();
  }

  /** The control an answer points at, while it's still on the page. */
  function pointedAt(ref: number): Element | null {
    const element = refs.current.get(ref);
    return element?.isConnected ? element : null;
  }

  function show(ref: number) {
    const element = pointedAt(ref);
    // Gone since the button was drawn: drawn again, the answer has no button for it.
    if (!element) return redraw();
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (window.matchMedia("(max-width: 767px)").matches) closeHelp();
    element.scrollIntoView({
      block: "center",
      behavior: reduced ? "auto" : "smooth",
    });
    element.classList.remove("help-highlight");
    void (element as HTMLElement).offsetWidth;
    element.classList.add("help-highlight");
    window.setTimeout(() => element.classList.remove("help-highlight"), 2600);
  }

  return (
    <aside
      className={c("panel")}
      aria-label="Page help"
      data-help-panel
      data-testid="help-panel"
      onKeyDown={(event) => {
        if (event.key === "Escape") leave();
      }}
    >
      <header className={c("head")}>
        <strong>Page help</strong>
        <span className={c("head-actions")}>
          {messages.length > 0 && (
            <Button
              variant="link"
              onClick={() => {
                abort.current?.abort(FORGET);
                clearHelp();
              }}
              data-testid="help-clear"
            >
              Clear
            </Button>
          )}
          <IconButton
            label="Close page help"
            onClick={leave}
            data-testid="help-close"
          >
            ✕
          </IconButton>
        </span>
      </header>

      <div
        className={c("messages")}
        ref={list}
        aria-live="polite"
        data-testid="help-messages"
      >
        {messages.length === 0 && (
          <p className="muted small">
            Ask anything about this page or how to use Practice Lab. Answers
            point to the buttons on your screen.
          </p>
        )}
        {messages.map((message, i) => (
          <Message
            key={i}
            message={message}
            onShow={
              i === lastAnswer(messages) && message.path === pathname
                ? show
                : undefined
            }
            canShow={(ref) => pointedAt(ref) !== null}
            signIn={() => void signIn()}
          />
        ))}
        {busy && (
          <p className={c("busy")} data-testid="help-busy">
            {busy}{" "}
            <Button variant="link" onClick={() => abort.current?.abort()}>
              Stop
            </Button>
          </p>
        )}
      </div>

      <ActionError error={signInError} />
      <form className={c("ask")} onSubmit={submit}>
        <label className="sr-only" htmlFor="help-question">
          Ask about this page
        </label>
        <Dictation
          value={draft}
          onChange={setDraft}
          label="Speak your question"
        >
          <textarea
            id="help-question"
            ref={input}
            rows={2}
            value={draft}
            maxLength={HELP_MAX_MESSAGE}
            placeholder="Ask about this page…"
            data-testid="help-input"
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (isEnter(event) && !event.shiftKey) {
                event.preventDefault();
                void send(draft);
              }
            }}
          />
        </Dictation>
        <Button
          type="submit"
          variant="primary"
          disabled={!draft.trim() || Boolean(busy)}
          data-testid="help-send"
        >
          Ask
        </Button>
      </form>
      <p className={c("foot")}>
        <span data-testid="help-credits">
          {credits === null
            ? "Page help uses credits."
            : `${credits < HELP_NEEDS_CREDITS ? `A question needs ${HELP_NEEDS_CREDITS} credits` : "Each question uses a few credits"} · ${credits.toLocaleString("en-US")} left`}
        </span>
        <Button
          variant="link"
          data-testid="help-what"
          onClick={() => setShared(shared ? null : outline().text)}
        >
          {shared ? "Hide" : "What's shared?"}
        </Button>
      </p>
      {shared && (
        <div className={c("shared")} data-testid="help-shared">
          <p className="small">
            Your question and this outline of the page go to the AI to answer
            it. Text you've typed in fields is never included.
          </p>
          <pre>{shared}</pre>
        </div>
      )}
    </aside>
  );
}

function Message({
  message,
  onShow,
  canShow,
  signIn,
}: {
  message: HelpMessage;
  onShow?: (ref: number) => void;
  canShow: (ref: number) => boolean;
  signIn: () => void;
}) {
  if (message.role === "divider")
    return (
      <p className={c("divider")} data-testid="help-divider">
        {message.text}
      </p>
    );
  if (message.role === "user")
    return (
      <p className={c("question")} data-testid="help-question">
        {message.text}
      </p>
    );
  if (message.role === "card") {
    return (
      <Card
        tone="muted"
        pad="sm"
        className={c("card")}
        data-testid={`help-card-${message.card ?? "error"}`}
      >
        <p>{message.text}</p>
        {message.card === "sign-in" && (
          <Button variant="primary" onClick={signIn}>
            Sign in
          </Button>
        )}
        {message.card === "credits" && (
          <ButtonLink variant="primary" to="/settings#billing">
            Add credits
          </ButtonLink>
        )}
      </Card>
    );
  }
  return (
    <div className={c("answer")} data-testid="help-answer">
      <Answer text={message.text} {...(onShow ? { onShow, canShow } : {})} />
      {message.credits !== undefined && (
        <p className={c("used")}>
          {message.credits === 1 ? "1 credit" : `${message.credits} credits`}
        </p>
      )}
    </div>
  );
}

/** Only the newest answer's "Show me" buttons work: older ones point at a page that has moved on. */
function lastAnswer(messages: HelpMessage[]): number {
  for (let i = messages.length - 1; i >= 0; i--)
    if (messages[i]!.role === "assistant") return i;
  return -1;
}

function pageName(): string {
  return (
    document.title.replace(/\s*[|–-]\s*Practice Lab.*$/, "").trim() ||
    "this page"
  );
}

function failureCard(error: unknown, stopped: boolean): HelpMessage {
  if (stopped)
    return {
      role: "card",
      card: "error",
      text: "Stopped. Nothing was charged for an unfinished answer.",
    };
  const code = error instanceof ServerError ? error.code : undefined;
  const message =
    error instanceof Error ? error.message : "Something went wrong.";
  if (code === "no_credits" || code === "help_needs_credits")
    return { role: "card", card: "credits", text: message };
  if (code === "signed_out")
    return { role: "card", card: "sign-in", text: message };
  if (code === "help_daily_limit")
    return { role: "card", card: "limit", text: message };
  return { role: "card", card: "error", text: message };
}
