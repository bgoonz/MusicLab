import { ENABLE_TAB_RIFF_TRAINER } from "../../../../templates/feature-flags";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { runTool, status, toolFile, toolFrame } from "../../helpers";

// Score excerpts: import MusicXML, Guitar Pro or text tab in the app (or paste tab), choose a part
// and bars, and tools that declare "excerpt": true get the passage as lab.excerpt.

const fixture = (name: string) =>
  fileURLToPath(
    new URL(`../../../../apps/web/src/excerpts/fixtures/${name}`, import.meta.url),
  );
const sandbox = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run"))!;
/** Evaluate in the running tool, waiting out a restart (the tool restarts when the passage changes). */
const inTool = (page: Page, expression: string) =>
  expect.poll(
    () =>
      sandbox(page)
        ?.evaluate(expression)
        .catch(() => "(restarting)"),
    { timeout: 10_000 },
  );

async function importPassage(
  page: Page,
  file: string,
  from: string,
  to: string,
) {
  await page.getByTestId("excerpt-file").setInputFiles(fixture(file));
  await expect(page.getByTestId("excerpt-form")).toBeVisible();
  await page.getByTestId("excerpt-from").selectOption({ label: from });
  await page.getByTestId("excerpt-to").selectOption({ label: to });
  await page.getByTestId("excerpt-save").click();
  await expect(page.getByTestId("excerpt-form")).toHaveCount(0);
}

test("import a MusicXML passage and sight-read it in one take in Rhythm Reading", async ({
  page,
}) => {
  await page.goto("/templates/rhythm-reading");
  await expect(page.getByTestId("excerpt-picker")).toBeVisible();
  await expect(page.getByTestId("excerpt-select")).toHaveValue("");
  await importPassage(page, "melody.musicxml", "1", "3");
  await expect(page.getByTestId("excerpt-summary")).toHaveText(
    "Flute · bars 1–3",
  );
  await expect(
    page.getByTestId("excerpt-select").locator("option:checked"),
  ).toHaveText("Little Tune & Friends, bars 1–3");

  // The tool restarts with the passage: real notes, its meter, its tempo, one-take mode.
  const frame = toolFrame(page);
  await expect(frame.locator("#excerpt-name")).toHaveText(
    "Little Tune & Friends, bars 1–3 (Flute, 3 bars)",
    { timeout: 10_000 },
  );
  await expect(frame.locator("#mode")).toHaveValue("one-take");
  await inTool(
    page,
    "[lab.excerpt.bars, lab.excerpt.notes.length, lab.excerpt.tempo, lab.clock.meter.beats, Math.round(lab.clock.bpm)]",
  ).toEqual([3, 8, 96, 4, 96]);
  // One score note per excerpt note (the tie over the bar line isn't a new note), so marks line up.
  await expect
    .poll(() =>
      sandbox(page).evaluate(
        "document.getElementById('passage-score').notes.length",
      ),
    )
    .toBe(8);

  await frame.locator("#scan").fill("0");
  await frame.locator("lab-tempo input[type=range]").fill("140");
  await frame.locator("#take").click();
  await expect(frame.locator("#phase")).toHaveText(/Bar 1 of 3/, {
    timeout: 6_000,
  });
  await expect.poll(() => sandbox(page).evaluate("expected.length")).toBe(8);
  await sandbox(page).evaluate("tap(expected[0].time + 0.01)");
  await expect(frame.locator("#last")).toHaveText("You got it");
  await expect(frame.locator("#phase")).toHaveText(/^1 hit, /, {
    timeout: 12_000,
  });
  await expect(frame.locator("#passage-score .lab-score-good")).not.toHaveCount(
    0,
  );
  await expect(frame.locator("#passage-score .lab-score-bad")).not.toHaveCount(
    0,
  );

  // The choice is remembered for this tool.
  await page.reload();
  await expect(page.getByTestId("excerpt-summary")).toHaveText(
    "Flute · bars 1–3",
  );
  await expect(toolFrame(page).locator("#excerpt-name")).toHaveText(
    /Little Tune/,
    { timeout: 10_000 },
  );
});

