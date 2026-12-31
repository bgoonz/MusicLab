import { useRef, useState } from "react";
import { Link, useLocation } from "react-router";
import { FEEDBACK_FORM } from "../feedback/feedback-form";
import { useIsAdmin } from "../../admin/access";
import { useServices } from "../services";
import { classes } from "../interaction/classes";
import { useMenuKeys } from "../interaction/menu-keys";
import { Popover } from "../interaction/dialogs/Popover";
import { explainSignInError } from "./sign-in-error";
import { useSignOut } from "../interaction/action";
import styles from "./Account.module.css";
import { t } from "../../i18n";

const c = classes(styles);

/** Sign in / account menu at the bottom of the sidebar. Hidden when accounts aren't configured. */
export function AccountButton() {
  const { auth, user } = useServices();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const isAdmin = useIsAdmin();
  const location = useLocation();
  // A failed sign-out is said under the button; it used to do nothing (pass 3, E-7).
  const signingOut = useSignOut();
  const menu = useRef<HTMLDivElement>(null);
  const onMenuKey = useMenuKeys(menu, open);
  if (!auth.canSignIn) return null;

  if (user.isGuest) {
    return (
      <div className={c("account")}>
        <button
          type="button"
          data-testid="sign-in"
          onClick={() => {
            setError("");
            auth
              .signIn()
              .catch((e: unknown) => setError(explainSignInError(e) ?? ""));
          }}
        >
          {t("Sign in")}
        </button>
        {/* The one standing reminder: quiet, beside the button that fixes it. */}
        <p className={c("device-status")} data-testid="device-status">
          {t("Saved on this device")}
        </p>
        {error && (
          <p className={c("account-error pop-surface")} role="alert">
            {error}
          </p>
        )}
      </div>
    );
  }

  return (
    <Popover
      className={c("account")}
      open={open}
      onDismiss={() => setOpen(false)}
    >
      <button
        type="button"
        className={c("account-button")}
        aria-label={t("Account: {name}", { name: user.name })}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        data-testid="account"
      >
        {user.photoUrl ? (
          <img src={user.photoUrl} alt="" referrerPolicy="no-referrer" />
        ) : (
          <span className={c("account-initial")}>{[...user.name][0]}</span>
        )}
        <span className={c("account-name")}>{user.name}</span>
      </button>
      {open && (
        <div
          ref={menu}
          className={c("account-menu pop-surface")}
          role="menu"
          aria-label={t("Account: {name}", { name: user.name })}
          onKeyDown={onMenuKey}
        >
          <strong data-help-private>{user.name}</strong>
          {user.email && (
            <span className={c("muted small")} data-help-private>
              {user.email}
            </span>
          )}
          <span className={c("muted small")}>
            {t("Your tools are saved to your account.")}
          </span>
          <Link to="/settings" role="menuitem" onClick={() => setOpen(false)}>
            {t("Settings")}
          </Link>
          {FEEDBACK_FORM && (
            <Link
              to="/feedback"
              state={{ from: location.pathname }}
              role="menuitem"
              data-testid="account-feedback"
              onClick={() => setOpen(false)}
            >
              {t("Send feedback")}
            </Link>
          )}
          {isAdmin && (
            <Link
              to="/admin"
              role="menuitem"
              data-testid="admin-link"
              onClick={() => setOpen(false)}
            >
              {t("Admin")}
            </Link>
          )}
          <button
            type="button"
            role="menuitem"
            disabled={signingOut.busy}
            onClick={() => {
              setOpen(false);
              void signingOut.signOut();
            }}
          >
            {t("Sign out")}
          </button>
        </div>
      )}
      {signingOut.error && (
        <p className={c("account-error pop-surface")} role="alert">
          {signingOut.error}
        </p>
      )}
    </Popover>
  );
}
