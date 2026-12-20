#!/usr/bin/env python3
"""Build one template out of several, each old tool whole as a mode (docs/plans/template-reduction-2.md).

A merge spec (one file per merged template in this folder, e.g. ear_trainer.py) describes the modes, the
manifest and how the shared settings reach each mode, then calls build(). Run it from the repository root:

    python3 scripts/merges/ear_trainer.py

The old tools are read from git at the spec's `rev` (the commit before the merge), so a spec can be run
again after the old files are gone. What the merged file does:

- Each old tool's markup sits in <template id="tpl-NAME">; the active one is cloned into #stage, so its
  ids are unique and its script finds its own elements.
- Each old tool's CSS is scoped with :root[data-ATTR="NAME"], so two tools' rules never meet.
- Each old tool's script runs whole inside a function (`__mode` is the harness's handle), with a lab of its own: lab.save/lab.load read and
  write its own slot of one saved object, its settings come from settingsFor(NAME), and the listeners it
  adds (on… methods, lab.clock.every), its timers and its document listeners are dropped when another
  mode takes over. Leaving a mode also stops the clock, all sound and the microphone.
- A mode that has no saved data of its own starts from what its old tool saved (lab.carried()).
- A row of aria-pressed buttons at the top switches modes; a manifest setting (`attr`) picks the mode a
  routine opens.
"""

from __future__ import annotations

import json
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def source(file: str, rev: str | None) -> str:
    """A template as it was at `rev` (or as it is now, when rev is None)."""
    if rev is None:
        return (ROOT / "templates" / f"{file}.html").read_text()
    return subprocess.run(
        ["git", "show", f"{rev}:templates/{file}.html"],
        cwd=ROOT,
        check=True,
        capture_output=True,
        text=True,
    ).stdout


def parts(html: str) -> tuple[dict, str, str, str]:
    """(manifest, style, markup, script) of a single-tool template."""
    manifest = json.loads(
        re.search(r'<script type="application/lab-manifest">(.*?)</script>', html, re.S).group(1)
    )
    style_match = re.search(r"<style>\n(.*?)</style>", html, re.S)
    style = style_match.group(1) if style_match else ""
    rest = html[style_match.end():] if style_match else html[html.index("</script>") + 9:]
    markup = rest[: rest.index("\n<script>")].strip("\n")
    script = re.search(r"\n<script>\n(.*?)</script>", rest, re.S).group(1)
    return manifest, style, markup, script


def _split_top(text: str, sep: str = ",") -> list[str]:
    out, depth, cur = [], 0, ""
    for ch in text:
        if ch in "([":
            depth += 1
        elif ch in ")]":
            depth -= 1
        if ch == sep and depth == 0:
            out.append(cur)
            cur = ""
        else:
            cur += ch
    out.append(cur)
    return out


def scope_css(css: str, prefix: str) -> str:
    """Every selector of `css` under `prefix`; :root and html rules become the prefix itself."""
    css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
    n = len(css)

    def scoped(selector: str) -> str:
        selector = " ".join(selector.split())
        for top in (":root", "html", "body"):
            if selector == top:
                return prefix
            if selector.startswith(top + " "):
                return prefix + selector[len(top):]
        return f"{prefix} {selector}"

    def block(i: int, depth: int):
        res = []
        while i < n:
            j = css.find("{", i)
            k = css.find("}", i)
            if k != -1 and (j == -1 or k < j):
                return res, k + 1
            if j == -1:
                break
            prelude = css[i:j].strip()
            pad = "  " * depth
            if prelude.startswith(("@media", "@supports", "@container")):
                inner, i = block(j + 1, depth + 1)
                res.append(f"{pad}{prelude} {{\n" + "".join(inner) + f"{pad}}}\n")
                continue
            if prelude.startswith("@keyframes"):
                # Keyframes stay global (their names are the old tool's own).
                end = j + 1
                level = 1
                while level:
                    end += 1
                    level += {"{": 1, "}": -1}.get(css[end - 1], 0)
                res.append(pad + css[i:end].strip() + "\n")
                i = end
                continue
            end = css.index("}", j)
            body = css[j + 1 : end]
            selectors = [scoped(s) for s in _split_top(prelude) if s.strip()]
            decls = [d.strip() for d in body.split(";") if d.strip()]
            sel_text = ",\n".join(pad + s if idx else s for idx, s in enumerate(selectors))
            res.append(pad + sel_text + " {\n" + "".join(pad + "  " + d + ";\n" for d in decls) + pad + "}\n")
            i = end + 1
        return res, n

    rules, _ = block(0, 1)
    return "".join(r if r.startswith("  ") else "  " + r for r in rules)


