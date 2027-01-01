import { useEffect, useState } from "react";
import { Popover } from "../interaction/dialogs/Popover";
import { Button, IconButton, MicButton } from "../../ui";
import { Link, useLocation } from "react-router";
import { useServices } from "../services";
import { useAiOff, useUserSettings } from "../settings/settings";
import { useHiddenPaths } from "../features";
import { afterStartup } from "../../services/after-startup";
import { useHelpOffered } from "../../help/offered";
import { openHelp } from "../../help/store";
import { t } from "../../i18n";
import { IS_NATIVE } from "../../platform";
import { Text } from "../text/RichText";

type TipFor = (typeof import("./tour"))["tipFor"];
/** Every page's tips are a lot of text, so they come once the page works: the "?" takes no room to appear in. */
let tips: TipFor | null = null;
const noTips: TipFor = () => null;

function useTips(): TipFor | null {
  const [found, setFound] = useState(() => tips);
  useEffect(() => {
    if (tips) return;
    let live = true;
    const cancel = afterStartup(() => {
      void import("./tour").then(
        ({ tipFor }) => {
          tips = tipFor;
          if (live) setFound(() => tipFor);
        },
        // Without them the "?" still has its question box.
        () => live && setFound(() => noTips),
      );
    });
    return () => {
      live = false;
      cancel();
    };
  }, []);
  return found;
}

/**
 * The tip for each page: what the page is for, how to use it, and the features it works with. It's a
 * small "?" in the page's top-right corner that takes no room: hovering shows the tip, clicking keeps
 * it open (on phones, tapping opens and closes it). "Hide on this page" and the Settings switch turn
 * tips off for the account; where page help is offered, the "?" then has only its question box.
 */
export function PageTip() {
  const { pathname } = useLocation();
  const { user } = useServices();
  const { settings, loaded, update } = useUserSettings();
  const hidden = useHiddenPaths();
  const aiOff = useAiOff();
  const tipFor = useTips();
  const found =
    tipFor?.(pathname, {
      aiOff,
      signedIn: !user.isGuest,
      hidden,
      app: IS_NATIVE,
    }) ?? null;
  const tip =
    found && settings.pageTips && !settings.hiddenTips.includes(found.id)
      ? found
      : null;
  const [pinned, setPinned] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [question, setQuestion] = useState("");
  const helpOffered = useHelpOffered();
  const open = pinned || hovered;

  // Closed whenever you arrive on a page.
  useEffect(() => {
    setPinned(false);
    setHovered(false);
  }, [found?.id, pathname]);

  // With no tip to show, the "?" stays for its question box: it is the only way into page help.
  if (!loaded || !tipFor || (!tip && !helpOffered)) return null;

  const hide = () =>
    tip && update({ hiddenTips: [...settings.hiddenTips, tip.id].slice(-60) });
  const toggle = () => {
    if (pinned) {
      setPinned(false);
      setHovered(false);
    } else setPinned(true);
  };

  return (
    // Closes on Escape or a click elsewhere, and a hovered one also when the mouse leaves.
    <Popover
      as="aside"
      open={open}
      onDismiss={() => {
        setPinned(false);
        setHovered(false);
      }}
      className={`page-tip${open ? " open" : ""}`}
      aria-label={tip ? t("Tip for this page") : t("Ask about this page")}
      data-testid="page-tip"
      data-tip={tip?.id}
      // Only a mouse hovers; a tap would otherwise open the tip and leave it stuck open.
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") setHovered(true);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") setHovered(false);
      }}
    >
      {/* No tooltip: hovering already opens the tip. */}
      <IconButton
        size="sm"
        className="page-tip-mark"
        label={
          tip
            ? t("About this page: {title}", { title: t(tip.title) })
            : t("Ask about this page")
        }
        title=""
        aria-expanded={open}
        aria-controls="page-tip-body"
        data-testid="page-tip-toggle"
        onClick={toggle}
      >
        ?
      </IconButton>
      {open && (
        <div className="page-tip-body" id="page-tip-body">
          {tip && (
            <>
              <strong className="page-tip-title">{t(tip.title)}</strong>
              <p>{t(tip.body)}</p>
            </>
          )}
          {tip && tip.steps.length > 0 && (
            <ol className="page-tip-steps">
              {tip.steps.map((step) => (
                <li key={step.text}>{t(step.text)}</li>
              ))}
            </ol>
          )}
          {tip && tip.pairs.length > 0 && (
            <div className="page-tip-pairs">
              <span className="muted small">{t("Works well with")}</span>
              <ul>
                {tip.pairs.map((pair) => (
                  <li key={pair.to + pair.label}>
                    <Link to={pair.to}>{t(pair.label)}</Link>{" "}
                    <span className="muted small">— {t(pair.why)}</span>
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
              <label className="sr-only" htmlFor="page-tip-question">
                {t("Ask about this page")}
              </label>
              <input
                id="page-tip-question"
                value={question}
                placeholder={t("Ask about this page…")}
                maxLength={2000}
                data-testid="page-tip-question"
                // Typing keeps the tip open even when the pointer moves away.
                onFocus={() => setPinned(true)}
                onChange={(event) => setQuestion(event.target.value)}
              />
              <MicButton
                value={question}
                onChange={(text) => {
                  setPinned(true);
                  setQuestion(text);
                }}
                label={t("Speak your question")}
              />
              <Button type="submit" data-testid="page-tip-ask-send">
                {t("Ask")}
              </Button>
            </form>
          )}
          {tip && (
            <>
              <p className="small page-tip-foot">
                <Link to="/guides" data-testid="page-tip-start">
                  {t("How everything fits together →")}
                </Link>
                <Button
                  variant="link"
                  data-testid="page-tip-hide"
                  onClick={hide}
                >
                  {t("Hide on this page")}
                </Button>
              </p>
              <p className="small muted">
                <Text>
                  {t("Turn tips off in [Settings](/settings#appearance).")}
                </Text>
              </p>
            </>
          )}
        </div>
      )}
    </Popover>
  );
}
