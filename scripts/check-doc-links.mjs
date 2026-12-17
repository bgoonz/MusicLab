#!/usr/bin/env node
// Checks every relative link in the repository's Markdown files: the target must exist, and a
// #fragment pointing into a Markdown file must match one of its headings (GitHub's slug rules).
// Usage: node scripts/check-doc-links.mjs   (exit code 1 when a link is broken)
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, normalize } from "node:path";

const files = execFileSync(
  "git",
  ["ls-files", "-z", "--cached", "--others", "--exclude-standard", "*.md"],
  { encoding: "utf8" },
)
  .split("\0")
  .filter(
    (f) =>
      f &&
      !f.includes("node_modules/") &&
      !f.startsWith(".claude/worktrees/") &&
      existsSync(f),
  );

function linkLabels(text) {
  let out = "";
  let i = 0;
  while (i < text.length) {
    const open = text.indexOf("[", i);
    if (open < 0) return out + text.slice(i);
    const labelEnd = text.indexOf("]", open + 1);
    if (labelEnd < 0 || text[labelEnd + 1] !== "(") {
      out += text.slice(i, open + 1);
      i = open + 1;
      continue;
    }
    const hrefEnd = text.indexOf(")", labelEnd + 2);
    if (hrefEnd < 0) {
      out += text.slice(i, open + 1);
      i = open + 1;
      continue;
    }
    out += text.slice(i, open) + text.slice(open + 1, labelEnd);
    i = hrefEnd + 1;
  }
  return out;
}

function withoutTags(text) {
  let out = "";
  let i = 0;
  while (i < text.length) {
    const lt = text.indexOf("<", i);
    if (lt < 0) return out + text.slice(i);
    const gt = text.indexOf(">", lt + 1);
    if (gt < 0) return out + text.slice(lt);
    out += text.slice(i, lt);
    i = gt + 1;
  }
  return out;
}

const slugCache = new Map();
function slugs(file) {
  if (slugCache.has(file)) return slugCache.get(file);
  const seen = new Map();
  const out = new Set();
  let fence = false;
  for (const line of readFileSync(file, "utf8").split("\n")) {
    if (/^\s*(```|~~~)/.test(line)) fence = !fence;
    if (fence) continue;
    const m = /^#{1,6}\s+(.*?)\s*#*\s*$/.exec(line);
    if (!m) continue;
    let slug = linkLabels(withoutTags(m[1]))
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s_-]/gu, "")
      .replace(/\s/g, "-");
    const n = seen.get(slug) ?? 0;
    seen.set(slug, n + 1);
    out.add(n ? `${slug}-${n}` : slug);
  }
  // Explicit anchors: <a id="..."> or <a name="...">
  for (const m of readFileSync(file, "utf8").matchAll(
    /<a\s+(?:id|name)="([^"]+)"/g,
  ))
    out.add(m[1]);
  slugCache.set(file, out);
  return out;
}

const broken = [];
let checked = 0;
for (const file of files) {
  let fence = false;
  readFileSync(file, "utf8")
    .split("\n")
    .forEach((line, i) => {
      if (/^\s*(```|~~~)/.test(line)) fence = !fence;
      if (fence) return;
      const text = line.replace(/`[^`]*`/g, "");
      for (const m of text.matchAll(/\]\(<?([^)\s>]+)>?(?:\s+"[^"]*")?\)/g)) {
        const url = m[1];
        if (/^[a-z][a-z0-9+.-]*:/i.test(url) || url.startsWith("/")) continue;
        checked++;
        const [rawPath, frag] = url.split("#");
        let target = file;
        if (rawPath) {
          let path;
          try {
            path = decodeURIComponent(rawPath);
          } catch {
            path = rawPath;
          }
          target = normalize(join(dirname(file), path));
          if (!existsSync(target)) {
            broken.push(`${file}:${i + 1}: ${url} (no such file)`);
            continue;
          }
        }
        if (frag && target.endsWith(".md") && statSync(target).isFile()) {
          let f;
          try {
            f = decodeURIComponent(frag);
          } catch {
            f = frag;
          }
          if (!slugs(target).has(f.toLowerCase()))
            broken.push(`${file}:${i + 1}: ${url} (no heading #${frag})`);
        }
      }
    });
}

console.log(
  `${files.length} Markdown files, ${checked} relative links, ${broken.length} broken.`,
);
for (const b of broken) console.log(`  ${b}`);
process.exit(broken.length ? 1 : 0);
