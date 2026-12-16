import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { sandboxFiles, warmSandbox } from "./warm-sandbox.mjs";

function builtSandbox() {
  const dist = mkdtempSync(join(tmpdir(), "warm-sandbox-"));
  mkdirSync(join(dist, "assets"));
  writeFileSync(join(dist, "run.html"), `<script src="/assets/run-NEW.js">`);
  writeFileSync(join(dist, "score.html"), "score");
  writeFileSync(join(dist, "assets/run-NEW.js"), "new");
  writeFileSync(join(dist, "assets/run-NEW.js.map"), "{}");
  writeFileSync(join(dist, "assets/run-NEW.css"), "");
  return dist;
}

/** A clock that moves only when the warm-up waits. */
function clock() {
  let t = 0;
  return {
    now: () => t,
    sleep: async (ms: number) => {
      t += ms;
    },
  };
}

const quiet = { log: () => {}, warn: () => {} };

describe("sandboxFiles", () => {
  it("lists the run page first, then the other pages and the scripts and styles, without source maps", () => {
    expect(sandboxFiles(builtSandbox()).map((f) => f.path)).toEqual([
      "/run",
      "/score",
      "/assets/run-NEW.css",
      "/assets/run-NEW.js",
    ]);
  });
});

describe("warmSandbox", () => {
  it("waits until the marker names the commit and each file comes from the new deployment", async () => {
    const dist = builtSandbox();
    const { now, sleep } = clock();
    const asked: string[] = [];
    // The rollout: the old deployment for the first 6 s, and the new script missing for 10 s.
    const fetchImpl = (async (url: string) => {
      const path = new URL(url).pathname;
      asked.push(path);
      const t = now();
      if (path === "/deploy-meta.json")
        return new Response(
          JSON.stringify({ commit: t < 6_000 ? "old" : "abc" }),
        );
      if (path === "/run")
        return new Response(`<script src="/assets/run-NEW.js">`);
      if (path === "/assets/run-NEW.js")
        return t < 10_000
          ? new Response("", { status: 404 })
          : new Response("new");
      return new Response(path === "/score" ? "score" : "ok");
    }) as typeof fetch;
    const result = await warmSandbox({
      origin: "https://sandbox.example/",
      dist,
      commit: "abc",
      fetch: fetchImpl,
      now,
      sleep,
      log: quiet,
    });
    expect(result.ok).toBe(true);
    expect(result.files.find((f) => f.path === "/deploy-meta.json")).toEqual({
      path: "/deploy-meta.json",
      ok: true,
      ms: 6_000,
      firstProblem: "an older deployment",
    });
    expect(result.files.find((f) => f.path === "/assets/run-NEW.js")).toEqual({
      path: "/assets/run-NEW.js",
      ok: true,
      ms: 10_000,
      firstProblem: "404",
    });
    const run = result.files.find((f) => f.path === "/run");
    expect(run).toMatchObject({ ok: true });
    expect(run).not.toHaveProperty("firstProblem");
    expect(asked).not.toContain("/assets/run-NEW.js.map");
  });

  it("gives up at its limit and says which files never came, without throwing", async () => {
    const { now, sleep } = clock();
    const warnings: string[] = [];
    const result = await warmSandbox({
      origin: "https://sandbox.example",
      dist: builtSandbox(),
      commit: "abc",
      fetch: (async (url: string) =>
        new URL(url).pathname === "/deploy-meta.json"
          ? new Response(JSON.stringify({ commit: "abc" }))
          : new URL(url).pathname === "/run"
            ? new Response("an older run page")
            : new URL(url).pathname === "/score"
              ? new Response("score")
              : new Response("ok")) as typeof fetch,
      now,
      sleep,
      limitMs: 10_000,
      log: { log: () => {}, warn: (line: string) => warnings.push(line) },
    });
    expect(result.ok).toBe(false);
    expect(result.files.filter((f) => !f.ok).map((f) => f.path)).toEqual([
      "/run",
    ]);
    expect(warnings.join("")).toContain("/run (an older deployment, still)");
  });

  it("counts a network error as not served yet", async () => {
    const { now, sleep } = clock();
    let calls = 0;
    const result = await warmSandbox({
      origin: "https://sandbox.example",
      dist: builtSandbox(),
      commit: "abc",
      fetch: (async (url: string) => {
        const path = new URL(url).pathname;
        if (path === "/deploy-meta.json") {
          calls += 1;
          if (calls === 1) throw new Error("fetch failed");
          return new Response(JSON.stringify({ commit: "abc" }));
        }
        return path === "/run"
          ? new Response(`<script src="/assets/run-NEW.js">`)
          : path === "/score"
            ? new Response("score")
            : new Response("ok");
      }) as typeof fetch,
      now,
      sleep,
      log: quiet,
    });
    expect(result.ok).toBe(true);
    expect(result.files[0]).toMatchObject({
      path: "/deploy-meta.json",
      firstProblem: "fetch failed",
    });
  });
});
