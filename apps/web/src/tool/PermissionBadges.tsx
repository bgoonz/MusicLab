import type { Permission } from "@practice-lab/protocol";
import { classes } from "../app/classes";
import styles from "./PermissionBadges.module.css";

const c = classes(styles);

const LABELS: Record<Permission, string> = {
  microphone: "Uses the microphone",
  midi: "Uses MIDI keyboards",
  youtube: "Offers YouTube videos",
  audio: "Plays your recordings",
};

/** Shows the capabilities a tool can request from the app. */
export function PermissionBadges({ permissions }: { permissions: readonly Permission[] }) {
  if (permissions.length === 0) return null;
  return (
    <span className={c("permission-badges")} data-testid="permissions">
      {permissions.map((permission) => (
        <span key={permission} className={c("permission-badge")} title={permission === "youtube"
          ? "The player connects to YouTube when you choose to load it."
          : "The app listens for the tool and sends it only musical events, never audio."}>
          {LABELS[permission]}
        </span>
      ))}
    </span>
  );
}
