import type { BuildCallSummary } from "../ai/build-calls";
import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { docsLibrary, linkTargets, titleOf } from "./docs-library";
import { APP, setup } from "../test-app";

describe("the free pool's figures (security audit, 9 December)", () => {
  it("are for staff only; everyone else gets a refusal", async () => {
    const t = setup({ staff: ["boss"] });
    const staff = await t.request("/free/budget", { user: "boss" });
    expect(staff.status).toBe(200);
    expect(await staff.json()).toMatchObject({ capMicro: expect.any(Number) });
    const other = await t.request("/free/budget", { user: "ann" });
    expect(other.status).toBe(403);
    expect(JSON.stringify(await other.json())).not.toContain("capMicro");
    expect((await t.request("/free/budget")).status).toBe(401);
  });
});

describe("admin docs (staff only)", () => {
  it("lists and serves the docs folder to staff only, and nothing outside it", async () => {
    const t = setup({ staff: ["bryan"], docs: true });
    expect((await t.request("/free/admin/docs")).status).toBe(401);
    expect((await t.request("/free/admin/docs", { user: "a" })).status).toBe(
      403,
    );
    expect(
      (
        await t.request("/free/admin/docs/file?path=docs/rules.md", {
          user: "a",
        })
      ).status,
    ).toBe(403);
    // Signed in but not staff: refused on both routes, with nothing cached or indexed.
    for (const path of [
      "/free/admin/docs",
      "/free/admin/docs/file?path=docs/rules.md",
      "/free/admin/docs/file?path=../.env",
    ]) {
      const refused = await t.request(path, { user: "a" });
      expect(refused.status, path).toBe(403);
      expect(refused.headers.get("Cache-Control"), path).toBe("no-store");
      expect(refused.headers.get("X-Robots-Tag"), path).toBe(
        "noindex, nofollow",
      );
      expect(await refused.text(), path).not.toContain("Working rules");
    }
    expect(
      (await t.request("/free/admin/docs")).headers.get("X-Robots-Tag"),
    ).toBe("noindex, nofollow");
    const list = await t.request("/free/admin/docs", { user: "bryan" });
    expect(list.headers.get("Cache-Control")).toBe("no-store");
    expect(list.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
    const listed = (await list.json()) as {
      docs: unknown[];
      repo: string[];
      asOf: string;
    };
    expect(listed.asOf).toBe("2026-12-21T21:53:00+00:00");
    expect(listed.docs).toEqual([
      { path: "docs/a/pic.png", title: "pic.png", kind: "image", bytes: 4 },
      {
        path: "docs/rules.md",
        title: "Working rules",
        kind: "markdown",
        bytes: 39,
        links: ["setup.md"],
      },
      {
        path: "packages/sdk/REFERENCE.md",
        title: "SDK reference",
        kind: "markdown",
        bytes: 62,
        links: [],
      },
    ]);
    // The tracked files' names, so code mentions can link to them (never their contents).
    expect(listed.repo).toEqual(["apps/worker/src/app.ts", "docs/rules.md"]);
    // Repository Markdown outside docs/ is served too, with secrets scrubbed.
    const reference = (await (
      await t.request("/free/admin/docs/file?path=packages/sdk/REFERENCE.md", {
        user: "bryan",
      })
    ).json()) as { text: string };
    expect(reference.text).toContain("# SDK reference");
    expect(reference.text).not.toContain("sk-or-v1-abcdefghijklmnop");
    // A tracked code file is listed by name only: it can't be read here.
    expect(
      (
        await t.request("/free/admin/docs/file?path=apps/worker/src/app.ts", {
          user: "bryan",
        })
      ).status,
    ).toBe(400);
    expect(
      await (
        await t.request("/free/admin/docs/file?path=docs/rules.md", {
          user: "bryan",
        })
      ).json(),
    ).toEqual({
      path: "docs/rules.md",
      text: "# Working rules\n\nSee [setup](setup.md).",
    });
    const picture = await t.request(
      "/free/admin/docs/file?path=docs/a/pic.png",
      { user: "bryan" },
    );
    expect(picture.headers.get("Content-Type")).toBe("image/png");
    expect(picture.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(picture.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
    expect([...new Uint8Array(await picture.arrayBuffer())]).toEqual([
      0x89, 0x50, 0x4e, 0x47,
    ]);
    expect(
      (
        await t.request("/free/admin/docs/file?path=docs/nope.md", {
          user: "bryan",
        })
      ).status,
    ).toBe(404);
    expect(
      (
        await t.request("/free/admin/docs/file?path=apps/worker/.dev.vars", {
          user: "bryan",
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await t.request("/free/admin/docs/file?path=docs/../README.md", {
          user: "bryan",
        })
      ).status,
    ).toBe(400);
  });

  it("marks every admin answer noindex", async () => {
    const t = setup({ staff: ["bryan"] });
    for (const path of [
      "/free/admin/overview",
      "/free/admin/money",
      "/free/admin/account",
    ])
      expect(
        (await t.request(path, { user: "a" })).headers.get("X-Robots-Tag"),
        path,
      ).toBe("noindex, nofollow");
    expect(
      (await t.request("/free/offer")).headers.get("X-Robots-Tag"),
    ).toBeNull();
  });

  it("lists a doc's links to other files, not web addresses, sections or code", () => {
    const text = [
      "See [setup](setup.md), [rules](../rules.md#deploying) and [the web](https://example.com).",
      "[Up](#top) ![shot](pics/a.png) `[not](code.md)`",
      "```",
      "[also not](fence.md)",
      "```",
      "[ref]: features/app/credits.md",
    ].join("\n");
    expect(linkTargets(text)).toEqual([
      "setup.md",
      "../rules.md#deploying",
      "pics/a.png",
      "features/app/credits.md",
    ]);
  });

  it("says so when the Worker has no docs", async () => {
    const t = setup({ staff: ["bryan"] });
    expect(
      (await t.request("/free/admin/docs", { user: "bryan" })).status,
    ).toBe(503);
  });

  it("bundles every Markdown file, picture and PDF in docs/, titled by its first heading", () => {
    const list = docsLibrary.list();
    const paths = new Set(list.map((d) => d.path));
    for (const file of readdirSync(
      new URL("../../../../docs", import.meta.url),
      {
        recursive: true,
      },
    ) as string[]) {
      if (/\.(md|png|jpe?g|gif|webp|svg|pdf)$/.test(file))
        // Windows lists them with "\\".
        expect(paths, file).toContain(`docs/${file.replaceAll("\\", "/")}`);
    }
    expect(list.find((d) => d.path === "docs/rules.md")?.kind).toBe("markdown");
    expect(docsLibrary.text("docs/rules.md")).toContain(
      "Starting and finishing",
    );
    expect(list.some((d) => d.kind === "pdf")).toBe(true);
    expect(titleOf("docs/x.md", "intro\n# Title here ##\n")).toBe("Title here");
    expect(titleOf("docs/x.md", "no heading")).toBe("x.md");
  });
});

describe("admin overview and money (staff only, read only)", () => {
  it("refuses anyone not on the staff list", async () => {
    const t = setup({ staff: ["bryan"], adminReports: true });
    expect((await t.request("/free/admin/overview")).status).toBe(401);
    expect(
      (await t.request("/free/admin/overview", { user: "a" })).status,
    ).toBe(403);
    expect((await t.request("/free/admin/money", { user: "a" })).status).toBe(
      403,
    );
  });

  it("records each hosted build's calls (usage only) and shows staff the summary", async () => {
    const t = setup({ staff: ["bryan"], buildCalls: true });
    expect((await t.build("a")).status).toBe(200);
    expect((await t.build("b")).status).toBe(200);
    expect(
      (await t.request("/free/admin/build-calls", { user: "a" })).status,
    ).toBe(403);
    const body = (await (
      await t.request("/free/admin/build-calls?days=7", { user: "bryan" })
    ).json()) as BuildCallSummary & { enabled: boolean };
    expect(body).toMatchObject({ enabled: true, days: 7, builds: 2 });
    expect(body.byVariant).toEqual([
      expect.objectContaining({ variant: "lean-v1", builds: 2 }),
    ]);
    expect(body.costMicro).toBeGreaterThan(0);
  });

  it("gives staff the budget, the paid key's limits, setup flags and the D1 counts", async () => {
    const t = setup({ staff: ["bryan"], adminReports: true });
    const body = (await (
      await t.request("/free/admin/overview", { user: "bryan" })
    ).json()) as {
      freeBudget: { capMicro: number; buildMicro: number };
      paidKey: { limitUsd: number; expiresOn: string };
      setup: Record<string, boolean>;
      reports: { refunds: { open: number } };
    };
    expect(body.paidKey).toEqual({ limitUsd: 300, expiresOn: "2027-05-31" });
    expect(body.setup).toEqual({ paidKey: true, relay: false });
    expect(body.reports.refunds.open).toBe(0);
    expect(body.freeBudget.capMicro).toBeGreaterThan(0);
    expect(body.freeBudget.buildMicro).toBeGreaterThan(0);
    const money = (await (
      await t.request("/free/admin/money", { user: "bryan" })
    ).json()) as { enabled: boolean; purchases: unknown[] };
    expect(money).toMatchObject({ enabled: true, purchases: [] });
  });

  it("asks staff to sign in again before a refund is marked done", async () => {
    const minutes = (n: number) =>
      setup({
        staff: ["boss"],
        adminReports: true,
        signedInAgoMs: n * 60_000,
      }).request("/free/admin/refunds/done", {
        user: "boss",
        body: { id: "r1" },
      });
    const old = await minutes(11);
    expect(old.status).toBe(403);
    expect(await old.json()).toMatchObject({ code: "sign_in_again" });
    // Fresh: past the check, there is just no such request here.
    expect((await minutes(9)).status).toBe(409);
  });

  it("never takes a session from a sign-in link as signed in again", async () => {
    const as = (signInProvider: string) =>
      setup({ staff: ["boss"], adminReports: true, signInProvider }).request(
        "/free/admin/refunds/done",
        { user: "boss", body: { id: "r1" } },
      );
    for (const provider of ["custom", ""]) {
      const refused = await as(provider);
      expect(refused.status).toBe(403);
      expect(await refused.json()).toMatchObject({ code: "sign_in_again" });
    }
    expect((await as("google.com")).status).toBe(409);
  });

  it("lets staff mark a refund done once, read one account, and tell search engines", async () => {
    const t = setup({ staff: ["bryan"], adminReports: true });
    await t.db
      .prepare(
        "INSERT INTO refund_requests (id, uid, amount_micro, reason, status, created_at) VALUES ('r1', 'u1', 2000000, 'requested', 'open', 1)",
      )
      .run();
    expect(
      (
        await t.request("/free/admin/refunds/done", {
          user: "a",
          body: { id: "r1" },
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await t.request("/free/admin/refunds/done", {
          user: "bryan",
          body: { nope: 1 },
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await t.request("/free/admin/refunds/done", {
          user: "bryan",
          body: { id: "r1" },
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await t.request("/free/admin/refunds/done", {
          user: "bryan",
          body: { id: "r1" },
        })
      ).status,
    ).toBe(409);

    expect(
      (await t.request("/free/admin/account?uid=u1", { user: "a" })).status,
    ).toBe(403);
    expect(
      (await t.request("/free/admin/account?uid=bad%20id", { user: "bryan" }))
        .status,
    ).toBe(400);
    const account = (await (
      await t.request("/free/admin/account?uid=u1", { user: "bryan" })
    ).json()) as { enabled: boolean; refunds: { status: string }[] };
    expect(account).toMatchObject({
      enabled: true,
      refunds: [{ status: "done" }],
    });

    expect(
      (await t.request("/free/admin/indexnow", { user: "bryan", body: {} }))
        .status,
    ).toBe(503);
    const sent: string[] = [];
    const fake = (async (url: string | URL | Request, init?: RequestInit) => {
      sent.push(String(url));
      if (String(url).endsWith("/sitemap.xml"))
        return new Response(
          `<urlset><url><loc>${APP}/</loc></url><url><loc>${APP}/library</loc></url></urlset>`,
        );
      return new Response(null, {
        status: init?.method === "POST" ? 202 : 404,
      });
    }) as typeof fetch;
    const withKey = setup({
      staff: ["bryan"],
      adminReports: true,
      indexNow: { key: "k123", fetch: fake },
    });
    expect(
      (await withKey.request("/free/admin/indexnow", { user: "a", body: {} }))
        .status,
    ).toBe(403);
    const response = await withKey.request("/free/admin/indexnow", {
      user: "bryan",
      body: {},
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      ok: true,
      status: 202,
      urls: 2,
    });
    expect(sent).toEqual([
      `${APP}/sitemap.xml`,
      "https://api.indexnow.org/indexnow",
    ]);
  });
});