test("a score's own strings, frets and techniques reach the Tab Riff Trainer", async ({
  page,
}) => {
  test.skip(
    !ENABLE_TAB_RIFF_TRAINER,
    "Tab Riff Trainer is off in the default build",
  );
  await page.goto("/templates/tab-riff-trainer");
  await importPassage(page, "tab.musicxml", "1", "2");
  const frame = toolFrame(page);
  await expect(frame.locator("#riff")).toHaveValue("score", {
    timeout: 10_000,
  });
  await expect(frame.locator("#riff option:checked")).toHaveText(
    /^From your score: Tab Lick/,
  );
  // The file's frets, not ones the tool chose: the chord's open low E, the slide on string 2.
  await expect(frame.locator("lab-tab .lab-tab-note text")).toHaveText([
    "2",
    "4",
    "2",
    "3",
    "2",
    "2",
    "0",
    "2",
    "3",
  ]);
  await expect(frame.locator("lab-tab .lab-tab-hammer")).toHaveCount(1);
  await expect(frame.locator("lab-tab .lab-tab-pull")).toHaveCount(1);
  await expect(frame.locator("lab-tab .lab-tab-bend text")).toHaveText("full");
  await expect(frame.locator("lab-tab .lab-tab-slide")).toHaveCount(1);
  await inTool(
    page,
    "[lab.excerpt.hasTab, lab.excerpt.notes[0].fingers[0], lab.excerpt.tuning.length]",
  ).toEqual([true, 1, 6]);
  await expect(frame.getByRole("button", { name: "Start" })).toBeEnabled();
});

test("a Guitar Pro file's tracks, strings, frets and techniques reach the Tab Riff Trainer", async ({
  page,
}) => {
  test.skip(
    !ENABLE_TAB_RIFF_TRAINER,
    "Tab Riff Trainer is off in the default build",
  );
  await page.goto("/templates/tab-riff-trainer");
  await page.getByTestId("excerpt-file").setInputFiles(fixture("riff.gp5"));
  // One part per track; the drum track is left out.
  await expect(page.getByTestId("excerpt-part").locator("option")).toHaveText([
    "Lead Guitar",
    "Bass",
  ]);
  await page.getByTestId("excerpt-from").selectOption({ label: "1" });
  await page.getByTestId("excerpt-to").selectOption({ label: "4" });
  await page.getByTestId("excerpt-save").click();
  await expect(page.getByTestId("excerpt-summary")).toHaveText(
    "Lead Guitar · bars 1–4",
  );
  const frame = toolFrame(page);
  await expect(frame.locator("#riff")).toHaveValue("score", {
    timeout: 10_000,
  });
  await expect(frame.locator("#riff option:checked")).toHaveText(
    /^From your score: GP Riff/,
  );
  await inTool(
    page,
    "[lab.excerpt.hasTab, lab.excerpt.tuning, lab.excerpt.capo, lab.excerpt.tempo, lab.excerpt.tempoMarks, lab.excerpt.bars, lab.excerpt.notes.length]",
  ).toEqual([
    true,
    [40, 45, 50, 55, 59, 64],
    2,
    100,
    [{ start: 4, bpm: 140 }],
    4,
    14,
  ]);
  // It starts at the song's own tempo, and says how far a slower practice tempo is from it.
  await expect(frame.locator("#of-song")).toHaveText("100% of the song's 100");
  await frame.locator("lab-tempo .lab-tempo-number").fill("60");
  await frame.locator("lab-tempo .lab-tempo-number").press("Enter");
  await expect(frame.locator("#of-song")).toHaveText("60% of the song's 100");
  // Written an octave up, as guitar is read; the frets are what is played.
  await inTool(page, "lab.excerpt.transpose").toBe(-12);
  await inTool(
    page,
    "lab.excerpt.notes.slice(0, 6).map((n) => [n.start, n.pitches, n.frets, n.fingers ?? null])",
  ).toEqual([
    [
      0,
      [57, 61, 81],
      [
        { string: 6, fret: 3 },
        { string: 5, fret: 2 },
        { string: 1, fret: 3 },
      ],
      [2, 1, 3],
    ],
    [1, [76], [{ string: 3, fret: 7, bend: 2 }], null],
    [2, [78], [{ string: 2, fret: 5, hammer: true }], null],
    [2.5, [80], [{ string: 2, fret: 7, pull: true }], null],
    [3, [78], [{ string: 2, fret: 5 }], null],
    [3.5, [83], [{ string: 1, fret: 5, slide: true }], null],
  ]);
  await inTool(
    page,
    "lab.excerpt.notes.slice(7, 11).map((n) => [n.start, n.length, n.frets[0]])",
  ).toEqual([
    [5, 3, { string: 4, fret: 5, vibrato: true }], // tied over the bar line
    [8, 1, { string: 5, fret: 0, mute: true }],
    [9, 1, { string: 6, fret: 3, palmMute: true }],
    [10, 1, { string: 1, fret: 12, harmonic: true }],
  ]);
  await expect(frame.getByRole("button", { name: "Start" })).toBeEnabled();

  // A Guitar Pro 7 file (a ZIP, like .mxl) is read too: drop D from its own tuning.
  await importPassage(page, "drop-d.gp", "1", "2");
  await expect(page.getByTestId("excerpt-summary")).toHaveText(
    "Rhythm Guitar · bars 1–2",
  );
  await inTool(
    page,
    "[lab.excerpt.title, lab.excerpt.tuning, lab.excerpt.key, lab.excerpt.notes[4].frets]",
  ).toEqual([
    "Drop D Riff, bars 1–2",
    [38, 45, 50, 55, 59, 64],
    "Em",
    [
      { string: 6, fret: 0 },
      { string: 5, fret: 0 },
      { string: 4, fret: 0 },
    ],
  ]);
});