# The old scripts' timers and document/window listeners become the mode's own.
SCRIPT_SWAPS = [
    ("window.setTimeout", "setTimeout"),
    ("window.clearTimeout", "clearTimeout"),
    ("window.setInterval", "setInterval"),
    ("window.clearInterval", "clearInterval"),
    ("window.matchMedia", "matchMedia"),
    ("window.devicePixelRatio", "devicePixelRatio"),
    ('document.addEventListener("keydown",', '__mode.on(document, "keydown",'),
    ('document.addEventListener("keyup",', '__mode.on(document, "keyup",'),
    ('document.addEventListener("visibilitychange",', '__mode.on(document, "visibilitychange",'),
    ('window.addEventListener("resize",', '__mode.on(window, "resize",'),
    ('window.addEventListener("keydown",', '__mode.on(window, "keydown",'),
]


def wrap_script(
    fn: str,
    script: str,
    tail: str = "",
    swaps: list[tuple[str, str]] = (),
    globals_: dict[str, bool] | None = None,
) -> str:
    """The old script as function `fn`. `__mode` is the harness's handle on the mode (the old scripts use
    `mode` themselves). `globals_`: names tests and the console reach as window globals while this mode
    is on, each True when a test may also assign it."""
    s = script
    for a, b in list(swaps) + SCRIPT_SWAPS:
        if a not in s and (a, b) in swaps:
            raise AssertionError(f"{fn}: {a!r} not found")
        s = s.replace(a, b)
    left = re.findall(r"window\.\w+", s)
    assert not left, (fn, left)
    # A matchMedia listener added with addEventListener("change", …) on a query outlives the mode.
    for m in re.finditer(r"(\w+)\.addEventListener\(\"change\"", s):
        name = m.group(1)
        if re.search(rf"\b{name}\s*=\s*matchMedia\(", s):
            raise AssertionError(f"{fn}: {name} is a media query; use __mode.on({name}, \"change\", …)")
    if globals_:
        tail += "\n    __mode.expose = { " + ", ".join(f"{g}: () => {g}" for g in globals_) + " };\n"
        assignable = [g for g, writable in globals_.items() if writable]
        if assignable:
            tail += "    __mode.assign = { " + ", ".join(f"{g}: (value) => ({g} = value)" for g in assignable) + " };\n"
    body = "\n".join(("  " + line) if line.strip() else "" for line in s.rstrip("\n").split("\n"))
    return (
        f"  function {fn}(lab, __mode, setTimeout, setInterval, clearTimeout, clearInterval) {{\n"
        f"{body}\n{tail.rstrip()}\n  }}\n"
    )


