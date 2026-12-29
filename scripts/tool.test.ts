import {
  parseToolFile,
  serializeToolFile,
  type Tool,
} from "@practice-lab/protocol";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import {
  emulatorTransport,
  fromFields,
  parseCommand,
  publishedId,
  toFields,
  ToolStore,
  toolFile,
} from "./tool";

/**
 * scripts/tool.ts against the Firestore and Auth emulators:
 *   npm run test:tool-edit
 * Skipped by a plain vitest run (no emulator).
 */
const HOST = process.env.FIRESTORE_EMULATOR_HOST;
const AUTH = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const PROJECT = process.env.GCLOUD_PROJECT ?? "demo-practice-lab";
const BASE = `/v1/projects/${PROJECT}/databases/(default)/documents`;

const OWNER = "owner-uid-1234567";
const HELPER = "helper-uid-7654321";
const STRANGER = "stranger-uid-000";

const tool = (
  id: string,
  title: string,
  html = "<p>Hello</p>",
  version = 1,
): Tool =>
  parseToolFile(
    serializeToolFile({
      manifest: {
        id,
        title,
        description: "A test tool.",
        category: "Ear training",
        sdkVersion: "0",
        version,
      } as Tool["manifest"],
      html,
    }),
  );

describe("toolFile", () => {
  it("writes the same file whatever order Firestore returns the manifest keys in", () => {
    const a = tool("same-tool-123456", "Same Tool");
    const reversed = Object.fromEntries(
      Object.entries(a.manifest).reverse(),
    ) as Tool["manifest"];
    expect(toolFile({ html: a.html, manifest: reversed })).toBe(toolFile(a));
    expect(toolFile(a).indexOf('"id"')).toBeLessThan(
      toolFile(a).indexOf('"title"'),
    );
  });
});

describe("the command line", () => {
  it("reads the tool, the note and the flags", () => {
    expect(
      parseCommand(["push", "open", "string", "-m", "Lower E", "--no-publish"]),
    ).toEqual({
      command: "push",
      query: "open string",
      note: "Lower E",
      flags: new Set(["--no-publish"]),
    });
    expect(parseCommand(["pull", "Rock - Blues", "--force"]).query).toBe(
      "Rock - Blues",
    );
  });

  it("refuses a flag it doesn't know, so a typo can't move the Community copy", () => {
    for (const args of [
      ["push", "looper", "-m", "x", "--nopublish"],
      ["push", "looper", "-m", "x", "-no-publish"],
      ["push", "looper", "-m", "--no-publish"],
      ["pull", "looper", "--publish"],
    ])
      expect(() => parseCommand(args), args.join(" ")).toThrow(/publish/);
  });
});

