import type { Permission } from "@practice-lab/protocol";
import { classes } from "../app/classes";
import { Badge } from "../ui";
import styles from "./PermissionBadges.module.css";

const c = classes(styles);

const LABELS: Record<Permission, string> = {
  microphone: "Uses the microphone",
  midi: "Uses MIDI keyboards",
  youtube: "Offers YouTube videos",
  audio: "Plays your recordings",
  video: "Offers online videos",
  media: "Plays your audio and video",
  export: "Offers files to save",
  record: "Records takes",
};

const TITLES: Partial<Record<Permission, string>> = {
  youtube: "The player connects to YouTube when you choose to load it.",
  video:
    "The player connects to YouTube, TikTok, Facebook or Instagram when you choose to load it.",
  audio:
    "You open a file on this device; it plays in the app and is never uploaded.",
  media:
    "You open a file on this device; it plays in the app and is never uploaded.",
  export:
    "The app asks you before saving each file, and names the file and its kind.",
  record:
    "The app records and shows a red indicator while it does; takes stay on this device.",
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
            TITLES[permission] ??
            "The app listens for the tool and sends it only musical events, never audio."
          }
        >
          {LABELS[permission]}
        </Badge>
      ))}
    </span>
  );
}
