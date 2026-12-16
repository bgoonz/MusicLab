import { useState } from "react";
import { useServices } from "./services";
import { Button, Notice } from "../ui";
import { t } from "../i18n";

const SHOWN = "practice-lab:sign-in-nudge";

/**
 * The one sign-in prompt, at a moment of value (the first saved tool, the first finished routine).
 * Shown once per device: dismissing it or signing in retires it. The rest of the time the sidebar's
 * quiet "Saved on this device" line under Sign in is the only reminder.
 */
export function SignInNudge() {
  const { auth, user } = useServices();
  const [done, setDone] = useState(() => localStorage.getItem(SHOWN) === "1");
  if (done || !user.isGuest || !auth.canSignIn) return null;
  const retire = () => {
    localStorage.setItem(SHOWN, "1");
    setDone(true);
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
              retire();
              void auth.signIn().catch(() => {});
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
    </Notice>
  );
}
