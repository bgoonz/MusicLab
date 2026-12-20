import { existsSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import {
  EMPTY_TEMPLATE_STATUS,
  UNLISTED_TEMPLATES,
  fetchTemplateStatus,
  parseTemplateStatus,
  parseTemplateStatusRest,
  templateIsExample,
  templateListed,
  templateState,
  templateStatusUrl,
  withTemplateState,
} from "./catalog-status";

describe("template catalog status", () => {
  it("reads the stored lists, dropping junk and keeping a file in one list only", () => {
    expect(parseTemplateStatus(undefined)).toEqual(EMPTY_TEMPLATE_STATUS);
    expect(parseTemplateStatus({ hidden: "looper" })).toEqual(
      EMPTY_TEMPLATE_STATUS,
    );
    expect(
      parseTemplateStatus({
        hidden: ["looper", "looper", 3, "../etc", "staff-paper"],
        deleted: ["staff-paper"],
      }),
    ).toEqual({ hidden: ["looper"], deleted: ["staff-paper"] });
  });

  it("reads Firestore's REST answer", () => {
    expect(
      parseTemplateStatusRest({
        fields: {
          hidden: { arrayValue: { values: [{ stringValue: "looper" }] } },
          deleted: { arrayValue: {} },
          updatedAt: { integerValue: "1" },
        },
      }),
    ).toEqual({ hidden: ["looper"], deleted: [] });
    expect(parseTemplateStatusRest(null)).toEqual(EMPTY_TEMPLATE_STATUS);
  });

  it("moves a template between listed, hidden and deleted", () => {
    const hidden = withTemplateState(EMPTY_TEMPLATE_STATUS, "looper", "hidden");
    expect(hidden).toEqual({ hidden: ["looper"], deleted: [] });
    const deleted = withTemplateState(hidden, "looper", "deleted");
    expect(deleted).toEqual({ hidden: [], deleted: ["looper"] });
    expect(withTemplateState(deleted, "looper", "listed")).toEqual(
      EMPTY_TEMPLATE_STATUS,
    );
  });

  it("lists hidden templates only for admins, deleted ones for nobody", () => {
    const status = { hidden: ["looper"], deleted: ["staff-paper"] };
    expect(templateState(status, "looper")).toBe("hidden");
    expect(templateState(status, "staff-paper")).toBe("deleted");
    expect(templateState(status, "note-reader")).toBe("listed");
    expect(templateListed(status, "note-reader")).toBe(true);
    expect(templateListed(status, "looper")).toBe(false);
    expect(templateListed(status, "looper", true)).toBe(true);
    expect(templateListed(status, "staff-paper", true)).toBe(false);
  });

  it("keeps a tool taken off the list out of it for admins too, but still an example for the builder", () => {
    const file = "staff-writer";
    expect(templateState(EMPTY_TEMPLATE_STATUS, file)).toBe("unlisted");
    expect(templateListed(EMPTY_TEMPLATE_STATUS, file, true)).toBe(false);
    expect(templateIsExample(EMPTY_TEMPLATE_STATUS, file)).toBe(true);
    // Hidden or deleted by an admin as well: that says more, and the builder leaves it out.
    const hidden = withTemplateState(EMPTY_TEMPLATE_STATUS, file, "hidden");
    expect(templateState(hidden, file)).toBe("hidden");
    expect(templateListed(hidden, file, true)).toBe(false);
    expect(templateIsExample(hidden, file)).toBe(false);
    expect(templateIsExample(EMPTY_TEMPLATE_STATUS, "looper")).toBe(true);
  });

  it("keeps every unlisted tool's file, and a copy of it in the archive", () => {
    for (const file of UNLISTED_TEMPLATES) {
      expect(existsSync(new URL(`./${file}.html`, import.meta.url)), file).toBe(
        true,
      );
      expect(
        existsSync(
          new URL(
            `../docs/archive/retired-templates/${file}.html`,
            import.meta.url,
          ),
        ),
        file,
      ).toBe(true);
    }
  });

  it("fetches the status: a missing document is nothing hidden, a failure is null", async () => {
    const ok = vi.fn(async () =>
      Response.json({
        fields: {
          hidden: { arrayValue: { values: [{ stringValue: "looper" }] } },
        },
      }),
    );
    expect(
      await fetchTemplateStatus("demo", ok as unknown as typeof fetch),
    ).toEqual({ hidden: ["looper"], deleted: [] });
    expect(ok).toHaveBeenCalledWith(
      templateStatusUrl("demo"),
      expect.anything(),
    );
    const missing = async () => new Response("", { status: 404 });
    expect(
      await fetchTemplateStatus("demo", missing as unknown as typeof fetch),
    ).toEqual(EMPTY_TEMPLATE_STATUS);
    const down = async () => new Response("", { status: 503 });
    expect(
      await fetchTemplateStatus("demo", down as unknown as typeof fetch),
    ).toBeNull();
    const offline = async () => {
      throw new Error("offline");
    };
    expect(
      await fetchTemplateStatus("demo", offline as unknown as typeof fetch),
    ).toBeNull();
    expect(
      await fetchTemplateStatus("", ok as unknown as typeof fetch),
    ).toBeNull();
  });
});
