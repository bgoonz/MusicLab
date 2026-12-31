import { useLocation } from "react-router";
import { Notice } from "../../ui/Notice";
import { t } from "../../i18n";
import { Text } from "../text/RichText";

/**
 * On a template opened from "While you wait" during a build (workshop/WhileYouWait.tsx): the build
 * carries on while the app is open, and the tool will be in Your tools (Bryan, 11 December). It does: a build that finishes
 * after the Workshop has closed is saved all the same (useToolVersions, bug hunt Q), and BuildNotice
 * (history/BuildHistory.tsx) says when it's ready.
 */
export function BuildingElsewhereNotice() {
  const location = useLocation();
  const state = location.state as { buildingElsewhere?: boolean } | null;
  if (!state?.buildingElsewhere) return null;
  return (
    <Notice role="status" data-testid="building-elsewhere">
      <Text>
        {t(
          "Your tool is still being built. Keep Practice Lab open: a note will show here when it's ready, and it will be in [Your tools](/tools).",
        )}
      </Text>
    </Notice>
  );
}
