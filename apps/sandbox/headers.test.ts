import { describe, expect, it } from "vitest";
import {
  HSTS,
  PLAYERS,
  assetHeaders,
  cloudflareHeadersFile,
  documentHeaders,
  offlineSandboxHeaders,
  playerHeaders,
  scoreHeaders,
  shipsOffline,
  youtubeHeaders,
} from "./headers.mjs";

const csp = documentHeaders({
  sandboxOrigin: "https://sandbox.example",
  appOrigins: ["https://app.example"],
})["Content-Security-Policy"];
const directive = (name: string) =>
  csp.split("; ").find((part) => part.startsWith(`${name} `));

describe("sandbox headers", () => {
  it("blocks all network access except the sample and score libraries", () => {
    expect(directive("connect-src")).toBe(
      "connect-src https://sandbox.example/sounds/ https://sandbox.example/scores/",
    );
    expect(directive("default-src")).toBe("default-src 'none'");
    expect(directive("form-action")).toBe("form-action 'none'");
    expect(directive("frame-src")).toBe("frame-src 'none'");
  });

  it("only loads scripts inline, from blobs or from the sandbox origin", () => {
    expect(directive("script-src")).toBe(
      "script-src 'unsafe-inline' blob: https://sandbox.example",
    );
    expect(csp).not.toContain("unsafe-eval");
  });

  it("can only be embedded by the app", () => {
    expect(directive("frame-ancestors")).toBe(
      "frame-ancestors https://app.example",
    );
  });

  it("serves assets to the opaque-origin sandbox with CORS", () => {
    expect(assetHeaders()["Access-Control-Allow-Origin"]).toBe("*");
  });

  it("writes the same headers for Cloudflare Pages", () => {
    const file = cloudflareHeadersFile({
      sandboxOrigin: "https://sandbox.example",
      appOrigins: ["https://app.example"],
    });
    const block = (path: string) =>
      file.split("\n\n").find((b) => b.startsWith(`${path}\n`)) ?? "";
    for (const path of ["/run.html", "/run"]) {
      expect(block(path)).toContain(`  Content-Security-Policy: ${csp}`);
      expect(block(path)).toContain("  Cache-Control: no-store");
    }
    // Every path is HTTPS only, the same as the app (firebase.json).
    expect(block("/*")).toBe(`/*\n  Strict-Transport-Security: ${HSTS}`);
    expect(block("/sounds/*")).toContain("  Access-Control-Allow-Origin: *");
    // Sounds are asked for with their version on (S-5), so they are kept for a year.
    expect(block("/sounds/*")).toContain(
      "  Cache-Control: public, max-age=31536000, immutable",
    );
    expect(block("/scores/*")).toContain("  Access-Control-Allow-Origin: *");
    expect(block("/assets/*")).toContain("immutable");
    const player = youtubeHeaders({
      sandboxOrigin: "https://sandbox.example",
      appOrigins: ["https://app.example"],
    });
    expect(block("/youtube")).toContain(
      `Content-Security-Policy: ${player["Content-Security-Policy"]}`,
    );
    expect(block("/youtube.html")).toContain(
      "frame-src https://www.youtube-nocookie.com",
    );
    expect(csp).not.toContain("youtube");
    const score = scoreHeaders({
      sandboxOrigin: "https://sandbox.example",
      appOrigins: ["https://app.example"],
    });
    for (const path of ["/score.html", "/score"])
      expect(block(path)).toContain(
        `Content-Security-Policy: ${score["Content-Security-Policy"]}`,
      );
    for (const provider of PLAYERS) {
      expect(block(`/${provider}.html`)).toContain(
        "frame-ancestors https://app.example",
      );
      expect(block(`/${provider}`)).toContain("Referrer-Policy: strict-origin");
    }
  });

  it("lets each player page reach only its own site", () => {
    const origins = {
      sandboxOrigin: "https://sandbox.example",
      appOrigins: ["https://app.example"],
    };
    const policy = (provider: (typeof PLAYERS)[number]) =>
      playerHeaders(provider, origins)["Content-Security-Policy"];
    expect(policy("tiktok")).toContain("frame-src https://www.tiktok.com;");
    expect(policy("tiktok")).toContain("script-src 'self';");
    expect(policy("instagram")).toContain(
      "frame-src https://www.instagram.com;",
    );
    expect(policy("facebook")).toContain(
      "script-src 'self' https://connect.facebook.net;",
    );
    for (const provider of PLAYERS) {
      expect(policy(provider)).not.toContain("connect-src");
      expect(policy(provider)).not.toContain("unsafe-eval");
      const others = PLAYERS.filter((other) => other !== provider);
      for (const other of others)
        expect(policy(provider)).not.toContain(`${other}.com`);
    }
  });

  it("lets the score page run its own scripts and nothing else: no network, no frames", () => {
    const policy = scoreHeaders({
      sandboxOrigin: "https://sandbox.example",
      appOrigins: ["https://app.example"],
    })["Content-Security-Policy"];
    expect(policy).toContain("default-src 'none'");
    expect(policy).toContain("script-src 'self';");
    expect(policy).not.toContain("connect-src");
    expect(policy).not.toContain("frame-src");
    expect(policy).toContain("frame-ancestors https://app.example");
  });
});

