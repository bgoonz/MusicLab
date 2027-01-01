import {
  expect,
  test,
  type FrameLocator,
  type Locator,
  type Page,
} from "@playwright/test";
import { consolePanel, openCode, status, toolFrame } from "../../helpers";

// Play It as Written: a passage on the staff, notes heard (here fed to the tool as the app's
// microphone readings), lined up with what's written, marked, and played back after a miss.
// Buttons are pressed by keyboard: the frame resizes as the tool redraws, which can move a click.

async function open(page: Page) {
  await page.goto("/templates/sight-reading-listen/edit");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Play It as Written",
  );
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  await expect(frame.locator("#score svg").first()).toBeVisible();
  return frame;
}

/** The tool's own frame (where its scripts run), to read its globals. */
const sandboxFrame = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run"))!;

async function openSettings(frame: FrameLocator) {
  await frame.locator("#advanced summary").press("Enter");
  await expect(frame.locator("#advanced")).toHaveAttribute("open", "");
}

/** The microphone without a microphone: the app's pitch readings and attacks, posted to the tool. */
async function useFakeMic(page: Page) {
  await sandboxFrame(page).evaluate("lab.mic.start = async () => {}");
}

/**
 * Play notes into the tool as the app's microphone would report them: an attack, then pitch readings
 * 40 times a second for `seconds`, then `gap` seconds of silence. Each note is [midi, seconds, gap?].
 * With `at`, each note starts at that many seconds after `origin` (a performance.now() value).
 */
async function play(
  page: Page,
  notes: [number, number, number?][],
  timing?: { origin: number; at: number[] },
) {
  await page.evaluate(
    async ({ notes, timing }) => {
      const tool = document.querySelector<HTMLIFrameElement>(
        'iframe[data-testid="tool-iframe"]',
      )!.contentWindow!;
      const at = () => performance.timeOrigin + performance.now();
      const send = (event: unknown) =>
        tool.postMessage({ type: "input", event }, "*");
      const sleep = (ms: number) =>
        new Promise((resolve) => setTimeout(resolve, ms));
      for (let i = 0; i < notes.length; i++) {
        const [midi, seconds, gap = 0.08] = notes[i]!;
        if (timing) {
          const wait = timing.origin + timing.at[i]! * 1000 - performance.now();
          if (wait > 0) await sleep(wait);
        }
        send({ kind: "onset", level: 0.5, at: at() });
        const hz = 440 * 2 ** ((midi - 69) / 12);
        const start = performance.now();
        while (performance.now() - start < seconds * 1000) {
          send({ kind: "pitch", hz, clarity: 0.95, at: at() });
          await sleep(25);
        }
        send({ kind: "silence", at: at() });
        if (!timing) await sleep(gap * 1000);
      }
    },
    { notes, timing },
  );
}

// Ode to Joy as the tool writes it: two phrases, 30 notes.
const PHRASE = [64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64];
const ODE = [...PHRASE, 64, 62, 62, ...PHRASE, 62, 60, 60];

test("every built-in tune draws one score note per written note", async ({
  page,
}) => {
  const frame = await open(page);
  const sandbox = sandboxFrame(page);
  // Built-in tunes only: the score library's melodies come in an optgroup (score-library.spec.ts).
  const ids = await frame
    .locator('#tune optgroup:not([label="Library"]) option')
    .evaluateAll((options) =>
      options.map((o) => (o as HTMLOptionElement).value),
    );
  expect(ids).toHaveLength(20);
  for (const id of ids) {
    await frame.locator("#tune").selectOption(id);
    await expect
      .poll(() => sandbox.evaluate("[score.notes.length, written.length]"), {
        message: id,
      })
      .toEqual([expect.any(Number), expect.any(Number)]);
    const [drawn, notes] = (await sandbox.evaluate(
      "[score.notes.length, written.length]",
    )) as [number, number];
    expect(drawn, id).toBe(notes);
  }
});

