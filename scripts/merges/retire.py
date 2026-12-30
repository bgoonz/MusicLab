#!/usr/bin/env python3
"""Take a template out because it was merged into another ("retired"), following the checklist in
docs/plans/template-reduction.md ("The checklist for taking one template out"). Run from the repo root:

    python3 scripts/merges/retire.py '{"file": "fretboard-finder", "into": "fretboard-shapes",
      "preset": {"tool": "finder"}, "keys": {"mode": "finderMode"}, "date": "11 December 2026",
      "plan": "docs/plans/template-reduction-2.md"}'

It removes the file, its test, its pictures, its practice route, public page, search text and picture
entries and its README row; moves its search words to the survivor; adds it to RETIRED_TEMPLATES (with
RETIRED_PRESETS and RETIRED_KEYS when given) and points templates retired into it at the survivor; and adds
the redirects. Old public addresses open the survivor with the preset (the ?settings= link format), so a
visitor lands in the right mode. What it can't know (tests, other mentions) the final grep lists.
"""

from __future__ import annotations

import base64
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def read(path: str) -> str:
    return (ROOT / path).read_text()


def write(path: str, text: str) -> None:
    (ROOT / path).write_text(text)


def entry_span(s: str, start: int) -> int:
    """Index just past the value that starts after the colon at or after `start` (and its comma)."""
    j = s.index(":", start) + 1
    depth, quote = 0, None
    while j < len(s):
        c = s[j]
        if quote:
            if c == "\\":
                j += 2
                continue
            if c == quote:
                quote = None
        elif c in "\"'`":
            quote = c
        elif s.startswith("//", j):
            j = s.index("\n", j)
            continue
        elif s.startswith("/*", j):
            j = s.index("*/", j) + 2
            continue
        elif c in "([{":
            depth += 1
        elif c in ")]}":
            depth -= 1
            if depth < 0:
                break
        elif c == "," and depth == 0:
            j += 1
            break
        j += 1
    while j < len(s) and s[j] in " \t":
        j += 1
    if j < len(s) and s[j] == "\n":
        j += 1
    return j


def entry_pattern(key: str) -> re.Pattern:
    keys = f'"{re.escape(key)}"' + ("" if "-" in key else f"|{re.escape(key)}")
    return re.compile(rf"^ *(?:{keys}):", re.M)


def drop_entries(s: str, key: str) -> tuple[str, int]:
    """Remove every `"key": value,` object entry."""
    n = 0
    pattern = entry_pattern(key)
    while m := pattern.search(s):
        s = s[: m.start()] + s[entry_span(s, m.start()) :]
        n += 1
    return s, n


def block_end(s: str, i: int) -> int:
    depth, j, quote = 0, i, None
    while j < len(s):
        c = s[j]
        if quote:
            if c == "\\":
                j += 2
                continue
            if c == quote:
                quote = None
        elif c in "\"'`":
            quote = c
        elif s.startswith("//", j):
            j = s.index("\n", j)
            continue
        elif c in "([{":
            depth += 1
        elif c in ")]}":
            depth -= 1
            if depth == 0:
                return j + 1
        j += 1
    raise ValueError("unbalanced")


def settings_param(preset: dict) -> str:
    raw = json.dumps(preset, separators=(",", ":")).encode()
    return base64.urlsafe_b64encode(raw).decode().rstrip("=")


def slug_of(file: str) -> str:
    m = re.search(rf'^ *(?:"{re.escape(file)}"|{re.escape(file)}): "([^"]+)",', read("apps/web/src/library/practice-pages/practice-routes.ts"), re.M)
    assert m, f"no practice route for {file}"
    return m.group(1)


def add_to_object(s: str, const: str, line: str, comment: str | None) -> str:
    """Add `line` before the closing brace of `export const CONST … = { … };`."""
    start = s.index(f"export const {const}")
    brace = s.index("= {", start) + 2
    end = block_end(s, brace) - 1
    head = s[:end].rstrip(" ")
    add = (f"  // {comment}\n" if comment and comment not in s[brace:end] else "") + f"  {line}\n"
    return head + add + s[end:]


