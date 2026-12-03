import { classes } from "./classes";
import { useUserSettings } from "./settings";
import styles from "./AiOffRibbon.module.css";

const c = classes(styles);

/**
 * A small diagonal ribbon in the bottom-right corner: "I hate AI" with an on/off switch. It flips
 * the same No AI setting as Settings › AI (aiOff), which hides every AI feature.
 */
export function AiOffRibbon() {
  const { settings, update } = useUserSettings();
  const off = settings.aiOff;
  const label = off ? "AI is off. Turn AI features back on" : "I hate AI: turn off every AI feature";
  return (
    <div className={c("corner")} data-ai-ribbon>
      <button
        type="button"
        role="switch"
        aria-checked={off}
        aria-label={label}
        title={label}
        className={c("ribbon")}
        data-testid="ai-off-ribbon"
        onClick={() => update({ aiOff: !off })}
      >
        <span>{off ? "AI is off" : "I hate AI"}</span>
        <span className={c(off ? "switch on" : "switch")} aria-hidden="true"><span className={c("knob")} /></span>
      </button>
    </div>
  );
}
