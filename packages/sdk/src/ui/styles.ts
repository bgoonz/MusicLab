/**
 * Base stylesheet for every tool. It styles plain HTML elements so hand-written or AI-written
 * markup looks consistent, and defines the lab-* components. Tools can override anything:
 * their own <style> comes after this one.
 */
export const BASE_CSS = String.raw`
:root {
  /* The app's tokens (apps/web/src/global.css :root), prefixed. styles.test.ts fails if they drift.
     A tool sits on the app's card surface; its own cards are sunken into it, as the app's Card tone="sunken". */
  --lab-bg: #ffffff;
  --lab-surface: #ffffff;
  --lab-surface-2: #f4f1ea;
  --lab-sunken: #fcfbf8;
  --lab-ink: #16181d;
  --lab-muted: #4a4f5c;
  --lab-subtle: #5a5f6b;
  --lab-line: #e8e4db;
  --lab-line-strong: #d8d3c8;
  --lab-accent: #16181d;
  --lab-accent-hover: #3a3e48;
  --lab-accent-ink: #ffffff;
  --lab-accent-soft: #e6e6e1;
  /* The one colour: Start, the tool's main button, the tempo's line and the beat or step that sounds. */
  --lab-highlight: #ffc24b;
  --lab-highlight-hover: #ffd47e;
  --lab-highlight-ink: #16181d;
  --lab-good: #3f6212;
  --lab-good-ink: #ffffff;
  --lab-good-soft: #eef6d8;
  --lab-good-line: #c9de8c;
  /* Lit piano keys: keys stay white and black in both themes, so the accent would vanish on one of them. */
  --lab-key-lit: #2563c9;
  --lab-key-lit-ink: #ffffff;
  --lab-warn: #a35a0b;
  --lab-warn-ink: #ffffff;
  --lab-bad: #b42318;
  --lab-bad-ink: #ffffff;
  --lab-bad-soft: #fde4e1;
  /* Older names some tools use. */
  --lab-text: var(--lab-ink);
  --lab-on-accent: var(--lab-accent-ink);
  /* Fonts: served by the sandbox; a tool file opened on its own falls back to the system's. */
  --lab-font: "Inter Variable", "Inter", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  --lab-display: "Space Grotesk", ui-sans-serif, system-ui, sans-serif;
  --lab-mono: "JetBrains Mono", ui-monospace, "SF Mono", Consolas, monospace;
  /* Space: a 4px grid; 2 and 6 for hairline gaps inside small controls. */
  --lab-space-0: 2px; --lab-space-1: 4px; --lab-space-1h: 6px; --lab-space-2: 8px; --lab-space-3: 12px; --lab-space-4: 16px;
  --lab-space-5: 20px; --lab-space-6: 24px; --lab-space-8: 32px; --lab-space-10: 40px; --lab-space-12: 48px;
  /* Corners: small chips and fields, buttons and controls (--lab-radius), cards, big stages and pads, pills. */
  --lab-radius-xs: 4px; --lab-radius-sm: 8px; --lab-radius: 12px; --lab-radius-lg: 16px; --lab-radius-xl: 20px; --lab-radius-pill: 999px;
  /* Type: 12 is the smallest; 15 is body text. */
  --lab-text-xs: 12px; --lab-text-sm: 13px; --lab-text-md: 14px; --lab-text-base: 15px; --lab-text-lg: 16px; --lab-text-xl: 18px;
  --lab-text-2xl: 22px; --lab-text-3xl: 28px;
  /* Shadows: a picked segment, a lifted card, a pop-up. */
  --lab-shadow-sm: 0 1px 2px rgb(22 24 29 / 0.06);
  --lab-shadow: 0 1px 2px rgb(22 24 29 / 0.04), 0 12px 32px -16px rgb(22 24 29 / 0.18);
  --lab-shadow-pop: 0 1px 2px rgb(22 24 29 / 0.06), 0 12px 32px -8px rgb(22 24 29 / 0.22);
  color-scheme: light;
}
:root[data-theme="dark"] {
  --lab-bg: #1a1d23;
  --lab-surface: #1a1d23;
  --lab-surface-2: #22252c;
  --lab-sunken: #15171c;
  --lab-ink: #f1f1ec;
  --lab-muted: #b3b7c0;
  --lab-subtle: #a3a7b0;
  --lab-line: #2c3038;
  --lab-line-strong: #3a3f4a;
  --lab-accent: #f1f1ec;
  --lab-accent-hover: #ffffff;
  --lab-accent-ink: #11131a;
  --lab-accent-soft: #2e3138;
  --lab-good: #a7d65a;
  --lab-good-ink: #11131a;
  --lab-good-soft: #1f2a14;
  --lab-good-line: #3d5220;
  --lab-key-lit: #6f9cf0;
  --lab-key-lit-ink: #11131a;
  --lab-warn: #e3b25a;
  --lab-warn-ink: #11131a;
  --lab-bad: #ff8a80;
  --lab-bad-ink: #11131a;
  --lab-bad-soft: #3d1f1f;
  --lab-shadow-sm: 0 1px 2px rgb(0 0 0 / 0.3);
  --lab-shadow: 0 1px 2px rgb(0 0 0 / 0.3), 0 12px 32px -16px rgb(0 0 0 / 0.6);
  --lab-shadow-pop: 0 1px 2px rgb(0 0 0 / 0.3), 0 12px 32px -8px rgb(0 0 0 / 0.6);
  color-scheme: dark;
}
*, *::before, *::after { box-sizing: border-box; }
html { background: var(--lab-bg); }
body {
  margin: 0 auto; max-width: 960px; padding: var(--lab-space-6);
  background: var(--lab-bg); color: var(--lab-ink);
  font: var(--lab-text-base)/1.55 var(--lab-font); -webkit-font-smoothing: antialiased;
}
[hidden] { display: none !important; }
h1, h2, h3 { font-family: var(--lab-display); font-weight: 700; line-height: 1.2; letter-spacing: -0.01em; margin: 0 0 0.4em; }
h1 { font-size: var(--lab-text-3xl); } h2 { font-size: var(--lab-text-2xl); } h3 { font-size: var(--lab-text-xl); }
p { margin: 0 0 0.75em; }
small, .lab-muted { color: var(--lab-muted); }
code, kbd { font-family: var(--lab-mono); font-size: 0.9em; }
:focus-visible { outline: 2px solid var(--lab-accent); outline-offset: 2px; }

button {
  font: inherit; font-weight: 500; color: var(--lab-ink);
  background: var(--lab-surface); border: 1px solid var(--lab-line-strong); border-radius: var(--lab-radius);
  padding: var(--lab-space-2) var(--lab-space-4); cursor: pointer; touch-action: manipulation;
  transition: background-color 0.15s, border-color 0.15s, color 0.15s, transform 0.05s;
}
button:hover:not(:disabled) { border-color: var(--lab-ink); }
button:active:not(:disabled) { transform: translateY(1px); }
/* Can't be pressed now: a grey fill and lighter words you can still read (over 4.5:1). :where, so a button with a
   colour of its own (a pad, a picked one) keeps it and only fades. */
button:where(:disabled) { background: var(--lab-surface-2); }
button:disabled { opacity: 0.65; cursor: not-allowed; }
button.lab-primary { background: var(--lab-highlight); color: var(--lab-highlight-ink); border-color: transparent; font-weight: 700; }
button.lab-primary:hover:not(:disabled) { background: var(--lab-highlight-hover); border-color: transparent; }
button.lab-primary:disabled { background: var(--lab-surface-2); color: var(--lab-subtle); border-color: var(--lab-line-strong); opacity: 1; }
button.lab-correct { background: var(--lab-good); color: var(--lab-good-ink); border-color: transparent; }
button.lab-wrong { background: var(--lab-bad); color: var(--lab-bad-ink); border-color: transparent; }
button.lab-correct:disabled, button.lab-wrong:disabled { opacity: 1; }
button.lab-correct::before { content: "✓ " / "Correct: "; }
button.lab-wrong::before { content: "✗ " / "Not quite: "; }

input, select, textarea { font: inherit; color: var(--lab-ink); }
input[type="text"], input[type="search"], input[type="url"], input[type="number"], select, textarea {
  /* A field's edge is how you find it: 3:1 against the surface in both themes (WCAG 1.4.11). */
  background: var(--lab-surface); border: 1px solid color-mix(in srgb, var(--lab-muted) 62%, var(--lab-surface)); border-radius: var(--lab-radius-sm); padding: 0.4em 0.6em;
}
select { max-width: 100%; }
input[type="range"] { accent-color: var(--lab-accent); width: 100%; }
input[type="checkbox"], input[type="radio"] { accent-color: var(--lab-accent); width: 18px; height: 18px; }
/* A field that can't be changed right now looks it (its label too), not just ignores the press. */
:is(input, select, textarea):disabled { opacity: 0.5; cursor: not-allowed; }
label:has(> :is(input, select, textarea):disabled) { color: var(--lab-muted); cursor: not-allowed; }

.lab-card { background: var(--lab-sunken); border: 1px solid var(--lab-line); border-radius: var(--lab-radius-lg); padding: var(--lab-space-5); }
.lab-row { display: flex; gap: var(--lab-space-3); align-items: center; flex-wrap: wrap; }
.lab-stack { display: flex; flex-direction: column; gap: var(--lab-space-4); }
.lab-center { display: flex; flex-direction: column; align-items: center; text-align: center; gap: var(--lab-space-4); }
.lab-grid { display: grid; gap: var(--lab-space-3); grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); }
.lab-big { font-family: var(--lab-display); font-size: 3rem; font-weight: 700; line-height: 1; font-variant-numeric: tabular-nums; }
/* The app's eyebrow: small mono capitals. */
.lab-label { font-family: var(--lab-mono); font-size: var(--lab-text-xs); font-weight: 500; letter-spacing: 0.08em; text-transform: uppercase; color: var(--lab-subtle); }
.lab-good { color: var(--lab-good); } .lab-bad { color: var(--lab-bad); } .lab-warn { color: var(--lab-warn); }

/* ── Shared tool layouts (REFERENCE.md "UI components"). Additive: a tool's own <style> can still adjust them. ── */
.lab-num { font-variant-numeric: tabular-nums; }
.lab-sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }

/* Settings: labelled controls in a grid, the label's text above its control. Cells line up at the bottom, so
   the controls in a row are level. */
.lab-settings { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, var(--lab-settings-min, 170px)), 1fr)); gap: var(--lab-space-3); align-items: end; }
.lab-settings > * { min-width: 0; }
.lab-settings > label { display: grid; gap: var(--lab-space-1h); }
/* A checkbox or radio: the box, then its words beside it (they wrap beside the box, never under it). */
.lab-settings > label:has(> input[type="checkbox"], > input[type="radio"]) { display: flex; flex-wrap: nowrap; align-items: center; gap: var(--lab-space-2); align-self: center; }
.lab-settings > label > :is(input[type="checkbox"], input[type="radio"]) { flex: none; }
/* With a hint (.lab-muted or small after the box), the words and the hint are one text, with the box floated into
   the padding: the hint goes on its own line under the words. As flex items they stood side by side, columns of a
   word or two a line (Bryan, 12 December 2026). */
.lab-settings > label:has(> input[type="checkbox"], > input[type="radio"]):has(> :is(input, select, textarea) ~ :is(.lab-muted, small)) {
  display: block; padding-inline-start: calc(18px + var(--lab-space-2));
}
.lab-settings > label:has(> :is(input, select, textarea) ~ :is(.lab-muted, small)) > :is(input[type="checkbox"], input[type="radio"]) {
  float: left; float: inline-start; margin-inline: calc(-18px - var(--lab-space-2)) var(--lab-space-2);
  margin-block: calc(0.775em - 9px) 0; margin-block-start: calc((1lh - 18px) / 2);
}
.lab-settings > label:has(> input[type="checkbox"], > input[type="radio"]) > :is(.lab-muted, small) { display: block; }
/* Wider than a phone: a checkbox's line is as tall as a field and sits at the cell's foot, level with the fields beside it. */
@media (min-width: 521px) {
  .lab-settings > label:has(> input[type="checkbox"], > input[type="radio"]) { align-self: end; min-height: calc(2.35em + 2px); min-height: calc(1lh + 0.8em + 2px); }
}
.lab-settings :is(select, input[type="text"], input[type="number"]) { width: 100%; min-width: 0; }
/* A field with a hint after its control, and a paragraph, take a row of their own: the hint has room to read, and
   a tall cell doesn't push the fields beside it down. The control keeps a column's width, not the row's. */
.lab-settings > :is(.lab-wide, p, label:has(> :is(input, select, textarea) ~ :is(.lab-muted, small))) { grid-column: 1 / -1; }
.lab-settings > label:has(> :is(input, select, textarea) ~ :is(.lab-muted, small)):not(:has(> input[type="checkbox"], > input[type="radio"])) { justify-items: start; }
.lab-settings > label:has(> :is(input, select, textarea) ~ :is(.lab-muted, small)) > :is(select, input[type="text"], input[type="number"]) { width: auto; min-width: min(100%, var(--lab-settings-min, 170px)); max-width: 100%; }
.lab-settings > label > :is(.lab-muted, small) { max-width: 70ch; }

/* A folded card (Advanced): the summary is its title row. */
:where(details.lab-card, details#advanced) > summary { cursor: pointer; font-weight: 600; }
:where(details.lab-card, details#advanced)[open] > summary { margin-bottom: var(--lab-space-3); }

/* The result of the last answer: centred, bold, its line kept so nothing jumps. */
.lab-feedback { min-height: 1.55em; margin: 0; font-weight: 600; text-align: center; }
.lab-feedback.lab-feedback-start { text-align: start; }
.lab-feedback.lab-quiet { font-weight: 400; color: var(--lab-muted); }
/* After a wrong answer, below the quiz's last control (so no button moves): what separates the pick from the right answer (lab.theory.hint). Gone when empty. */
.lab-hint { margin: 0; text-align: center; color: var(--lab-muted); font-size: var(--lab-text-md); line-height: 1.35; }
.lab-hint:empty { display: none; }

/* Numbers in a row, each under a lab-label. */
.lab-stats { display: flex; justify-content: center; flex-wrap: wrap; gap: var(--lab-space-3) var(--lab-space-8); }
.lab-stats > * { display: grid; justify-items: center; gap: var(--lab-space-1); text-align: center; }
.lab-stats strong { font: 700 var(--lab-text-3xl)/1.1 var(--lab-display); font-variant-numeric: tabular-nums; }

/* One big thing to read: the note, numeral or time. --lab-readout-size changes its size. */
.lab-readout { font-family: var(--lab-display); font-size: var(--lab-readout-size, 4rem); font-weight: 700; line-height: 1; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
.lab-readout-md { --lab-readout-size: 3rem; }
.lab-readout-sm { --lab-readout-size: 2.25rem; }

/* Answer buttons in a grid. --lab-choice-min sets the column width (--lab-choice-min-phone on a phone, two to a row by
   default); --lab-choice-repeat: auto-fit stretches a few answers across the row. */
.lab-choices { display: grid; gap: var(--lab-space-2); grid-template-columns: repeat(var(--lab-choice-repeat, auto-fill), minmax(min(var(--lab-choice-min, 130px), 100%), 1fr)); }
.lab-choices > button { padding: var(--lab-space-3) var(--lab-space-2); min-width: 0; }
.lab-choices > button small { display: block; font-weight: 400; color: inherit; opacity: 0.85; }
/* With a mouse and keyboard, each of the first nine answers shows its number key (ui/keys.ts). */
@media (hover: hover) and (pointer: fine) {
  .lab-choices { counter-reset: lab-choice; }
  .lab-choices > button:not([hidden], .placeholder) { position: relative; counter-increment: lab-choice; }
  .lab-choices > button:nth-child(-n + 9 of :not([hidden], .placeholder))::after {
    content: counter(lab-choice); position: absolute; top: 3px; left: 6px;
    font: 600 10px/1 var(--lab-mono); opacity: 0.55; pointer-events: none;
  }
}

/* A big tap target (tap along, "I played it"). Not the step buttons inside <lab-pads>. */
.lab-pad:not(lab-pads .lab-pad) {
  display: grid; place-items: center; width: 100%; min-height: 88px; padding: var(--lab-space-4);
  border-radius: var(--lab-radius-xl); font-size: var(--lab-text-xl); font-weight: 600;
  user-select: none; -webkit-user-select: none; touch-action: manipulation;
}
.lab-pad:not(lab-pads .lab-pad):is(.hit, [aria-pressed="true"]) { background: var(--lab-accent-soft); border-color: var(--lab-accent); }

/* Chips: toggles that stay on (aria-pressed buttons, or labels around a checkbox or radio). */
.lab-chips { display: flex; flex-wrap: wrap; gap: var(--lab-space-2); }
.lab-chips > :is(button, label) {
  display: inline-flex; align-items: center; gap: var(--lab-space-1h); padding: var(--lab-space-1h) var(--lab-space-3);
  border: 1px solid var(--lab-line-strong); border-radius: var(--lab-radius-pill); background: var(--lab-surface);
  font-size: var(--lab-text-md); font-weight: 500; cursor: pointer;
}
.lab-chips > :is(button[aria-pressed="true"], label:has(> input:checked)) { background: var(--lab-accent-soft); border-color: var(--lab-accent); }
/* One of a few, like the app's segmented control. */
.lab-segmented { display: inline-flex; flex-wrap: wrap; padding: var(--lab-space-0); gap: var(--lab-space-0); border-radius: var(--lab-radius); background: var(--lab-surface-2); border: 1px solid var(--lab-line); }
.lab-segmented > button { border: 0; background: transparent; border-radius: calc(var(--lab-radius) - 3px); padding: var(--lab-space-1h) var(--lab-space-3); color: var(--lab-muted); }
.lab-segmented > button:hover:not(:disabled) { color: var(--lab-ink); }
.lab-segmented > button:is([aria-pressed="true"], [aria-selected="true"], [aria-checked="true"]) { background: var(--lab-surface); color: var(--lab-ink); box-shadow: var(--lab-shadow-sm); font-weight: 600; }

/* A bar that fills: a child with a width, or --lab-progress on the bar. */
.lab-progress { display: block; height: 8px; border-radius: var(--lab-radius-pill); background: var(--lab-surface-2); overflow: hidden; }
.lab-progress > * { display: block; height: 100%; width: var(--lab-progress, 0%); border-radius: inherit; background: var(--lab-accent); transition: width 0.2s; }
@media (prefers-reduced-motion: reduce) { .lab-progress > * { transition: none; } }
/* Something loading: the website's own spinner (apps/web global.css .spinner), beside the words that say what is
   loading. .lab-busy lays the two out in a row. Without motion it fades instead of turning. */
.lab-spinner {
  display: inline-block; flex: none; width: 1.25em; height: 1.25em; box-sizing: border-box; border-radius: 50%;
  border: 0.17em solid color-mix(in srgb, currentColor 26%, transparent); border-top-color: currentColor;
  border-inline-end-color: currentColor; vertical-align: -0.25em; animation: lab-spin 0.8s linear infinite;
}
@keyframes lab-spin { to { transform: rotate(360deg); } }
@keyframes lab-busy-fade { 50% { opacity: 0.25; } }
@media (prefers-reduced-motion: reduce) { .lab-spinner { border-color: currentColor; animation: lab-busy-fade 1.6s ease-in-out infinite; } }
.lab-busy { display: inline-flex; align-items: center; gap: var(--lab-space-2); }

/* A strip of steps (chords, bars, levels): .now is where you are, .next comes next. */
.lab-tiles { display: grid; gap: var(--lab-space-2); grid-template-columns: repeat(auto-fit, minmax(min(var(--lab-tile-min, 96px), 100%), 1fr)); }
.lab-tiles > * {
  display: grid; gap: var(--lab-space-0); justify-items: center; align-content: center; text-align: center; min-width: 0;
  padding: var(--lab-space-3) var(--lab-space-2); border-radius: var(--lab-radius); background: var(--lab-surface-2);
  border: 2px solid transparent; color: var(--lab-ink); font: inherit;
}
.lab-tiles > * > strong { font: 700 var(--lab-text-2xl)/1.1 var(--lab-display); }
.lab-tiles > * > :is(small, span) { font-size: var(--lab-text-sm); color: var(--lab-muted); }
.lab-tiles > .next { border-color: var(--lab-accent); }
.lab-tiles > :is(.now, [aria-current="true"], [aria-current="step"]) { background: var(--lab-highlight); color: var(--lab-highlight-ink); border-color: transparent; }
.lab-tiles > :is(.now, [aria-current="true"], [aria-current="step"]) > :is(small, span, strong) { color: inherit; }
/* Phones: answers two to a row (--lab-choice-min-phone changes that) and thumb-sized. */
@media (max-width: 520px) {
  .lab-choices { grid-template-columns: repeat(var(--lab-choice-repeat, auto-fill), minmax(min(var(--lab-choice-min-phone, 40%), 100%), 1fr)); }
  .lab-choices > button { min-height: 52px; }
  .lab-stats { column-gap: var(--lab-space-6); }
}

/* lab-play-button */
lab-play-button { display: inline-block; }
lab-play-button .lab-play { border-radius: 50%;
  width: 64px; height: 64px; padding: 0; display: grid; place-items: center;
  background: var(--lab-highlight); color: var(--lab-highlight-ink); border: none;
  box-shadow: 0 6px 18px color-mix(in srgb, var(--lab-highlight) 40%, transparent);
}
/* The press is the button's, never the icon's or the count's: Safari loses it if they change under a finger. */
lab-play-button .lab-play > * { pointer-events: none; }
lab-play-button .lab-play svg { width: 26px; height: 26px; fill: currentColor; }
lab-play-button .lab-play-loading { display: block; width: 24px; height: 24px; border-radius: 50%; border: 3px solid currentColor; border-right-color: transparent; animation: lab-play-turn 0.8s linear infinite; }
@keyframes lab-play-turn { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { lab-play-button .lab-play-loading { animation: none; border-right-color: currentColor; border-style: dotted; } }

/* lab-tempo */
lab-tempo { display: block; min-width: 240px; }
lab-tempo .lab-tempo-top { display: flex; align-items: center; justify-content: center; gap: 14px; }
lab-tempo .lab-tempo-value { display: block; text-align: center; min-width: 4.5ch; }
lab-tempo .lab-tempo-number { display: block; width: 4ch; margin: 0 auto; padding: 0; border: 1px solid transparent; border-radius: var(--lab-radius-sm); background: transparent; color: inherit; text-align: center; font-family: var(--lab-display); font-size: 2.6rem; line-height: 1; font-variant-numeric: tabular-nums; -moz-appearance: textfield; appearance: textfield; }
lab-tempo .lab-tempo-number::-webkit-outer-spin-button, lab-tempo .lab-tempo-number::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
lab-tempo .lab-tempo-number:hover { border-color: var(--lab-line-strong); }
lab-tempo .lab-tempo-number:focus { border-color: var(--lab-accent); outline: none; }
lab-tempo .lab-tempo-step { width: 40px; height: 40px; padding: 0; border-radius: 50%; font-size: 1.3rem; line-height: 1; }
/* The tempo's line, marigold up to where it stands. Drawn here, not with accent-color: beside a light accent Chrome
   paints the rest of the track black. tempo.ts keeps --lab-tempo-fill. */
lab-tempo input[type="range"] {
  -webkit-appearance: none; appearance: none; height: 28px; border-radius: 14px; cursor: pointer;
  background: linear-gradient(to right, var(--lab-highlight) var(--lab-tempo-fill, 0%), var(--lab-line) var(--lab-tempo-fill, 0%)) center / 100% 8px no-repeat;
}
lab-tempo input[type="range"]::-webkit-slider-thumb { -webkit-appearance: none; width: 24px; height: 24px; border: 5px solid var(--lab-highlight); border-radius: 50%; background: var(--lab-surface); box-shadow: 0 1px 4px rgb(0 0 0 / 0.25); }
lab-tempo input[type="range"]::-moz-range-thumb { box-sizing: border-box; width: 24px; height: 24px; border: 5px solid var(--lab-highlight); border-radius: 50%; background: var(--lab-surface); box-shadow: 0 1px 4px rgb(0 0 0 / 0.25); }
lab-tempo .lab-tempo-bottom { display: flex; align-items: center; gap: 10px; margin-top: 10px; }
lab-tempo .lab-tempo-tap { flex: none; padding: 0.35em 0.9em; font-size: 0.85rem; white-space: nowrap; }

/* lab-accuracy: one row per item, a bar that fills with the share right. */
lab-accuracy { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 200px), 1fr)); gap: var(--lab-space-1h) var(--lab-space-4); }
lab-accuracy .lab-accuracy-empty { grid-column: 1 / -1; margin: 0; text-align: center; font-size: var(--lab-text-sm); }
lab-accuracy .lab-accuracy-row { display: grid; grid-template-columns: minmax(0, 7.5em) 1fr 3.2em; align-items: center; gap: var(--lab-space-2); font-size: var(--lab-text-sm); }
lab-accuracy .lab-accuracy-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
lab-accuracy .lab-accuracy-bar { display: block; height: 8px; border-radius: var(--lab-radius-pill); background: var(--lab-surface-2); overflow: hidden; }
lab-accuracy .lab-accuracy-bar > span { display: block; height: 100%; border-radius: inherit; background: var(--lab-line-strong); }
lab-accuracy .good .lab-accuracy-bar > span { background: var(--lab-good); }
lab-accuracy .fair .lab-accuracy-bar > span { background: var(--lab-warn); }
lab-accuracy .weak .lab-accuracy-bar > span { background: var(--lab-bad); }
lab-accuracy .lab-accuracy-figure { text-align: end; font-weight: 600; }
lab-accuracy .weak .lab-accuracy-name { font-weight: 600; }
lab-accuracy .none { color: var(--lab-muted); }

/* lab-shelf: what a tool keeps on one lab.memory shelf, newest first. */
lab-shelf { display: block; }
lab-shelf .lab-shelf-list { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--lab-space-1); }
lab-shelf .lab-shelf-item { display: flex; align-items: center; gap: var(--lab-space-2); min-width: 0; padding: var(--lab-space-1); border: 1px solid transparent; border-radius: var(--lab-radius); }
lab-shelf .lab-shelf-item[aria-current="true"] { background: var(--lab-surface-2); border-color: var(--lab-line); }
lab-shelf .lab-shelf-open { flex: 1; min-width: 0; display: grid; gap: 2px; text-align: start; background: none; border-color: transparent; padding: var(--lab-space-1h) var(--lab-space-2); }
lab-shelf .lab-shelf-open:hover:not(:disabled) { border-color: var(--lab-line-strong); }
lab-shelf .lab-shelf-name { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
lab-shelf .lab-shelf-details { font-size: var(--lab-text-xs); }
lab-shelf .lab-shelf-actions { display: flex; gap: var(--lab-space-1); flex: none; }
lab-shelf .lab-shelf-small { padding: var(--lab-space-1) var(--lab-space-2); font-size: var(--lab-text-sm); }
lab-shelf .lab-shelf-danger { background: var(--lab-bad); color: var(--lab-bad-ink); border-color: transparent; }
lab-shelf .lab-shelf-undo { display: flex; align-items: center; gap: var(--lab-space-2); margin: var(--lab-space-2) 0 0; }
lab-shelf .lab-shelf-ask { flex: 1; min-width: 0; padding-inline-start: var(--lab-space-2); font-weight: 600; overflow-wrap: anywhere; }
lab-shelf .lab-shelf-rename { flex: 1; display: flex; flex-wrap: wrap; gap: var(--lab-space-1); min-width: 0; }
lab-shelf .lab-shelf-rename input { flex: 1 1 10em; min-width: 0; }
lab-shelf .lab-shelf-empty { margin: 0; font-size: var(--lab-text-sm); }
lab-shelf .lab-shelf-error { margin: var(--lab-space-1) 0 0; color: var(--lab-bad); font-size: var(--lab-text-sm); }
/* Phones: a shelf kept on screen (data-lab-inline) shows about three items and scrolls in its own box, so a
   long shelf never pushes the tool past one screen. In the Settings panel it lists them all. */
@media (max-width: 520px) {
  lab-shelf .lab-shelf-list { max-height: 11.5rem; overflow-y: auto; overscroll-behavior: contain; }
  .lab-panel lab-shelf .lab-shelf-list { max-height: none; overflow: visible; }
  lab-shelf .lab-shelf-item { padding: 0; }
  lab-shelf .lab-shelf-open { min-height: 44px; padding: var(--lab-space-1) var(--lab-space-1h); }
  lab-shelf .lab-shelf-small { min-height: 44px; }
}

/* lab-timing: this output's timing measurement, in a tool's Advanced settings. */
lab-timing { display: grid; gap: var(--lab-space-2); min-width: 0; }
lab-timing > p { margin: 0; overflow-wrap: anywhere; }
lab-timing .lab-timing-status { font-size: var(--lab-text-md); }
lab-timing .lab-timing-hint { font-size: var(--lab-text-sm); color: var(--lab-muted); }
lab-timing .lab-timing-row { display: flex; flex-wrap: wrap; align-items: end; gap: var(--lab-space-2) var(--lab-space-3); }
lab-timing .lab-timing-measure { flex: none; }
lab-timing .lab-timing-strictness { display: grid; gap: var(--lab-space-1h); flex: 1 1 9em; min-width: 0; }
lab-timing .lab-timing-strictness select { width: 100%; }
/* Its dialog: twelve clicks, the last eight tapped along with. */
dialog.lab-timing-dialog {
  width: min(26rem, calc(100vw - 2 * var(--lab-space-4))); max-width: none; padding: 0;
  border: 1px solid var(--lab-line); border-radius: var(--lab-radius-lg); background: var(--lab-surface); color: var(--lab-ink);
  box-shadow: var(--lab-shadow-pop);
}
dialog.lab-timing-dialog::backdrop { background: rgb(0 0 0 / 0.45); }
.lab-timing-dialog-body { display: grid; gap: var(--lab-space-3); padding: var(--lab-space-5); }
.lab-timing-dialog-body > * { margin: 0; }
.lab-timing-dialog-body h2 { font-size: var(--lab-text-xl); }
.lab-timing-kinds { display: grid; gap: var(--lab-space-1h); border: 0; padding: 0; margin: 0; min-width: 0; }
.lab-timing-kinds > legend { padding: 0; margin-bottom: var(--lab-space-1h); font-weight: 600; }
.lab-timing-kinds > label { display: flex; align-items: center; gap: var(--lab-space-2); min-height: 32px; }
.lab-timing-progress { font-weight: 600; font-variant-numeric: tabular-nums; text-align: center; }
.lab-timing-tap {
  width: 100%; min-height: 112px; font: 700 var(--lab-text-xl)/1 var(--lab-display);
  background: var(--lab-surface-2); border-radius: var(--lab-radius-lg); touch-action: none; user-select: none; -webkit-user-select: none;
}
.lab-timing-tap.hit { animation: lab-timing-hit 0.15s ease-out; }
@keyframes lab-timing-hit { from { background: var(--lab-accent); color: var(--lab-accent-ink); } }
.lab-timing-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: var(--lab-space-2); }
@media (pointer: coarse) {
  lab-timing :is(button, select), .lab-timing-dialog-body button { min-height: 44px; }
  .lab-timing-kinds > label { min-height: 44px; }
}
@media (prefers-reduced-motion: reduce) { .lab-timing-tap.hit { animation: none; background: var(--lab-accent-soft); } }

/* lab-slider */
lab-slider { display: block; min-width: 160px; }
lab-slider .lab-slider-head { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
lab-slider output { font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }

/* lab-beats */
lab-beats { display: flex; gap: 10px; justify-content: center; align-items: center; flex-wrap: wrap; }
lab-beats .lab-beat { width: 18px; height: 18px; border-radius: 50%; background: var(--lab-surface-2); border: 2px solid var(--lab-line); transition: background-color 0.06s, transform 0.06s; }
lab-beats .lab-beat.accent { width: 24px; height: 24px; }
lab-beats .lab-beat.on { background: var(--lab-highlight); border-color: var(--lab-highlight); transform: scale(1.15); }
lab-beats .lab-beat.on.dim { background: transparent; border-color: var(--lab-accent); }
/* A silent beat: a dashed ring, so it reads as "rest" even when lit. */
lab-beats .lab-beat.mute { background: transparent; border-style: dashed; }
lab-beats .lab-beat.mute.on { background: transparent; border-color: var(--lab-accent); }
/* Editable beats are buttons: no button chrome, a bigger dot to tap, and a focus ring. */
lab-beats button.lab-beat { padding: 0; width: 26px; height: 26px; border-radius: 50%; border-width: 2px; border-color: var(--lab-line-strong); }
lab-beats button.lab-beat.accent { width: 34px; height: 34px; }
lab-beats button.lab-beat:active:not(:disabled) { transform: scale(0.94); }
lab-beats button.lab-beat:focus-visible { outline: 2px solid var(--lab-accent); outline-offset: 3px; }
/* Count-in: the lit dot shows its number, in the highlight colour, so it reads as "not yet". */
lab-beats.counting .lab-beat { display: inline-grid; place-items: center; font: 700 11px/1 var(--lab-font); }
lab-beats.counting .lab-beat.on { background: var(--lab-warn); border-color: var(--lab-warn); color: var(--lab-warn-ink); }
lab-play-button .lab-play.counting .lab-play-count { font: 700 1.9rem/1 var(--lab-display, var(--lab-font)); font-variant-numeric: tabular-nums; }

/* Wide instruments scroll only inside themselves; the edge with more to see fades out. */
lab-pads, lab-fretboard { max-width: 100%; overscroll-behavior-x: contain; }
lab-pads[data-scroll="start"], lab-fretboard[data-scroll="start"] { mask-image: linear-gradient(to right, #000 calc(100% - 40px), transparent); }
lab-pads[data-scroll="middle"], lab-fretboard[data-scroll="middle"] { mask-image: linear-gradient(to right, transparent, #000 40px, #000 calc(100% - 40px), transparent); }
lab-pads[data-scroll="end"], lab-fretboard[data-scroll="end"] { mask-image: linear-gradient(to right, transparent, #000 40px); }

/* lab-pads */
lab-pads { display: block; overflow-x: auto; }
lab-pads .lab-pads-row { display: flex; align-items: center; gap: 4px; margin-bottom: 6px; }
lab-pads .lab-pads-name { width: 64px; flex: none; font-size: 0.8rem; color: var(--lab-muted); }
lab-pads .lab-pad {
  flex: 1 0 28px; height: 40px; padding: 0; border-radius: 8px;
  background: var(--lab-surface-2); border: 1px solid var(--lab-line);
}
lab-pads .lab-pad.group { margin-left: 6px; }
lab-pads .lab-pad.v1 { background: color-mix(in srgb, var(--lab-accent) 55%, var(--lab-surface)); border-color: transparent; }
lab-pads .lab-pad.v2 { background: var(--lab-accent); border-color: transparent; }
lab-pads .lab-pad.now { outline: 2px solid var(--lab-ink); outline-offset: 1px; }

/* lab-keyboard */
lab-keyboard { display: block; user-select: none; touch-action: none; }
lab-keyboard .lab-keys { position: relative; display: flex; height: 160px; }
lab-keyboard .lab-key { position: relative; padding: 0; border-radius: 0 0 8px 8px; display: flex; align-items: flex-end; justify-content: center; font-size: 0.7rem; padding-bottom: 8px; transition: none; }
lab-keyboard .lab-key.white { flex: 1; background: #fffdf9; color: #6e675d; border: 1px solid #cfc7b9; margin-right: -1px; }
lab-keyboard .lab-key.black { position: absolute; top: 0; height: 62%; background: #1f1c18; color: #d9d2c6; border: 1px solid #000; z-index: 1; border-radius: 0 0 6px 6px; }
lab-keyboard .lab-key.active, lab-keyboard .lab-key.pressed { background: var(--lab-key-lit); color: var(--lab-key-lit-ink); }
lab-keyboard .lab-key.good { background: var(--lab-good); color: var(--lab-good-ink); }
lab-keyboard .lab-key.bad { background: var(--lab-bad); color: var(--lab-bad-ink); }
lab-keyboard .lab-key.hint { box-shadow: inset 0 -6px 0 var(--lab-key-lit); }

/* lab-fretboard */
lab-fretboard { display: block; overflow-x: auto; user-select: none; }
lab-fretboard .lab-frets { position: relative; display: grid; min-width: var(--neck-width, 560px); background: color-mix(in srgb, #b07a43 22%, var(--lab-surface)); border-radius: 8px; padding: 4px 0; }
lab-fretboard .lab-inlay { position: absolute; width: 12px; height: 12px; margin: -6px 0 0 -6px; border-radius: 50%; background: color-mix(in srgb, var(--lab-ink) 22%, transparent); pointer-events: none; }
lab-fretboard .lab-fret {
  position: relative; height: 30px; padding: 0; border: none; border-radius: 0; background: transparent;
  border-right: 2px solid color-mix(in srgb, var(--lab-muted) 55%, transparent); font-size: 0.7rem; color: var(--lab-muted);
}
lab-fretboard .lab-fret::before { content: ""; position: absolute; left: 0; right: 0; top: 50%; height: var(--string, 1px); background: color-mix(in srgb, var(--lab-ink) 55%, transparent); }
lab-fretboard .lab-fret.open { border-right: 5px solid var(--lab-ink); }
/* A string that starts up the neck (a banjo's fifth string): nothing before it, and its own small nut. */
lab-fretboard .lab-fret-none::before { display: none; }
lab-fretboard .lab-fret.open:not([data-fret="0"]) { border-right-width: 2px; }
lab-fretboard .lab-fret.open:not([data-fret="0"])::before { left: 50%; }
lab-fretboard .lab-fret span { position: relative; display: inline-grid; place-items: center; min-width: 22px; height: 22px; border-radius: 50%; }
/* The open strings' names (strings): on the neck's own colour, so the string doesn't cross them out. */
lab-fretboard:where([strings]) .lab-fret.open span { background: color-mix(in srgb, #b07a43 22%, var(--lab-surface)); color: var(--lab-ink); font-weight: 600; }
lab-fretboard .lab-fret.active span, lab-fretboard .lab-fret.pressed span { background: var(--lab-accent); color: var(--lab-accent-ink); }
lab-fretboard .lab-fret.good span { background: var(--lab-good); color: var(--lab-good-ink); }
lab-fretboard .lab-fret.bad span { background: var(--lab-bad); color: var(--lab-bad-ink); }
lab-fretboard .lab-fret.hint span { box-shadow: 0 0 0 2px var(--lab-accent); }
lab-fretboard .lab-inlays { display: grid; min-width: var(--neck-width, 560px); height: 14px; }
lab-fretboard .lab-inlays i { display: grid; place-items: center; font-style: normal; font-size: 0.65rem; color: var(--lab-muted); }

/* lab-sheet */
lab-sheet { display: block; width: 100%; min-width: 0; }
lab-sheet .lab-sheet-bar { position: sticky; top: 0; z-index: 2; display: grid; gap: 6px; padding: 6px 0; background: var(--lab-bg, inherit); border-bottom: 1px solid var(--lab-line); }
lab-sheet .lab-sheet-main { display: flex; flex-wrap: wrap; gap: 6px 10px; align-items: center; min-width: 0; }
lab-sheet .lab-sheet-where { flex: 1 1 auto; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
lab-sheet .lab-sheet-group { display: inline-flex; flex-wrap: wrap; gap: 6px 8px; align-items: center; min-width: 0; }
lab-sheet .lab-sheet-group label { display: inline-flex; gap: 4px; align-items: center; white-space: nowrap; }
lab-sheet .lab-sheet-zoom { flex-wrap: nowrap; }
@media (max-width: 520px) { lab-sheet .lab-sheet-zoom [data-f="zoom"] { display: none; } }
lab-sheet [aria-pressed="true"] { background: var(--lab-surface-2); border-color: var(--lab-accent); }
lab-sheet .lab-sheet-more > summary { cursor: pointer; width: fit-content; padding: 4px 0; color: var(--lab-muted, inherit); }
lab-sheet .lab-sheet-options { display: flex; flex-wrap: wrap; gap: 8px 16px; align-items: center; padding-top: 4px; }
lab-sheet input[type="number"] { width: 4em; }
lab-sheet input[type="range"] { width: 110px; max-width: 40vw; }
lab-sheet .lab-sheet-status:empty { display: none; }
lab-sheet .lab-sheet-view { overflow-x: auto; overflow-y: hidden; }
lab-sheet .lab-sheet-isolate { position: relative; z-index: 3; height: 0; display: flex; align-items: flex-start; justify-content: flex-end; pointer-events: none; }
lab-sheet .lab-sheet-isolate button { pointer-events: auto; margin: 6px 6px 0 0; border-color: var(--lab-accent); background: var(--lab-surface, var(--lab-bg, #fff)); box-shadow: 0 1px 4px rgb(0 0 0 / 0.18); }
lab-sheet .lab-sheet-isolate button[hidden] { display: none; }
/* Back to playing (look-ahead): over the foot of the music, in no row of its own either. */
lab-sheet .lab-sheet-back { align-items: flex-end; justify-content: center; }
lab-sheet .lab-sheet-back button { margin: 0 0 10px; min-height: 44px; }
lab-sheet .lab-sheet-view:focus-visible { outline: 2px solid var(--lab-accent); outline-offset: -2px; }
lab-sheet[layout="pages"] .lab-sheet-view { display: grid; gap: 16px; padding: 12px 0; }
lab-sheet[layout="pages"] .lab-sheet-view svg { box-shadow: 0 1px 3px rgb(0 0 0 / 0.18), 0 6px 18px rgb(0 0 0 / 0.08); }
/* scrolls: the score scrolls in its own box, so the tool's Play stays beside it (--lab-sheet-height sets the box). */
lab-sheet[scrolls] .lab-sheet-view { max-height: var(--lab-sheet-height, 440px); overflow: auto; -webkit-overflow-scrolling: touch; }
lab-sheet .lab-sheet-view svg { cursor: pointer; }
/* The clefs: each a button over its clef and name (sheet.ts, drawClefs), placed and sized by the drawing. */
lab-sheet .lab-sheet-clefs { position: absolute; inset: 0 auto auto 0; }
lab-sheet .lab-sheet-clefs button { position: absolute; min-width: 0; min-height: 0; margin: 0; padding: 0; border: 1px solid color-mix(in srgb, var(--lab-accent) 26%, transparent); border-radius: var(--lab-radius-xs); background: color-mix(in srgb, var(--lab-accent) 6%, transparent); box-shadow: none; cursor: pointer; }
lab-sheet .lab-sheet-clefs button:hover, lab-sheet .lab-sheet-clefs button[aria-pressed="true"] { border-color: var(--lab-accent); background: color-mix(in srgb, var(--lab-accent) 16%, transparent); }
lab-sheet .lab-sheet-clefs button:focus-visible { outline: 2px solid var(--lab-accent); outline-offset: 0; }
/* markBars(): the bars shaded. */
lab-sheet .lab-sheet-marks { position: absolute; inset: 0 auto auto 0; pointer-events: none; }
lab-sheet .lab-sheet-marks > div { position: absolute; border-radius: var(--lab-radius-xs); background: color-mix(in srgb, var(--lab-key-lit) 16%, transparent); }
/* Phones and tablets: fingers, not a mouse. 16px inputs stop iPhone Safari zooming in on focus. */
@media (pointer: coarse) {
  lab-sheet button, lab-sheet .lab-sheet-more > summary { min-height: 44px; }
  lab-sheet .lab-sheet-zoom button { min-width: 44px; }
  lab-sheet .lab-sheet-group label { min-height: 44px; }
  lab-sheet input[type="number"] { font-size: 16px; min-height: 40px; }
  lab-sheet input[type="checkbox"] { width: 22px; height: 22px; }
}
/* Full page: the app has covered its window with this tool; the score fills it and scrolls itself. */
lab-sheet[full-page] {
  position: fixed; inset: 0; z-index: 50; display: flex; flex-direction: column;
  background: var(--lab-bg); padding: 0 max(8px, env(safe-area-inset-right)) env(safe-area-inset-bottom) max(8px, env(safe-area-inset-left));
}
lab-sheet[full-page] .lab-sheet-bar { position: static; flex: none; }
/* The app's own Exit bar sits above; one Exit button is enough. */
lab-sheet[full-page] [data-f="full"] { display: none; }
lab-sheet[full-page] .lab-sheet-view { flex: 1 1 auto; min-height: 0; overflow: auto; -webkit-overflow-scrolling: touch; overscroll-behavior: contain; }

/* lab-score */
lab-score { display: block; width: 100%; position: relative; }
/* The bars chosen, darker than the note playing among them. */
lab-score .lab-score-in-selection, lab-score .lab-score-in-selection * { fill: color-mix(in srgb, var(--lab-key-lit) 55%, var(--lab-ink)); }
lab-score .lab-score-active, lab-score .lab-score-active * { fill: var(--lab-key-lit); }
lab-score .lab-score-good, lab-score .lab-score-good * { fill: var(--lab-good); }
lab-score .lab-score-ok, lab-score .lab-score-ok * { fill: var(--lab-warn); }
lab-score .lab-score-bad, lab-score .lab-score-bad * { fill: var(--lab-bad); }
lab-score .lab-score-hint, lab-score .lab-score-hint * { fill: var(--lab-muted); }
lab-score[selectable] svg { cursor: pointer; }
lab-score .lab-score-hidden { visibility: hidden; }
lab-score[layout="line"] { overflow-x: auto; overflow-y: hidden; overscroll-behavior-x: contain; }
lab-score[layout="line"] > div { width: max-content; }

/* lab-tuner */
lab-tuner { display: grid; justify-items: center; gap: 10px; width: 100%; max-width: 460px; margin: 0 auto; --cents: 0; --zone: 10; }
lab-tuner .lab-tuner-string { font-weight: 700; letter-spacing: 0.01em; color: var(--lab-muted); }
lab-tuner .lab-tuner-string[hidden] { display: none; }
/* The note stands over the needle's middle; the cents hang at its right. minmax(0, …): a long reading (−1200¢, far
   from the chosen string) on a narrow phone doesn't push the note aside. */
lab-tuner .lab-tuner-note { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: baseline; gap: 10px; width: 100%; }
lab-tuner .lab-tuner-note strong { grid-column: 2; font-family: var(--lab-display); font-size: 4rem; line-height: 1; font-variant-numeric: tabular-nums; }
lab-tuner .lab-tuner-cents { font-size: 1.3rem; font-weight: 600; color: var(--lab-muted); text-align: start; white-space: nowrap; font-variant-numeric: tabular-nums; }
lab-tuner .lab-tuner-scale { position: relative; width: 100%; height: 44px; border-radius: 12px; background: var(--lab-surface-2); overflow: hidden; }
lab-tuner .lab-tuner-zone { position: absolute; top: 0; bottom: 0; left: calc(50% - var(--zone) * 1%); width: calc(var(--zone) * 2%); background: var(--lab-good-soft); }
lab-tuner .lab-tuner-needle {
  position: absolute; top: 4px; bottom: 4px; width: 4px; border-radius: 2px; background: var(--lab-muted);
  left: calc(50% + var(--cents) * 1% - 2px); transition: background-color 0.15s;
}
lab-tuner.heard .lab-tuner-needle { background: var(--lab-bad); }
lab-tuner.in-tune .lab-tuner-needle { background: var(--lab-good); }
lab-tuner.in-tune .lab-tuner-note strong { color: var(--lab-good); }
lab-tuner .lab-tuner-ticks { display: flex; justify-content: space-between; width: 100%; font-size: max(12px, 0.75rem); color: var(--lab-muted); }
lab-tuner .lab-tuner-status { min-height: 1.4em; font-weight: 600; }
lab-tuner.in-tune .lab-tuner-status { color: var(--lab-good); }
lab-tuner .lab-tuner-history { position: relative; width: 100%; height: 60px; border-radius: 10px; background: var(--lab-surface-2); overflow: hidden; }
lab-tuner .lab-tuner-history[hidden] { display: none; }
lab-tuner .lab-tuner-history svg { position: absolute; inset: 0 0 0 34px; width: calc(100% - 34px); height: 100%; }
lab-tuner .lab-tuner-history-zone { fill: var(--lab-good-soft); }
lab-tuner .lab-tuner-history-centre { stroke: var(--lab-good); stroke-width: 1; stroke-dasharray: 4 4; }
lab-tuner .lab-tuner-history-line polyline { fill: none; stroke: var(--lab-accent); stroke-width: 2.5; stroke-linejoin: round; stroke-linecap: round; }
lab-tuner .lab-tuner-history-labels { position: absolute; inset: 2px auto 2px 6px; display: flex; flex-direction: column; justify-content: space-between; font-size: max(12px, 0.75rem); color: var(--lab-muted); font-variant-numeric: tabular-nums; }

/* lab-staff-input */
lab-staff-input { display: block; }
lab-staff-input .lab-staff-input-tools { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 6px; }
lab-staff-input .lab-staff-input-tools button { padding: 0.3em 0.8em; font-size: 0.9rem; }
lab-staff-input .lab-staff-input-tools button[aria-pressed="true"] { background: var(--lab-accent); color: var(--lab-accent-ink); border-color: transparent; }
lab-staff-input[rhythm] .lab-staff-input-pitched { display: none; }
lab-staff-input:not([key-signature]) .lab-staff-input-signature { display: none; }
lab-staff-input[key-signature] .lab-staff-input-tools button:not(.lab-staff-input-signature):not([data-action="delete"]) { display: none; }
lab-staff-input .lab-staff-input-staff { border: 1px solid var(--lab-line); border-radius: 10px; background: var(--lab-surface); cursor: crosshair; touch-action: manipulation; min-height: 90px; }
lab-staff-input .lab-staff-input-selected, lab-staff-input .lab-staff-input-selected * { fill: var(--lab-key-lit); stroke: var(--lab-key-lit); }
lab-staff-input .lab-staff-input-help { font-size: 0.8rem; color: var(--lab-muted); margin: 4px 0 0; }

/* lab-tab: tab on its own. Each number sits on a patch of the surface colour that breaks its string. */
lab-tab { display: block; background: var(--lab-surface); border-radius: 10px; padding: 4px 0; overflow-x: auto; overflow-y: hidden; overscroll-behavior-x: contain; }
lab-tab svg { display: block; max-width: none; }
lab-tab .lab-tab-strings line, lab-tab .lab-tab-bar { stroke: currentColor; stroke-width: 0.8; opacity: 0.6; }
lab-tab text { fill: currentColor; font: 600 10px var(--lab-font); text-anchor: middle; dominant-baseline: central; }
lab-tab .lab-tab-sign { font-size: 10px; font-weight: 700; stroke: var(--lab-surface); stroke-width: 4px; paint-order: stroke; }
lab-tab .lab-tab-note rect { fill: var(--lab-surface); }
lab-tab .lab-tab-active text { fill: var(--lab-key-lit); }
lab-tab .lab-tab-good text { fill: var(--lab-good); }
lab-tab .lab-tab-bad text { fill: var(--lab-bad); }
lab-tab .lab-tab-bend path, lab-tab .lab-tab-hammer path, lab-tab .lab-tab-pull path, lab-tab .lab-tab-slide line { fill: none; stroke: currentColor; stroke-width: 1; stroke-linecap: round; }
lab-tab .lab-tab-bend .lab-tab-head { fill: currentColor; stroke: none; }
lab-tab .lab-tab-bend text, lab-tab .lab-tab-hammer text, lab-tab .lab-tab-pull text { font-size: 8px; font-weight: 600; }
lab-tab .lab-tab-vibrato path { fill: none; stroke: currentColor; stroke-width: 1; }
lab-tab .lab-tab-pm { font-size: 7px; font-weight: 600; opacity: 0.8; }
lab-tab .lab-tab-number { font-size: 8px; font-weight: 600; text-anchor: start; fill: var(--lab-muted); }
lab-tab .lab-tab-playing { fill: var(--lab-surface-2); }
lab-tab .lab-tab-loop { fill: var(--lab-accent-soft); }
lab-tab .lab-tab-column { fill: color-mix(in srgb, var(--lab-accent) 10%, transparent); }
lab-tab .lab-tab-cursor { fill: none; stroke: var(--lab-accent); stroke-width: 1.5; }
lab-tab:focus-visible { outline: 2px solid var(--lab-accent); outline-offset: 2px; }
lab-tab .lab-tab-hint text { fill: var(--lab-muted); }

/* lab-note-highway: notes fall onto the line, lined up with a <lab-keyboard> below. */
lab-note-highway { display: block; position: relative; height: 200px; overflow: hidden; background: var(--lab-surface-2); border-radius: 10px 10px 0 0; }
lab-note-highway .lab-highway-lanes { position: absolute; inset: 0; }
lab-note-highway .lab-highway-note { position: absolute; border-radius: 4px; background: var(--lab-accent); opacity: 0.9; will-change: transform; }
lab-note-highway .lab-highway-note.black { background: color-mix(in srgb, var(--lab-accent) 65%, var(--lab-ink)); }
lab-note-highway .lab-highway-note.now { box-shadow: 0 0 0 2px var(--lab-accent-soft); opacity: 1; }
lab-note-highway .lab-highway-note.good { background: var(--lab-good); }
lab-note-highway .lab-highway-note.ok { background: var(--lab-warn); }
lab-note-highway .lab-highway-note.bad { background: var(--lab-bad); }
lab-note-highway .lab-highway-line { position: absolute; left: 0; right: 0; bottom: 0; height: 3px; background: var(--lab-accent); }
@media (prefers-reduced-motion: reduce) { lab-note-highway .lab-highway-note { transition: none; } }
/* Over a <lab-fretboard>: the fret number on each note, a colour per string (1 is the highest). */
lab-note-highway .lab-highway-note[data-string] { display: flex; align-items: flex-end; justify-content: center; padding-bottom: 2px; color: #fff; font: 700 12px/1 var(--lab-font); }
/* The string number in the note's corner, so the string doesn't depend on telling colours apart. */
lab-note-highway .lab-highway-note[data-string]::before { content: attr(data-string); position: absolute; left: 3px; top: 2px; font: 600 9px/1 var(--lab-font); opacity: 0.85; }
lab-note-highway .lab-highway-note[data-string="1"] { background: #b91c1c; }
lab-note-highway .lab-highway-note[data-string="2"] { background: #a16207; }
lab-note-highway .lab-highway-note[data-string="3"] { background: #4d7c0f; }
lab-note-highway .lab-highway-note[data-string="4"] { background: #0e7490; }
lab-note-highway .lab-highway-note[data-string="5"] { background: #4338ca; }
lab-note-highway .lab-highway-note[data-string="6"] { background: #7e22ce; }
lab-note-highway .lab-highway-note[data-string="7"] { background: #be185d; }
lab-note-highway .lab-highway-note[data-string].good { background: var(--lab-good); color: var(--lab-good-ink); }
lab-note-highway .lab-highway-note[data-string].ok { background: var(--lab-warn); color: var(--lab-warn-ink); }
lab-note-highway .lab-highway-note[data-string].bad { background: var(--lab-bad); color: var(--lab-bad-ink); }

/* lab-lanes: timed chords and lyrics sliding past a playhead a quarter of the way in. */
lab-lanes { display: block; }
lab-lanes .lab-lane { display: grid; grid-template-columns: 72px 1fr; align-items: center; gap: 8px; margin-bottom: 6px; }
lab-lanes .lab-lane-name { font-size: 0.8rem; color: var(--lab-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
lab-lanes .lab-lane-track { position: relative; height: 40px; overflow: hidden; background: var(--lab-surface-2); border-radius: 8px; }
lab-lanes .lab-lane-track::after { content: ""; position: absolute; top: 0; bottom: 0; left: 25%; width: 2px; background: var(--lab-accent); pointer-events: none; }
lab-lanes .lab-lane-strip { position: absolute; inset: 0; will-change: transform; }
lab-lanes .lab-lane-item { position: absolute; top: 4px; bottom: 4px; min-height: 0; min-width: 0; padding: 0 8px; border-radius: 6px; text-align: left; font-size: 0.9rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; background: var(--lab-surface); }
lab-lanes .lab-lane-item[aria-current="true"] { background: var(--lab-accent); color: var(--lab-accent-ink); border-color: transparent; font-weight: 600; }
/* Karaoke: the word being sung is inverted, words already sung are bold, the rest plain (no dimming, to keep contrast). */
lab-lanes .lab-lane-item[aria-current="true"] .lab-lane-word { font-weight: 400; border-radius: 3px; transition: background-color 80ms linear, color 80ms linear; }
lab-lanes .lab-lane-item[aria-current="true"] .lab-lane-word-sung { font-weight: 600; }
lab-lanes .lab-lane-item[aria-current="true"] .lab-lane-word-current { font-weight: 600; background: var(--lab-accent-ink); color: var(--lab-accent); box-shadow: 0 0 0 2px var(--lab-accent-ink); }
@media (prefers-reduced-motion: reduce) { lab-lanes .lab-lane-word { transition: none !important; } }
@media (pointer: coarse) { lab-lanes .lab-lane-track { height: 48px; } }

/* lab-pitch-trace */
lab-pitch-trace { position: relative; display: block; width: 100%; height: 180px; border-radius: 12px; background: var(--lab-surface-2); overflow: hidden; }
lab-pitch-trace .lab-trace-plot { position: absolute; inset: 0 0 0 44px; width: calc(100% - 44px); height: 100%; }
lab-pitch-trace .lab-trace-grid line { stroke: var(--lab-line); stroke-width: 1; }
lab-pitch-trace .lab-trace-grid line.lab-trace-c { stroke: var(--lab-muted); stroke-opacity: 0.4; }
lab-pitch-trace .lab-trace-band { fill: var(--lab-good-soft); }
lab-pitch-trace .lab-trace-target { stroke: var(--lab-good); stroke-width: 1.5; stroke-dasharray: 4 4; }
lab-pitch-trace .lab-trace-line polyline { fill: none; stroke: var(--lab-accent); stroke-width: 3; stroke-linejoin: round; stroke-linecap: round; }
lab-pitch-trace .lab-trace-line circle { fill: var(--lab-accent); }
lab-pitch-trace .lab-trace-line .on-target { stroke: var(--lab-good); }
lab-pitch-trace .lab-trace-line circle.on-target { fill: var(--lab-good); }
lab-pitch-trace .lab-trace-labels { position: absolute; inset: 0 auto 0 0; width: 44px; }
lab-pitch-trace .lab-trace-label { position: absolute; left: 6px; transform: translateY(-50%); font-size: 0.7rem; color: var(--lab-muted); font-variant-numeric: tabular-nums; }
lab-pitch-trace .lab-trace-label.target { color: var(--lab-good); font-weight: 700; }

/* lab-staff */
lab-staff { display: block; color: var(--lab-ink); min-height: 60px; }

/* lab-keyboard on narrow screens: a window of keys at a playable width, moved by octave. */
lab-keyboard .lab-keys-view { overflow: hidden; border-radius: 0 0 8px 8px; }
lab-keyboard .lab-keys { transition: transform 0.2s ease; }
@media (prefers-reduced-motion: reduce) { lab-keyboard .lab-keys { transition: none; } }
lab-keyboard .lab-keys-nav { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 8px; }
lab-keyboard .lab-keys-nav[hidden] { display: none; }
lab-keyboard .lab-keys-nav span { font-size: 0.85rem; color: var(--lab-muted); font-variant-numeric: tabular-nums; }
lab-keyboard .lab-keys-nav button { padding: 0.4em 0.9em; font-size: 0.9rem; }
/* lab-keyboard played from the computer keyboard: a faint letter on each key it reaches, and one line under it. */
lab-keyboard .lab-key-letter { position: absolute; left: 0; right: 0; bottom: 24px; text-align: center; font-size: 0.62rem; font-weight: 600; line-height: 1; opacity: 0.5; pointer-events: none; }
lab-keyboard .lab-key.black .lab-key-letter { bottom: 6px; }
lab-keyboard .lab-keys-typing { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 4px; font-size: 0.75rem; color: var(--lab-muted); }
lab-keyboard .lab-keys-typing[hidden] { display: none; }
lab-keyboard .lab-keys-typing output { font-variant-numeric: tabular-nums; color: var(--lab-ink); }
lab-keyboard .lab-keys-typing button { padding: 0.1em 0.6em; font-size: 0.75rem; min-height: 0; }

/* lab-pads on narrow screens: the name above, eight steps per line. */
lab-pads { container-type: inline-size; }
@container (max-width: 520px) {
  lab-pads .lab-pads-row { display: grid; grid-template-columns: repeat(8, 1fr); gap: 4px; margin-bottom: 10px; }
  lab-pads .lab-pads-name { grid-column: 1 / -1; width: auto; }
  lab-pads .lab-pad { height: 36px; min-width: 0; }
  lab-pads .lab-pad.group { margin-left: 4px; }
  lab-pads .lab-pad.line { margin-left: 0; }
}

/* Narrow screens: less padding so the tool, not the frame, gets the width. */
@media (max-width: 520px) {
  body { padding: 12px; }
  .lab-card { padding: 14px; }
  .lab-big { font-size: 2.6rem; }
}

/* Selects: the same drawn arrow on every screen (desktop browsers drew their own, phones this one). */
select {
  -webkit-appearance: none; appearance: none; padding-right: 2em;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath d='M1 1.5l5 5 5-5' fill='none' stroke='%234a4f5c' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
  background-repeat: no-repeat; background-position: right 0.7em center; background-size: 12px 8px;
}
:root[data-theme="dark"] select {
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath d='M1 1.5l5 5 5-5' fill='none' stroke='%23b3b7c0' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
}
/* Touch screens: controls big enough for a finger, labels readable from a music stand. */
@media (pointer: coarse) {
  .lab-label { font-size: 0.8125rem; }
  input[type="checkbox"], input[type="radio"] { width: 22px; height: 22px; vertical-align: middle; }
  label:has(> input[type="checkbox"]), label:has(> input[type="radio"]) { display: inline-flex; align-items: center; gap: 8px; min-height: 44px; }
  /* In a settings grid: a 44px target on any screen, and room for the bigger box beside a hinted checkbox's words. */
  .lab-settings > label:has(> input[type="checkbox"], > input[type="radio"]) { min-height: 44px; }
  .lab-settings > label:has(> input[type="checkbox"], > input[type="radio"]):has(> :is(input, select, textarea) ~ :is(.lab-muted, small)) { padding-inline-start: 30px; }
  .lab-settings > label:has(> :is(input, select, textarea) ~ :is(.lab-muted, small)) > :is(input[type="checkbox"], input[type="radio"]) {
    margin-inline: -30px var(--lab-space-2); margin-block-start: calc(0.775em - 11px); margin-block-start: calc((1lh - 22px) / 2);
  }
  input[type="range"] { height: 32px; }
  input[type="text"], input[type="search"], input[type="url"], input[type="number"], select { min-height: 44px; }
  /* 16px or more: iPhone Safari zooms the page in when a smaller field gets focus. */
  input:not([type="checkbox"], [type="radio"], [type="range"], [type="color"], [type="file"]), select, textarea { font-size: max(16px, 1em); }
  /* The same fields and arrow on every phone, instead of iOS's grey native ones. Only the fields this
     sheet styles: an unstyled one would lose its only border. */
  input[type="text"], input[type="search"], input[type="url"], input[type="number"], textarea { -webkit-appearance: none; appearance: none; }
  summary { padding-block: 10px; }
  /* About 44 px per target, with room between neighbours (transport, answer buttons). */
  button { min-height: 44px; min-width: 44px; }
  .lab-row { gap: 10px 12px; }
  lab-tempo .lab-tempo-step { width: 44px; height: 44px; }
  lab-tempo .lab-tempo-tap { min-height: 44px; padding: 0.4em 1.1em; font-size: 0.95rem; }
  lab-keyboard .lab-key, lab-fretboard .lab-fret, lab-pads .lab-pad { min-height: 0; min-width: 0; }
  lab-pads .lab-pad { height: 44px; }
  lab-fretboard .lab-fret { height: 36px; }
  lab-fretboard .lab-fret span { min-width: 26px; height: 26px; }
  /* A closed <details> card: the whole card is the tap target, not just its word. */
  details.lab-card > summary { margin: -20px; padding: 20px; min-height: 44px; cursor: pointer; }
  details.lab-card[open] > summary { margin-bottom: 4px; padding-bottom: 8px; }
  /* Range sliders: one big thumb drawn the same in Safari and Chrome (Chrome's native one is ~16px). */
  input[type="range"] { -webkit-appearance: none; appearance: none; height: 36px; background: transparent; cursor: pointer; }
  /* The track is coloured up to the middle of the handle: range-fill.ts keeps --lab-fill (0 to 1). */
  input[type="range"]::-webkit-slider-runnable-track {
    --lab-fill-end: calc(14px + (100% - 28px) * var(--lab-fill, 0));
    height: 6px; border-radius: 3px;
    background: linear-gradient(to right, var(--lab-accent) var(--lab-fill-end), color-mix(in srgb, var(--lab-muted) 28%, var(--lab-surface-2)) var(--lab-fill-end));
  }
  /* The tempo slider paints its own fill on the input. */
  lab-tempo input[type="range"]::-webkit-slider-runnable-track { background: none; }
  lab-tempo input[type="range"]::-webkit-slider-thumb { margin-top: -9px; }
  input[type="range"]::-webkit-slider-thumb {
    -webkit-appearance: none; appearance: none; width: 28px; height: 28px; margin-top: -11px; border-radius: 50%;
    background: var(--lab-accent); border: 3px solid var(--lab-surface); box-shadow: 0 1px 4px rgb(0 0 0 / 0.3);
  }
  input[type="range"]::-moz-range-track { height: 6px; border-radius: 3px; background: color-mix(in srgb, var(--lab-muted) 28%, var(--lab-surface-2)); }
  input[type="range"]::-moz-range-progress { height: 6px; border-radius: 3px; background: var(--lab-accent); }
  input[type="range"]::-moz-range-thumb { width: 22px; height: 22px; border-radius: 50%; background: var(--lab-accent); border: 3px solid var(--lab-surface); box-shadow: 0 1px 4px rgb(0 0 0 / 0.3); }
  input[type="range"]:disabled { opacity: 0.5; cursor: not-allowed; }
  lab-staff-input .lab-staff-input-tools { gap: 8px; }
  lab-staff-input .lab-staff-input-tools button { font-size: 1rem; padding: 0.4em 1em; }
  lab-keyboard .lab-keys-nav button { min-height: 44px; padding: 0.4em 1.1em; font-size: 0.95rem; }
}
/* Phones: the main control of each tool is big and obvious, answers are easy to hit with a thumb. */
@media (max-width: 520px) {
  details.lab-card > summary { margin: -14px; padding: 14px; }
  details.lab-card[open] > summary { margin-bottom: 4px; padding-bottom: 8px; }
  button.lab-primary { min-height: 52px; padding: 0.6em 1.6em; font-size: 1.0625rem; }
  lab-play-button .lab-play { width: 76px; height: 76px; }
  lab-play-button .lab-play svg { width: 30px; height: 30px; }
  /* The tempo control takes the card's width, so its slider is long enough to set a tempo. */
  lab-tempo { width: 100%; max-width: 360px; min-width: 0; margin-inline: auto; }
  lab-tempo .lab-tempo-top { gap: 20px; }
  lab-tempo .lab-tempo-number { font-size: 3rem; }
  lab-tempo .lab-tempo-step { width: 52px; height: 52px; font-size: 1.5rem; }
  lab-tempo .lab-tempo-bottom { gap: 14px; margin-top: 12px; }
  lab-slider { min-width: 0; }
  /* Answer grids: two or three to a row, each a full thumb-sized pad. */
  .lab-grid { grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: 10px; }
  .lab-grid > button { min-height: 52px; }
  .lab-row > button { min-height: 44px; }
  lab-keyboard .lab-keys { height: 180px; }
  lab-tuner .lab-tuner-note { gap: 6px; }
  lab-tuner .lab-tuner-note strong { font-size: 4.5rem; }
  lab-tuner .lab-tuner-cents { font-size: 1.1rem; }
  lab-tuner .lab-tuner-scale { height: 52px; }
  lab-lanes .lab-lane { grid-template-columns: 56px 1fr; gap: 6px; }
  /* Beat dots big enough to follow at arm's length. */
  lab-beats .lab-beat { width: 24px; height: 24px; }
  lab-beats .lab-beat.accent { width: 30px; height: 30px; }
  /* A dropdown or text field with its name: the name sits above it in smaller type, the field takes the
     width, as in the app's own forms. Side by side, a plain word next to a big box looked unbalanced
     (Bryan, 8 December 2026). Two named fields in one row share it in halves. display wins over a tool's
     own inline label style, but not a hidden label; a label around a number field ("every 3 loops") stays a sentence. */
  label:has(> select, > input[type="text"]):not([hidden], :has(> input[type="checkbox"], > input[type="radio"])) {
    display: grid !important; grid-template-columns: minmax(0, 1fr); gap: 4px; justify-items: stretch;
    flex: 1 1 140px; min-width: 0; line-height: 1.3;
    /* The name in the tools' own label style (.lab-label), so every tool's fields read alike. */
    font-family: var(--lab-mono); font-size: 0.8125rem; font-weight: 500; letter-spacing: 0.08em; text-transform: uppercase; color: var(--lab-subtle);
  }
  label:has(> select, > input[type="text"]):not(:has(> input[type="checkbox"], > input[type="radio"])) > :not(.lab-label) {
    font-family: var(--lab-font); font-weight: 400; letter-spacing: normal; text-transform: none;
  }
  label:has(> select, > input[type="text"]):not(:has(> input[type="checkbox"], > input[type="radio"])) > :is(select, input[type="text"]) {
    width: 100%; min-width: 0; max-width: none; font-size: max(16px, 1rem); color: var(--lab-ink);
  }
}
/*
 * Phones: every tool's core fits one screen without scrolling (Bryan, 8 December 2026). The page gives a
 * tool roughly 500px of height on a 667pt iPhone, so space, headings and the big controls tighten here,
 * for every tool at once. Touch targets stay at least 44px.
 */
@media (max-width: 520px) {
  :root {
    --lab-space-4: 12px; --lab-space-5: 14px; --lab-space-6: 18px; --lab-space-8: 24px; --lab-space-10: 28px; --lab-space-12: 32px;
    --lab-text-2xl: 19px; --lab-text-3xl: 23px;
  }
  body { padding: 10px; line-height: 1.45; }
  .lab-card { padding: 12px; }
  details.lab-card > summary { margin: -12px; padding: 12px; }
  details.lab-card[open] > summary { margin-bottom: 4px; padding-bottom: 8px; }
  p { margin-bottom: 0.5em; }
  h1, h2, h3 { margin-bottom: 0.3em; }
  .lab-big { font-size: 2.25rem; }
  /* Settings two to a row (a lone last one takes the row), names in tighter capitals. */
  /* Set here, not through --lab-settings-min: tools set that for wide screens, which left one field a row. */
  .lab-settings { grid-template-columns: repeat(auto-fit, minmax(min(100%, 132px), 1fr)); gap: 10px; }
  .lab-settings .lab-label, .lab-settings > label:has(> select, > input[type="text"]) { letter-spacing: 0.03em; }
  .lab-settings > :last-child:nth-child(odd) { grid-column: 1 / -1; }
  .lab-tiles > * { padding: 8px 6px; }
  .lab-tiles > * > strong { font-size: var(--lab-text-xl); }
  button.lab-primary { min-height: 48px; }
  lab-play-button .lab-play { width: 64px; height: 64px; }
  lab-play-button .lab-play svg { width: 26px; height: 26px; }
  lab-tempo .lab-tempo-number { font-size: 2.5rem; }
  lab-tempo .lab-tempo-step { width: 48px; height: 48px; }
  lab-tempo .lab-tempo-bottom { gap: 10px; margin-top: 8px; }
  lab-keyboard .lab-keys { height: 150px; }
  lab-tuner .lab-tuner-note strong { font-size: 3.5rem; }
  /* Scores and streaks: one short row of numbers, not a band of big ones. */
  .lab-stats { gap: 2px var(--lab-space-6); }
  .lab-stats > * { gap: 0; }
  .lab-stats strong { font-size: var(--lab-text-2xl); }
  /* Answers at least 72px wide (four to a row on a 390px phone), 44px tall (a tool's own
     --lab-choice-min-phone still wins), so a set of twelve takes three rows instead of six; two or three
     answers share the row between them. */
  .lab-choices { grid-template-columns: repeat(var(--lab-choice-repeat, auto-fit), minmax(min(var(--lab-choice-min-phone, 72px), 100%), 1fr)); gap: 6px; }
  .lab-choices > button { min-height: 44px; padding: 6px 4px; }
  /* The neck: six strings in about 160px instead of 220px; each fret is still a full fret wide. */
  lab-fretboard .lab-fret { height: 26px; }
  lab-fretboard .lab-fret span { min-width: 22px; height: 22px; font-size: 0.65rem; }
  .lab-row { gap: 8px 10px; }
}
/*
 * Phones, the density scale (Bryan, 8 December 2026: "still look weird and crammed. We should make individual
 * components smaller in mobile view"). Every part a size down from desktop, so a tool reads like a phone app
 * rather than a desktop page squeezed narrow: smaller headings, numbers, round buttons, drawings and padding.
 * Tap targets stay at least 44px; fields keep 16px text (iPhone Safari zooms in on smaller).
 */
@media (max-width: 520px) {
  :root {
    --lab-space-3: 10px; --lab-space-4: 10px; --lab-space-5: 12px; --lab-space-6: 14px; --lab-space-8: 20px;
    --lab-text-lg: 15px; --lab-text-xl: 16px; --lab-text-2xl: 18px; --lab-text-3xl: 20px;
    --lab-radius-lg: 12px; --lab-radius-xl: 16px;
  }
  body { padding: 8px 10px; font-size: 14px; line-height: 1.4; }
  .lab-card { padding: 10px; }
  details.lab-card > summary { margin: -10px; padding: 10px; }
  details.lab-card[open] > summary { margin-bottom: 4px; padding-bottom: 6px; }
  .lab-stack, .lab-center { gap: 10px; }
  .lab-big { font-size: 2rem; }
  .lab-readout { font-size: calc(var(--lab-readout-size, 4rem) * 0.72); }
  .lab-stats strong { font-size: 18px; }
  .lab-stats .lab-label { font-size: 12px; }
  .lab-tiles > * { padding: 6px 4px; }
  .lab-tiles > * > strong { font-size: 16px; }
  .lab-chips > :is(button, label) { padding: 4px 10px; font-size: 13px; }
  .lab-pad:not(lab-pads .lab-pad) { min-height: 72px; padding: 10px; font-size: 16px; }
  button { padding: 6px 12px; }
  button.lab-primary { min-height: 44px; padding: 0.45em 1.25em; font-size: 1rem; }
  lab-play-button .lab-play { width: 56px; height: 56px; }
  lab-play-button .lab-play svg { width: 22px; height: 22px; }
  lab-play-button .lab-play.counting .lab-play-count { font-size: 1.5rem; }
  /* Beside the wide Start button or a menu, as AI-built tools set it (29 December 2026), the row ran up to 22px
     past the screen, or squashed the - and +. The gaps and the spare room around the number give way first, and a
     menu beside it narrows. Never less than three digits of the number's own size. */
  lab-tempo { min-width: min(100%, 168px); }
  /* What two 44px buttons and three digits (150px) leave over. */
  lab-tempo .lab-tempo-top { gap: clamp(2px, calc((100% - 150px) / 2), 14px); }
  lab-tempo .lab-tempo-value { flex-shrink: 100; }
  /* A width in %, not 4ch: Safari counts a fixed width in full when it works out how narrow the row can get. */
  lab-tempo .lab-tempo-number { width: 100%; min-width: 3ch; max-width: 4ch; font-size: 2rem; }
  lab-tempo .lab-tempo-step { width: 44px; height: 44px; font-size: 1.25rem; }
  /* With no room for both, the slider gets a line of its own instead of a stub beside the tap button. */
  lab-tempo .lab-tempo-bottom { flex-wrap: wrap; justify-content: center; margin-top: 6px; }
  lab-tempo .lab-tempo-bottom input[type="range"] { flex: 1 1 64px; }
  lab-beats { gap: 8px; }
  lab-beats .lab-beat { width: 20px; height: 20px; }
  lab-beats .lab-beat.accent { width: 26px; height: 26px; }
  lab-keyboard .lab-keys { height: 120px; }
  lab-fretboard .lab-fret { height: 24px; }
  lab-fretboard .lab-fret span { min-width: 20px; height: 20px; }
  lab-fretboard .lab-inlays { height: 12px; }
  lab-tuner .lab-tuner-note strong { font-size: 3rem; }
  lab-tuner .lab-tuner-scale { height: 40px; }
  lab-pitch-trace { height: 140px; }
  lab-note-highway { height: 150px; }
  lab-lanes .lab-lane-track { height: 40px; }
  lab-staff-input .lab-staff-input-help { font-size: 0.75rem; }
}

/*
 * Phones: the settings panel (ui/panel.ts). The app's Settings button opens it; it slides in from the left over
 * the tool, with the tool's settings (the same controls, moved) and "How to use". Done, the shade or Escape
 * closes it. Settings take the panel's width, one to a row, so no dropdown cuts its own words short.
 */
.lab-panel { position: fixed; inset: 0; z-index: 40; }
.lab-panel-scrim { position: absolute; inset: 0; background: rgb(22 24 29 / 0.32); opacity: 0; transition: opacity 0.2s; }
.lab-panel-sheet {
  position: absolute; top: 0; bottom: 0; left: 0; width: min(88%, 380px); overflow-y: auto; overscroll-behavior: contain;
  padding: 0 14px 20px; background: var(--lab-bg); border-radius: 0 16px 16px 0; box-shadow: var(--lab-shadow-pop);
  transform: translateX(-100%); transition: transform 0.22s ease; outline: none;
}
.lab-panel-open .lab-panel-scrim { opacity: 1; }
.lab-panel-open .lab-panel-sheet { transform: none; }
.lab-panel-head {
  position: sticky; top: 0; z-index: 1; display: flex; align-items: center; justify-content: space-between; gap: 8px;
  margin: 0 0 12px; padding: 8px 0; background: var(--lab-bg); border-bottom: 1px solid var(--lab-line);
}
.lab-panel-head h2 { margin: 0; font-size: 18px; }
.lab-panel-done { font-weight: 600; }
.lab-panel-body { display: grid; gap: 16px; }
.lab-panel-body > * { margin: 0; min-width: 0; }
.lab-panel-body .lab-card { background: none; border: 0; border-radius: 0; padding: 0; box-shadow: none; }
.lab-panel-body fieldset { border: 0; margin: 0; padding: 0; min-width: 0; }
.lab-panel-body .lab-settings { grid-template-columns: minmax(0, 1fr); gap: 12px; }
.lab-panel-body .lab-settings > :last-child:nth-child(odd) { grid-column: auto; }
.lab-panel-body .lab-panel-field { display: grid; gap: 4px; }
.lab-panel-body .lab-panel-field > :is(select, input:not([type="checkbox"], [type="radio"])) { width: 100%; }
.lab-panel-body .lab-row { justify-content: flex-start; }
/* A folded card moved here (Advanced) is open, its summary a section name like the fields' names, not a toggle. */
.lab-panel-body details > summary {
  margin: 0 0 6px; padding: 0; min-height: 0; list-style: none; pointer-events: none;
  font-family: var(--lab-mono); font-size: 12px; font-weight: 500; letter-spacing: 0.06em; text-transform: uppercase; color: var(--lab-subtle);
}
.lab-panel-body details > summary::-webkit-details-marker { display: none; }
.lab-panel-body details > :not(summary) { margin-top: 0; }
.lab-panel-body label:has(> input[type="checkbox"], > input[type="radio"]) { min-height: 40px; }
.lab-panel-help { margin-top: 18px; padding-top: 14px; border-top: 1px solid var(--lab-line); font-size: 14px; color: var(--lab-muted); }
/* No divider when there are no settings to show (none moved, or all of them hidden for now). */
.lab-panel-body:not(:has(> :not([hidden]))) + .lab-panel-help { margin-top: 0; padding-top: 0; border-top: 0; }
.lab-panel-help h3 { margin: 0 0 4px; font-size: 15px; color: var(--lab-ink); }
.lab-panel-help p { margin: 0; white-space: pre-line; }
@media (prefers-reduced-motion: reduce) { .lab-panel-scrim, .lab-panel-sheet { transition: none; } }
/* High-contrast mode (Windows) drops backgrounds, so "on", "chosen" and "lit" need an edge of their own. */
@media (forced-colors: active) {
  button:is([aria-pressed="true"], [aria-selected="true"], [aria-checked="true"]), .lab-chips > label:has(> input:checked) { outline: 2px solid Highlight; outline-offset: -2px; }
  button.lab-primary { border-color: ButtonText; }
  button.lab-correct, button.lab-wrong { outline: 2px solid Highlight; outline-offset: -2px; }
  lab-beats .lab-beat.on, lab-pads .lab-pad:is(.v1, .v2), lab-keyboard .lab-key:is(.active, .pressed, .good), lab-fretboard .lab-fret:is(.active, .pressed, .good) span { forced-color-adjust: none; background: Highlight; border-color: Highlight; color: HighlightText; }
  lab-tuner .lab-tuner-needle { forced-color-adjust: none; background: CanvasText; }
  lab-tuner.in-tune .lab-tuner-needle { background: Highlight; }
  lab-keyboard .lab-key.bad { outline: 3px dashed CanvasText; outline-offset: -4px; }
  lab-keyboard .lab-key.hint { outline: 3px dotted Highlight; outline-offset: -4px; }
  lab-fretboard .lab-fret.bad span { outline: 2px dashed CanvasText; }
  lab-fretboard .lab-fret.hint span { outline: 2px dotted Highlight; }
  lab-note-highway .lab-highway-note { forced-color-adjust: none; background: Highlight !important; color: HighlightText !important; }
  lab-note-highway .lab-highway-note.bad { background: Canvas !important; color: CanvasText !important; outline: 2px dashed CanvasText; outline-offset: -2px; }
  lab-note-highway .lab-highway-line { forced-color-adjust: none; background: CanvasText; }
  .lab-progress { border: 1px solid CanvasText; }
  .lab-progress > * { forced-color-adjust: none; background: Highlight; }
}
`;

export function installStyles() {
  if (document.getElementById("lab-base")) return;
  const style = document.createElement("style");
  style.id = "lab-base";
  style.textContent = BASE_CSS;
  document.head.prepend(style);
}
