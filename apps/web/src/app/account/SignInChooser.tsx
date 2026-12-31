import { useEffect, useRef, useState } from "react";
import { classes } from "../interaction/classes";
import { Modal } from "../interaction/dialogs/Modal";
import { Button, IconButton } from "../../ui";
import { useServices } from "../services";
import {
  setSignInChooser,
  type SignInMethod,
} from "../../services/sign-in/sign-in-method";
import styles from "./SignInChooser.module.css";
import { SIGN_IN_OFFLINE, useOnline } from "../banners/offline";
import { t } from "../../i18n";

const c = classes(styles);

/**
 * The app's sign-in choice: Sign in with Apple or Google, as Apple requires of an app with Google
 * sign-in (guideline 4.8). Mounted once in the app's build (App.tsx); every Sign in button opens it
 * through auth.signIn() (sign-in-method.ts). Apple comes first, in Apple's black button style.
 *
 * It also opens by itself the first time someone opens the app signed out (Bryan, 9 December 2026),
 * once per install: "Not now" leaves them a guest, and the Sign in buttons on Library, in Settings and
 * in the menu are there afterwards. Guest mode stays (docs/plans/phone-apps/capacitor-app.md, App Review 5.1.1).
 */
export function SignInChooser() {
  const { auth } = useServices();
  const [open, setOpen] = useState(false);
  const answer = useRef<((method: SignInMethod | null) => void) | null>(null);
  const online = useOnline();

  useEffect(() => {
    setSignInChooser(
      () =>
        new Promise<SignInMethod | null>((resolve) => {
          // A second Sign in while the choice is up closes the first one.
          answer.current?.(null);
          answer.current = resolve;
          setOpen(true);
        }),
    );
    return () => {
      setSignInChooser(null);
      answer.current?.(null);
      answer.current = null;
    };
  }, []);

  // The first launch signed out: offer sign-in once. Waits until a restored sign-in is known.
  useEffect(() => {
    // Offline at the first launch: offer it at a later launch instead, when it can work.
    if (!auth.canSignIn || !shouldOfferOnLaunch() || !navigator.onLine) return;
    let cancelled = false;
    void auth.ready.then(() => {
      if (cancelled || !auth.currentUser().isGuest || !shouldOfferOnLaunch())
        return;
      rememberOffered();
      auth.signIn().catch(() => {
        /* closed or "Not now": stay a guest; a failure can be retried from any Sign in button */
      });
    });
    return () => {
      cancelled = true;
    };
  }, [auth]);

  function choose(method: SignInMethod | null) {
    const resolve = answer.current;
    answer.current = null;
    setOpen(false);
    resolve?.(method);
  }

  if (!open) return null;
  return (
    <Modal
      className={c("sign-in-chooser")}
      aria-labelledby="sign-in-chooser-title"
      data-testid="sign-in-chooser"
      onClose={() => choose(null)}
    >
      <div className={c("chooser-head")}>
        <h2 id="sign-in-chooser-title">{t("Sign in")}</h2>
        <IconButton
          label={t("Close")}
          ghost
          className={c("chooser-close")}
          onClick={() => choose(null)}
        >
          ×
        </IconButton>
      </div>
      {!online && (
        <p className={c("chooser-note")} data-testid="sign-in-offline">
          {t(SIGN_IN_OFFLINE)}
        </p>
      )}
      <p className={c("chooser-note")}>
        {t(
          "Your tools, lessons and routines follow you to your other devices. Already use Practice Lab on the website? Sign in the same way you did there.",
        )}
      </p>
      <button
        type="button"
        className={c("provider apple")}
        data-testid="sign-in-apple"
        autoFocus
        onClick={() => choose("apple")}
      >
        <svg
          className={c("provider-logo")}
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            fill="currentColor"
            d="M12.15 6.9c-.95 0-2.42-1.08-3.96-1.04-2.04.03-3.91 1.18-4.96 3.01-2.12 3.68-.55 9.1 1.52 12.09 1.01 1.45 2.2 3.09 3.79 3.04 1.52-.07 2.09-.99 3.94-.99 1.83 0 2.35.99 3.96.95 1.64-.03 2.68-1.48 3.68-2.95 1.16-1.69 1.64-3.33 1.66-3.42-.04-.01-3.18-1.22-3.22-4.86-.03-3.04 2.48-4.49 2.6-4.56-1.43-2.09-3.62-2.32-4.39-2.38-2-.16-3.68 1.09-4.62 1.09zm3.38-3.07c.84-1.01 1.4-2.43 1.25-3.83-1.21.05-2.66.8-3.53 1.82-.78.9-1.45 2.34-1.27 3.71 1.34.1 2.71-.69 3.55-1.7"
          />
        </svg>
        {t("Sign in with Apple")}
      </button>
      <button
        type="button"
        className={c("provider google")}
        data-testid="sign-in-google"
        onClick={() => choose("google")}
      >
        <svg
          className={c("provider-logo")}
          viewBox="0 0 48 48"
          aria-hidden="true"
        >
          <path
            fill="#FFC107"
            d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z"
          />
          <path
            fill="#FF3D00"
            d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
          />
          <path
            fill="#4CAF50"
            d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2c-2 1.5-4.5 2.4-7.2 2.4-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"
          />
          <path
            fill="#1976D2"
            d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"
          />
        </svg>
        {t("Sign in with Google")}
      </button>
      <Button
        variant="ghost"
        className={c("not-now")}
        data-testid="sign-in-not-now"
        onClick={() => choose(null)}
      >
        {t("Not now")}
      </Button>
    </Modal>
  );
}

/** Set once the app has offered sign-in at launch; it lives as long as the install. */
const OFFERED_KEY = "practice-lab:sign-in-offered";

function shouldOfferOnLaunch(): boolean {
  try {
    return localStorage.getItem(OFFERED_KEY) === null;
  } catch {
    return false; // no storage: don't risk asking on every launch
  }
}

function rememberOffered() {
  try {
    localStorage.setItem(OFFERED_KEY, new Date().toISOString());
  } catch {
    /* see shouldOfferOnLaunch */
  }
}
