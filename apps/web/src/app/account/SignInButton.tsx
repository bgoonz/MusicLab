import { useState } from "react";
import { Button, Notice } from "../../ui";
import { useServices } from "../services";
import { explainSignInError } from "./sign-in-error";
import { t } from "../../i18n";

/**
 * A plain "Sign in" button for the app's pages while signed out (Settings → Account, the Library's
 * website card), so signing in isn't only a link inside a sentence or the button at the bottom of the
 * menu. It opens the app's Apple / Google sheet (SignInChooser.tsx); a failure shows beside it.
 */
export function SignInButton({ className }: { className?: string }) {
  const { auth, user } = useServices();
  const [error, setError] = useState("");
  if (!auth.canSignIn || !user.isGuest) return null;
  return (
    <>
      <Button
        variant="primary"
        className={className}
        data-testid="sign-in-button"
        onClick={() => {
          setError("");
          auth
            .signIn()
            .catch((e: unknown) => setError(explainSignInError(e) ?? ""));
        }}
      >
        {t("Sign in")}
      </Button>
      {error && (
        <Notice tone="bad" role="alert">
          {error}
        </Notice>
      )}
    </>
  );
}
