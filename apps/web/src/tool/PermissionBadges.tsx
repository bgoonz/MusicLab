import { msg, t } from "../i18n";
import type { Permission } from "@practice-lab/protocol";
import { classes } from "../app/interaction/classes";
import { Badge } from "../ui";
import styles from "./PermissionBadges.module.css";

const c = classes(styles);

const LABELS: Record<Permission, string> = {
  microphone: msg("Uses the microphone"),
  midi: msg("Uses MIDI keyboards"),
  youtube: msg("Offers YouTube videos"),
  audio: msg("Plays your recordings"),
  video: msg("Offers online videos"),
  media: msg("Plays your audio and video"),
  export: msg("Offers files to save"),
  record: msg("Records takes"),
};

const TITLES: Partial<Record<Permission, string>> = {
  youtube: msg("The player connects to YouTube when you choose to load it."),
  video: msg(
    "The player connects to YouTube, TikTok, Facebook or Instagram when you choose to load it.",
  ),
  audio: msg(
    "You open a file on this device; it plays in the app and is never uploaded.",
  ),
  media: msg(
    "You open a file on this device; it plays in the app. It stays on this device unless you ask to separate a song's instruments, to write each one apart, or to write a piano more accurately: then the song is sent to Practice Lab's service for that.",
  ),
  export: msg(
    "A file is saved only when you press Save. For a tool that isn't Practice Lab's own, the app asks first and names the file and its kind.",
  ),
  record: msg(
    "The app records and shows a red indicator while it does; takes stay on this device.",
  ),
};

/** Shows the capabilities a tool can request from the app. */
export function PermissionBadges({
  permissions,
}: {
  permissions: readonly Permission[];
}) {
  if (permissions.length === 0) return null;
  return (
    <span className={c("permission-badges")} data-testid="permissions">
      {permissions.map((permission) => (
        <Badge
          key={permission}
          title={
            TITLES[permission]
              ? t(TITLES[permission])
              : t(
                  "The app listens for the tool and sends it only musical events, never audio.",
                )
          }
        >
          {t(LABELS[permission])}
        </Badge>
      ))}
    </span>
  );
}