HARNESS = r"""
  // ---------- __TITLE__: one tool, __COUNT__ modes ----------
  // Each mode is an old tool's script, run inside its own function with a lab of its own: its saved data in
  // its own slot, its settings, and its listeners and timers, all dropped when another mode takes over.
  const realLab = lab;
  const MODES = { __MODES__ };
  // A mode with no saved data of its own starts from what its old tool saved before the merge.
  const CARRIED = __CARRIED__;
  const stage = document.getElementById("stage");
  const switchButtons = [...document.querySelectorAll("#__ATTR__-switch button")];
  const bar = document.querySelector(".__ATTR__-bar");
  // Where a mode puts the switch: in a row of its own (no entry), or at the start of one of its rows (a row
  // whose controls go into the Settings panel on a phone, so the switch costs no height there).
  const BAR_IN = __BAR_IN__;
  // Modes whose switch is in the Settings panel on a phone, beside the mode's own settings (no height there).
  const PANEL_SWITCH = __PANEL_SWITCH__;
  const PANEL_PARTS = "[data-lab-settings], .lab-settings, details#advanced";

  // Saved data: { __ATTR__, slots: { mode: its data } }. What __LEGACY_TITLE__ saved before the merge is its slot.
  let store = { slots: {} };
  const loaded = realLab.load().then(async (saved) => {
    if (saved && typeof saved === "object" && saved.slots && typeof saved.slots === "object")
      store = { ...saved, slots: { ...saved.slots } };
    else if (saved !== null && saved !== undefined)
      store = { slots: { __LEGACY__: saved } };
    try {
      const carried = (await realLab.carried?.()) ?? {};
      let changed = false;
      for (const [name, from] of Object.entries(CARRIED))
        if (store.slots[name] === undefined && carried[from] != null) {
          store.slots[name] = carried[from];
          changed = true;
        }
      if (changed) writeStore();
    } catch {}
  });
  const writeStore = () => realLab.save(store);

__SETTINGS_FOR__
  /** `real`'s members, read live; listeners (on…, on, every) are tracked so the mode can drop them. */
  function tracked(real, offs) {
    const out = {};
    const keys = new Set();
    for (let o = real; o && o !== Object.prototype; o = Object.getPrototypeOf(o))
      for (const key of Object.getOwnPropertyNames(o)) keys.add(key);
    keys.delete("constructor");
    for (const key of keys)
      Object.defineProperty(out, key, {
        enumerable: true,
        get() {
          const value = real[key];
          if (typeof value !== "function") return value;
          if (!/^on[A-Z]/.test(key) && key !== "on" && key !== "every")
            return value.bind(real);
          return (...args) => {
            const off = value.apply(real, args);
            if (typeof off === "function") offs.push(off);
            return off;
          };
        },
        // An assignment (lab.clock.bpm = 90) reaches the real object.
        set(value) {
          real[key] = value;
        },
      });
    return out;
  }

  /** Everything a mode leaves running: its sound, the clock and the microphone. */
  function quiet() {
    try {
      realLab.clock?.stop?.();
    } catch {}
    try {
      realLab.sound?.stopAll?.();
    } catch {}
    try {
      if (realLab.mic?.active) realLab.mic.stop();
    } catch {}
  }

  let active = null;
  function start(name) {
    if (active) {
      const old = active;
      active = null;
      old.alive = false;
      try {
        old.stop?.();
      } catch {}
      for (const off of old.offs.splice(0))
        try {
          off();
        } catch {}
      for (const id of old.intervals) window.clearInterval(id);
      for (const id of old.timeouts) window.clearTimeout(id);
      for (const observer of old.observers) observer.disconnect();
      // On phones the Settings panel may hold this mode's settings: take them out too.
      for (const part of old.parts)
        if (!stage.contains(part)) (part.closest(".lab-panel-field") ?? part).remove();
      quiet();
    }
    stage.before(bar);
    stage.replaceChildren(document.getElementById(`tpl-${name}`).content.cloneNode(true));
    const host = BAR_IN[name] && stage.querySelector(BAR_IN[name]);
    if (host) host.prepend(bar);
    // A mode whose switch sits in the Settings panel on a phone gets a copy there (CSS shows one of the two).
    if (PANEL_SWITCH.includes(name)) {
      const copy = document.createElement("div");
      copy.className = "__ATTR__-copy";
      copy.dataset.labSettings = "";
      const label = document.createElement("span");
      label.className = "lab-label";
      label.textContent = bar.firstElementChild.getAttribute("aria-label");
      const group = bar.firstElementChild.cloneNode(true);
      group.removeAttribute("id");
      for (const button of group.querySelectorAll("button")) {
        button.dataset.switchTo = button.dataset.switch;
        button.removeAttribute("data-switch");
        button.setAttribute("aria-pressed", String(button.dataset.switchTo === name));
      }
      copy.append(label, group);
      (host ?? stage.firstElementChild ?? stage).prepend(copy);
    }
    stage.dataset.__ATTR__ = name;
    document.documentElement.dataset.__ATTR__ = name;
    for (const button of switchButtons)
      button.setAttribute("aria-pressed", String(button.dataset.__ATTR__ === name));
    const mode = {
      alive: true,
      offs: [],
      intervals: new Set(),
      timeouts: new Set(),
      observers: [],
      parts: [...stage.querySelectorAll(PANEL_PARTS)],
      on(target, type, listener, options) {
        target.addEventListener(type, listener, options);
        mode.offs.push(() => target.removeEventListener(type, listener, options));
      },
    };
    const scopedLab = Object.create(null);
    const offs = mode.offs;
    const own = new Set(["mic", "midi", "clock", "video", "media", "audio", "save", "load", "carried", "result", "settings"]);
    for (const [key, desc] of Object.entries(Object.getOwnPropertyDescriptors(tracked(realLab, offs))))
      if (!own.has(key)) Object.defineProperty(scopedLab, key, desc);
    for (const key of ["mic", "midi", "clock", "video", "media", "audio"])
      if (realLab[key]) Object.defineProperty(scopedLab, key, { value: tracked(realLab[key], offs) });
    Object.defineProperties(scopedLab, {
      settings: { value: settingsFor(name) },
      save: {
        value: (data) => {
          if (!mode.alive) return Promise.resolve();
          store.slots[name] = data;
          return writeStore();
        },
      },
      load: {
        value: () =>
          new Promise((resolve) =>
            loaded.then(() => {
              if (mode.alive) resolve(store.slots[name] ?? null);
            }),
          ),
      },
      carried: { value: async () => ({}) },
      result: {
        value: (result) => {
          if (mode.alive) realLab.result(result);
        },
      },
    });
    const later = (fn, ms, ...args) => {
      const id = window.setTimeout(() => {
        mode.timeouts.delete(id);
        if (mode.alive) fn(...args);
      }, ms);
      mode.timeouts.add(id);
      return id;
    };
    const every = (fn, ms, ...args) => {
      const id = window.setInterval(() => {
        if (mode.alive) fn(...args);
      }, ms);
      mode.intervals.add(id);
      return id;
    };
    const cancel = (id) => {
      mode.timeouts.delete(id);
      window.clearTimeout(id);
    };
    const cancelEvery = (id) => {
      mode.intervals.delete(id);
      window.clearInterval(id);
    };
    // MutationObservers the old script makes are disconnected with the mode.
    const RealObserver = window.MutationObserver;
    window.MutationObserver = class extends RealObserver {
      constructor(callback) {
        super(callback);
        mode.observers.push(this);
      }
    };
    active = mode;
    try {
      MODES[name](Object.freeze(scopedLab), mode, later, every, cancel, cancelEvery);
    } finally {
      window.MutationObserver = RealObserver;
    }
  }

  // What tests and the console reach as globals: the current mode's own.
  for (const name of __EXPOSE__)
    Object.defineProperty(window, name, {
      configurable: true,
      get: () => active?.expose?.[name]?.(),
      set: (value) => active?.assign?.[name]?.(value),
    });

  function choose(name) {
    if (!MODES[name] || name === stage.dataset.__ATTR__) return;
    store.__ATTR__ = name;
    writeStore();
    start(name);
  }
  for (const button of switchButtons)
    button.addEventListener("click", () => choose(button.dataset.__ATTR__));
  // The copy of the switch in the Settings panel (it moves out of #stage, so listen on the document).
  document.addEventListener("click", (event) => {
    const button = event.target.closest?.("[data-switch-to]");
    if (button) choose(button.dataset.switchTo);
  });

  // A routine opens the mode it was given; otherwise __OPENS__.
  loaded.then(() => {
    const name = __OPENING__;
    start(MODES[name] ? name : "__DEFAULT__");
  });
"""


