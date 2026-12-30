// The push check's rules that need no repository (scripts/push-check.mjs). The hook itself, in throwaway
// repositories: push-check-where, push-check-main and push-check-what.test.ts.
import { describe, expect, it } from "vitest";
import {
  isCloud,
  isCloudAddress,
  isMarked,
  isOurs,
  isPrivatePath,
  keysIn,
  problems,
} from "./push-check.mjs";

const OURS = "https://github.com/bgoonz/MusicLab.git";
const NONE = "0".repeat(40);
const BRANCH = "refs/heads/claude/tuner";
const MAIN = "refs/heads/main";
const first = "a".repeat(40);
const LONG = "abcdefghijklmnopqrstuvwxyz0123456789ABCDEFGHIJ";
const MIXED = "a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6";

describe("the push check's rules", () => {
  it("know GitHub's address in each spelling", () => {
    for (const url of [
      OURS,
      "https://github.com/bgoonz/MusicLab",
      "git@github.com:bgoonz/MusicLab.git",
      "ssh://git@github.com/bgoonz/MusicLab.git",
    ])
      expect(isOurs(url), url).toBe(true);
    for (const url of [
      "https://github.com.evil.test/bgoonz/MusicLab.git",
      "https://evil.test/github.com/bgoonz/MusicLab.git",
      "https://github.com/bgoonz/MusicLab-copy.git",
      "../MusicLab",
    ])
      expect(isOurs(url), url).toBe(false);
  });
  const folders = [
    "docs/notes/a.md",
    "Docs/Notes/a.md",
    "x/docs/notes/a/b.md",
    "scratch/x.txt",
    "apps/Scratch/x.txt",
  ];
  const files = `secrets.md docs/SECRETS.md secrets.txt .env .ENV a/.env.local .dev.vars .Dev.Vars.prod .envrc prod.env env.local
    .env-backup .env.local/x .env.example/x key.pem k.P8 firebase-adminsdk.json service-account-1.json .local/keys.md .tool-edits/x.js secrets/x.md .secrets
    secrets.md.bak .git-credentials .aws/credentials id_rsa_old id_ed25519_work.pub web.env.local prod.env.bak credentials.json
    play-credentials.json serviceAccountKey.json .claude/settings.local.json`;
  it.each([...folders, ...files.split(/\s+/)])("keeps %s private", (path) =>
    expect(isPrivatePath(path)).toBe(true),
  );
  it.each(
    "apps/web/.env.example docs/notes.md src/env.ts env.d.ts src/scratch.ts packages/protocol/src/secrets.ts docs/keys.md keyboard.json .claude/settings.json src/vite.env.d.ts apps/web/src/services/ai/secrets.ts id_card.ts".split(
      " ",
    ),
  )("lets %s go", (path) => expect(isPrivatePath(path)).toBe(false));

  it.each([
    ["Stripe", `x_sk_${"live_"}madeUpKey00000`],
    ["Stripe webhook", `wh${"sec_"}${LONG}`],
    ["OpenRouter", `sk-or-${"v1-"}${LONG}`],
    ["Anthropic", `sk-ant-${"api03-"}${LONG}`],
    ["OpenAI", `sk-${LONG}`],
    ["OpenAI project", `sk-${"proj-"}${LONG}`],
    ["OpenAI service", `sk-${"svcacct-"}${LONG}`],
    ["Cloudflare", `cf${"ut_"}${LONG}`],
    ["Modal id", `a${"k-"}abcdefghijABCDEFGHIJ12`],
    ["Modal secret", `a${"s-"}abcdefghijABCDEFGHIJ12`],
    ["AWS id", `AK${"IA"}ABCDEFGHIJKLMNOP`],
    ["AWS temporary id", `AS${"IA"}ABCDEFGHIJKLMNOP`],
    [
      "AWS secret",
      `aws_secret_access_${"key="}wJalrXUtnFEMIK7MDENGbPxRfiCYEXAMPLEKEYab`,
    ],
    ["Google key", `AI${"za"}Sy${LONG}`],
    ["Google app", `GOC${"SPX-"}${LONG}`],
    ["Google access", `ya${"29."}${LONG}`],
    ["Google refresh", `1/${"/0"}${LONG}`],
    ["GitHub", `gh${"o_"}${LONG}`],
    ["GitHub fine-grained", `github_${"pat_"}${LONG}`],
    ["Hugging Face", `h${"f_"}${LONG}`],
    ["npm", `np${"m_"}${LONG}`],
    ["Resend", `r${"e_"}abcdefgh_${LONG}`],
    ["PGP", `-----BEGIN PGP ${"PRIVATE"} KEY BLOCK-----`],
    ["RSA", `-----BEGIN RSA ${"PRIVATE"} KEY-----`],
    ["any name's key", `OPENROUTER_PAID_${"KEY="}${MIXED}`],
    [
      "any name's key, in hex",
      `INDEXNOW_${"KEY="}0123456789abcdef0123456789abcdef`,
    ],
    ["any name's token", `turn_api_${"token: "}${MIXED}`],
    ["a yaml setting", `client_${"secret: "}${MIXED}`],
    ["AWS's own file", `"Secret${"AccessKey"}": "${MIXED}"`],
    ["a list", `["STEMS_${"SECRET"}", "${MIXED}"]`],
    ["an address", `postgres://u:${"Sup3r"}S3cretPassw0rd@db.example.test/x`],
    ["a header line", `Authorization: ${"Bearer "}${MIXED}`],
    ["our own secret", `STEMS_${"SECRET="}${LONG}`],
    ["a quoted setting", `"api${'Key": '}"${LONG}"`],
  ])("knows a key: %s", (_, key) =>
    expect(keysIn(`x ${key}\n`).length).toBeGreaterThan(0),
  );
  it.each([
    "sk_live_ and whsec_... are how they start",
    "const token = readTheTokenFromTheRequest(request)",
    "STEMS_SECRET=your-secret-goes-here",
    "const SECRET_PATTERNS = [first, second]",
    "class='as-button-with-a-long-name' task-abcdefghijklmnopqrstuvwxyz",
    "API_KEY: process.env.OPENROUTER_API_KEY",
    'const STORAGE_KEY = "practice-lab-tools-v1"',
    "GITHUB_TOKEN=${{ secrets.GITHUB_TOKEN }}",
    "https://name:password@example.test and http://localhost:5173/@fs/a1",
  ])("isn't fooled by: %s", (text) => expect(keysIn(text)).toEqual([]));
  it.each([
    "Keep-Private: x",
    "keep-private: x",
    "Keep private: x",
    "KEEP PRIVATE",
    "  Keep-Private: x",
    "- Keep-Private: x",
    "**Keep-Private:** x",
    "Keep_Private:x",
  ])("see the mark written as '%s'", (line) =>
    expect(isMarked(`Fix\n\n${line}`)).toBe(true),
  );
  it("see no mark in the middle of a sentence", () =>
    expect(isMarked("Explain what Keep-Private does")).toBe(false));
});