test("played right at your own pace: every note green and a pass", async ({
  page,
}) => {
  const frame = await open(page);
  await useFakeMic(page);
  await openSettings(frame);
  await frame.locator("#timing").selectOption("free");
  await frame.locator("#start button").press("Enter");
  await expect(frame.locator("#feedback")).toHaveText(
    "Listening: play it at your own pace.",
  );
  await expect(frame.locator("#start button")).toHaveText("Done");
  // The bars being scored can't change under the take (batch 9).
  await expect(frame.locator("#from")).toBeDisabled();
  await expect(frame.locator("#to")).toBeDisabled();
  await expect(frame.locator("#locked")).toHaveJSProperty("hidden", false);
  // In tune but 20 cents sharp throughout (an instrument tuned high): still right.
  await play(
    page,
    ODE.map((m) => [m + 0.2, 0.2]),
  );
  await expect(frame.locator("#feedback")).toHaveText(
    /^Well played: 100%\. 30 of 30 right\./,
    { timeout: 8_000 },
  );
  await expect(frame.locator("#feedback")).toHaveClass(/lab-good/);
  await expect(frame.locator("#start button")).toHaveText("Try again");
  await expect(frame.locator("#from")).toBeEnabled();
  await expect(frame.locator("#locked")).toHaveJSProperty("hidden", true);
});

test("wrong and missed notes are marked, the passage plays for you, and you can try again", async ({
  page,
}) => {
  const frame = await open(page);
  const sandbox = sandboxFrame(page);
  await useFakeMic(page);
  await openSettings(frame);
  await frame.locator("#timing").selectOption("free");
  await frame.locator("#start button").press("Enter");
  // The ninth note left out, four others a semitone or tone off, then Done.
  const notes = ODE.filter((_, i) => i !== 8).map((m, i): [number, number] => [
    i === 2 ? m + 2 : [10, 19, 24].includes(i) ? m + 1 : m,
    0.2,
  ]);
  await play(page, notes);
  await frame.locator("#start button").press("Enter");
  await expect(frame.locator("#feedback")).toHaveText(
    /^83%: 25 of 30 right, 4 wrong, 1 missed\. First slip: G4 for F4\. Here's how it goes\.$/,
    { timeout: 8_000 },
  );
  await expect(frame.locator("#feedback")).toHaveClass(/lab-bad/);
  const marks =
    "['good', 'bad'].map((m) => document.querySelectorAll('#score .lab-score-' + m).length)";
  const before = (await sandbox.evaluate(marks)) as number[];
  expect(before[0]).toBeGreaterThan(0);
  expect(before[1]).toBeGreaterThan(0);
  // It plays the passage for you (Hear it becomes Stop while it plays), and Try again has the focus.
  await expect(frame.locator("#hear")).toHaveText("Stop", { timeout: 3_000 });
  await expect(frame.locator("#start button")).toBeFocused();
  await frame.locator("#hear").press("Enter");
  await expect(frame.locator("#hear")).toHaveText("Hear it");
  // Lighting notes as they play doesn't wipe the marks.
  expect(await sandbox.evaluate(marks)).toEqual(before);

  await frame.locator("#start button").press("Enter");
  await expect(frame.locator("#feedback")).toHaveText(
    "Listening: play it at your own pace.",
  );
  await play(
    page,
    ODE.map((m) => [m, 0.2]),
  );
  await expect(frame.locator("#feedback")).toHaveText(/^Well played: 100%/, {
    timeout: 8_000,
  });
});

