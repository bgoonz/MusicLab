import type { SettingValues } from "@practice-lab/protocol";
import { practiceSlug } from "../../library/practice-pages/practice-routes";
import { TEMPLATE_IDS } from "../../library/templates/templates";
import { rawSettingsParam, withSettingsParam } from "../settings/settings-link";

/** The templates each template may open with lab.openTool: its partner, and no other. */
const PARTNERS: Readonly<Record<string, readonly string[]>> = {
  "staff-writer": ["note-reader"],
  // Loop a Passage's chord chart opens in Chord Play-Along as its progression (Task 11).
  "video-loop-practice": ["chord-play-along"],
};

/**
 * lab.openTool, for a built-in template's own pages: Staff Writer opens Staff Reader on the same subject and
 * clef (docs/plans/template-reduction-2.md, Task 9; not the other way since Staff Writer left the list). A public practice page opens the
 * other's practice page; a template page (/templates/…) opens the other's template page. The settings go
 * as a shared settings link, so the page says so and offers the musician's own.
 */
export function templateOpener(
  kind: "practice" | "template",
  /** The template that asks: it may open only its partner. */
  from: string,
  navigate: (path: string) => void,
) {
  const path = (file: string) => {
    if (!PARTNERS[from]?.includes(file)) return null;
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
