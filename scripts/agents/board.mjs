// The claims board: a read-only page for watching who holds which files and the live feed of grants,
// refusals, releases and cleared stale claims (scripts/agents/claim.mjs). `npm run board` serves it on 127.0.0.1 only
// (default port 5799, `--port <n>` for another) and also prints new feed lines in the terminal. The page refreshes
// itself every 2 seconds. It never changes a claim: the store is opened read-only and only GET is answered.
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync, watchFile } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { pathToFileURL } from "node:url";
import { sharedDir } from "../machine/shared-dir.mjs";

/** The last `n` lines of the feed, newest last. @param {string} dir */
export function feedTail(dir, n = 200) {
  const file = join(dir, "claims-feed.log");
  if (!existsSync(file)) return [];
  return readFileSync(file, "utf8").split("\n").filter(Boolean).slice(-n);
}

/** Live claims, read-only: expired ones and ones whose worktree is gone are shown as stale, not removed. @param {string} dir */
export function boardClaims(dir, now = Date.now()) {
  const file = join(dir, "claims.db");
  if (!existsSync(file)) return [];
  const db = new DatabaseSync(file, { readOnly: true, timeout: 1000 });
  try {
    return /** @type {any[]} */ (
      db.prepare("SELECT * FROM claims ORDER BY created").all()
    ).map((c) => ({
      path: c.path,
      label: c.label,
      branch: c.branch,
      worktree: c.worktree,
      intent: c.intent,
      since: new Date(c.created).toISOString(),
      until: new Date(c.expires).toISOString(),
      stale: c.expires <= now || !existsSync(c.worktree),
    }));
  } finally {
    db.close();
  }
}

const PAGE = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Claims board</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  body { font: 14px/1.45 -apple-system, system-ui, sans-serif; margin: 24px; color: #16181d; background: #fafaf7; }
  h1 { font-size: 18px; margin: 0 0 4px; } h2 { font-size: 15px; margin: 24px 0 8px; }
  .muted { color: #6b6f78; } table { border-collapse: collapse; width: 100%; }
  th, td { text-align: left; padding: 6px 8px; border-bottom: 1px solid #e3e3dc; vertical-align: top; }
  th { font-weight: 600; } code, pre { font: 12.5px ui-monospace, SFMono-Regular, Menlo, monospace; }
  tr.stale td { color: #9a9ea6; text-decoration: line-through; }
  pre { background: #fff; border: 1px solid #e3e3dc; padding: 12px; max-height: 60vh; overflow: auto; white-space: pre-wrap; }
  .refused { color: #b42318; } .claimed { color: #16181d; } .released, .cleared { color: #6b6f78; } .error { color: #b54708; }
  @media (prefers-color-scheme: dark) { body { background: #16181d; color: #f1f1ec; } pre { background: #1e2026; border-color: #33363d; }
    th, td { border-color: #33363d; } .claimed { color: #f1f1ec; } .refused { color: #f97066; } }
</style></head><body>
<h1>Claims board</h1>
<div class="muted">Who holds which files, and every grant, refusal and release. Read-only; refreshes every 2 seconds. <span id="at"></span></div>
<h2>Current claims (<span id="count">0</span>)</h2>
<table><thead><tr><th>Path</th><th>Held by</th><th>Branch</th><th>Why</th><th>Until (UTC)</th></tr></thead><tbody id="claims"></tbody></table>
<h2>Feed (newest at the bottom)</h2>
<pre id="feed"></pre>
<script>
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
async function tick() {
  try {
    const [claims, feed] = await Promise.all([fetch("/claims.json").then((r) => r.json()), fetch("/feed.json").then((r) => r.json())]);
    document.getElementById("count").textContent = claims.filter((c) => !c.stale).length;
    document.getElementById("claims").innerHTML = claims.length
      ? claims.map((c) => '<tr class="' + (c.stale ? "stale" : "") + '"><td><code>' + esc(c.path) + "</code></td><td>" + esc(c.label) +
          "</td><td><code>" + esc(c.branch) + "</code></td><td>" + esc(c.intent) + "</td><td>" + esc(c.until.slice(11, 16)) + (c.stale ? " (stale)" : "") + "</td></tr>").join("")
      : '<tr><td colspan="5" class="muted">No claims.</td></tr>';
    const pre = document.getElementById("feed");
    const atBottom = pre.scrollTop + pre.clientHeight >= pre.scrollHeight - 4;
    pre.innerHTML = feed.map((l) => { const kind = (l.split(/\\s+/)[1] || "").trim(); return '<span class="' + esc(kind) + '">' + esc(l) + "</span>"; }).join("\\n") || '<span class="muted">No events yet.</span>';
    if (atBottom) pre.scrollTop = pre.scrollHeight;
    document.getElementById("at").textContent = "Updated " + new Date().toLocaleTimeString() + ".";
  } catch (e) { document.getElementById("at").textContent = "Can't reach the board: " + e.message; }
}
tick(); setInterval(tick, 2000);
</script></body></html>`;

/** @param {string} dir */
export function boardServer(dir) {
  return createServer((req, res) => {
    const headers = {
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    };
    if (req.method !== "GET") {
      res.writeHead(405, { ...headers, allow: "GET" }).end("Read-only.");
      return;
    }
    try {
      const url = new URL(req.url ?? "/", "http://127.0.0.1");
      if (url.pathname === "/") {
        res
          .writeHead(200, {
            ...headers,
            "content-type": "text/html; charset=utf-8",
            "content-security-policy":
              "default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'",
          })
          .end(PAGE);
      } else if (url.pathname === "/claims.json") {
        res
          .writeHead(200, { ...headers, "content-type": "application/json" })
          .end(JSON.stringify(boardClaims(dir)));
      } else if (url.pathname === "/feed.json") {
        res
          .writeHead(200, { ...headers, "content-type": "application/json" })
          .end(JSON.stringify(feedTail(dir)));
      } else res.writeHead(404, headers).end("Not found.");
    } catch (error) {
      res
        .writeHead(500, headers)
        .end(String(error instanceof Error ? error.message : error));
    }
  });
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const i = process.argv.indexOf("--port");
  const port = Number(i >= 0 ? process.argv[i + 1] : 5799);
  const dir = sharedDir(process.cwd());
  boardServer(dir).listen(port, "127.0.0.1", () => {
    console.log(
      `Claims board: http://127.0.0.1:${port}  (read-only; Ctrl-C to stop). New feed lines follow:\n`,
    );
    const file = join(dir, "claims-feed.log");
    let seen = existsSync(file) ? statSync(file).size : 0;
    for (const line of feedTail(dir, 10)) console.log(line);
    watchFile(file, { interval: 1000 }, (cur) => {
      if (cur.size < seen) seen = 0;
      if (cur.size === seen) return;
      const text = readFileSync(file, "utf8").slice(seen);
      seen = cur.size;
      process.stdout.write(text);
    });
  });
}