test("a B♭ instrument is judged at the pitch it reads, Hear it plays what it sounds, and a half step off says so", async ({
  page,
}) => {
  const frame = await open(page);
  const sandbox = sandboxFrame(page);
  await useFakeMic(page);
  await openSettings(frame);
  await frame.locator("#timing").selectOption("free");
  await frame.locator("#reads").selectOption("Bb");
  await frame.locator("#start button").press("Enter");
  // A B♭ clarinet reading Ode to Joy sounds a tone lower; every F a half step flat on top, enough to
  // fail the take so the hint shows.
  await play(
    page,
    ODE.map((m, i) => [m - 2 - (m === 65 || i === 3 ? 1 : 0), 0.2]),
  );
  await frame.locator("#start button").press("Enter");
  await expect(frame.locator("#feedback")).toHaveText(
    /^83%: 25 of 30 right, 5 wrong\. First slip: E4 for F4, a half step flat: check the key signature\. Here's how it goes\.$/,
    { timeout: 8_000 },
  );
  // Hear it: each written note a tone lower, at the clarinet's sounding pitch.
  await expect(frame.locator("#hear")).toHaveText("Stop", { timeout: 3_000 }); // the replay after a miss
  await frame.locator("#hear").press("Enter");
  await expect(frame.locator("#hear")).toHaveText("Hear it");
  await sandbox.evaluate(
    "(() => { window.notesPlayed = []; const n = lab.sound.note.bind(lab.sound); lab.sound.note = (p, ...rest) => { notesPlayed.push(p); return n(p, ...rest); }; })()",
  );
  await frame.locator("#hear").press("Enter");
  await expect
    .poll(() => sandbox.evaluate("notesPlayed.length"))
    .toBe(ODE.length);
  expect(await sandbox.evaluate("notesPlayed")).toEqual(ODE.map((m) => m - 2));
  await frame.locator("#hear").press("Enter");
});

test("with the beat: a bar of count-in, then notes judged against the beat", async ({
  page,
}) => {
  const frame = await open(page);
  const sandbox = sandboxFrame(page);
  await useFakeMic(page);
  await frame.locator("#tune").selectOption("eine-kleine");
  await openSettings(frame);
  await frame.locator("#speed").selectOption("120");
  // The first beat, known from the count-in's first click (a bar of 4/4 before it), so notes can be
  // sent on time from the page.
  await sandbox.evaluate(`window.countInAt = 0;
    lab.clock.onBeat(({ time, beat, bpm, countingIn }) => {
      if (countingIn && beat === 0) window.countInAt = time + 4 * 60 / bpm;
    }, { duringCountIn: true });`);
  await frame.locator("#start button").press("Enter");
  await expect(frame.locator("#start button")).toHaveText("Stop");
  await expect
    .poll(() => sandbox.evaluate("countInAt"), { intervals: [20] })
    .toBeGreaterThan(0);
  // Line the clock up with the page: seconds from now to the first beat, and the beat length.
  const pitches = (await sandbox.evaluate(
    "written.map((w) => w.pitch)",
  )) as number[];
  const [lead, bpm, starts] = (await sandbox.evaluate(
    "[countInAt - lab.clock.inputTime(), lab.clock.bpm * lab.clock.speed, written.map((w) => w.start)]",
  )) as [number, number, number[]];
  const origin = await page.evaluate(() => performance.now());
  const beat = 60 / bpm;
  // Each note a little late (60 ms), held for most of an eighth.
  await play(
    page,
    pitches.map((p) => [p, beat * 0.4]),
    { origin, at: starts.map((s) => lead + s * beat + 0.06) },
  );
  await expect(frame.locator("#feedback")).toHaveText(/^Well played/, {
    timeout: 10_000,
  });
  const verdicts = (await sandbox.evaluate(
    "lastResult.results.map((r) => `${r.verdict} ${r.offset}`)",
  )) as string[];
  expect(
    verdicts.filter((v) => !v.startsWith("right")),
    verdicts.join(", "),
  ).toEqual([]);
});