describe.skipIf(!HOST || !AUTH)("scripts/tool.ts (emulators)", () => {
  const t =
    HOST && AUTH ? emulatorTransport("tester@example.test") : (null as never);
  let dir: string;
  let store: ToolStore;

  const put = (path: string, data: object) =>
    t.firestore("PATCH", `${BASE}/${path}`, { fields: toFields(data) });
  const get = async (path: string) => {
    const res = await t.firestore("GET", `${BASE}/${path}`);
    return res.status === 404 ? null : fromFields(res.body.fields ?? {});
  };
  const list = async (path: string) => {
    const res = await t.firestore("GET", `${BASE}/${path}?pageSize=300`);
    return (res.body.documents ?? []).map((d: { fields: object }) =>
      fromFields(d.fields ?? {}),
    );
  };

  /** A saved tool with one version, as the app writes it. */
  async function seedTool(
    uid: string,
    id: string,
    title: string,
    { versionId = "v1", number = 1 } = {},
  ) {
    await put(`users/${uid}/tools/${id}/versions/${versionId}`, {
      id: versionId,
      toolId: id,
      number,
      label: "Built",
      kind: "created",
      tool: tool(id, title, "<p>Hello</p>", number),
      createdAt: 1,
    });
    await put(`users/${uid}/tools/${id}`, {
      id,
      ownerId: uid,
      title,
      description: "A test tool.",
      category: "Ear training",
      createdAt: 1,
      updatedAt: 1,
      currentVersionId: versionId,
      versionCount: number,
      thumbnail: {
        image: "data:image/jpeg;base64,AAAA",
        versionId,
        takenAt: 1,
      },
    });
  }

  async function seedPublished(
    uid: string,
    id: string,
    title: string,
    version: number,
  ) {
    await put(`community/${publishedId(uid, id)}`, {
      id: publishedId(uid, id),
      ownerId: uid,
      ownerName: "Bryan",
      toolId: id,
      version,
      title,
      description: "A test tool.",
      category: "Ear training",
      instrument: "guitar",
      tool: tool(id, title, "<p>Hello</p>", version),
      image: "data:image/jpeg;base64,BBBB",
      publishedAt: 5,
      updatedAt: 5,
    });
  }

  const edit = (id: string, from: string, to: string) => {
    const path = join(dir, `${id}.html`);
    writeFileSync(path, readFileSync(path, "utf8").replace(from, to));
  };

  beforeEach(async () => {
    await fetch(
      `http://${HOST}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`,
      { method: "DELETE" },
    );
    await fetch(`http://${AUTH}/emulator/v1/projects/${PROJECT}/accounts`, {
      method: "DELETE",
    });
    for (const [localId, email] of [
      [OWNER, "owner@example.test"],
      [HELPER, "helper@example.test"],
      [STRANGER, "stranger@example.test"],
    ])
      await t.auth("POST", `/v1/projects/${PROJECT}/accounts`, {
        localId,
        email,
        password: "test-only-123",
      });
    await put("admin/config", { adminEmails: ["helper@example.test"] });
    dir = mkdtempSync(join(tmpdir(), "tool-edit-"));
    const rules = join(dir, "firestore.rules");
    writeFileSync(
      rules,
      "allow read: if request.auth.token.email == 'owner@example.test';\n",
    );
    store = new ToolStore(t, PROJECT, join(dir, "edits"), rules);
    dir = join(dir, "edits");
    await seedTool(
      OWNER,
      "open-string-ear-test-a1b2c3",
      "Open String Ear Test",
    );
    await seedTool(HELPER, "helper-drill-d4e5f6", "Helper Drill");
    await seedTool(STRANGER, "stranger-tool-9z9z9z", "Stranger Tool");
  });

  it("lists staff tools only (the owner's email and admin/config's), with their published version", async () => {
    await seedPublished(
      OWNER,
      "open-string-ear-test-a1b2c3",
      "Open String Ear Test",
      1,
    );
    const tools = await store.list();
    expect(tools.map((x) => x.id).sort()).toEqual([
      "helper-drill-d4e5f6",
      "open-string-ear-test-a1b2c3",
    ]);
    expect(
      tools.find((x) => x.id === "open-string-ear-test-a1b2c3"),
    ).toMatchObject({ published: 1, versionNumber: 1 });
    expect(tools.find((x) => x.id === "helper-drill-d4e5f6")).toMatchObject({
      published: null,
    });
    await expect(store.pull("Stranger Tool")).rejects.toThrow(/No staff tool/);
  });

  it("pulls by part of the title, and won't overwrite unpushed edits", async () => {
    const { file, pulled } = await store.pull("ear test");
    expect(pulled).toMatchObject({
      uid: OWNER,
      toolId: "open-string-ear-test-a1b2c3",
      versionId: "v1",
      versionNumber: 1,
    });
    expect(parseToolFile(readFileSync(file, "utf8")).html).toBe("<p>Hello</p>");
    const fresh = await store.compare("open-string-ear-test-a1b2c3");
    expect(fresh).toMatchObject({ liveChanged: false });
    expect(fresh.local).toBe(fresh.live);
    edit("open-string-ear-test-a1b2c3", "Hello", "Hi");
    await expect(store.pull("open-string-ear-test-a1b2c3")).rejects.toThrow(
      /weren't pushed/,
    );
    await store.pull("open-string-ear-test-a1b2c3", { force: true });
    expect(readFileSync(file, "utf8")).toContain("Hello");
  });

  it("pushes a new version beside the old one, for Keep change / Undo, and logs it", async () => {
    await store.pull("open-string-ear-test-a1b2c3");
    edit("open-string-ear-test-a1b2c3", "<p>Hello</p>", "<p>Fixed</p>");
    const r = await store.push("open-string-ear-test-a1b2c3", "Fix the tuning");
    expect(r).toMatchObject({ number: 2, replaces: "v1", published: null });

    const path = `users/${OWNER}/tools/open-string-ear-test-a1b2c3`;
    const record = await get(path);
    expect(record).toMatchObject({
      currentVersionId: r.versionId,
      versionCount: 2,
      title: "Open String Ear Test",
      createdAt: 1,
    });
    // Fields the push doesn't own are kept.
    expect(record.thumbnail).toMatchObject({ versionId: "v1" });
    const versions = await list(`${path}/versions`);
    expect(versions).toHaveLength(2);
    const saved = versions.find((v: { id: string }) => v.id === r.versionId);
    expect(saved).toMatchObject({
      number: 2,
      kind: "edited",
      replaces: "v1",
      label: "Edited with Claude Code: Fix the tuning",
    });
    expect(saved.tool.html).toBe("<p>Fixed</p>");
    expect(saved.tool.manifest.version).toBe(2);

    const log = await list("adminLog");
    expect(log).toEqual([
      expect.objectContaining({
        action: "Edited a tool with Claude Code",
        target: "Open String Ear Test",
        by: "tester@example.test",
      }),
    ]);
    expect(log[0].detail).toContain("Fix the tuning");

    // The local copy follows: a second push joins the waiting change rather than stacking another.
    expect(store.local("open-string-ear-test-a1b2c3")).toMatchObject({
      versionId: r.versionId,
      versionNumber: 2,
    });
    edit("open-string-ear-test-a1b2c3", "Fixed", "Fixed again");
    const r2 = await store.push("open-string-ear-test-a1b2c3", "And again");
    expect(r2).toMatchObject({ number: 3, replaces: "v1" });
  });

  it("refuses a push when the tool changed in the app since the pull, and writes nothing", async () => {
    await store.pull("open-string-ear-test-a1b2c3");
    // The app saves a change meanwhile.
    await seedTool(
      OWNER,
      "open-string-ear-test-a1b2c3",
      "Open String Ear Test",
      { versionId: "v2", number: 2 },
    );
    edit("open-string-ear-test-a1b2c3", "Hello", "Hi");
    await expect(
      store.push("open-string-ear-test-a1b2c3", "Fix"),
    ).rejects.toThrow(/changed in the app since the pull/);
    expect(
      await list(`users/${OWNER}/tools/open-string-ear-test-a1b2c3/versions`),
    ).toHaveLength(2);
    expect(await list("adminLog")).toEqual([]);
  });

  it("refuses an unchanged file, a broken manifest and a changed id", async () => {
    await store.pull("open-string-ear-test-a1b2c3");
    await expect(
      store.push("open-string-ear-test-a1b2c3", "Nothing"),
    ).rejects.toThrow(/Nothing to push/);
    await expect(
      store.push("open-string-ear-test-a1b2c3", "  "),
    ).rejects.toThrow(/Say what changed/);
    edit(
      "open-string-ear-test-a1b2c3",
      '"title": "Open String Ear Test"',
      '"title": ""',
    );
    await expect(
      store.push("open-string-ear-test-a1b2c3", "Bad"),
    ).rejects.toThrow(/isn't a valid tool/);
    await store.pull("open-string-ear-test-a1b2c3", { force: true });
    edit(
      "open-string-ear-test-a1b2c3",
      '"id": "open-string-ear-test-a1b2c3"',
      '"id": "another-id-123456"',
    );
    await expect(
      store.push("open-string-ear-test-a1b2c3", "Bad"),
    ).rejects.toThrow(/manifest id changed/);
    expect(
      await list(`users/${OWNER}/tools/open-string-ear-test-a1b2c3/versions`),
    ).toHaveLength(1);
  });

  it("moves the Community copy when it was the current version, keeping the publisher's choices", async () => {
    const id = "open-string-ear-test-a1b2c3";
    await seedPublished(OWNER, id, "Open String Ear Test", 1);
    await store.pull(id);
    edit(
      id,
      '"title": "Open String Ear Test"',
      '"title": "Open String Ear Test 2"',
    );
    const r = await store.push(id, "Rename");
    expect(r).toMatchObject({ published: 2, publishedMoved: true });
    const after = await store.compare(id);
    expect(after.local).toBe(after.live);
    const entry = await get(`community/${publishedId(OWNER, id)}`);
    expect(entry).toMatchObject({
      version: 2,
      title: "Open String Ear Test 2",
      ownerName: "Bryan",
      instrument: "guitar",
      image: "data:image/jpeg;base64,BBBB",
      publishedAt: 5,
    });
    expect(entry.tool.manifest.version).toBe(2);
    expect(entry.updatedAt).toBeGreaterThan(5);
  });

  it("leaves an older Community copy alone unless --publish, and --no-publish skips it", async () => {
    const id = "open-string-ear-test-a1b2c3";
    await seedTool(OWNER, id, "Open String Ear Test", {
      versionId: "v3",
      number: 3,
    });
    await seedPublished(OWNER, id, "Open String Ear Test", 1);
    await store.pull(id);
    edit(id, "Hello", "Hi");
    expect(await store.push(id, "One")).toMatchObject({
      published: 1,
      publishedMoved: false,
    });
    expect(await get(`community/${publishedId(OWNER, id)}`)).toMatchObject({
      version: 1,
    });
    edit(id, "Hi", "Hey");
    expect(await store.push(id, "Two", { publish: true })).toMatchObject({
      published: 5,
      publishedMoved: true,
    });
    expect(await get(`community/${publishedId(OWNER, id)}`)).toMatchObject({
      version: 5,
    });
    edit(id, "Hey", "Yo");
    expect(await store.push(id, "Three", { publish: false })).toMatchObject({
      published: 5,
      publishedMoved: false,
    });
  });

  it("publish moves an older Community copy to the current version, and logs it", async () => {
    const id = "open-string-ear-test-a1b2c3";
    await seedTool(OWNER, id, "Open String Ear Test", {
      versionId: "v3",
      number: 3,
    });
    await seedPublished(OWNER, id, "Open String Ear Test", 1);
    await store.pull(id);
    expect(await store.publish(id)).toMatchObject({
      number: 3,
      moved: true,
    });
    expect(await get(`community/${publishedId(OWNER, id)}`)).toMatchObject({
      version: 3,
    });
    // Already current: nothing to move.
    expect(await store.publish(id)).toMatchObject({
      number: 3,
      moved: false,
    });
  });

  it("publish refuses a tool that isn't published", async () => {
    const id = "helper-drill-d4e5f6";
    await store.pull(id);
    await expect(store.publish(id)).rejects.toThrow(/isn't published/);
  });

  it("refuses a tool in Recently deleted", async () => {
    const id = "helper-drill-d4e5f6";
    await store.pull(id);
    await t.firestore(
      "PATCH",
      `${BASE}/users/${HELPER}/tools/${id}?updateMask.fieldPaths=deletedAt`,
      {
        fields: toFields({ deletedAt: 9 }),
      },
    );
    edit(id, "Hello", "Hi");
    await expect(store.push(id, "Fix")).rejects.toThrow(/Recently deleted/);
  });
});
