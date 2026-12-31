import type { Permission } from "@practice-lab/protocol";
import { Icon } from "../app/frame/icons";
import { classes } from "../app/interaction/classes";
import styles from "./PermissionBadges.module.css";
import { msg, t } from "../i18n";

const c = classes(styles);

/** What each capability does and what is shared, in one line each (English: show it with t()). */
export const PERMISSION_NOTES: Record<Permission, string> = {
  microphone: msg(
    "Microphone: the app listens on this device and passes the tool only pitch, note timing and level, never audio. Nothing is recorded or uploaded, and your browser asks first.",
  ),
  midi: msg(
    "MIDI: notes from a connected keyboard or controller go to the tool. They stay on this device, and your browser asks first.",
  ),
  youtube: msg(
    "YouTube: nothing loads until you choose a video. Then the player connects to YouTube, which sees that request like any embedded video.",
  ),
  audio: msg(
    "Your audio: you choose a recording on this device; the app plays it and the tool sees only where it's playing and a rough waveform, never the file.",
  ),
  video: msg(
    "Online video: nothing loads until you choose to. Then the player connects to the video's site (YouTube, TikTok, Facebook or Instagram), which sees that request like any embedded video. Nothing is downloaded.",
  ),
  media: msg(
    "Your audio and video: you open a file on this device; the app plays it and the tool sees only where it's playing and a rough waveform, never the file. It stays on this device unless you ask to separate a song's instruments, to write each one apart, or to write a piano more accurately: then the song is sent to Practice Lab's service for that.",
  ),
  export: msg(
    "Saving files: the tool can offer a file it made (a MIDI file, a recording of its sound, a chart or a log). It is saved to this device only when you press Save: in Practice Lab's own tools that press is enough, and for any other tool the app asks you first. Nothing is uploaded, unless you connected your own cloud storage in My files: then the file is saved there too.",
  ),
  record: msg(
    "Recording takes: when you press record, the app records you and shows a red Recording sign with Stop. Takes stay on this device, listed under the tool, where you can play, rename, save or delete them; the tool never gets the sound. Nothing is uploaded, unless you connected your own cloud storage in My files: then a take you save goes there too.",
  ),
};

/**
 * Under a tool, one folded line: what it is, how to practice, and what it uses and what is shared. The
 * badges by the title already say what it uses; the detail is a click away, so the exercise comes first.
 */
export function ToolIntro({
  permissions,
  description,
  instructions,
  firstStep,
}: {
  permissions: readonly Permission[];
  /** What the tool is, already in the musician's language. */
  description?: string;
  instructions?: string;
  firstStep?: string;
}) {
  if (permissions.length === 0 && !instructions) return null;
  return (
    <div
      className={c("tool-intro", firstStep && "tool-quick-start")}
      data-tool-intro=""
    >
      <details className={c("how-to")} data-testid="how-to">
        <summary>
          <span>
            {instructions ? t("How to practice") : t("What this tool uses")}
          </span>
          {firstStep && <span className={c("first-step")}>{firstStep}</span>}
          <Icon name="more" size={18} />
        </summary>
        {description && <p>{description}</p>}
        {instructions && <p>{t(instructions)}</p>}
        {permissions.length > 0 && (
          <ul
            className={c("permission-notes small")}
            data-testid="permission-notes"
            aria-label={t("What this tool uses")}
          >
            {permissions.map((permission) => (
              <li key={permission}>{t(PERMISSION_NOTES[permission])}</li>
            ))}
          </ul>
        )}
      </details>
    </div>
  );
}