test("opens your own ABC and MusicXML files, keeps them, and explains files it can't read", async ({
  page,
}) => {
  const frame = await open(page);
  await openSettings(frame);
  const input = frame.locator("#file");
  await input.setInputFiles({
    name: "jig.abc",
    mimeType: "text/plain",
    buffer: Buffer.from(
      'X:1\nT:My Jig\nM:6/8\nL:1/8\nK:D\nA | d2 e f2 g | a3 A3 | "D"[df]2 e d3 |]',
    ),
  });
  await expect(frame.locator("#tune")).toHaveValue("mine");
  await expect(frame.locator("#tune option:checked")).toHaveText(
    "Yours: My Jig",
  );
  await expect(frame.locator("#dropped")).toHaveText(
    /^Melody only\. Left out: .*chord symbols.*chords \(the top note is kept\)/,
  );
  await expect(frame.locator("lab-shelf")).toContainText("My Jig");
  const sandbox = sandboxFrame(page);
  expect(await sandbox.evaluate("written.map((w) => w.pitch)")).toEqual([
    69, 74, 76, 78, 79, 81, 69, 78, 76, 74,
  ]);

  await input.setInputFiles({
    name: "song.musicxml",
    mimeType: "application/xml",
    buffer:
      Buffer.from(`<?xml version="1.0"?><score-partwise><work><work-title>Little Song</work-title></work>
<part-list><score-part id="P1"><part-name>Flute</part-name></score-part></part-list>
<part id="P1"><measure number="1"><attributes><divisions>1</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>
<note><pitch><step>C</step><octave>5</octave></pitch><duration>1</duration></note>
<note><pitch><step>B</step><octave>4</octave></pitch><duration>1</duration></note>
<note><pitch><step>A</step><octave>4</octave></pitch><duration>2</duration></note></measure></part></score-partwise>`),
  });
  await expect(frame.locator("#tune option:checked")).toHaveText(
    "Yours: Little Song",
  );
  expect(await sandbox.evaluate("written.map((w) => w.pitch)")).toEqual([
    72, 71, 69,
  ]);
  await expect(frame.locator("lab-shelf")).toContainText("Little Song");

  await input.setInputFiles({
    name: "photo.png",
    mimeType: "image/png",
    buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47]),
  });
  await expect(frame.locator("#error")).toHaveText(/MusicXML.*MIDI.*ABC/);
});

test("a part that rests for sixteen bars opens where it plays; bars of rest say so", async ({
  page,
}) => {
  const frame = await open(page);
  await openSettings(frame);
  await frame.locator("#file").setInputFiles({
    name: "tacet.abc",
    mimeType: "text/plain",
    buffer: Buffer.from(
      `X:1\nT:Tacet\nM:4/4\nL:1/4\nK:C\n${"z4 | ".repeat(20)}c d e f | g4 |]`,
    ),
  });
  await expect(frame.locator("#tune option:checked")).toHaveText(
    "Yours: Tacet",
  );
  await expect(frame.locator("#from")).toHaveValue("21");
  await expect(frame.locator("#to")).toHaveValue("22");
  const start = frame.locator("#start button");
  await expect(start).toBeEnabled();
  await frame.locator("#from").fill("3");
  await frame.locator("#to").fill("6");
  await frame.locator("#to").press("Tab");
  await expect(frame.locator("#feedback")).toHaveText(/all rests/);
  await expect(start).toBeDisabled();
  await expect(frame.locator("#hear")).toBeDisabled();
  await frame.locator("#from").fill("21");
  await frame.locator("#from").press("Tab");
  await expect(start).toBeEnabled();
  await expect(frame.locator("#feedback")).toHaveText(/press Start/);
});

test("fits a 375px phone: the tune, Start, the score and the result row on the first screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/templates/sight-reading-listen");
  const frameElement = page.locator('iframe[data-testid="tool-iframe"]');
  await expect(frameElement).toBeVisible({ timeout: 15_000 });
  const frame = toolFrame(page);
  await expect(frame.locator("#score svg").first()).toBeVisible();
  for (const id of [
    "#tune",
    "#speed",
    "#start",
    "#hear",
    "#score",
    "#feedback",
    "#input",
    "#timing",
  ])
    await expect(frame.locator(id)).toBeVisible();
  const box = (await frameElement.boundingBox())!;
  expect(box.y + box.height, "the tool's bottom edge").toBeLessThanOrEqual(812);
  await expect(frame.locator("#advanced")).toBeHidden(); // in the Settings panel
  // The Tunes / Wait for me switch on the screen: 44 px tall tap targets.
  expect(
    await sandboxFrame(page).evaluate(() =>
      [...document.querySelectorAll("#play-switch button")].map(
        (b) => getComputedStyle(b).minHeight,
      ),
    ),
  ).toEqual(["44px", "44px"]);
  const sandbox = sandboxFrame(page);
  await expect
    .poll(() =>
      sandbox.evaluate("document.documentElement.scrollHeight - innerHeight"),
    )
    .toBeLessThanOrEqual(1);
  expect(
    await sandbox.evaluate(
      "document.documentElement.scrollWidth - document.documentElement.clientWidth",
    ),
  ).toBeLessThanOrEqual(0);
});

