import { TEMPLATE_DETAILS } from "../../library/templates/template-details";
import { describe, expect, it } from "vitest";
import { decodeSettings } from "../settings/settings-link";
import { templateOpener } from "./open-template";
import { practiceSlug } from "../../library/practice-pages/practice-routes";

// lab.openTool on a template's own pages: Staff Writer opens Staff Reader (Task 9 of
// docs/plans/template-reduction-2.md); Staff Reader opens nothing since Staff Writer left the list.
describe("templateOpener", () => {
  it("opens a template's practice page with the settings as a shared link", () => {
    const went: string[] = [];
    const opener = templateOpener("practice", "staff-writer", (path) =>
      went.push(path),
    );
    expect(opener.can("note-reader")).toBe(true);
    expect(opener.can("no-such-template")).toBe(false);
    opener.open("note-reader", { read: "scales", clef: "bass" });
    const url = new URL(went[0]!, "https://x.invalid");
    expect(url.pathname).toBe(`/practice/${practiceSlug("note-reader")}`);
    // The Reader reads them as its own settings.
    const reader = TEMPLATE_DETAILS.get("note-reader")!;
    expect(
      decodeSettings(reader.settings, url.searchParams.get("settings")),
    ).toMatchObject({ read: "scales", clef: "bass" });
  });

  it("opens a template page from a template page, and leaves the link plain with no settings", () => {
    const went: string[] = [];
    const opener = templateOpener("template", "staff-writer", (path) =>
      went.push(path),
    );
    opener.open("note-reader", undefined);
    expect(went).toEqual(["/templates/note-reader"]);
    opener.open("no-such-template", { read: "scales" });
    expect(went).toHaveLength(1);
  });

  it("opens only the template's partner, never another template or a retired one", () => {
    const went: string[] = [];
    for (const kind of ["practice", "template"] as const) {
      const reader = templateOpener(kind, "note-reader", (path) =>
        went.push(path),
      );
      // A retired template is still a template id (TEMPLATE_IDS), but its page is gone.
      for (const file of ["interval-ear", "scale-reader", "staff-writer"]) {
        expect(reader.can(file)).toBe(false);
        reader.open(file, undefined);
      }
      // A template with no partner opens nothing.
      const ear = templateOpener(kind, "interval-ear", (path) =>
        went.push(path),
      );
      expect(ear.can("staff-writer")).toBe(false);
      ear.open("staff-writer", undefined);
    }
    expect(went).toEqual([]);
  });
});
