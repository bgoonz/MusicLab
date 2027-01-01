import { OpenRouterError, checkApiKey } from "@practice-lab/generator";
import type {
  FreeOffer,
  FreeStatus,
  ServerStatus,
} from "@practice-lab/protocol";
import { useEffect, useId, useState } from "react";
import type { Payer } from "./ai-payer";
import { maskKey } from "../../services/ai/secrets";
import { FreeAiNote } from "./free-ai";
import { classes } from "../interaction/classes";
import { explainActionError, explainError } from "../load-state";
import { Modal } from "../interaction/dialogs/Modal";
import { Button, IconButton } from "../../ui";
import styles from "./KeySettings.module.css";
import { t } from "../../i18n";
import { Text } from "../text/RichText";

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
  /** Who the musician chose to pay for AI: adding a key doesn't change that. */
  payer: Payer | null;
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
  payer,
  onRemove,
  onClose,
  inline,
}: KeySettingsProps) {
  // Settings can show the form twice: in the page, and in the dialog over it.
  const inputId = useId();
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
    setMessage({ tone: "info", text: t("Checking with OpenRouter…") });
    try {
      setMessage({ tone: "good", text: await checkApiKey(key) });
      return true;
    } catch (error) {
      setMessage({
        tone: "bad",
        text:
          error instanceof OpenRouterError
            ? error.message
            : explainError(error),
      });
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
        text: t(
          "That doesn't look like an OpenRouter key. OpenRouter keys start with sk-or-v1-.",
        ),
      });
      return;
    }
    if (!(await test(key))) return;
    try {
      await onSave(key);
    } catch (error) {
      setMessage({
        tone: "bad",
        text: explainActionError(t("Couldn't save the key."), error),
      });
      return;
    }
    setDraft("");
    setMessage({
      tone: "good",
      text:
        payer === "credits"
          ? t(
              "Saved. AI requests still use your paid credits. To use your key, choose it in Options.",
            )
          : payer === "free"
            ? t(
                "Saved. Your free AI is used first, then your key. To use only your key, choose it in Options.",
              )
            : t("Saved. Tools are now generated with your key."),
    });
  }

  async function remove() {
    try {
      await onRemove();
      setMessage({ tone: "info", text: t("Key removed from this browser.") });
    } catch (error) {
      setMessage({
        tone: "bad",
        text: explainActionError(t("Couldn't remove the key."), error),
      });
    }
  }

  const content = (
    <>
      {savedKey ? (
        <div className={c("key-saved")}>
          <span>
            {t("Using your key")}{" "}
            <code data-help-private>{maskKey(savedKey)}</code>
          </span>
          <div className={c("row")}>
            <Button disabled={busy} onClick={() => void test(savedKey)}>
              {t("Test")}
            </Button>
            <Button disabled={busy} onClick={() => void remove()}>
              {t("Remove")}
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
            ? t(
                "This server has its own key, so you can generate without one. Add yours to use your own OpenRouter account.",
              )
            : t(
                "Add a key to generate tools. You pay OpenRouter directly for what you use.",
              )}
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
        <summary>{t("How to get a key")}</summary>
        <p className={c("muted small")}>
          {t(
            "Practice Lab uses OpenRouter, a service that gives one account access to many AI models. You pay OpenRouter for what you use, and you decide the limit.",
          )}
        </p>
        <ol>
          <li>
            <Text>
              {t(
                "**Create an account** at [openrouter.ai](https://openrouter.ai) with *Sign up*.",
              )}
            </Text>
          </li>
          <li>
            <Text>
              {t(
                "**Add credits** on the [Credits page](https://openrouter.ai/settings/credits). A few dollars is plenty to start. OpenRouter adds a small fee to each purchase.",
              )}
            </Text>
          </li>
          <li>
            <Text>
              {t(
                '**Create a key** on the [Keys page](https://openrouter.ai/keys). Name it "Practice Lab" and set a **credit limit** (for example $5), so the key can never spend more than that.',
              )}
            </Text>
          </li>
          <li>
            <Text>
              {t(
                "**Copy the key** (it starts with `sk-or-v1-`), paste it below and press *Save*. Practice Lab checks it with OpenRouter before saving.",
              )}
            </Text>
          </li>
        </ol>
        <p className={c("muted small")}>
          {t(
            "Each build shows what it cost under the prompt box. Auto, the default, picks a model for each request; cheaper models in the model picker cost less per build.",
          )}
        </p>
      </details>

      <form
        className={c("key-form")}
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <label className="field-label" htmlFor={inputId}>
          {savedKey ? t("Replace with a new key") : t("Your key")}
        </label>
        <div className={c("row")}>
          <input
            id={inputId}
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
            {t("Save")}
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
          <Text>
            {t(
              "If a key leaks, delete it on the [Keys page](https://openrouter.ai/keys) and make a new one.",
            )}
          </Text>
        </li>
        <li>
          {t(
            "The key is encrypted in this browser with a key that can't be exported, and is only ever sent to openrouter.ai.",
          )}
        </li>
        <li>
          {t("Tools can't read it: they run on a separate, sandboxed origin.")}
        </li>
        <li>
          {t(
            "Anyone using this browser profile can still use it. Remove it on shared computers.",
          )}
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
        <h2 id="key-title">{t("OpenRouter API key")}</h2>
        <IconButton
          label={t("Close")}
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