test("the public practice page has the same import, and the song reaches the tool", async ({
  page,
}) => {
  test.skip(
    !ENABLE_TAB_RIFF_TRAINER,
    "Tab Riff Trainer is off in the default build",
  );
  await page.goto("/practice/guitar-tab-riff-trainer");
  await expect(page.getByTestId("excerpt-picker")).toBeVisible();
  await importPassage(page, "tab.musicxml", "1", "2");
  const frame = toolFrame(page);
  await expect(frame.locator("#riff")).toHaveValue("score", {
    timeout: 10_000,
  });
  await expect(frame.locator("lab-tab .lab-tab-note text").first()).toHaveText(
    "2",
  );
  // This file gives no tempo, so there's no "% of the song" to show.
  await expect(frame.locator("#of-song")).toHaveText("");
});

test("paste text tab and practice it in the Tab Riff Trainer", async ({
  page,
}) => {
  test.skip(
    !ENABLE_TAB_RIFF_TRAINER,
    "Tab Riff Trainer is off in the default build",
  );
  await page.goto("/templates/tab-riff-trainer");
  await page.getByTestId("excerpt-paste").click();
  await page
    .getByTestId("excerpt-paste-text")
    .fill("Hello, these are just words");
  await page.getByTestId("excerpt-paste-read").click();
  await expect(page.getByTestId("excerpt-error")).toHaveText(/No tab found/);

  // What the passage leaves out is said before it's saved.
  await page
    .getByTestId("excerpt-paste-text")
    .fill(
      [
        "e|---------|",
        "B|--t12p5--|",
        "G|-7b9r7---|  x2",
        "D|---------|",
        "A|---------|",
        "E|---------|",
      ].join("\n"),
    );
  await page.getByTestId("excerpt-paste-read").click();
  await expect(page.getByTestId("excerpt-skipped")).toHaveText(
    "Not in the passage: repeats (bars play once, in order), 1 tapped note, 1 bend release. The rest plays as written.",
  );
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.getByTestId("excerpt-paste").click();

  await page.getByTestId("excerpt-paste-text").fill(`Little Lick
[Intro]
   Am                 G
e|-----0---|---------|
B|---1---1-|-3h5p3---|
G|-2-------|-------2-|
D|-2-------|---------|
A|-0-------|---------|
E|---------|---------|`);
  await page.getByTestId("excerpt-paste-read").click();
  await expect(page.getByTestId("excerpt-form")).toBeVisible();
  await expect(page.getByTestId("excerpt-from").locator("option")).toHaveText([
    "1",
    "2",
  ]);
  await expect(page.getByTestId("excerpt-title")).toHaveValue(
    "Little Lick, bars 1–2",
  );
  await expect(page.getByTestId("excerpt-skipped")).toHaveCount(0);
  await page.getByTestId("excerpt-save").click();
  await expect(page.getByTestId("excerpt-summary")).toHaveText(
    "Text tab · bars 1–2",
  );
  const frame = toolFrame(page);
  await expect(frame.locator("#riff")).toHaveValue("score", {
    timeout: 10_000,
  });
  await inTool(
    page,
    "[lab.excerpt.part, lab.excerpt.tuning, lab.excerpt.meter, lab.excerpt.transpose, lab.excerpt.notes.map((n) => [n.start, n.length, n.pitches, n.frets])]",
  ).toEqual([
    "Text tab",
    [40, 45, 50, 55, 59, 64],
    { beats: 4, unit: 4 },
    -12, // Written an octave up, as guitar is read.
    [
      [
        0,
        1,
        [57, 64, 69],
        [
          { string: 5, fret: 0 },
          { string: 4, fret: 2 },
          { string: 3, fret: 2 },
        ],
      ],
      [1, 1, [72], [{ string: 2, fret: 1 }]],
      [2, 1, [76], [{ string: 1, fret: 0 }]],
      [3, 1, [72], [{ string: 2, fret: 1 }]],
      [4, 1, [74], [{ string: 2, fret: 3, hammer: true }]],
      [5, 1, [76], [{ string: 2, fret: 5, pull: true }]],
      [6, 1, [74], [{ string: 2, fret: 3 }]],
      [7, 1, [69], [{ string: 3, fret: 2 }]],
    ],
  ]);
  await expect(frame.getByRole("button", { name: "Start" })).toBeEnabled();
});