def switch_css(attr: str, panel_modes: list[str] = ()) -> str:
    panel = "".join(
        f"""  @media (max-width: 520px) {{
    :root[data-{attr}="{name}"] .{attr}-bar {{
      display: none;
    }}
    :root[data-{attr}="{name}"] .{attr}-copy {{
      display: grid;
    }}
    :root[data-{attr}="{name}"] #stage :has(> .{attr}-bar):not(:has(> :not(.{attr}-bar))) {{
      display: none;
    }}
  }}
"""
        for name in panel_modes
    )
    return panel + f"""  /* The mode switch: always on screen, one row even on a phone. */
  .{attr}-bar {{
    display: flex;
    justify-content: center;
    margin-bottom: var(--lab-space-3);
  }}
  #{attr}-switch {{
    flex-wrap: nowrap;
    max-width: 100%;
  }}
  #{attr}-switch > button {{
    padding-inline: var(--lab-space-3);
  }}
  #stage .{attr}-bar {{
    margin: 0;
  }}
  .{attr}-copy {{
    display: none;
    gap: var(--lab-space-1);
  }}
  @media (max-width: 520px) {{
    .{attr}-bar {{
      margin-bottom: var(--lab-space-2);
    }}
    #{attr}-switch > button {{
      min-height: 40px;
      padding-inline: var(--lab-space-2);
    }}
  }}
"""


