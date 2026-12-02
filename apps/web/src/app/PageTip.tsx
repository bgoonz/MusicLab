import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import { useServices } from "./services";
import { useUserSettings } from "./settings";
import { useHiddenPaths } from "./features";
import { tipFor } from "./tour";

const SEEN = "practice-lab:tips-seen";

function seenTips(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(SEEN) ?? "[]") as string[]);
  } catch {
    return new Set();
  }
}

function markSeen(id: string) {
  try {
    const seen = seenTips();
    if (seen.has(id)) return;
    seen.add(id);
    localStorage.setItem(SEEN, JSON.stringify([...seen]));
  } catch {
    // Storage can be unavailable (private mode); the tip just opens again next time.
  }
}

/**
 * The tip at the top of each page: what the page is for, how to use it, and the features it works
 * with. It opens the first time a page is visited on this device and is a one-line bar after that.
 * "Hide on this page" and the Settings switch turn tips off for the account.
 */
export function PageTip() {
  const { pathname } = useLocation();
  const { user } = useServices();
  const { settings, loaded, update } = useUserSettings();
  const hidden = useHiddenPaths();
  const tip = tipFor(pathname, { aiOff: settings.aiOff, signedIn: !user.isGuest, hidden });
  const [open, setOpen] = useState(false);

  // Open on the first visit to this kind of page (not on the ones that fill the screen).
  useEffect(() => {
    if (!tip) return;
    // Automated browsers (the end-to-end tests) start closed, so the tips' links don't double up
    // with the page's own; tests/e2e/guidance.spec.ts opens them on purpose.
    const automated = typeof navigator !== "undefined" && navigator.webdriver;
    setOpen(!tip.collapsed && !automated && !seenTips().has(tip.id));
    markSeen(tip.id);
  }, [tip?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!loaded || !tip || !settings.pageTips || settings.hiddenTips.includes(tip.id)) return null;

  const hide = () => update({ hiddenTips: [...settings.hiddenTips, tip.id].slice(-60) });

  return (
    <aside className={`page-tip${open ? " open" : ""}`} aria-label="Tip for this page" data-testid="page-tip" data-tip={tip.id}>
      <div className="page-tip-bar">
        <span className="page-tip-mark" aria-hidden="true">?</span>
        <button type="button" className="link page-tip-title" aria-expanded={open} data-testid="page-tip-toggle" onClick={() => setOpen(!open)}>
          {tip.title}
        </button>
        <span className="page-tip-actions">
          <button type="button" className="link" onClick={() => setOpen(!open)}>{open ? "Less" : "How to use this page"}</button>
          <button type="button" className="link" data-testid="page-tip-hide" onClick={hide}>Hide on this page</button>
        </span>
      </div>
      {open && (
        <div className="page-tip-body">
          <p>{tip.body}</p>
          {tip.steps.length > 0 && (
            <ol className="page-tip-steps">
              {tip.steps.map((step) => <li key={step.text}>{step.text}</li>)}
            </ol>
          )}
          {tip.pairs.length > 0 && (
            <div className="page-tip-pairs">
              <span className="muted small">Works well with</span>
              <ul>
                {tip.pairs.map((pair) => (
                  <li key={pair.to + pair.label}>
                    <Link to={pair.to}>{pair.label}</Link> <span className="muted small">— {pair.why}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="small">
            <Link to="/guides" data-testid="page-tip-start">How everything fits together →</Link>
            <span className="muted"> · Turn tips off in <Link to="/settings#appearance">Settings</Link>.</span>
          </p>
        </div>
      )}
    </aside>
  );
}
