// Lists every plan in docs/plans with its status: the first paragraph under its title, which is the only
// place a plan's status is written (docs/rules.md). The docs index lists plans without status, so this is
// how to see them together: `npm run plans` (or `npm run plans -- <word>` to filter by file name or title).
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

/** The title and the first paragraph under it. @param {string} markdown */
export function planStatus(markdown) {
  const lines = markdown.split("\n");
  const titleAt = lines.findIndex((l) => /^# /.test(l));
  const title = titleAt >= 0 ? lines[titleAt].slice(2).trim() : "(no title)";
  const paragraph = [];
  for (const line of lines.slice(titleAt + 1)) {
    if (!line.trim()) {
      if (paragraph.length) break;
      continue;
    }
    if (/^#/.test(line) && !paragraph.length) break;
    paragraph.push(line.trim());
  }
  return { title, status: paragraph.join(" ") || "(no status line)" };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const dir = join(import.meta.dirname, "..", "docs", "plans");
  const filter = (process.argv[2] ?? "").toLowerCase();
  for (const file of readdirSync(dir, { recursive: true })
    .map((f) => f.replaceAll("\\", "/"))
    .filter((f) => f.endsWith(".md") && f !== "README.md")
    .sort()) {
    const { title, status } = planStatus(readFileSync(join(dir, file), "utf8"));
    if (filter && !`${file} ${title}`.toLowerCase().includes(filter)) continue;
    console.log(
      `${title} (docs/plans/${file})\n  ${status.length > 400 ? `${status.slice(0, 400)}…` : status}\n`,
    );
  }
}