def manifest_text(manifest: dict, settings: list[dict]) -> str:
    head = json.dumps(manifest, ensure_ascii=False, indent=2)
    head = head[: head.rindex("\n}")]
    lines = ",\n".join("      " + json.dumps(s, ensure_ascii=False, separators=(", ", ": ")) for s in settings)
    body = head + ',\n  "settings": [\n' + lines + "\n  ]\n}"
    return "\n".join("  " + line for line in body.split("\n"))


def check_manifest(manifest: dict, settings: list[dict]) -> None:
    assert len(settings) <= 24, f"{len(settings)} settings"
    assert len({s["key"] for s in settings}) == len(settings), "setting keys must be unique"
    assert len(manifest["description"]) <= 300, len(manifest["description"])
    assert len(manifest["instructions"]) <= 1000, len(manifest["instructions"])
    for s in settings:
        assert len(s["label"]) <= 60, s["label"]
        if "help" in s:
            assert len(s["help"]) <= 200, s["help"]


def build(
    *,
    out: str,
    rev: str | None,
    manifest: dict,
    settings: list[dict],
    attr: str,
    switch_label: str,
    modes: list[dict],
    settings_for: str,
    legacy: str,
    extra_css: str = "",
    remember: bool = True,
) -> str:
    """Write templates/<out>.html. Each mode: name, file, label, and optionally tail (JS run at the end of
    its function, e.g. __mode.stop = () => …), bar_in (a selector: the switch goes at the start of that
    row of the mode instead of a row of its own), panel_switch (True: on a phone the switch is in the
    Settings panel, at the start of bar_in, instead of on screen), globals ({ name: assignable } reached by tests as window
    globals), swaps ([(old, new)] applied to its script first, each must match), css_swaps (the same for
    its CSS) and markup_swaps. remember=False: with no routine or link naming a mode, the tool always opens
    in its default mode, not the last one used (for a tool other pages open by id, such as the tuner)."""
    check_manifest(manifest, settings)
    css_parts, templates, scripts = [], [], []
    carried, expose = {}, {}
    for m in modes:
        html = source(m["file"], rev)
        _, style, markup, script = parts(html)
        for a, b in m.get("css_swaps", []):
            assert a in style, (m["name"], a)
            style = style.replace(a, b)
        for a, b in m.get("markup_swaps", []):
            assert a in markup, (m["name"], a)
            markup = markup.replace(a, b)
        css_parts.append(
            f"  /* {m['label']} ({m['file']} until {m.get('until', '11 December 2026')}). */\n"
            + scope_css(style, f':root[data-{attr}="{m["name"]}"]')
        )
        templates.append(f'<template id="tpl-{m["name"]}">\n{markup}\n</template>')
        scripts.append(
            wrap_script(f"{m['name']}Mode", script, m.get("tail", ""), m.get("swaps", []), m.get("globals"))
        )
        expose.update(m.get("globals", {}))
        if m["file"] != out and m["name"] != legacy:
            carried[m["name"]] = m["file"]
    harness = HARNESS
    for key, value in {
        "__TITLE__": manifest["title"],
        "__COUNT__": {2: "two", 3: "three", 4: "four", 5: "five"}[len(modes)],
        "__MODES__": ", ".join(f"{m['name']}: {m['name']}Mode" for m in modes),
        "__CARRIED__": json.dumps(carried),
        "__BAR_IN__": json.dumps({m["name"]: m["bar_in"] for m in modes if m.get("bar_in")}),
        "__PANEL_SWITCH__": json.dumps([m["name"] for m in modes if m.get("panel_switch")]),
        "__SETTINGS_FOR__": settings_for.rstrip() + "\n",
        "__SETTING_DEFAULTS__": setting_defaults(settings),
        "__EXPOSE__": json.dumps(list(expose)),
        "__LEGACY_TITLE__": next(m["file"] for m in modes if m["name"] == legacy),
        "__LEGACY__": legacy,
        "__DEFAULT__": next(s["default"] for s in settings if s["key"] == attr),
        "__OPENS__": "the last one used" if remember else "the default one (its setting), whatever was used last",
        "__OPENING__": (
            "realLab.settings.preset\n      ? realLab.settings.values.__ATTR__\n      : (store.__ATTR__ ?? realLab.settings.values.__ATTR__)"
            if remember
            else "realLab.settings.values.__ATTR__"
        ),
        "__ATTR__": attr,
    }.items():
        harness = harness.replace(key, value)
    buttons = "".join(
        f'    <button type="button" data-{attr}="{m["name"]}" data-switch="{m["name"]}" aria-pressed="false">{m["label"]}</button>\n'
        for m in modes
    )
    doc = (
        '<script type="application/lab-manifest">\n'
        + manifest_text(manifest, settings)
        + "\n</script>\n\n<style>\n"
        + switch_css(attr, [m["name"] for m in modes if m.get("panel_switch")])
        + extra_css
        + "".join(css_parts)
        + "</style>\n\n"
        + f'<div class="{attr}-bar">\n'
        + f'  <div class="lab-segmented" role="group" aria-label="{switch_label}" id="{attr}-switch">\n'
        + buttons
        + "  </div>\n</div>\n"
        + '<div id="stage"></div>\n\n'
        + "\n\n".join(templates)
        + "\n\n<script>\n"
        + "\n".join(scripts)
        + harness
        + "</script>\n"
    )
    path = ROOT / "templates" / f"{out}.html"
    path.write_text(doc)
    subprocess.run(["pnpm", "exec", "prettier", "--write", str(path)], cwd=ROOT, check=True, capture_output=True)
    size = path.stat().st_size
    assert size <= 256_000, f"{size} bytes"
    print(f"templates/{out}.html: {size:,} bytes, {len(settings)} settings")
    return doc


