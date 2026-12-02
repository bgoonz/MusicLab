import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import { useServices } from "./services";
import { useUserSettings } from "./settings";
import { useHiddenPaths } from "./features";
import { tipFor } from "./tour";

/**
 * The tip at the top of each page: what the page is for, how to use it, and the features it works
 * with. It starts as a one-line bar (open it with "How to use this page").
 * "Hide on this page" and the Settings switch turn tips off for the account.
 */
export function PageTip() {
  const { pathname } = useLocation();
  const { user } = useServices();
  const { settings, loaded, update } = useUserSettings();
  const hidden = useHiddenPaths();
  const tip = tipFor(pathname, { aiOff: settings.aiOff, signedIn: !user.isGuest, hidden });
  const [open, setOpen] = useState(false);

  // Closed whenever you arrive on a page; open it from the bar.
  useEffect(() => setOpen(false), [tip?.id]);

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