test("the keys on screen are there at your own pace, never with the beat", async ({
  page,
}) => {
  const frame = await open(page);
  const keys = frame.locator("#keys");
  await expect(frame.locator("#timing")).toHaveValue("beat");
  await expect(keys).toBeHidden();
  // Choosing the keys turns the beat off, and choosing the beat puts the keys away.
  await frame.locator("#input").selectOption("keys");
  await expect(frame.locator("#timing")).toHaveValue("free");
  await expect(keys).toBeVisible();
  await frame.locator("#timing").selectOption("beat");
  await expect(frame.locator("#input")).toHaveValue("mic");
  await expect(keys).toBeHidden();
});

test("with no microphone, one press plays the tune on the keys on screen", async ({
  page,
}) => {
  const frame = await open(page);
  const sandbox = sandboxFrame(page);
  await sandbox.evaluate(
    "lab.mic.start = async () => { throw new Error('The microphone is blocked.'); }",
  );
  await frame.locator("#start button").press("Enter");
  await expect(frame.locator("#feedback")).toHaveText(
    "The microphone is blocked. You can play it on screen instead, at your own pace.",
  );
  await expect(frame.locator("#start button")).toHaveText("Start");
  await frame.locator("#use-keys").press("Enter");
  await expect(frame.locator("#start button")).toHaveText("Done");
  await expect(frame.locator("#use-keys")).toBeHidden();
  await expect(frame.locator("#input")).toHaveValue("keys");
  // Rhythm doesn't count: the right notes in order, however uneven.
  for (const midi of ODE)
    await frame
      .locator(`#keys .lab-key[data-midi="${midi}"]`)
      .dispatchEvent("pointerdown");
  await expect(frame.locator("#feedback")).toHaveText(
    /^Well played: 100%\. 30 of 30 right\./,
    { timeout: 8_000 },
  );
});

test("a saved or linked choice of the keys with the beat opens at your own pace, and dropped settings are ignored", async ({
  page,
}) => {
  const settings = Buffer.from(
    JSON.stringify({
      input: "keys",
      timing: "beat",
      speed: 85,
      pass: 100,
      cents: "25",
    }),
  ).toString("base64url");
  await page.goto(`/practice/sight-reading-practice?settings=${settings}`);
  const frame = toolFrame(page);
  await expect(frame.locator("#input")).toHaveValue("keys", {
    timeout: 20_000,
  });
  await expect(frame.locator("#timing")).toHaveValue("free");
  await expect(frame.locator("#speed")).toHaveValue("85");
  await expect(frame.locator("#keys")).toBeVisible();
});

// ---- Wait for me (Wait-Mode Play-Along until 11 December 2026) --------------------------------------
// From the friction pass, play-along group: the tool opens on one obvious primary action near the top,
// with the rest of its settings under one closed section.

/** Opens Play It as Written in the workshop on Wait for me. */
async function openWaitMode(page: Page) {
  await page.goto("/templates/sight-reading-listen/edit");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Play It as Written",
  );
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  const button = frame.locator('[data-switch="wait"]');
  await button.press("Enter");
  await expect(button).toHaveAttribute("aria-pressed", "true");
  return frame;
}

/** The control is on the first screen of the page: no scrolling needed to see all of it. */
async function expectAboveFold(page: Page, control: Locator) {
  await expect(control).toBeVisible();
  const box = (await control.boundingBox())!;
  const height = page.viewportSize()!.height;
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(height);
}

