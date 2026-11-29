import { checkApiKey } from "@practice-lab/generator";
import type { ServerStatus } from "@practice-lab/protocol";
import { useState } from "react";
import { maskKey } from "../services/secrets";

interface KeySettingsProps {
  savedKey: string | null;
  server: ServerStatus | null;
  onSave: (key: string) => Promise<void>;
  onRemove: () => Promise<void>;
  onClose: () => void;
}

/** Bring-your-own-key: enter, test and remove an OpenRouter API key kept in this browser. */
export function KeySettings({ savedKey, server, onSave, onRemove, onClose }: KeySettingsProps) {
  const [draft, setDraft] = useState("");
  const [message, setMessage] = useState<{ tone: "good" | "bad" | "info"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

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
    if (!(await test(key))) return;
    await onSave(key);
    setDraft("");
    setMessage({ tone: "good", text: "Saved. Tools are now generated with your key." });
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="key-title">
        <div className="modal-head">
          <h2 id="key-title">OpenRouter API key</h2>
          <button type="button" aria-label="Close" onClick={onClose}>×</button>
        </div>

        {savedKey ? (
          <div className="key-saved">
            <span>Using your key <code>{maskKey(savedKey)}</code></span>
            <div className="row">
              <button type="button" disabled={busy} onClick={() => void test(savedKey)}>Test</button>
              <button type="button" disabled={busy} onClick={() => { void onRemove(); setMessage({ tone: "info", text: "Key removed from this browser." }); }}>Remove</button>
            </div>
          </div>
        ) : (
          <p className="muted">
            {server?.configured
              ? "This server has its own key, so you can generate without one. Add yours to use your own OpenRouter account."
              : "Add a key to generate tools. You pay OpenRouter directly for what you use."}
          </p>
        )}

        <form
          className="key-form"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <label htmlFor="key-input">{savedKey ? "Replace with a new key" : "Your key"}</label>
          <div className="row">
            <input
              id="key-input"
              type="password"
              autoComplete="off"
              spellCheck={false}
              placeholder="sk-or-v1-…"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
            />
            <button type="submit" className="primary" disabled={busy || !draft.trim()}>Save</button>
          </div>
        </form>

        {message && <p className={`key-message ${message.tone}`} role="status">{message.text}</p>}

        <ul className="key-notes">
          <li>Get a key at <a href="https://openrouter.ai/keys" target="_blank" rel="noreferrer">openrouter.ai/keys</a>. Setting a spending limit on it is a good idea.</li>
          <li>The key is encrypted in this browser with a key that can't be exported, and is only ever sent to openrouter.ai.</li>
          <li>Tools can't read it: they run on a separate, sandboxed origin.</li>
          <li>Anyone using this browser profile can still use it. Remove it on shared computers.</li>
        </ul>
      </section>
    </div>
  );
}
