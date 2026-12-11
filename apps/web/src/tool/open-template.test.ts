import { describe, expect, it } from "vitest";
import { decodeSettings } from "./settings-link";
import { templateOpener } from "./open-template";
import { templateManifest } from "../library/templates";

// lab.openTool on a template's own pages: Staff Reader and Staff Writer open each other (Task 9 of
// docs/plans/template-reduction-2.md).
describe("templateOpener", () => {
  it("opens a template's practice page with the settings as a shared link", () => {
    const went: string[] = [];
    const opener = templateOpener("practice", (path) => went.push(path));
    expect(opener.can("staff-writer")).toBe(true);
    expect(opener.can("no-such-template")).toBe(false);
    opener.open("staff-writer", { mode: "scale", clef: "bass" });
    const url = new URL(went[0]!, "https://x.invalid");
    expect(url.pathname).toBe(
      "/practice/write-notes-intervals-chords-on-staff",
    );
    // The Writer reads them as its own settings.
    const writer = templateManifest("staff-writer")!;
    expect(
      decodeSettings(writer.settings, url.searchParams.get("settings")),
    ).toMatchObject({ mode: "scale", clef: "bass" });
  });

  it("opens a template page from a template page, and leaves the link plain with no settings", () => {
    const went: string[] = [];
    const opener = templateOpener("template", (path) => went.push(path));
    opener.open("note-reader", undefined);
    expect(went).toEqual(["/templates/note-reader"]);
    opener.open("no-such-template", { read: "scales" });
    expect(went).toHaveLength(1);
  });
});
