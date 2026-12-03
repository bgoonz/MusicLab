import { useEffect, useState } from "react";
import { classes } from "./classes";
import { useServices } from "./services";
import styles from "./KeySettings.module.css";

const c = classes(styles);

/**
 * Signed out, building starts here instead of the OpenRouter key guide: one sentence, one button.
 * Your own key stays one small link away. Escape, ✕ and a click outside close it, and nothing typed
 * on the page is lost (the prompt waits until building can start).
 */
export function SignInCard({ builds, onClose, onUseKey }: { builds: number; onClose: () => void; onUseKey: () => void }) {
  const { auth } = useServices();
  const [error, setError] = useState("");

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  function signIn() {
    setError("");
    auth.signIn().then(onClose, (e: unknown) => {
      const code = (e as { code?: string })?.code ?? "";
      if (code !== "auth/popup-closed-by-user" && code !== "auth/cancelled-popup-request") setError((e as Error)?.message ?? "Sign-in failed.");
    });
  }

  return (
    <div className={c("modal-backdrop")} role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className={c("modal sign-in-card")} role="dialog" aria-modal="true" aria-labelledby="sign-in-card-title" data-testid="sign-in-card">
        <div className={c("modal-head")}>
          <h2 id="sign-in-card-title">Build your first tool</h2>
          <button type="button" aria-label="Close" onClick={onClose}>×</button>
        </div>
        <p>
          Sign in to get {builds > 0 ? `${builds} free AI tool builds` : "free AI tool builds"}. Anything you've already saved on this device comes with you.
        </p>
        <button type="button" className={c("primary sign-in-card-button")} data-testid="sign-in-card-button" autoFocus onClick={signIn}>Sign in</button>
        {error && <p className={c("key-message bad")} role="alert">{error}</p>}
        <button type="button" className={c("link sign-in-card-key")} data-testid="sign-in-card-key" onClick={onUseKey}>Use my own OpenRouter key</button>
      </section>
    </div>
  );
}