# A merged tool's modes share one set of settings, and the app sends a routine's or a link's settings with
# every key filled in (a link carries only the keys it changed). So a mode counts as preset (its saved
# preferences set aside) only when a key it reads, other than the mode picker, differs from the default.
# The mode picker alone, as an old tool's address or an old routine sends it, leaves every mode starting
# from what it saved, or from what lab.carried() brought over.
PRESET_DEFAULTS = """  // A mode is preset (its saved preferences set aside) only when a setting it reads, other than the
  // mode picker, differs from the default: an old tool's address or an old routine names only the mode.
  const SETTING_DEFAULTS = __SETTING_DEFAULTS__;
"""
# Replaces `const v = realLab.settings.values;` at the top of settingsFor: `v` notes which keys the mode reads.
PRESET_READS = """    const used = new Set();
    const v = new Proxy(realLab.settings.values, {
      get: (shared, key) => (used.add(key), shared[key]),
    });"""
# Replaces `preset: realLab.settings.preset,` in what settingsFor returns.
PRESET_FIELD = """preset:
        realLab.settings.preset &&
        [...used].some(
          (key) =>
            key !== "__ATTR__" &&
            realLab.settings.values[key] !== SETTING_DEFAULTS[key],
        ),"""


def setting_defaults(settings: list[dict]) -> str:
    return json.dumps({s["key"]: s["default"] for s in settings})


def settings_block(cases: dict[str, str]) -> str:
    """settingsFor(name) from { mode name: JS object literal of its values, reading `v` (the shared values) }."""
    body = "\n".join(f"      case {json.dumps(name)}:\n        values = {js.strip()};\n        break;" for name, js in cases.items())
    return (
        PRESET_DEFAULTS
        + """  /** The settings one mode understands, from the shared ones. */
  function settingsFor(name) {
"""
        + PRESET_READS
        + f"""
    let values = {{}};
    switch (name) {{
{body}
    }}
    const frozen = Object.freeze(values);
    return Object.freeze({{
      values: frozen,
      """
        + PRESET_FIELD
        + """
      get: (key) => frozen[key],
    });
  }
"""
    )
