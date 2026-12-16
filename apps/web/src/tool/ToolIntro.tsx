import type { Permission } from "@practice-lab/protocol";
import { Icon } from "../app/icons";
import { classes } from "../app/classes";
import styles from "./PermissionBadges.module.css";

const c = classes(styles);

/** What each capability does and what is shared, in one line each. */
export const PERMISSION_NOTES: Record<Permission, string> = {
  microphone:
    "Microphone: the app listens on this device and passes the tool only pitch, note timing and level, never audio. Nothing is recorded or uploaded, and your browser asks first.",
  midi: "MIDI: notes from a connected keyboard or controller go to the tool. They stay on this device, and your browser asks first.",
  youtube:
    "YouTube: nothing loads until you choose a video. Then the player connects to YouTube, which sees that request like any embedded video.",
  audio:
    "Your audio: you choose a recording on this device; the app plays it and the tool sees only where it's playing and a rough waveform, never the file.",
  video:
    "Online video: nothing loads until you choose to. Then the player connects to the video's site (YouTube, TikTok, Facebook or Instagram), which sees that request like any embedded video. Nothing is downloaded.",
  media:
    "Your audio and video: you open a file on this device; the app plays it and the tool sees only where it's playing and a rough waveform, never the file. Nothing is uploaded.",
  export:
    "Saving files: the tool can offer a file it made (a MIDI file, a recording of its sound, a chart or a log). The app asks you about each one, saves it to this device only if you choose Save, and nothing is uploaded.",
  record:
    "Recording takes: when you press record, the app records you and shows a red Recording sign with Stop. Takes stay on this device, listed under the tool, where you can play, rename, save or delete them; the tool never gets the sound and nothing is uploaded.",
};

/**
 * Above a tool, one folded line: how to practice, and what the tool uses and what is shared. The
 * badges by the title already say what it uses; the detail is a click away, so the exercise comes first.
 */
export function ToolIntro({
  permissions,
  instructions,
  firstStep,
}: {
  permissions: readonly Permission[];
  instructions?: string;
  firstStep?: string | undefined;
}) {
  if (permissions.length === 0 && !instructions) return null;
  return (
    <div className={c("tool-intro", firstStep && "tool-quick-start")}>
      <details className={c("how-to")} data-testid="how-to">
        <summary>
          <span>
            {instructions ? "How to practice" : "What this tool uses"}
          </span>
          {firstStep && <span className={c("first-step")}>{firstStep}</span>}
          <Icon name="more" size={18} />
        </summary>
        {instructions && <p>{instructions}</p>}
        {permissions.length > 0 && (
          <ul
            className={c("permission-notes small")}
            data-testid="permission-notes"
            aria-label="What this tool uses"
          >
            {permissions.map((permission) => (
              <li key={permission}>{PERMISSION_NOTES[permission]}</li>
            ))}
          </ul>
        )}
      </details>
    </div>
  );
}
