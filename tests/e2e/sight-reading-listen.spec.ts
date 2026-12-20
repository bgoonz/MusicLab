import { expect, test, type FrameLocator, type Page } from "@playwright/test";
import { status, toolFrame } from "./helpers";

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

test("fits a 375px phone: the tune, Start, the score and the result row on the first screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/templates/sight-reading-listen");
  const frameElement = page.locator('iframe[data-testid="tool-iframe"]');
  await expect(frameElement).toBeVisible({ timeout: 15_000 });
  const frame = toolFrame(page);
  await expect(frame.locator("#score svg").first()).toBeVisible();
  for (const id of ["#tune", "#speed", "#start", "#hear", "#score", "#feedback", "#input", "#timing"])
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
    JSON.stringify({ input: "keys", timing: "beat", speed: 85, pass: 100, cents: "25" }),
  ).toString("base64url");
  await page.goto(`/practice/sight-reading-practice?settings=${settings}`);
  const frame = toolFrame(page);
  await expect(frame.locator("#input")).toHaveValue("keys", { timeout: 20_000 });
  await expect(frame.locator("#timing")).toHaveValue("free");
  await expect(frame.locator("#speed")).toHaveValue("85");
  await expect(frame.locator("#keys")).toBeVisible();
});
