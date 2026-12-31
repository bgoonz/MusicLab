import { useState } from "react";
import { useServices } from "../services";
import { useSignIn } from "../interaction/action";
import { Button, Notice } from "../../ui";
import { t } from "../../i18n";

const SHOWN = "practice-lab:sign-in-nudge";

/** Whether this device has had it. With storage blocked it can't be known, so it shows. */
function alreadyShown() {
  try {
    return localStorage.getItem(SHOWN) === "1";
  } catch {
    return false;
  }
}

/**
 * The one sign-in prompt, at a moment of value (the first saved tool, the first finished routine).
 * Shown once per device: dismissing it or signing in retires it. The rest of the time the sidebar's
 * quiet "Saved on this device" line under Sign in is the only reminder.
 */
export function SignInNudge() {
  const { auth, user } = useServices();
  const [done, setDone] = useState(alreadyShown);
  const { signIn, error: signInError } = useSignIn();
  if (done || !user.isGuest || !auth.canSignIn) return null;
  const retire = () => {
    setDone(true);
    try {
      localStorage.setItem(SHOWN, "1");
    } catch {
      // Storage full or blocked: it goes for now.
    }
  };
  return (
    <Notice
      className="sign-in-nudge"
      data-testid="sign-in-nudge"
      action={
        <span className="row">
          <Button
            variant="primary"
            onClick={() => {
              // Retired once signed in; a failure is said here and the nudge stays (pass 3, E-6).
              void signIn().then((done) => done && retire());
            }}
          >
            {t("Sign in")}
          </Button>
          <Button variant="link" onClick={retire}>
            {t("Not now")}
          </Button>
        </span>
      }
    >
      {t("Keep this on all your devices:")}
      {signInError && (
        <span className="error" role="alert">
          {" "}
          {signInError}
        </span>
      )}
    </Notice>
  );
}
