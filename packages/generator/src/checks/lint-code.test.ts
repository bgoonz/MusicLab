// What the lint reads as a tool's code (toolCode): real uses are refused wherever they are written, and
// words people read are not.
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { lintToolHtml } from "@practice-lab/protocol";
import { describe, expect, it } from "vitest";
import { finalizeTool } from "./extract";
import { toolCode } from "./sdk-check";

const rules = (html: string) =>
  lintToolHtml(html, toolCode(html)).map((problem) => problem.rule);
const script = (code: string) => rules(`<p>x</p><script>${code}</script>`);

describe("words, comments and a tool's own functions aren't refused (10-11)", () => {
  it.each([
    ["visible text", "<p>Sing each prompt (three notes). Red alert (loud)</p>"],
    ["visible text", "<p>We fetch (once) from localStorage</p>"],
    [
      "a handler's text",
      `<button onclick="say('Red alert (loud)')">x</button>`,
    ],
  ])("%s: %s", (_what, html) => {
    expect(rules(`${html}<script>go()</script>`)).toEqual([]);
  });

  it.each([
    "// lab.save, not localStorage\ngo()",
    "/* fetch(url) is blocked */ go()",
    "show('Red alert (loud)')",
    'show("new AudioContext")',
    "show(`eval (${n}) and confirm (${m})`)",
    "function confirm(x) { show(x) }\nif (confirm(1)) go()",
    "const prompt = (text) => show(text); prompt('Next')",
    "class Card { prompt() { return 1 } }\nnew Card().prompt()",
    "lab.dialog.prompt('x')",
    "const self = this; self.confirm('x')",
  ])("script: %s", (code) => {
    expect(script(code)).toEqual([]);
  });
});

describe("a tool that really uses them is still refused", () => {
  it.each([
    ["network", "fetch('/x')"],
    ["network", "window.fetch(url)"],
    ["dialogs", 'if (window.confirm("Clear all?")) clear()'],
    ["dialogs", "globalThis.alert(1)"],
    ["dialogs", "window?.alert(1)"],
    ["dialogs", "const confirm = window.confirm('Sure?')"],
    ["dialogs", "const prompt = globalThis?.prompt('Name?')"],
    ["network", 'window["fetch"](url)'],
    ["network", "const x = new XMLHttpRequest()"],
    ["network", "new WebSocket(url)"],
    ["network", "navigator.sendBeacon(url)"],
    ["storage", "localStorage.a = 1"],
    ["storage", 'window["localStorage"].a = 1'],
    ["storage", "window[ 'sessionStorage' ].a = 1"],
    ["storage", "const { indexedDB } = window"],
    ["storage", "document.cookie = 'a=1'"],
    ["dialogs", "alert('hi')"],
    ["dialogs", "if (confirm('Sure?')) { go() }"],
    ["dialogs", "const name = prompt('Name?')"],
    // A function of one name doesn't excuse another, nor a method the bare call.
    ["dialogs", "function confirm(x) {}\nalert('hi')"],
    ["dialogs", "class Card { prompt() { return prompt('Name?') } }"],
    ["eval", "eval(code)"],
    ["eval", "new Function('return 1')"],
    ["audio-context", "new AudioContext()"],
    // Code around strings, regular expressions, divisions and templates is still code.
    ["network", "const s = 'a'; fetch(s)"],
    ["network", "show(`${await fetch(url)}`)"],
    ["network", "const p = i++ / 4; fetch(p) / 2"],
    ["dialogs", "const r = () => {\n  return /[\"']/.test(s)\n}\nalert('x')"],
  ])("%s: %s", (rule, code) => {
    expect(script(code)).toEqual([rule]);
  });

  it.each([
    ["dialogs", `<button onclick="alert('hi')">x</button>`],
    ["dialogs", `<button onclick='confirm("Sure?")'>x</button>`],
    ["dialogs", `<button onclick=alert(1)>x</button>`],
    ["dialogs", `<button ONCLICK="alert(&quot;hi&quot;)">x</button>`],
    ["dialogs", `<a href="javascript:alert(1)">x</a>`],
    ["storage", `<input oninput="localStorage.a = this.value">`],
    ["storage", `<input oninput="window['localStorage'].a = 1">`],
    ["network", `<body onload="fetch('/x')">`],
    [
      "dialogs",
      "<script>el.innerHTML = '<b onclick=\"alert(1)\">x</b>'</script>",
    ],
    [
      "dialogs",
      '<script>el.innerHTML = "<b onclick=\\"alert(1)\\">x</b>"</script>',
    ],
    ["network", `<script type="module">fetch('/x')</script>`],
    ["network", `<script data-type="json">fetch('/x')</script>`],
    ["external", '<script src="https://example.com/x.js"></script>'],
    ["external", '<link rel="stylesheet" href="https://example.com/x.css">'],
    ["external", "<style>@import url(x.css);</style>"],
    ["external", "<iframe srcdoc='x'></iframe>"],
  ])("%s, in the page: %s", (rule, html) => {
    expect(rules(html)).toEqual([rule]);
  });

  it("refuses them through finalizeTool, which every build goes through", () => {
    const tool = (html: string) =>
      finalizeTool(
        `<script type="application/lab-manifest">{"title":"T","category":"Rhythm"}</script>${html}`,
      );
    expect(tool("<p>Red alert (loud)</p><script>go()</script>").ok).toBe(true);
    expect(
      tool(`<b onclick="alert(1)">x</b><script>go()</script>`),
    ).toMatchObject({ ok: false, kinds: ["lint"] });
  });
});

