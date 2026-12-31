import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { parseToolFile } from "@practice-lab/protocol";
import {
  IndexedDbToolRepository,
  checkedThumbnail,
  showableImage,
  wantsThumbnail,
} from "./tools";
import {
  DeviceCommunity,
  addPublishedImage,
  communityImageUrl,
  publishVersion,
  publishedId,
} from "../community/community";
import type { AppUser } from "../sign-in/auth";

const tool = (id: string, title = "Drill") =>
  parseToolFile(
    `<script type="application/lab-manifest">{"id":"${id}","version":1,"sdkVersion":"0","title":"${title}","description":"A drill.","category":"Rhythm"}</script><p>${title}</p>`,
  );
const JPEG = "data:image/jpeg;base64,/9j/4AAQSkZJRg==";
let n = 0;
const repo = (owner = "guest-a") =>
  new IndexedDbToolRepository(owner, `thumb-${++n}`);

describe("tool pictures", () => {
  it("accepts only JPEG data: URLs of a sane size", () => {
    expect(checkedThumbnail(JPEG, "v1", 5)).toEqual({
      image: JPEG,
      versionId: "v1",
      takenAt: 5,
    });
    expect(checkedThumbnail("data:image/png;base64,iVBOR", "v1")).toBeNull();
    expect(checkedThumbnail("https://example.com/a.jpg", "v1")).toBeNull();
    expect(
      checkedThumbnail(`data:image/jpeg;base64,${"A".repeat(400_001)}`, "v1"),
    ).toBeNull();
    expect(showableImage(JPEG)).toBe(true);
    expect(showableImage("javascript:alert(1)")).toBe(false);
    expect(showableImage(undefined)).toBe(false);
  });

  it("wants a picture of AI versions only, once per version", async () => {
    const tools = repo();
    const { record, version } = await tools.addVersion({
      tool: tool("drill-1"),
      label: "Built",
      kind: "created",
    });
    expect(wantsThumbnail(record, version)).toBe(true);
    await tools.setThumbnail("drill-1", checkedThumbnail(JPEG, version.id)!);
    const pictured = (await tools.get("drill-1"))!;
    expect(pictured.thumbnail?.versionId).toBe(version.id);
    expect(wantsThumbnail(pictured, version)).toBe(false);
    expect(wantsThumbnail(pictured, { id: "x", kind: "copied" })).toBe(false);
    expect(wantsThumbnail(pictured, { id: "x", kind: "edited" })).toBe(false);
    expect(wantsThumbnail(pictured, { id: "x", kind: "changed" })).toBe(true);
  });

  it("wants a picture of any tool with none yet, copies included", async () => {
    const tools = repo();
    const { record, version } = await tools.addVersion({
      tool: tool("drill-2"),
      label: "Imported",
      kind: "imported",
    });
    expect(wantsThumbnail(record, version)).toBe(true);
    expect(wantsThumbnail(record, { id: "y", kind: "edited" })).toBe(true);
    expect(wantsThumbnail(record, { id: "z", kind: "copied" })).toBe(true);
  });

  it("keeps the last picture when a new version is saved", async () => {
    const tools = repo();
    const { version } = await tools.addVersion({
      tool: tool("drill-1"),
      label: "Built",
      kind: "created",
    });
    await tools.setThumbnail("drill-1", checkedThumbnail(JPEG, version.id)!);
    const second = await tools.addVersion({
      tool: tool("drill-1", "Faster"),
      label: "Changed",
      kind: "changed",
    });
    expect(second.record.thumbnail?.versionId).toBe(version.id);
    expect(wantsThumbnail(second.record, second.version)).toBe(true);
  });

  it("doesn't let another owner set a picture", async () => {
    const name = `thumb-shared-${++n}`;
    await new IndexedDbToolRepository("guest-a", name).addVersion({
      tool: tool("drill-1"),
      label: "Built",
      kind: "created",
    });
    await new IndexedDbToolRepository("guest-b", name).setThumbnail(
      "drill-1",
      checkedThumbnail(JPEG, "v")!,
    );
    expect(
      (await new IndexedDbToolRepository("guest-a", name).get("drill-1"))
        ?.thumbnail,
    ).toBeUndefined();
  });
});

describe("community pictures", () => {
  const user = {
    id: "guest-a",
    name: "Ada Lovelace",
    isGuest: false,
  } as AppUser;

  it("publishes the picture of the published version only", async () => {
    const tools = repo();
    const community = new DeviceCommunity(`thumb-community-${++n}`);
    const { version } = await tools.addVersion({
      tool: tool("drill-1"),
      label: "Built",
      kind: "created",
    });
    await tools.setThumbnail("drill-1", checkedThumbnail(JPEG, version.id)!);
    const entry = await publishVersion(
      community,
      user,
      (await tools.get("drill-1"))!,
      version,
    );
    expect(entry.image).toBe(JPEG);

    const second = await tools.addVersion({
      tool: tool("drill-1", "Faster"),
      label: "Changed",
      kind: "changed",
    });
    const republished = await publishVersion(
      community,
      user,
      second.record,
      second.version,
    );
    expect(republished.image).toBeUndefined();
  });

  it("adds a picture taken after publishing, and keeps it on a republish of the same version", async () => {
    const tools = repo();
    const community = new DeviceCommunity(`thumb-community-${++n}`);
    const { record, version } = await tools.addVersion({
      tool: tool("drill-1"),
      label: "Built",
      kind: "created",
    });
    const { updatedAt } = await publishVersion(
      community,
      user,
      record,
      version,
    );
    await new Promise((resolve) => setTimeout(resolve, 5));
    await addPublishedImage(community, user, "drill-1", 1, JPEG);
    const id = publishedId(user.id, "drill-1");
    // A picture isn't news: the entry keeps its place in Newest.
    expect((await community.get(id))?.updatedAt).toBe(updatedAt);
    expect((await community.get(id))?.image).toBe(JPEG);
    // Republishing the same version from a record that hasn't loaded the picture keeps it.
    expect((await publishVersion(community, user, record, version)).image).toBe(
      JPEG,
    );
    // A picture of another version doesn't replace it.
    await addPublishedImage(
      community,
      user,
      "drill-1",
      2,
      "data:image/jpeg;base64,/9j/other",
    );
    expect((await community.get(id))?.image).toBe(JPEG);
  });

  it("serves the picture from the Worker", () => {
    expect(communityImageUrl("ada-drill-1", "https://w.example")).toBe(
      "https://w.example/community-image/ada-drill-1.jpg",
    );
    expect(communityImageUrl("ada-drill-1", "")).toBeUndefined();
  });
});
