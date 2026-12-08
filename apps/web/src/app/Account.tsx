import { useState } from "react";
import { Link, useLocation } from "react-router";
import { FEEDBACK_FORM } from "./ContactForm";
import { useIsAdmin } from "../admin/access";
import { useServices } from "./services";
import { classes } from "./classes";
import { Popover } from "./Popover";
import { explainSignInError } from "./sign-in-error";
import styles from "./Account.module.css";

const c = classes(styles);

/** Sign in / account menu at the bottom of the sidebar. Hidden when accounts aren't configured. */
export function AccountButton() {
  const { auth, user } = useServices();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const isAdmin = useIsAdmin();
  const location = useLocation();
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
          Sign in
        </button>
        {/* The one standing reminder: quiet, beside the button that fixes it. */}
        <p className={c("device-status")} data-testid="device-status">
          Saved on this device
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
        aria-label={`Account: ${user.name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        data-testid="account"
      >
        {user.photoUrl ? (
          <img src={user.photoUrl} alt="" referrerPolicy="no-referrer" />
        ) : (
          <span className={c("account-initial")}>{user.name[0]}</span>
        )}
        <span className={c("account-name")}>{user.name}</span>
      </button>
      {open && (
        <div className={c("account-menu pop-surface")} role="menu">
          <strong data-help-private>{user.name}</strong>
          {user.email && (
            <span className={c("muted small")} data-help-private>
              {user.email}
            </span>
          )}
          <span className={c("muted small")}>
            Your tools are saved to your account.
          </span>
          <Link to="/settings" role="menuitem" onClick={() => setOpen(false)}>
            Settings
          </Link>
          {FEEDBACK_FORM && (
            <Link
              to="/feedback"
              state={{ from: location.pathname }}
              role="menuitem"
              data-testid="account-feedback"
              onClick={() => setOpen(false)}
            >
              Send feedback
            </Link>
          )}
          {isAdmin && (
            <Link
              to="/admin"
              role="menuitem"
              data-testid="admin-link"
              onClick={() => setOpen(false)}
            >
              Admin
            </Link>
          )}
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              void auth.signOut();
            }}
          >
            Sign out
          </button>
        </div>
      )}
    </Popover>
  );
}