it("asks for a correction when the manifest isn't an object, instead of throwing (10-21)", () => {
  for (const manifest of ["null", "[]", "3"])
    expect(
      finalizeTool(
        `<script type="application/lab-manifest">${manifest}</script><script>go()</script>`,
      ),
    ).toMatchObject({ ok: false, kinds: ["manifest"] });
});

it("finds nothing in any template", () => {
  const folder = fileURLToPath(
    new URL("../../../../templates/", import.meta.url),
  );
  const files = readdirSync(folder).filter((file) => file.endsWith(".html"));
  expect(files.length).toBeGreaterThan(20);
  for (const file of files)
    expect(rules(readFileSync(folder + file, "utf8")), file).toEqual([]);
});

describe("a tool with a sound engine of its own (31 December 2026)", () => {
  const rules = (code: string) => {
    const html = `<script type="module">${code}</script>`;
    return lintToolHtml(html, toolCode(html)).map(({ rule }) => rule);
  };

  it.each([
    "const ctx = new AudioContext();",
    "const ctx = new webkitAudioContext();",
    "const ctx = new window.AudioContext({ latencyHint: 0 });",
    "const ctx = new (window.AudioContext || window.webkitAudioContext)();",
    "const ctx = new(AudioContext||webkitAudioContext);",
    "ctx = new globalThis.OfflineAudioContext(1, 44100, 44100);",
    "const Ctx = window.AudioContext || window.webkitAudioContext;\nlet ctx;\nstart.onclick = () => { ctx ??= new Ctx(); };",
    "const AC = (window.AudioContext || window.webkitAudioContext); if (AC) ctx = new AC;",
    "class Player { constructor() { this.Ctx = AudioContext; this.ctx = new this.Ctx(); } }",
  ])("is sent back: %s", (code) => {
    expect(rules(code)).toEqual(["audio-context"]);
  });

  it.each([
    "if (!window.AudioContext) note.textContent = 'No sound here';",
    "const canPlay = Boolean(window.AudioContext); const map = new Map();",
    "const has = window.AudioContext || window.webkitAudioContext; if (has) show(new Date());",
    "// new AudioContext() isn't needed: lab.sound has one\nlab.sound.click();",
    "help.textContent = 'You could write new AudioContext()';",
    "class MyAudioContextInfo {} const info = new MyAudioContextInfo();",
    "const hasAudioContext = true; const row = new Row(hasAudioContext);",
  ])("is fine: %s", (code) => {
    expect(rules(code)).toEqual([]);
  });
});