def retire(spec: dict) -> None:
    file, into = spec["file"], spec["into"]
    date = spec.get("date", "11 December 2026")
    slug, into_slug = slug_of(file), slug_of(into)
    preset = spec.get("preset", {})
    query = f"?settings={settings_param(preset)}" if preset else ""
    done = []
    for path in [
        f"templates/{file}.html",
        f"templates/{file}.test.ts",
        f"apps/web/public/social/{slug}.jpg",
        f"apps/web/public/social/thumbs/{slug}.webp",
    ]:
        if (ROOT / path).exists():
            subprocess.run(["git", "rm", "-q", path], cwd=ROOT, check=True)
            done.append(f"rm {path}")

    p = "apps/web/src/library/practice-pages/practice-routes.ts"
    s = read(p)
    s2 = re.sub(rf'^ *(?:"{re.escape(file)}"|{re.escape(file)}): "{re.escape(slug)}",\n', "", s, flags=re.M)
    assert s2 != s
    write(p, s2)

    p = "apps/web/src/library/practice-pages/seo.ts"
    s = read(p)
    k = s.index(f'...practiceRoute("{file}")')
    start = s.rindex("{", 0, k)
    end = block_end(s, start)
    start = s.rindex("\n", 0, start) + 1
    while s[end] in ", ":
        end += 1
    if s[end] == "\n":
        end += 1
    write(p, s[:start] + s[end:])

    # Search words move to the survivor.
    p = "apps/web/src/library/templates/template-match.ts"
    s = read(p)
    m = entry_pattern(file).search(s)
    if m:
        words = re.findall(r'"([^"]+)"', s[s.index(":", m.start()) : entry_span(s, m.start())])
        target = entry_pattern(into).search(s)
        if not target:
            # The survivor had no list: the retired one's becomes its.
            s = s[: m.start()] + re.sub(rf'^( *)"?{re.escape(file)}"?:', rf'\1"{into}":', s[m.start() :], count=1)
        else:
            s, _ = drop_entries(s, file)
            target = entry_pattern(into).search(s)
            open_at = s.index("[", target.start())
            close_at = block_end(s, open_at) - 1
            have = set(re.findall(r'"([^"]+)"', s[open_at:close_at]))
            new = [w for w in words if w not in have]
            body = s[open_at + 1 : close_at].rstrip()
            if body and not body.endswith(","):
                body += ","
            s = s[: open_at + 1] + body + "".join(f'\n    "{w}",' for w in new) + "\n  " + s[close_at:]
        write(p, s)
        done.append(f"search words moved: {len(words)}")

    for p, required in [("apps/web/src/library/practice-pages/search-details.ts", True), ("scripts/pictures/template-images.ts", False)]:
        s, n = drop_entries(read(p), file)
        assert n or not required, (p, file)
        write(p, s)
        done.append(f"{p.split('/')[-1]}: {n}")

    p = "templates/README.md"
    s = read(p)
    s2 = re.sub(rf"^\| `{re.escape(file)}` +\|.*\n", "", s, flags=re.M)
    done.append("README row" if s2 != s else "NO README ROW")
    write(p, s2)

    p = "apps/web/src/library/templates/templates.ts"
    s = read(p)
    comment = f"{date}, Bryan ({spec.get('plan', 'docs/plans/template-reduction-2.md')})"
    # Templates retired into this one now lead to the survivor.
    s = re.sub(rf'^(  "?[\w-]+"?: )"{re.escape(file)}",$', rf'\1"{into}",', s, flags=re.M)
    s = add_to_object(s, "RETIRED_TEMPLATES", f'"{file}": "{into}",', comment)
    if preset:
        s = add_to_object(s, "RETIRED_PRESETS", f'"{file}": {json.dumps(preset, separators=(", ", ": "))},', comment)
    if spec.get("keys"):
        s = add_to_object(s, "RETIRED_KEYS", f'"{file}": {json.dumps(spec["keys"], separators=(", ", ": "))},', comment)
    write(p, s)

    redirects = [
        (f"/practice/{slug}", f"/practice/{into_slug}{query}"),
        (f"/templates/{file}", f"/templates/{into}{query}"),
        (f"/templates/{file}/edit", f"/templates/{into}/edit"),
    ]
    p = "firebase.json"
    s = read(p)
    # Old redirects that led to the retired template's pages now lead to the survivor's.
    s = s.replace(f'"destination": "/practice/{slug}"', f'"destination": "/practice/{into_slug}{query}"')
    s = s.replace(f'"destination": "/templates/{file}/edit"', f'"destination": "/templates/{into}/edit"')
    s = s.replace(f'"destination": "/templates/{file}"', f'"destination": "/templates/{into}{query}"')
    m = list(re.finditer(r'\{\s*"source": "/(?:templates|practice)/[^"]*",\s*"destination": "[^"]*",\s*"type": 301\s*\}', s))[-1]
    indent = s[s.rindex("\n", 0, m.start()) + 1 : m.start()]
    add = "".join(
        f',\n{indent}{{\n{indent}  "source": "{a}",\n{indent}  "destination": "{b}",\n{indent}  "type": 301\n{indent}}}'
        for a, b in redirects
    )
    write(p, s[: m.end()] + add + s[m.end() :])
    json.loads(read(p))

    subprocess.run(
        ["pnpm", "exec", "prettier", "--write", "apps/web/src/library/templates/templates.ts", "apps/web/src/library/templates/template-match.ts",
         "apps/web/src/library/practice-pages/seo.ts", "apps/web/src/library/practice-pages/search-details.ts"],
        cwd=ROOT, check=True, capture_output=True,
    )
    print(file, "→", into, done)
    left = subprocess.run(
        ["grep", "-rln", file, "apps", "packages", "scripts", "tests", "templates", "--exclude-dir=node_modules",
         "--exclude-dir=dist", "--exclude-dir=merges"],
        cwd=ROOT, capture_output=True, text=True,
    ).stdout.split()
    print("  still named in:", ", ".join(left) or "nothing")


if __name__ == "__main__":
    for arg in sys.argv[1:]:
        retire(json.loads(arg))