/** Play notes on a MIDI keyboard: post note-on messages to the tool frame the way the app forwards them. */
async function playMidi(page: Page, notes: number[], gapMs = 30) {
  await page.evaluate(
    async ({ notes, gapMs }) => {
      const tool = document.querySelector<HTMLIFrameElement>(
        'iframe[data-testid="tool-iframe"]',
      )!.contentWindow!;
      for (const midi of notes) {
        const at = performance.timeOrigin + performance.now();
        tool.postMessage(
          {
            type: "input",
            event: {
              kind: "midi",
              type: "note-on",
              midi,
              velocity: 0.8,
              channel: 1,
              input: "Test keyboard",
              at,
            },
          },
          "*",
        );
        tool.postMessage(
          {
            type: "input",
            event: {
              kind: "midi",
              type: "note-off",
              midi,
              velocity: 0,
              channel: 1,
              input: "Test keyboard",
              at: at + 10,
            },
          },
          "*",
        );
        await new Promise((resolve) => setTimeout(resolve, gapMs));
      }
    },
    { notes, gapMs },
  );
}

test("the wait-mode play-along opens on Start above the music, with the extras under Advanced; Start becomes Stop, and Resume carries on from the same step", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const frame = await openWaitMode(page);
  // Start is the shared <lab-play-button>: it becomes Stop in the same spot (U3).
  await expectAboveFold(page, frame.locator("#go button"));
  await expect(frame.locator("#go")).toHaveText("Start");
  for (const id of ["#passage", "#hand", "#mode"])
    await expect(frame.locator(id)).toBeVisible();
  await expect(frame.locator("#advanced")).not.toHaveAttribute("open", "");
  for (const id of ["#accompany", "#hints", "#midiSound"])
    await expect(frame.locator(id)).toBeHidden();
  // One status line, not the instructions again.
  await expect(frame.locator("#phase")).toHaveText(
    "Press Start and play each note as it lights.",
  );

  const sandbox = sandboxFrame(page);
  await frame.locator("#passage").selectOption("ode");
  await frame.locator("#hand").selectOption("right");
  await expect
    .poll(() => sandbox.evaluate("steps.length"), { timeout: 8_000 })
    .toBe(15);
  const melody = (await sandbox.evaluate(
    "steps.map((s) => s.pitches[0])",
  )) as number[];
  // Played on a MIDI keyboard here (the microphone is the default; wait-mode-mic.spec.ts covers it).
  // Pressed, not clicked: the frame shrinks as Advanced closes, and a click can miss.
  await frame.locator("#advanced summary").press("Enter");
  await frame.locator("#input").selectOption("midi");
  await frame.locator("#advanced summary").press("Enter");
  await expect(frame.locator("#advanced")).not.toHaveAttribute("open", "");
  const go = frame.locator("#go button");
  await go.press("Enter");
  await expect(go).toHaveText("Stop");
  await expect(frame.locator("#phase")).toHaveText("Play E4");
  await playMidi(page, melody.slice(0, 3));
  await expect(frame.locator("#step")).toHaveText("4 / 15");

  await go.click();
  await expect(frame.locator("#phase")).toHaveText("Stopped at step 4 of 15.");
  await expect(go).toHaveText("Resume");
  await expect(frame.getByRole("button", { name: "Start over" })).toBeVisible();
  // Notes played while stopped don't count.
  await playMidi(page, [30]);
  await expect(frame.locator("#wrong")).toHaveText("0");

  await go.click();
  await expect(frame.locator("#step")).toHaveText("4 / 15");
  await expect(frame.locator("#phase")).toHaveText(/^Play /);
  await playMidi(page, melody.slice(3));
  await expect(frame.locator("#verdict")).toHaveText(
    /^15 of 15 right first try \(100%\), 0 wrong notes, \d+ s\./,
  );
  await expect(go).toHaveText("Start");

  // Start over goes back to the first step.
  await go.click();
  await playMidi(page, melody.slice(0, 2));
  await expect(frame.locator("#step")).toHaveText("3 / 15");
  await go.click(); // Stop
  await frame.getByRole("button", { name: "Start over" }).click();
  await expect(frame.locator("#step")).toHaveText("1 / 15");
  await expect(frame.locator("#phase")).toHaveText("Play E4");
  // A new hand while it runs ends the run, so nothing half-applies (batch 9).
  await frame.locator("#hand").selectOption("left");
  await expect(go).toHaveText("Start");
  await expect(frame.locator("#step")).toHaveText(/^0 \//);
});