test("choose a part from a multi-part score, read .mxl, change bars, and delete", async ({
  page,
}) => {
  await page.goto("/templates/rhythm-reading");
  await page
    .getByTestId("excerpt-file")
    .setInputFiles(fixture("trio.musicxml"));
  await expect(page.getByTestId("excerpt-part").locator("option")).toHaveText([
    "Violin",
    "Cello",
    "Piano (right hand)",
    "Piano (left hand)",
  ]);
  await page.getByTestId("excerpt-part").selectOption({ label: "Cello" });
  await page.getByTestId("excerpt-save").click();
  await expect(page.getByTestId("excerpt-summary")).toHaveText(
    "Cello · bars 1–2",
  );
  await expect(toolFrame(page).locator("#excerpt-name")).toHaveText(
    "Trio, bars 1–2 (Cello, 2 bars)",
    { timeout: 10_000 },
  );
  await inTool(
    page,
    "[lab.excerpt.clef, lab.excerpt.meter.beats, lab.excerpt.meter.unit]",
  ).toEqual(["bass", 6, 8]);

  // Compressed MusicXML works the same.
  await importPassage(page, "melody.mxl", "0", "4");
  await expect(page.getByTestId("excerpt-summary")).toHaveText(
    "Flute · bars 0–4",
  );

  await page.getByRole("button", { name: "Change bars" }).click();
  await page.getByTestId("excerpt-to").selectOption({ label: "2" });
  await page.getByTestId("excerpt-save").click();
  await expect(page.getByTestId("excerpt-summary")).toHaveText(
    "Flute · bars 0–2",
  );
  await inTool(page, "lab.excerpt && lab.excerpt.bars").toBe(3);

  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByTestId("confirm-ok").click();
  await expect(page.getByTestId("excerpt-select")).toHaveValue("");
  await inTool(page, "lab.excerpt").toBeNull();
  // The other saved passage is still there. Examples never become saved passages.
  await expect(
    page
      .getByTestId("excerpt-select")
      .locator('optgroup[label="Your passages"] option'),
  ).toHaveText(["Trio, bars 1–2"]);
});

test("only tools that declare it get an excerpt, and a bad file is explained", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "no-excerpt",
      `<output id="out">…</output><script>document.getElementById("out").textContent = String(lab.excerpt);</script>`,
    ),
  );
  await expect(page.getByTestId("excerpt-picker")).toHaveCount(0);
  await expect(toolFrame(page).locator("#out")).toHaveText("null");

  await runTool(
    page,
    toolFile(
      "with-excerpt",
      `<output id="out">…</output><script>document.getElementById("out").textContent = lab.excerpt ? lab.excerpt.toAbc().split("\\n").at(-1) : "none";</script>`,
      { excerpt: true },
    ),
  );
  await expect(page.getByTestId("excerpt-picker")).toBeVisible();
  await expect(toolFrame(page).locator("#out")).toHaveText("none");
  await page.getByTestId("excerpt-file").setInputFiles({
    name: "notes.musicxml",
    mimeType: "text/xml",
    buffer: Buffer.from("<html><body>not music</body></html>"),
  });
  await expect(page.getByTestId("excerpt-error")).toHaveText(
    /Couldn't read notes.musicxml: This doesn't look like a MusicXML score/,
  );
  await importPassage(page, "melody.musicxml", "2", "2");
  await expect(status(page)).toHaveText("running");
  await expect(toolFrame(page).locator("#out")).toHaveText("z8 [ce]8 |]", {
    timeout: 10_000,
  });
});

test("a B♭ clarinet part says how it sounds, and Sight Reading hears it as a B♭ instrument (G-4)", async ({
  page,
}) => {
  await page.goto("/templates/sight-reading-listen");
  await expect(page.getByTestId("excerpt-picker")).toBeVisible();
  await importPassage(page, "clarinet.musicxml", "1", "2");
  // The notes stay as written (D5 first, what the clarinettist reads); the part says they sound a step lower.
  await inTool(
    page,
    "[lab.excerpt.transpose, lab.excerpt.notes[0].pitches[0]]",
  ).toEqual([-2, 74]);
  await expect(toolFrame(page).locator("#reads")).toHaveValue("Bb");
});
