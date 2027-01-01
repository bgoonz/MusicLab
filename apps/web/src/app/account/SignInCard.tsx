import { useState } from "react";
import { classes } from "../interaction/classes";
import { Modal } from "../interaction/dialogs/Modal";
import { Button, IconButton } from "../../ui";
import { useServices } from "../services";
import { uncheckedBrowser } from "../ai/build-pool";
import { explainSignInError } from "./sign-in-error";
import styles from "../ai/KeySettings.module.css";
import { t, tn } from "../../i18n";

const c = classes(styles);

/**
 * Signed out, building starts here instead of the OpenRouter key guide: one sentence, one button.
 * Your own key stays one small link away. Escape, ✕ and a click outside close it, and nothing typed
 * on the page is lost (the prompt waits until building can start).
 */
export function SignInCard({
  builds,
  pool,
  unchecked = false,
  onClose,
  onUseKey,
}: {
  builds: number;
  /** Some builds are free without an account (the monthly pool), so the card doesn't say that none are. */
  pool: boolean;
  /** Google's check turned this browser away, so the free build they pressed for can't start: said first. */
  unchecked?: boolean;
  onClose: () => void;
  onUseKey: () => void;
}) {
  const { auth } = useServices();
  const [error, setError] = useState("");

  function signIn() {
    setError("");
    auth
      .signIn()
      .then(onClose, (e: unknown) => setError(explainSignInError(e) ?? ""));
  }

  return (
    <Modal
      className={c("modal sign-in-card")}
      aria-labelledby="sign-in-card-title"
      data-testid="sign-in-card"
      onClose={onClose}
    >
      <div className={c("modal-head")}>
        <h2 id="sign-in-card-title">{t("Build your first tool")}</h2>
        <IconButton
          label={t("Close")}
          ghost
          className={c("close")}
          onClick={onClose}
        >
          ×
        </IconButton>
      </div>
      {unchecked && <p>{uncheckedBrowser()}</p>}
      <p>
        {pool
          ? tn(
              builds,
              "Sign in to get {count} free AI tool build of your own. What you've already saved on this device comes with you once you press Move to my account on the home page. Or build without signing in, using your own OpenRouter key.",
              "Sign in to get {count} free AI tool builds of your own. What you've already saved on this device comes with you once you press Move to my account on the home page. Or build without signing in, using your own OpenRouter key.",
            )
          : builds > 0
            ? tn(
                builds,
                "Free AI needs an account. Sign in to get {count} free AI tool build. What you've already saved on this device comes with you once you press Move to my account on the home page. Or build without signing in, using your own OpenRouter key.",
                "Free AI needs an account. Sign in to get {count} free AI tool builds. What you've already saved on this device comes with you once you press Move to my account on the home page. Or build without signing in, using your own OpenRouter key.",
              )
            : t(
                "Free AI needs an account. Sign in to get free AI tool builds. What you've already saved on this device comes with you once you press Move to my account on the home page. Or build without signing in, using your own OpenRouter key.",
              )}
      </p>
      <Button
        variant="primary"
        size="lg"
        block
        data-testid="sign-in-card-button"
        autoFocus
        onClick={signIn}
      >
        {t("Sign in")}
      </Button>
      {error && (
        <p className={c("key-message bad")} role="alert">
          {error}
        </p>
      )}
      <Button
        variant="link"
        size="sm"
        className={c("sign-in-card-key")}
        data-testid="sign-in-card-key"
        onClick={onUseKey}
      >
        {t("Use my own OpenRouter key")}
      </Button>
    </Modal>
  );
}