it("reads a very long odd line without stalling", () => {
  const started = performance.now();
  for (const text of ["ak-", "TOKEN", "PASSWORD_=", "a://b:", "key,"])
    keysIn(text.repeat(40_000));
  expect(performance.now() - started).toBeLessThan(5_000);
});

describe("a cloud session", () => {
  const cloud = (
    to: string,
    sha = first,
    was = NONE,
    url = "http://local_proxy@127.0.0.1:4321/git/bgoonz/MusicLab",
  ) => problems({ url, refs: [{ sha, to, was }], cloud: true }).join("\n");

  it("is one only on Claude's own Linux machines: the variable changes nothing on a Mac or a PC", () => {
    const env = { CLAUDE_CODE_REMOTE: "true" };
    expect(isCloud(env, "linux")).toBe(true);
    expect(isCloud(env, "darwin")).toBe(false);
    expect(isCloud(env, "win32")).toBe(false);
    expect(isCloud({}, "linux")).toBe(false);
  });
  it("pushes through its own go-between, to Practice Lab only", () => {
    expect(isCloudAddress(OURS)).toBe(true);
    for (const url of [
      "http://127.0.0.1:4321/git/someone/MusicLab",
      "https://evil.test/git/bgoonz/MusicLab",
      "http://127.0.0.1.evil.test/bgoonz/MusicLab",
    ])
      expect(cloud(BRANCH, first, NONE, url), url).toContain(
        "somewhere other than",
      );
  });
  it("pushes only claude/ branches", () => {
    for (const to of [MAIN, "refs/heads/claude/", "refs/tags/v1"])
      expect(cloud(to), to).toContain("isn't for a cloud session");
  });
});
