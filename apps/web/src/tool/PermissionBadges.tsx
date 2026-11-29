import type { Permission } from "@practice-lab/protocol";

const LABELS: Record<Permission, string> = {
  microphone: "Uses the microphone",
  midi: "Uses MIDI keyboards",
};

/** Shows which inputs a tool can ask the app to listen to, before it ever does. */
export function PermissionBadges({ permissions }: { permissions: readonly Permission[] }) {
  if (permissions.length === 0) return null;
  return (
    <span className="permission-badges" data-testid="permissions">
      {permissions.map((permission) => (
        <span key={permission} className="permission-badge" title="The app listens for the tool and sends it only musical events, never audio.">
          {LABELS[permission]}
        </span>
      ))}
    </span>
  );
}
