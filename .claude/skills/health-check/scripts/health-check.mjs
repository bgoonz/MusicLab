#!/usr/bin/env node
/**
 * The health check's own facts, the ones that need no sign-in (docs/features/operations/health-check.md):
 * the three live deploy markers against `main`, the newest golden-path report, public addresses that
 * should answer, and the paid OpenRouter key's limit and expiry as the Worker has them.
 *
 *   node .claude/skills/health-check/scripts/health-check.mjs          # readable lines
 *   node .claude/skills/health-check/scripts/health-check.mjs --json   # the same, as JSON
 *
 * It only reads: GET requests to public addresses and local git. It judges nothing: the thresholds
 * live in docs/features/operations/health-check.md only, and the skill compares these numbers with them.
 * It never reads .env, apps/web/.env.local or apps/worker/.dev.vars.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const root = execFileSync("git", ["rev-parse", "--show-toplevel"], {
  encoding: "utf8",
}).trim();
const config = JSON.parse(readFileSync(join(root, "deploy.json"), "utf8"));
const site = config.siteUrl.replace(/\/$/, "");
const sandbox = config.sandboxOrigin.replace(/\/$/, "");
const worker = config.freeApi.replace(/\/$/, "");

const git = (...args) =>
  execFileSync("git", ["-C", root, ...args], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }).trim();
const tryGit = (...args) => {
  try {
    return git(...args);
  } catch {
    return null;
  }
};

/**
 * What each part is built from, roughly (scripts/deploy.mjs, rules.md "Deploying"): a commit on `main`
 * after the live one that touches these paths is merged work not yet live for that part.
 */
const PARTS = {
  app: {
    marker: `${site}/deploy-meta.json`,
    paths: [
      "apps/web",
      "packages",
      "templates",
      "deploy.json",
      "scripts/build-prod.mjs",
    ],
  },
  sandbox: {
    marker: `${sandbox}/deploy-meta.json`,
    paths: ["apps/sandbox", "packages/sdk", "packages/protocol"],
  },
  worker: {
    marker: `${worker}/deploy-meta`,
    paths: [
      "apps/worker",
      "packages/generator",
      "packages/sdk/REFERENCE.md",
      "packages/protocol",
      "templates",
    ],
  },
};

async function get(url, { json = false } = {}) {
  const started = Date.now();
  try {
    const response = await fetch(
      `${url}${url.includes("?") ? "&" : "?"}hc=${started}`,
      {
        cache: "no-store",
        headers: { "cache-control": "no-cache" },
        redirect: "manual",
        signal: AbortSignal.timeout(15000),
      },
    );
    const ms = Date.now() - started;
    const body =
      json && response.ok ? await response.json().catch(() => null) : null;
    return { url, status: response.status, ms, body };
  } catch (error) {
    return {
      url,
      status: 0,
      ms: Date.now() - started,
      error: String(error?.message ?? error),
    };
  }
}

const mainHead = git("rev-parse", "main");
const mainShort = mainHead.slice(0, 8);

async function marker(part) {
  const { marker: url, paths } = PARTS[part];
  const got = await get(url, { json: true });
  const commit = typeof got.body?.commit === "string" ? got.body.commit : null;
  const out = {
    part,
    url,
    status: got.status,
    error: got.error,
    commit: commit?.slice(0, 8) ?? null,
    deployedAt: got.body?.deployedAt ?? null,
    change: got.body?.change ?? null,
  };
  if (!commit) return out;
  const full = tryGit("rev-parse", "--verify", "--quiet", `${commit}^{commit}`);
  out.knownLocally = Boolean(full);
  if (!full) return out;
  out.onMain = tryGit("merge-base", "--is-ancestor", full, "main") !== null;
  out.isMainHead = full === mainHead;
  if (out.onMain) {
    out.commitsBehindMain = Number(git("rev-list", "--count", `${full}..main`));
    const log = git(
      "log",
      "--no-merges",
      "--format=%h%x09%cI%x09%s",
      `${full}..main`,
      "--",
      ...paths,
    );
    out.undeployed = log
      ? log.split("\n").map((line) => {
          const [hash, when, subject] = line.split("\t");
          return { hash, when, subject };
        })
      : [];
    // How long merged work has waited: when the first commit on main's own line (a merge, usually)
    // that brought this part's files in landed, not when its branch commits were written.
    const landed = git(
      "log",
      "--first-parent",
      "--format=%cI",
      `${full}..main`,
      "--",
      ...paths,
    )
      .split("\n")
      .filter(Boolean)
      .at(-1);
    out.waitingHours = landed
      ? Math.round((Date.now() - Date.parse(landed)) / 3_600_000)
      : 0;
  }
  return out;
}

/** The newest .cache/golden-path/latest.md in any checkout of this repository (deploys run in worktrees). */
function goldenPath() {
  const folders = git("worktree", "list", "--porcelain")
    .split("\n")
    .filter((line) => line.startsWith("worktree "))
    .map((line) => line.slice("worktree ".length));
  const reports = folders
    .map((folder) => join(folder, ".cache/golden-path/latest.md"))
    .filter((file) => existsSync(file))
    .map((file) => {
      const text = readFileSync(file, "utf8");
      const line =
        text
          .split("\n")
          .reverse()
          .find((l) => l.startsWith("Golden path ")) ?? "";
      const m = line.match(
        /^Golden path (\d{4}-\d\d-\d\d \d\d:\d\d) UTC: (\d+)\/(\d+) passed \(([^)]*)\), app (\w+), sandbox (\w+)\./,
      );
      return {
        file,
        summary: line,
        when: m ? `${m[1]} UTC` : null,
        at: m
          ? Date.parse(`${m[1].replace(" ", "T")}:00Z`)
          : statSync(file).mtimeMs,
        passed: m ? Number(m[2]) : null,
        total: m ? Number(m[3]) : null,
        browsers: m ? m[4] : null,
        app: m ? m[5] : null,
        sandbox: m ? m[6] : null,
        failed: /FAILED:/.test(line),
        unfinished: /NOT FINISHED/.test(line),
      };
    })
    .sort((a, b) => b.at - a.at);
  const newest = reports[0];
  if (!newest) return null;
  return {
    ...newest,
    ageHours: Math.round((Date.now() - newest.at) / 3_600_000),
    fullRun: newest.browsers === "chromium, webkit, firefox",
  };
}

