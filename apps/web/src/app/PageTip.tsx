import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router";
import { useServices } from "./services";
import { useAiOff, useUserSettings } from "./settings";
import { useHiddenPaths } from "./features";
import { tipFor } from "./tour";
import { useHelpOffered } from "../help/offered";
import { openHelp } from "../help/store";

/**
 * The tip for each page: what the page is for, how to use it, and the features it works with. It's a
 * small "?" in the page's top-right corner that takes no room: hovering shows the tip, clicking keeps
 * it open (on phones, tapping opens and closes it). "Hide on this page" and the Settings switch turn
 * tips off for the account.
 */
export function PageTip() {
  const { pathname } = useLocation();
  const { user } = useServices();
  const { settings, loaded, update } = useUserSettings();
  const hidden = useHiddenPaths();
  const aiOff = useAiOff();
  const tip = tipFor(pathname, { aiOff, signedIn: !user.isGuest, hidden });
  const [pinned, setPinned] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [question, setQuestion] = useState("");
  const helpOffered = useHelpOffered();
  const ref = useRef<HTMLElement>(null);
  const open = pinned || hovered;

  // Closed whenever you arrive on a page.
  useEffect(() => { setPinned(false); setHovered(false); }, [tip?.id]);

  // A pinned tip closes on Escape or a click elsewhere.
  useEffect(() => {
    if (!pinned) return;
    const close = () => { setPinned(false); setHovered(false); };
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") close(); };
    const onDown = (event: PointerEvent) => { if (!ref.current?.contains(event.target as Node)) close(); };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [pinned]);

  if (!loaded || !tip || !settings.pageTips || settings.hiddenTips.includes(tip.id)) return null;

  const hide = () => update({ hiddenTips: [...settings.hiddenTips, tip.id].slice(-60) });
  const toggle = () => {
    if (pinned) { setPinned(false); setHovered(false); } else setPinned(true);
  };

  return (
    <aside
      ref={ref}
      className={`page-tip${open ? " open" : ""}`}
      aria-label="Tip for this page"
      data-testid="page-tip"
      data-tip={tip.id}
      // Only a mouse hovers; a tap would otherwise open the tip and leave it stuck open.
      onPointerEnter={(event) => { if (event.pointerType === "mouse") setHovered(true); }}
      onPointerLeave={(event) => { if (event.pointerType === "mouse") setHovered(false); }}
    >
      <button
        type="button"
        className="page-tip-mark"
        aria-label={`About this page: ${tip.title}`}
        aria-expanded={open}
        aria-controls="page-tip-body"
        data-testid="page-tip-toggle"
        onClick={toggle}
      >
        ?
      </button>
      {open && (
        <div className="page-tip-body" id="page-tip-body">
          <strong className="page-tip-title">{tip.title}</strong>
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
          {helpOffered && (
            <form
              className="page-tip-ask"
              data-testid="page-tip-ask"
              onSubmit={(event) => {
                event.preventDefault();
                openHelp(question);
                setQuestion("");
                setPinned(false);
                setHovered(false);
              }}
            >
              <label className="sr-only" htmlFor="page-tip-question">Ask about this page</label>
              <input
                id="page-tip-question"
                value={question}
                placeholder="Ask about this page…"
                maxLength={2000}
                data-testid="page-tip-question"
                // Typing keeps the tip open even when the pointer moves away.
                onFocus={() => setPinned(true)}
                onChange={(event) => setQuestion(event.target.value)}
              />
              <button type="submit" data-testid="page-tip-ask-send">Ask</button>
            </form>
          )}
          <p className="small page-tip-foot">
            <Link to="/guides" data-testid="page-tip-start">How everything fits together →</Link>
            <button type="button" className="link" data-testid="page-tip-hide" onClick={hide}>Hide on this page</button>
          </p>
          <p className="small muted">Turn tips off in <Link to="/settings#appearance">Settings</Link>.</p>
        </div>
      )}
    </aside>
  );
}
