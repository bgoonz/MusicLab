import type { SettingValues } from "@practice-lab/protocol";
import { practiceSlug } from "../library/practice-routes";
import { TEMPLATE_IDS } from "../library/templates";
import { rawSettingsParam, withSettingsParam } from "./settings-link";

/**
 * lab.openTool, for a built-in template's own pages: Staff Reader and Staff Writer open each other on the
 * same subject and clef (docs/plans/template-reduction-2.md, Task 9). A public practice page opens the
 * other's practice page; a template page (/templates/…) opens the other's template page. The settings go
 * as a shared settings link, so the page says so and offers the musician's own.
 */
export function templateOpener(
  kind: "practice" | "template",
  navigate: (path: string) => void,
) {
  const path = (file: string) => {
    if (kind === "practice") {
      const slug = practiceSlug(file);
      return slug ? `/practice/${slug}` : null;
    }
    return TEMPLATE_IDS.has(file) ? `/templates/${file}` : null;
  };
  return {
    can: (file: string) => path(file) !== null,
    open: (file: string, settings: SettingValues | undefined) => {
      const to = path(file);
      if (to) navigate(withSettingsParam(to, rawSettingsParam(settings)));
    },
  };
}