/** The paid key's limit and expiry as the Worker has them (apps/worker/src/admin/admin-reports.ts). */
function paidKey() {
  const source = readFileSync(
    join(root, "apps/worker/src/admin/admin-reports.ts"),
    "utf8",
  );
  const m = source.match(
    /PAID_KEY\s*=\s*\{\s*limitUsd:\s*(\d+),\s*expiresOn:\s*"([\d-]+)"/,
  );
  if (!m) return null;
  const expiresOn = m[2];
  const days = Math.ceil(
    (Date.parse(`${expiresOn}T23:59:59Z`) - Date.now()) / 86_400_000,
  );
  return { limitUsd: Number(m[1]), expiresOn, daysToExpiry: days };
}

/** The free-AI cap as wrangler.toml sets it (the spend itself needs a staff sign-in: Admin Home). */
function freeCap() {
  const toml = readFileSync(join(root, "apps/worker/wrangler.toml"), "utf8");
  const monthly = toml.match(/^MONTHLY_CAP_USD\s*=\s*"(\d+(?:\.\d+)?)"/m);
  const launch = toml.match(/^LAUNCH_CAP_USD\s*=\s*"(\d+(?:\.\d+)?)"/m);
  return {
    monthlyUsd: monthly ? Number(monthly[1]) : null,
    launchUsd: launch ? Number(launch[1]) : null,
  };
}

const PINGS = [
  { name: "Home page", url: `${site}/`, expect: 200 },
  { name: "Templates page", url: `${site}/templates`, expect: 200 },
  { name: "Made-up page", url: `${site}/no-such-page`, expect: 404 },
  { name: "Sitemap", url: `${site}/sitemap.xml`, expect: 200 },
  {
    name: "Google verification file",
    url: `${site}/googled2b1865dedd985a4.html`,
    expect: 200,
  },
  {
    name: "Bing verification file",
    url: `${site}/BingSiteAuth.xml`,
    expect: 200,
  },
  {
    name: "Sandbox sound manifest",
    url: `${sandbox}/sounds/ms-basic/manifest.json`,
    expect: 200,
  },
  { name: "Worker /free/offer", url: `${worker}/free/offer`, expect: 200 },
];

const [markers, pings] = await Promise.all([
  Promise.all(Object.keys(PARTS).map(marker)),
  Promise.all(PINGS.map(async (p) => ({ ...p, ...(await get(p.url)) }))),
]);
const report = {
  checkedAt: new Date().toISOString(),
  main: { head: mainShort, subject: git("log", "-1", "--format=%s", "main") },
  markers,
  goldenPath: goldenPath(),
  pings: pings.map(({ name, url, expect, status, ms, error }) => ({
    name,
    url,
    expect,
    status,
    ms,
    ok: status === expect,
    error,
  })),
  paidKey: paidKey(),
  freeCap: freeCap(),
};

if (process.argv.includes("--json")) {
  console.log(JSON.stringify(report, null, 2));
} else {
  const lines = [
    `Health facts ${report.checkedAt} · main ${mainShort} (${report.main.subject})`,
    "",
  ];
  for (const m of markers) {
    if (!m.commit) {
      lines.push(
        `${m.part}: marker unreadable (HTTP ${m.status}${m.error ? `, ${m.error}` : ""}) ${m.url}`,
      );
      continue;
    }
    const where = !m.knownLocally
      ? "NOT in this repository"
      : !m.onMain
        ? "NOT on main"
        : m.isMainHead
          ? "= main"
          : `on main, ${m.commitsBehindMain} commits behind; ${m.undeployed.length} touch this part` +
            (m.undeployed.length ? ` (on main for ${m.waitingHours} h)` : "");
    lines.push(
      `${m.part}: ${m.commit} deployed ${m.deployedAt ?? "(the Worker marker has no time)"} · ${where}`,
    );
    for (const u of m.undeployed?.slice(0, 8) ?? [])
      lines.push(`    not live: ${u.hash} ${u.subject}`);
    if ((m.undeployed?.length ?? 0) > 8)
      lines.push(`    … and ${m.undeployed.length - 8} more`);
  }
  lines.push("");
  const g = report.goldenPath;
  lines.push(
    g
      ? `Golden path (${g.ageHours} h old, ${g.file}):\n    ${g.summary}`
      : "Golden path: no report found in any checkout",
  );
  lines.push("");
  for (const p of report.pings)
    lines.push(
      `${p.ok ? "answers" : "WRONG  "} ${p.status} (want ${p.expect}) ${p.ms} ms  ${p.name}  ${p.url}${p.error ? `  ${p.error}` : ""}`,
    );
  lines.push("");
  const k = report.paidKey;
  lines.push(
    k
      ? `Paid key: $${k.limitUsd} total limit, expires ${k.expiresOn}, ${k.daysToExpiry} days left`
      : "Paid key: PAID_KEY not found in admin-reports.ts",
  );
  lines.push(
    `Free AI cap: $${report.freeCap.monthlyUsd}/month (launch period $${report.freeCap.launchUsd}); spend is on Admin Home (signed in)`,
  );
  console.log(lines.join("\n"));
}
