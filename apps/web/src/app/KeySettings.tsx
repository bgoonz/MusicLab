import { checkApiKey } from "@practice-lab/generator";
import type {
  FreeOffer,
  FreeStatus,
  ServerStatus,
} from "@practice-lab/protocol";
import { useEffect, useState } from "react";
import { maskKey } from "../services/secrets";
import { FreeAiNote } from "./free-ai";
import { classes } from "./classes";
import { Modal } from "./Modal";
import { Button, IconButton } from "../ui";
import styles from "./KeySettings.module.css";

const c = classes(styles);

interface KeySettingsProps {
  savedKey: string | null;
  server: ServerStatus | null;
  /** About the free builds on the app's key, when that's why a key is needed (or how to avoid one). */
  freeMessage?: string | null;
  /** The free AI on offer, explained in the dialog. */
  free?: FreeStatus | null;
  freeOffer?: FreeOffer | null;
  onSave: (key: string) => Promise<void>;
  onRemove: () => Promise<void>;
  /** Shown as a dialog unless inline (the settings page). */
  onClose?: () => void;
  inline?: boolean;
}

/** Bring-your-own-key: enter, test and remove an OpenRouter API key kept in this browser. */
export function KeySettings({
  savedKey,
  server,
  freeMessage,
  free,
  freeOffer,
  onSave,
  onRemove,
  onClose,
  inline,
}: KeySettingsProps) {
  const [draft, setDraft] = useState("");
  const [message, setMessage] = useState<{
    tone: "good" | "bad" | "info";
    text: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  // As a dialog, Escape closes it like the ✕ and a click outside do.
  useEffect(() => {
    if (inline || !onClose) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [inline, onClose]);

  async function test(key: string) {
    setBusy(true);
    setMessage({ tone: "info", text: "Checking with OpenRouter…" });
    try {
      setMessage({ tone: "good", text: await checkApiKey(key) });
      return true;
    } catch (error) {
      setMessage({ tone: "bad", text: (error as Error).message });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    const key = draft.trim();
    if (!key) return;
    if (!key.startsWith("sk-or-")) {
      setMessage({
        tone: "bad",
        text: "That doesn't look like an OpenRouter key. OpenRouter keys start with sk-or-v1-.",
      });
      return;
    }
    if (!(await test(key))) return;
    await onSave(key);
    setDraft("");
    setMessage({
      tone: "good",
      text: "Saved. Tools are now generated with your key.",
    });
  }

  const content = (
    <>
      {savedKey ? (
        <div className={c("key-saved")}>
          <span>
            Using your key <code data-help-private>{maskKey(savedKey)}</code>
          </span>
          <div className={c("row")}>
            <Button disabled={busy} onClick={() => void test(savedKey)}>
              Test
            </Button>
            <Button
              disabled={busy}
              onClick={() => {
                void onRemove();
                setMessage({
                  tone: "info",
                  text: "Key removed from this browser.",
                });
              }}
            >
              Remove
            </Button>
          </div>
        </div>
      ) : (
        <p className={c("muted")}>
          {freeMessage && (
            <>
              <span data-testid="key-free-message">{freeMessage}</span>
              <br />
            </>
          )}
          {server?.configured
            ? "This server has its own key, so you can generate without one. Add yours to use your own OpenRouter account."
            : "Add a key to generate tools. You pay OpenRouter directly for what you use."}
        </p>
      )}

      {!savedKey && (
        <FreeAiNote status={free ?? null} offer={freeOffer ?? null} />
      )}

      <details
        className={c("key-guide")}
        open={!savedKey}
        data-testid="key-guide"
      >
        <summary>How to get a key</summary>
        <p className={c("muted small")}>
          Practice Lab uses OpenRouter, a service that gives one account access
          to many AI models. You pay OpenRouter for what you use, and you decide
          the limit.
        </p>
        <ol>
          <li>
            <strong>Create an account</strong> at{" "}
            <a href="https://openrouter.ai" target="_blank" rel="noreferrer">
              openrouter.ai
            </a>{" "}
            with <em>Sign up</em>.
          </li>
          <li>
            <strong>Add credits</strong> on the{" "}
            <a
              href="https://openrouter.ai/settings/credits"
              target="_blank"
              rel="noreferrer"
            >
              Credits page
            </a>
            . A few dollars is plenty to start. OpenRouter adds a small fee to
            each purchase.
          </li>
          <li>
            <strong>Create a key</strong> on the{" "}
            <a
              href="https://openrouter.ai/keys"
              target="_blank"
              rel="noreferrer"
            >
              Keys page
            </a>
            . Name it "Practice Lab" and set a <strong>credit limit</strong>{" "}
            (for example $5), so the key can never spend more than that.
          </li>
          <li>
            <strong>Copy the key</strong> (it starts with <code>sk-or-v1-</code>
            ), paste it below and press <em>Save</em>. Practice Lab checks it
            with OpenRouter before saving.
          </li>
        </ol>
        <p className={c("muted small")}>
          Each build shows what it cost under the prompt box. Auto, the default,
          picks a model for each request; cheaper models in the model picker
          cost less per build.
        </p>
      </details>

      <form
        className={c("key-form")}
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <label className="field-label" htmlFor="key-input">
          {savedKey ? "Replace with a new key" : "Your key"}
        </label>
        <div className={c("row")}>
          <input
            id="key-input"
            data-help-private
            type="password"
            autoComplete="off"
            spellCheck={false}
            placeholder="sk-or-v1-…"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
          />
          <Button
            type="submit"
            variant="primary"
            disabled={busy || !draft.trim()}
          >
            Save
          </Button>
        </div>
      </form>

      {message && (
        <p
          className={c(`key-message ${message.tone}`)}
          role="status"
          data-testid="key-message"
        >
          {message.text}
        </p>
      )}

      <ul className={c("key-notes")}>
        <li>
          If a key leaks, delete it on the{" "}
          <a href="https://openrouter.ai/keys" target="_blank" rel="noreferrer">
            Keys page
          </a>{" "}
          and make a new one.
        </li>
        <li>
          The key is encrypted in this browser with a key that can't be
          exported, and is only ever sent to openrouter.ai.
        </li>
        <li>Tools can't read it: they run on a separate, sandboxed origin.</li>
        <li>
          Anyone using this browser profile can still use it. Remove it on
          shared computers.
        </li>
      </ul>
    </>
  );

  if (inline) return <div className={c("key-panel")}>{content}</div>;
  return (
    <Modal
      className={c("modal")}
      aria-labelledby="key-title"
      onClose={() => onClose?.()}
    >
      <div className={c("modal-head")}>
        <h2 id="key-title">OpenRouter API key</h2>
        <IconButton
          label="Close"
          ghost
          className={c("close")}
          onClick={onClose}
        >
          ×
        </IconButton>
      </div>
      {content}
    </Modal>
  );
}