// ---- Tunes and Wait for me, one tool (template reduction round 2, docs/plans/template-reduction-2.md) ----
// Every mode is one press away, switching leaves no errors and no sound running, the old tool's saved
// progress comes into its mode, and the old public address opens the right mode.

/** The mode switch's button for `mode`. */
const modeButton = (page: Page, mode: string) =>
  toolFrame(page).locator(`[data-switch="${mode}"]`);

async function choose(page: Page, mode: string) {
  await modeButton(page, mode).press("Enter");
  await expect(modeButton(page, mode)).toHaveAttribute("aria-pressed", "true");
}

/** Settings as a shared link carries them (tool/settings/settings-link.ts), the way the old addresses redirect. */
const settingsParam = (values: Record<string, unknown>) =>
  Buffer.from(JSON.stringify(values))
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

async function noErrors(page: Page) {
  await openCode(page);
  await expect(consolePanel(page).locator("li.error")).toHaveCount(0);
}

test.describe("Play It as Written with Wait for me (Wait-Mode Play-Along until 11 December 2026)", () => {
  test("both are one press away, switching back and forth leaves no errors, Wait-Mode Play-Along's saved progress comes into Wait for me, and leaving Tunes while it plays stops the metronome", async ({
    page,
  }) => {
    await page.goto("/");
    await page.evaluate(() =>
      localStorage.setItem(
        "practice-lab:progress:wait-mode-play-along",
        JSON.stringify({
          passage: "ode",
          hand: "left",
          mode: "wait",
          input: "keys",
          bests: { "ode:left:wait": 87 },
        }),
      ),
    );
    await page.goto("/templates/sight-reading-listen/edit");
    await expect(status(page)).toHaveText("running", { timeout: 20_000 });
    const frame = toolFrame(page);
    await expect(modeButton(page, "tunes")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(frame.locator("#score svg").first()).toBeVisible();
    await expect(frame.locator("#start")).toBeVisible();
    await choose(page, "wait");
    await expect(frame.locator("#go")).toHaveText("Start");
    await expect(frame.locator("#phase")).toHaveText(
      "Press Start and play each note as it lights.",
    );
    await choose(page, "tunes");
    await expect(frame.locator("#score svg").first()).toBeVisible();
    await choose(page, "wait");
    await expect(frame.locator("#go")).toBeVisible();
    await noErrors(page);

    // Wait-Mode Play-Along's saved progress came into Wait for me.
    await expect(frame.locator("#hand")).toHaveValue("left");
    await expect(frame.locator("#best")).toHaveText("87%");

    // Leaving Tunes while it plays stops the metronome.
    await choose(page, "tunes");
    await expect(frame.locator("#score svg").first()).toBeVisible();
    await sandboxFrame(page).evaluate("lab.mic.start = async () => {}");
    await frame.locator("#start button").press("Enter");
    await expect(frame.locator("#start")).toHaveText("Stop");
    await expect
      .poll(() => sandboxFrame(page).evaluate("lab.clock.running"))
      .toBe(true);
    await choose(page, "wait");
    await expect
      .poll(() => sandboxFrame(page).evaluate("lab.clock.running"))
      .toBe(false);
    await expect(frame.locator("#go")).toHaveText("Start");
  });

  test("the old address opens Wait for me", async ({ page }) => {
    // Where /practice/piano-wait-mode-play-along now redirects (firebase.json).
    await page.goto(
      `/practice/sight-reading-practice?settings=${settingsParam({ play: "wait" })}`,
    );
    await expect(modeButton(page, "wait")).toHaveAttribute(
      "aria-pressed",
      "true",
      { timeout: 20_000 },
    );
    await expect(toolFrame(page).locator("#go")).toHaveText("Start");
  });
});