describe("the sandbox inside the apps", () => {
  it("ships the runner, the score page, the SDK and the samples, without maps or players", () => {
    expect(shipsOffline("run.html")).toBe(true);
    expect(shipsOffline("score.html")).toBe(true);
    expect(shipsOffline("assets/run-c-H3KK2X.js")).toBe(true);
    expect(shipsOffline("sounds/ms-basic/manifest.json")).toBe(true);
    expect(shipsOffline("scores/manifest.json")).toBe(true);
    expect(shipsOffline("sounds/ms-basic/violin/60.mp3")).toBe(true);
    // The sets a musician can choose instead stay online (Settings › Instrument sounds).
    expect(shipsOffline("sounds/ms-basic/sets/violin/ms-basic/60.mp3")).toBe(
      false,
    );
    expect(shipsOffline("assets/run-c-H3KK2X.js.map")).toBe(false);
    expect(shipsOffline("youtube.html")).toBe(false);
    expect(shipsOffline("assets/youtube-BYhI6RHW.js")).toBe(false);
    expect(shipsOffline("assets/tiktok-DbBi9EMS.js")).toBe(false);
  });

  it("sends the live sandbox's headers for its own origin", () => {
    const origins = {
      sandboxOrigin: "plsandbox://sandbox",
      appOrigins: ["capacitor://localhost", "https://localhost"],
    };
    const headers = offlineSandboxHeaders(origins);
    expect(headers["/run.html"]).toEqual(documentHeaders(origins));
    expect(headers["/run.html"]["Content-Security-Policy"]).toContain(
      "connect-src plsandbox://sandbox/sounds/ plsandbox://sandbox/scores/",
    );
    expect(headers["/score.html"]).toEqual(scoreHeaders(origins));
    expect(headers["/sounds/"]["Access-Control-Allow-Origin"]).toBe("*");
    expect(headers["/scores/"]["Access-Control-Allow-Origin"]).toBe("*");
    expect(headers["/assets/"]).toEqual(assetHeaders());
    // HSTS stays in the hosted _headers file: the bundled copy's headers are unchanged for the shipped apps.
    for (const file of Object.values(headers))
      expect(Object.keys(file)).not.toContain("Strict-Transport-Security");
  });
});

describe("sound versions (S-5)", () => {
  it("gives every folder of the library and its top files a short version", async () => {
    const { soundVersions } = await import("./sound-versions.mjs");
    const versions = soundVersions();
    expect(versions[""]).toMatch(/^[0-9a-f]{10}$/);
    for (const folder of ["piano", "drums", "electric-bass", "grooves"])
      expect(versions[folder]).toMatch(/^[0-9a-f]{10}$/);
    expect(soundVersions()).toEqual(versions);
  });
});
