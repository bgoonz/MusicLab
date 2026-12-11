import {
  ENABLE_TAB_RIFF_TRAINER,
  isTemplateAvailable,
} from "../../templates/feature-flags";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { parseToolFile } from "../../packages/protocol/src/index";
import type {} from "../../packages/sdk/src/index"; // window.lab typing
import { SANDBOX_ORIGIN } from "./origins";
import { consolePanel, openCode, status, toolFrame } from "./helpers";

const TEMPLATE_DIR = join(import.meta.dirname, "..", "..", "templates");
const TEMPLATES = readdirSync(TEMPLATE_DIR)
  .filter(
    (file) => file.endsWith(".html") && isTemplateAvailable(file.slice(0, -5)),
  )
  .map((file) => ({
    file: file.replace(/.html$/, ""),
    title: parseToolFile(readFileSync(join(TEMPLATE_DIR, file), "utf8"))
      .manifest.title,
  }));
const TITLES = TEMPLATES.map((t) => t.title);

async function openTemplate(page: Page, title: string) {
  const template = TEMPLATES.find((t) => t.title === title)!;
  await page.goto(`/templates/${template.file}/edit`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  await expect(status(page)).toHaveText("running");
  return toolFrame(page);
}

for (const title of TITLES) {
  test(`template "${title}" loads without errors or warnings`, async ({
    page,
  }) => {
    await openTemplate(page, title);
    await page.waitForTimeout(500);
    await openCode(page);
    await expect(consolePanel(page).locator("li.error, li.warn")).toHaveCount(
      0,
    );
  });
}

test("the metronome clock runs and counts in", async ({ page }) => {
  const frame = await openTemplate(page, "Gap Click Ramp");
  const play = frame.locator("lab-play-button button");
  await play.click();
  await expect(play).toHaveAttribute("data-playing", "true");
  await expect(frame.locator("#state")).toHaveText(/Count-in|Bar \d/);
  await expect(frame.locator("#state")).toHaveText(/Bar \d of 2/, {
    timeout: 6_000,
  });
  await expect(frame.locator("lab-beats .lab-beat.on")).toHaveCount(1);
  await play.click();
  await expect(play).toHaveAttribute("data-playing", "false");
  await expect(frame.locator("#state")).toHaveText(/Press play/);
});

test("groove pads drop out for a bar and report how far your taps drifted", async ({
  page,
}) => {
  const frame = await openTemplate(page, "Groove Pads");
  await frame.locator("#dropout").selectOption("3-1");
  await frame.locator("lab-tempo input[type=range]").fill("180");
  await frame.locator("lab-play-button button").click();
  const sandbox = page.frames().find((f) => f.url().includes("/run"))!;
  // The fourth bar is silent; tap its beats (and the band's return) 30 ms late.
  // As soon as the first silent beat is queued, queue taps for it, the next three and the return.
  await expect
    .poll(() => sandbox.evaluate("silent.length"), {
      timeout: 10_000,
      intervals: [20],
    })
    .toBeGreaterThanOrEqual(1);
  await sandbox.evaluate(
    "for (let k = 0; k < 5; k++) tap(silent[0].time + k * 60 / lab.clock.bpm + 0.03)",
  );
  await expect(frame.locator("#state")).toHaveText("Band out: keep the beat", {
    timeout: 4_000,
  });
  await expect(frame.locator("#drift")).toHaveText(
    /5 of 5 beats, average 30 ms late; when it came back you were 30 ms late/,
    { timeout: 6_000 },
  );
  await expect(frame.locator("#state")).toHaveText("Band playing");
  // Silent from the first silent downbeat, back on the downbeat after.
  expect(
    await sandbox.evaluate(
      "[-0.05, 0.01, 3.9, 4.01].map((d) => lab.parts.get('groove').audible(silent[0].time + d * 60 / lab.clock.bpm))",
    ),
  ).toEqual([true, false, false, true]);
});

for (const title of ["Chord Quality Ear Trainer", "Scale & Mode Ear Trainer"]) {
  test(`the ${title.toLowerCase()} quizzes and reveals the answer`, async ({
    page,
  }) => {
    const frame = await openTemplate(page, title);
    await expect(frame.locator("#choices button").first()).toBeDisabled();
    await frame.locator("#start").click();
    await frame.locator("#choices button").first().click();
    await expect(frame.locator("#feedback")).toHaveText(/^(Correct|That was)/);
    await expect(frame.locator("#choices .lab-correct")).toHaveCount(1);
    await expect(frame.locator("#score")).toHaveText(/\d \/ 1/);
    // After the answer, a choice plays its own sound to compare: it doesn't count again.
    await frame.locator("#choices button").last().click();
    await expect(frame.locator("#score")).toHaveText(/\d \/ 1/);
  });
}

test("the keyboard note finder accepts the right key in any octave", async ({
  page,
}) => {
  const frame = await openTemplate(page, "Keyboard Note Finder");
  const CHROMA: Record<string, number> = {
    C: 0,
    D: 2,
    E: 4,
    F: 5,
    G: 7,
    A: 9,
    B: 11,
  };
  const target = (await frame.locator("#note").textContent()) ?? "C";
  const chroma =
    CHROMA[target[0]!]! +
    (target.includes("♯") ? 1 : target.includes("♭") ? -1 : 0);
  const midi = 60 + ((chroma + 12) % 12);
  await frame
    .locator(`lab-keyboard .lab-key[data-midi="${midi}"]`)
    .dispatchEvent("pointerdown");
  await expect(frame.locator("#feedback")).toHaveText(/^Yes/);
  await expect(frame.locator("#streak")).toHaveText("1");
});

test("the keyboard note finder names the lit key", async ({ page }) => {
  const frame = await openTemplate(page, "Keyboard Note Finder");
  await frame.locator("#direction").selectOption("name");
  await expect(frame.locator("#note")).toHaveText("?");
  const midi = Number(
    await frame
      .locator("lab-keyboard .lab-key.active")
      .getAttribute("data-midi"),
  );
  // The name buttons appear as the frame grows to fit them, so a click can miss: press Enter on it instead.
  await frame
    .locator(`#names button[data-chroma="${midi % 12}"]`)
    .press("Enter");
  await expect(frame.locator("#feedback")).toHaveText(/^Yes/);
  await expect(frame.locator("#streak")).toHaveText("1");
});

test("the accidental helper grades the sign and shows it on the staff", async ({
  page,
}) => {
  const frame = await openTemplate(page, "Accidental Helper");
  await expect(frame.locator("#answers button")).toHaveCount(4);
  await frame.locator("#answers button").first().click();
  await expect(frame.locator("#feedback")).toHaveText(/^[✓✗]/);
  await expect(frame.locator("#answers .lab-correct")).toHaveCount(1);
  await expect(frame.locator("lab-staff svg")).toBeVisible();
});

test("echo a phrase plays the pitches back on the keyboard", async ({
  page,
}) => {
  const frame = await openTemplate(page, "Echo a Phrase");
  await frame.locator("#step").selectOption("pitches");
  await frame.locator("#start").press("Enter");
  const LETTER: Record<string, number> = {
    C: 0,
    D: 2,
    E: 4,
    F: 5,
    G: 7,
    A: 9,
    B: 11,
  };
  const pitches = ((await frame.locator("#answer").textContent()) ?? "")
    .trim()
    .split(/\s+/);
  for (const pitch of pitches) {
    const match = /^([A-G])(#|b)?(\d)$/.exec(pitch);
    const chroma =
      LETTER[match![1]!]! +
      (match![2] === "#" ? 1 : match![2] === "b" ? -1 : 0);
    const midi = (Number(match![3]) + 1) * 12 + chroma;
    await frame
      .locator(`lab-keyboard .lab-key[data-midi="${midi}"]`)
      .dispatchEvent("pointerdown");
  }
  await expect(frame.locator("#feedback")).toHaveText("That's the phrase.");
  await expect(frame.locator("#done")).toHaveText("1");
});

test("echo a phrase plays a rhythm and then scores the taps", async ({
  page,
}) => {
  const frame = await openTemplate(page, "Echo a Phrase");
  await frame.locator("#step").selectOption("rhythm");
  await frame.locator("#start").press("Enter");
  await expect(frame.locator("#phase")).toHaveText(/Your turn/, {
    timeout: 12_000,
  });
  await expect(frame.locator("#feedback")).toHaveText(/Rhythm:/, {
    timeout: 12_000,
  });
});

test("rhythm reading renders the bar, plays it, and scores taps", async ({
  page,
}) => {
  const frame = await openTemplate(page, "Rhythm Reading");
  await expect(frame.locator("lab-staff svg")).toBeVisible();
  await frame.locator("lab-tempo input[type=range]").fill("140");
  await frame.locator("lab-play-button button").click();
  await expect(frame.locator("#phase")).toHaveText(/Listen/, {
    timeout: 6_000,
  });
  await expect(frame.locator("#phase")).toHaveText(/Your turn/, {
    timeout: 6_000,
  });
  // Under load the first tap can land before the first scored note is queued; keep tapping.
  await expect(async () => {
    await frame.locator("#pad").dispatchEvent("pointerdown");
    await expect(frame.locator("#last")).toHaveText(
      /ms|dead on|no note there/,
      { timeout: 400 },
    );
  }).toPass({ timeout: 8_000 });
  // After four tapping bars the run ends with a summary.
  await expect(frame.locator("#phase")).toHaveText(/hits|Clean run/, {
    timeout: 12_000,
  });
  await expect(frame.locator("lab-play-button button")).toHaveAttribute(
    "data-playing",
    "false",
  );
});

test("rhythm reading marks each note early or late, bar by bar", async ({
  page,
}) => {
  const frame = await openTemplate(page, "Rhythm Reading");
  await expect(frame.locator(".tl-row")).toHaveCount(4);
  await frame.locator("lab-tempo input[type=range]").fill("140");
  await frame.locator("lab-play-button button").click();
  await expect(frame.locator("#phase")).toHaveText(/Your turn/, {
    timeout: 8_000,
  });
  const sandbox = page.frames().find((f) => f.url().includes("/run"))!;
  // Simulated input at known offsets from the first two written notes: 20 ms late, then 45 ms early.
  // The tool's top-level `expected` and `tap` are script globals.
  await expect
    .poll(() => sandbox.evaluate("expected.length"), { timeout: 4_000 })
    .toBeGreaterThan(1);
  await sandbox.evaluate("tap(expected[0].time + 0.02)");
  await expect(frame.locator("#last")).toHaveText("20 ms late");
  await sandbox.evaluate("tap(expected[1].time - 0.045)");
  await expect(frame.locator("#last")).toHaveText("45 ms early");
  // The rhythm is random, so a bar can hold a single note (a quarter and three rests) and the second
  // written note can fall in bar 2: look for each dot in its own note's bar.
  const [firstBar, secondBar] = (await sandbox.evaluate(
    "[expected[0].bar, expected[1].bar]",
  )) as [number, number];
  await expect(
    frame.locator(`.tl-row[data-bar="${firstBar}"] .tl-dot.good`),
  ).toHaveCount(1);
  await expect(
    frame.locator(`.tl-row[data-bar="${secondBar}"] .tl-dot.ok`),
  ).toHaveCount(1);
  await expect(frame.locator(".tl-ms")).toHaveText(["+20", "−45"]);
  // Nothing else is played, so the rest turn into misses and the run ends with a summary.
  await expect(frame.locator("#phase")).toHaveText(
    /2 hits, \d+ missed or extra/,
    { timeout: 12_000 },
  );
  await expect(
    frame.locator('.tl-row[data-bar="4"] .tl-dot.missed').first(),
  ).toBeVisible();
  await expect(frame.locator("#hits")).toHaveText("2");
});

test("trade fours: the bandmate plays a phrase, you echo it, and the trade is scored", async ({
  page,
}) => {
  const frame = await openTemplate(page, "Trade Fours");
  await frame.locator("lab-tempo input[type=range]").fill("160");
  await frame.locator("lab-play-button button").click();
  await expect(frame.locator("#what")).toHaveText("Listen…", {
    timeout: 8_000,
  });
  await expect(frame.locator("#what")).toHaveText("Echo it", {
    timeout: 6_000,
  });
  const sandbox = page.frames().find((f) => f.url().includes("/run"))!;
  // Echo the phrase 20 ms late (the answer's expected notes are known once the turn starts).
  await sandbox.evaluate(
    "for (const e of expected.filter((e) => e.pass === 0)) tap(e.time + 0.02)",
  );
  await expect(frame.locator("#trades li")).toHaveCount(1, { timeout: 6_000 });
  await expect(frame.locator("#trades li").first()).toContainText(
    /^Trade 1\s*\d+\s*20 ms off · (\d+) of \1 notes/,
  );
  await expect(frame.locator("#trades li .bar-score").first()).toHaveText(
    /^(100|9\d)$/,
  );
  await frame.locator("lab-play-button button").click();
});

test("the chord voicing lab voices a progression smoothly and shows each shape", async ({
  page,
}) => {
  const frame = await openTemplate(page, "Chord Voicing Lab");
  await frame.locator("#progression").fill("C Am F G");
  await expect(frame.locator(".card")).toHaveCount(4);
  await frame.locator("#smooth").uncheck();
  // Easiest shapes: the open chords.
  await expect(frame.locator(".card .shape").nth(0)).toHaveText("x32010");
  await expect(frame.locator(".card .shape").nth(1)).toHaveText("x02210");
  await frame.locator(".card").nth(0).click();
  await expect(frame.locator("lab-fretboard .lab-fret.active")).toHaveCount(5);
  await frame.locator("#next").click();
  await expect(frame.locator("#which")).toHaveText(/^2 of \d+$/);
  await frame.locator("#smooth").check();
  await expect(frame.locator("#movement")).toContainText("semitones in total");
  await frame.locator("#instrument").selectOption("keyboard");
  await expect(frame.locator("lab-keyboard")).toBeVisible();
  await expect(frame.locator(".card").first().locator(".shape")).toHaveText(
    /^[A-G]#?\d( [A-G]#?\d){2}$/,
  );
  await frame.locator("#instrument").selectOption("ukulele");
  await expect(frame.locator(".card").first().locator(".shape")).toHaveText(
    "0 0 0 3",
  );
});

test("the practice timer counts down and counts reps", async ({ page }) => {
  const frame = await openTemplate(page, "Focused Practice Timer");
  await expect(frame.locator("#time")).toHaveText("10:00");
  await frame.locator("#start").click();
  await expect(frame.locator("#time")).toHaveText(/9:5\d/, { timeout: 4_000 });
  await frame.locator("#plus").click();
  await frame.locator("body").press("Space");
  await expect(frame.locator("#reps")).toHaveText("2");
  await frame.locator("#start").click();
  await expect(frame.locator("#start")).toHaveText("Resume");
});

test("the fretboard numbers strings like players do, draws inlays, and plays from the keyboard", async ({
  page,
}) => {
  const frame = await openTemplate(page, "Fretboard Finder");
  const board = frame.locator("lab-fretboard").first();
  // High E is string 1 and low E string 6. A quiz board doesn't name the note.
  await expect(board.locator(".lab-fret").first()).toHaveAttribute(
    "aria-label",
    "String 1, open",
  );
  await expect(
    board.locator('.lab-fret[data-string="0"][data-fret="5"]'),
  ).toHaveAttribute("aria-label", "String 6, fret 5");
  // 3, 5, 7, 9 and a double at 12 on a 12-fret neck.
  await expect(board.locator(".lab-inlay")).toHaveCount(6);
  // One Tab stop; arrows move, Enter plays.
  await expect(board.locator('.lab-fret[tabindex="0"]')).toHaveCount(1);
  await board.locator('.lab-fret[tabindex="0"]').focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await expect(board.locator(".lab-fret:focus")).toHaveAttribute(
    "aria-label",
    "String 2, fret 1",
  );
  await board.evaluate((element) =>
    element.addEventListener("note", (event) => {
      element.dataset.played = JSON.stringify((event as CustomEvent).detail);
    }),
  );
  await page.keyboard.press("Enter");
  await expect(board).toHaveAttribute("data-played", /"string":4,"fret":1/);
});

test("sliders are named for screen readers, with their units", async ({
  page,
}) => {
  const frame = await openTemplate(page, "Gap Click Ramp");
  await expect(frame.getByRole("slider", { name: "Tempo" })).toHaveAttribute(
    "aria-valuetext",
    /^\d+ BPM$/,
  );
  // The frame grows as the tool loads, so a click can miss: press Enter on the summary instead.
  await frame.locator("#advanced summary").press("Enter");
  await expect(frame.locator("#advanced")).toHaveAttribute("open", "");
  await expect(frame.getByRole("slider", { name: /clicks/i })).toHaveAttribute(
    "aria-valuetext",
    /bars?$/,
  );
});

test("results are announced politely and answers are marked with more than color", async ({
  page,
}) => {
  const frame = await openTemplate(page, "Interval Ear Trainer");
  await expect(frame.locator("#feedback")).toHaveAttribute("role", "status");
  // Choose your own set: only the picked intervals can be asked or answered.
  await frame.locator("#focus").selectOption("custom");
  await expect(frame.locator("#pick")).toBeVisible();
  await expect(frame.locator("#choices button:not([hidden])")).toHaveCount(3);
  await frame
    .locator("#pick label")
    .filter({ hasText: /^Perfect 5th$|^perfect 5th$/i })
    .locator("input")
    .uncheck();
  await expect(frame.locator("#choices button:not([hidden])")).toHaveCount(2);
  await frame.locator("#start").click();
  // Same as above: the answer buttons can move as the frame grows, so press Enter rather than click.
  await frame.locator("#choices button:not([hidden])").first().press("Enter");
  await expect(frame.locator("#feedback")).toHaveText(/^(Correct|That was)/);
  const mark = await frame
    .locator("#choices .lab-correct")
    .evaluate((button) => getComputedStyle(button, "::before").content);
  expect(mark).toContain("✓");
  const tool = page.frames().find((f) => f.url().endsWith("/run.html"))!;
  await tool.evaluate(() => window.lab.announce("Session done"));
  await expect(frame.locator(".lab-announcer[role=status]")).toHaveText(
    "Session done",
  );
});

test("the drone names its octave and frequency", async ({ page }) => {
  const frame = await openTemplate(page, "Intonation Drone");
  await expect(frame.locator("#pitch")).toHaveText("A3 · 220.0 Hz");
  await frame.locator("#octave").selectOption("4");
  await expect(frame.locator("#pitch")).toHaveText("A4 · 440.0 Hz");
  await expect(frame.locator("lab-play-button button")).toHaveAttribute(
    "aria-label",
    "Start drone",
  );
});

test("the chord voicing lab spells the chord tones and the shape in words", async ({
  page,
}) => {
  const frame = await openTemplate(page, "Chord Voicing Lab");
  await frame.locator("#progression").fill("C G");
  await frame.locator("#smooth").uncheck();
  await frame.locator(".card").nth(0).click();
  await expect(frame.locator("#spelled")).toHaveText(
    "C: C (root), E (major 3rd), G (5th). Strings, low to high: 6 muted, 5 fret 3 C, 4 fret 2 E, 3 open G, 2 fret 1 C, 1 open E.",
  );
});

test("trade fours shows whose turn it is by more than color", async ({
  page,
}) => {
  const frame = await openTemplate(page, "Trade Fours");
  await expect(frame.locator("#turn")).toHaveAttribute("data-phase", "ready");
  await frame.locator("lab-play-button button").click();
  await expect(frame.locator("#turn")).toHaveAttribute("data-phase", "band", {
    timeout: 10_000,
  });
  await expect(frame.locator("#turn")).toHaveAttribute("data-phase", "you", {
    timeout: 15_000,
  });
  await frame.locator("lab-play-button button").click();
});

/** The tool's own frame (where its scripts run), to read and call its globals. */
const sandboxFrame = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run"))!;

/**
 * Sing into a microphone tool: post pitch readings to the tool frame the way the app forwards the
 * microphone's, 40 a second. Each note is [hz, seconds, vibrato rate Hz?, vibrato cents?], followed by
 * half a second of silence.
 */
async function sing(page: Page, notes: [number, number, number?, number?][]) {
  await page.evaluate(async (notes) => {
    const tool = document.querySelector<HTMLIFrameElement>(
      'iframe[data-testid="tool-iframe"]',
    )!.contentWindow!;
    const at = () => performance.timeOrigin + performance.now();
    for (const [hz, seconds, rate = 0, cents = 0] of notes) {
      const start = performance.now();
      while (performance.now() - start < seconds * 1000) {
        const t = (performance.now() - start) / 1000;
        const f = hz * 2 ** ((cents * Math.sin(2 * Math.PI * rate * t)) / 1200);
        tool.postMessage(
          {
            type: "input",
            event: { kind: "pitch", hz: f, clarity: 0.95, at: at() },
          },
          "*",
        );
        await new Promise((resolve) => setTimeout(resolve, 25));
      }
      tool.postMessage(
        { type: "input", event: { kind: "silence", at: at() } },
        "*",
      );
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }, notes);
}

test("vocal warm-ups find the singer's range and step a lip trill up through it and back down", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const frame = await openTemplate(page, "Vocal Warm-Ups in Your Range");
  const sandbox = sandboxFrame(page);
  await sandbox.evaluate("lab.sound.unlock()");
  // Sing the range in; the fake microphone's own A4 bursts stay out of it.
  await sandbox.evaluate("lab.mic.start = async () => {}");
  await frame.locator("#find").press("Enter");
  await sing(page, [
    [146.83, 1.2],
    [329.63, 1.2],
  ]); // D3, then E4
  await expect(frame.locator("#heard-range")).toHaveText("D3 – E4");
  await frame.locator("#use").press("Enter");
  await expect(frame.locator("#low")).toHaveValue("50");
  await expect(frame.locator("#high")).toHaveValue("64");
  // A lip trill 1-3-5-3-1 spans a fifth, so the keys run D up to A (A3–C♯4–E4) and back: 8 up, 7 down.
  await expect(frame.locator("#key")).toHaveText("D major");
  await expect(frame.locator("#notes li")).toHaveText([
    "D3",
    "F♯3",
    "A3",
    "F♯3",
    "D3",
  ]);
  await expect(frame.locator("#step")).toHaveText("Step 1 of 15 · going up");
  await frame.locator("#next").press("Enter");
  await expect(frame.locator("#key")).toHaveText("E♭ major");
  await expect(frame.locator("#notes li")).toHaveText([
    "E♭3",
    "G3",
    "B♭3",
    "G3",
    "E♭3",
  ]);

  // A siren needs an octave: in D3–B3 it doesn't fit.
  await frame.locator("#high").selectOption("59");
  await frame.locator("#exercise").selectOption("siren");
  await expect(frame.locator("#phase")).toHaveText(
    /^This pattern spans 12 semitones, and your range is 9\./,
  );
  await expect(frame.locator("#start")).toBeDisabled();
  await expect
    .poll(() => sandbox.evaluate("lab.load()"))
    .toMatchObject({ low: 50, high: 59, exercise: "siren", voice: "mine" });

  // The trill in D3–B3: D, E♭ and E up, then E♭ and D down, played through by itself.
  await frame.locator("#exercise").selectOption("trill");
  await frame.locator("#mode").selectOption("together");
  await sandbox.evaluate("document.getElementById('bpm').value = 160");
  await expect(frame.locator("#step")).toHaveText("Step 1 of 5 · going up");
  await frame.locator("#start").press("Enter");
  await expect(frame.locator("#start")).toHaveText("Stop");
  await expect(frame.locator("#phase")).toHaveText("Sing along now.", {
    timeout: 4_000,
  });
  await expect(frame.locator("#notes li.on")).toHaveCount(1, {
    timeout: 4_000,
  });
  await expect(frame.locator("#step")).toHaveText(
    "Step 3 of 5 · top of your range",
    { timeout: 10_000 },
  );
  await expect(frame.locator("#notes li")).toHaveText([
    "E3",
    "G♯3",
    "B3",
    "G♯3",
    "E3",
  ]);
  await expect(frame.locator("#step")).toHaveText("Step 4 of 5 · coming down", {
    timeout: 5_000,
  });
  await expect(frame.locator("#phase")).toHaveText(
    "Done: up to E major and back down. Nice warm-up.",
    { timeout: 10_000 },
  );
  await expect(frame.locator("#start")).toHaveText("Start");
  await expect(frame.locator("#session")).toHaveText(
    "5 steps sung this session.",
  );
});

test("vocal warm-ups: a new exercise while it runs starts at the next key, carrying on up (batch 9 step 2)", async ({
  page,
}) => {
  const frame = await openTemplate(page, "Vocal Warm-Ups in Your Range");
  const sandbox = sandboxFrame(page);
  await frame.locator("#voice").selectOption("tenor"); // C3–G4
  await frame.locator("#exercise").selectOption("trill");
  await frame.locator("#mode").selectOption("together");
  await sandbox.evaluate("document.getElementById('bpm').value = 160");
  // A lip trill spans a fifth: C up to C4, 13 keys, and back down.
  await expect(frame.locator("#step")).toHaveText("Step 1 of 25 · going up");
  await frame.locator("#start").press("Enter");
  await expect(frame.locator("#step")).toHaveText("Step 2 of 25 · going up", {
    timeout: 8_000,
  });
  await expect(frame.locator("#key")).toHaveText("D♭ major");
  // A siren needs an octave: C up to G, 8 keys. It starts at the next key, D, without stopping.
  await frame.locator("#exercise").selectOption("siren");
  await expect(frame.locator("#start")).toHaveText("Stop");
  await expect(frame.locator("#notes li[data-i]")).toHaveText([
    "D♭3",
    "F3",
    "A♭3",
    "F3",
    "D♭3",
  ]);
  await expect(frame.locator("#step")).toHaveText("Step 3 of 15 · going up", {
    timeout: 8_000,
  });
  await expect(frame.locator("#key")).toHaveText("D major");
  await expect(frame.locator("#notes li[data-i]")).toHaveText([
    "D3",
    "D4",
    "D3",
  ]);
  await expect(frame.locator("#start")).toHaveText("Stop");
  await frame.locator("#start").press("Enter");
  await expect(frame.locator("#start")).toHaveText("Start");
  await expect(frame.locator("#session")).toHaveText(
    "2 steps sung this session.",
  );
});

test("polyrhythm keyboard hits work immediately after choosing a voice", async ({
  page,
}) => {
  const frame = await openTemplate(page, "Polyrhythm Trainer");
  const sandbox = sandboxFrame(page);
  await frame.locator("lab-play-button button").click();
  // Choosing a dropdown in the browser leaves it focused. Send actual keyboard events,
  // rather than calling tap() directly as the scoring test does.
  await frame.locator("#play").focus();
  await frame.locator("#play").selectOption("both");
  await page.keyboard.press("KeyF");
  await page.keyboard.press("KeyJ");
  expect(await sandbox.evaluate("played.a.length")).toBe(1);
  expect(await sandbox.evaluate("played.b.length")).toBe(1);
  await frame.locator("#play").focus();
  await frame.locator("#play").selectOption("a");
  await page.keyboard.press("Space");
  expect(await sandbox.evaluate("played.a.length")).toBe(2);
  await page.keyboard.press("KeyF");
  expect(await sandbox.evaluate("played.a.length")).toBe(3);
  await page.keyboard.press("KeyJ");
  expect(await sandbox.evaluate("played.b.length")).toBe(1);
  expect(await sandbox.evaluate("lab.clock.running")).toBe(true);
});

test("the functional ear trainer sets the key, asks a degree and resolves it to the tonic", async ({
  page,
}) => {
  const frame = await openTemplate(page, "Functional Ear Trainer");
  const sandbox = sandboxFrame(page);
  await frame.locator("#key").selectOption("D");
  await frame.locator("#degrees").selectOption("triad");
  await expect(frame.locator("#choices button")).toHaveCount(3);
  await frame.locator("#start").click();
  await expect(frame.locator("#key-name")).toHaveText("Key: D major");
  const name = (await sandbox.evaluate(
    "current.degrees[current.step].name",
  )) as string;
  await frame.locator(`#choices button[data-name="${name}"]`).click();
  await expect(frame.locator("#feedback")).toHaveText(
    new RegExp(`^Correct: ${name} \\((do|mi|sol)\\)\\. It( resolves|'s home)`),
  );
  await expect(frame.locator("#score")).toHaveText("1 / 1");
  // A wrong answer marks both buttons and names the degree.
  await frame.locator("#start").click();
  const right = (await sandbox.evaluate(
    "current.degrees[current.step].name",
  )) as string;
  await frame
    .locator(`#choices button:not([data-name="${right}"])`)
    .first()
    .click();
  await expect(frame.locator("#feedback")).toHaveText(
    new RegExp(`^That was ${right} `),
  );
  await expect(frame.locator("#choices .lab-wrong")).toHaveCount(1);
  await expect(frame.locator("#choices .lab-correct")).toHaveCount(1);
  await expect(frame.locator("#streak")).toHaveText("0");
  // 5 walks up to the octave; 3 walks down.
  expect(
    await sandbox.evaluate(
      "current = { degrees: [DEGREES[7]], midis: [tonicMidi + 7], step: 0 }; resolution()",
    ),
  ).toEqual([7, 9, 11, 12]);
  expect(
    await sandbox.evaluate(
      "current = { degrees: [DEGREES[4]], midis: [tonicMidi + 4], step: 0 }; resolution()",
    ),
  ).toEqual([4, 2, 0]);
});

test("the live chord checker distinguishes strummed C and Cm on one open microphone", async ({
  page,
}) => {
  const frame = await openTemplate(page, "Chord-Change Minute");
  // Play the project's nylon guitar samples through a real MediaStream, including staggered
  // string attacks and octave doublings. Only getUserMedia is replaced, before the first click.
  const samples = [49, 55, 61, 64].map((midi) => ({
    midi,
    data: readFileSync(
      join(
        TEMPLATE_DIR,
        "../apps/sandbox/public/sounds/ms-basic/nylon-guitar",
        midi + ".mp3",
      ),
    ).toString("base64"),
  }));
  const guitar = await page.evaluateHandle(async (samples) => {
    const context = new AudioContext();
    const mic = context.createMediaStreamDestination();
    const buffers = await Promise.all(
      samples.map(async ({ midi, data }) => ({
        midi,
        buffer: await context.decodeAudioData(
          Uint8Array.from(atob(data), (c) => c.charCodeAt(0)).buffer,
        ),
      })),
    );
    let opens = 0;
    navigator.mediaDevices.getUserMedia = async () => {
      opens++;
      return mic.stream;
    };
    return {
      strum(notes: number[]) {
        notes.forEach((note, i) => {
          const sample = buffers.reduce((a, b) =>
            Math.abs(a.midi - note) < Math.abs(b.midi - note) ? a : b,
          );
          const string = context.createBufferSource();
          string.buffer = sample.buffer;
          string.playbackRate.value = 2 ** ((note - sample.midi) / 12);
          const gain = context.createGain();
          gain.gain.value = 0.2;
          string.connect(gain).connect(mic);
          string.start(context.currentTime + i * 0.035);
          string.stop(context.currentTime + 1.6);
        });
      },
      opens: () => opens,
    };
  }, samples);
  await frame.getByRole("button", { name: "Check my C chord" }).click();
  await expect(page.getByTestId("listening")).toBeVisible();
  await guitar.evaluate((guitar) => guitar.strum([48, 52, 55, 60, 64]));
  await expect(frame.locator("#heard")).toContainText("That's C.");
  await expect(frame.locator("#heard")).toContainText("let it ring");
  await guitar.evaluate((guitar) => guitar.strum([48, 51, 55, 60, 63]));
  await expect(frame.locator("#heard")).toContainText(
    /Listen for E.*Also hearing D#/,
  );
  expect(await guitar.evaluate((guitar) => guitar.opens())).toBe(1);
  await frame.getByRole("button", { name: "Stop listening" }).click();
  await expect(page.getByTestId("listening")).toHaveCount(0);
});

test("the spaced-repetition quiz schedules cards with FSRS and saves them", async ({
  page,
}) => {
  const frame = await openTemplate(page, "Spaced-Repetition Theory Quiz");
  const sandbox = sandboxFrame(page);
  await frame.locator("#deck").selectOption("intervals");
  await expect(frame.locator("#box-0 strong")).toHaveText("48");
  await expect(frame.locator("#due")).toHaveText(
    "Nothing due: start a session to learn new cards.",
  );
  await frame.locator("#start").click();
  await expect(frame.locator("#card-box")).toHaveText("New card");
  await expect(frame.locator("#choices button")).toHaveCount(4);
  const answer = (await sandbox.evaluate("card.answer")) as string;
  // FSRS decides the first wait for a new card; the quiz shows it and files the card by that wait.
  const first = (await sandbox.evaluate("lab.spaced.review(null, true)")) as {
    days: number;
    box: number;
  };
  await frame
    .locator("#choices button", { hasText: new RegExp(`^${answer}$`) })
    .click();
  await expect(frame.locator("#feedback")).toHaveText(
    `Correct: back ${first.days === 1 ? "tomorrow" : `in ${first.days} days`}.`,
  );
  await expect(frame.locator(`#box-${first.box} strong`)).toHaveText("1");
  await expect(frame.locator("#box-0 strong")).toHaveText("47");
  // A miss goes to box 1 and comes back later in the session.
  await frame.locator("#start").click();
  const missed = (await sandbox.evaluate("card.prompt")) as string;
  const right = (await sandbox.evaluate("card.answer")) as string;
  await frame
    .locator("#choices button")
    .filter({ hasNotText: new RegExp(`^${right}$`) })
    .first()
    .click();
  await expect(frame.locator("#feedback")).toHaveText(
    `It's ${right}. You'll see it again this session.`,
  );
  await expect(frame.locator("#box-1 strong")).toHaveText("1");
  expect(
    await sandbox.evaluate("session.queue.map((c) => c.prompt)"),
  ).toContain(missed);
  // Saved a moment later; box 1 is due today.
  await expect
    .poll(
      () =>
        sandbox.evaluate(
          "lab.load().then((saved) => Object.keys(saved?.boxes?.intervals ?? {}).length)",
        ),
      { timeout: 5_000 },
    )
    .toBe(2);
  await expect(frame.locator("#due")).toHaveText("1 card is due today.");
  // A card saved by the old Leitner version ([box, dueDay]) still reads, and answering it moves it to FSRS.
  const old = (await sandbox.evaluate(`(() => {
    const id = deck()[47].id;
    boxes.intervals[id] = [4, today()];
    const before = state(deck()[47]);
    const step = lab.spaced.review(before.memory, true);
    return { box: before.box, due: before.due === today(), days: step.days, fresh: lab.spaced.review(null, true).days };
  })()`)) as { box: number; due: boolean; days: number; fresh: number };
  expect(old).toMatchObject({ box: 4, due: true });
  expect(old.days).toBeGreaterThan(old.fresh);
});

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

test("the wait-mode play-along waits for each note and chord, then scores playing in time", async ({
  page,
}) => {
  const frame = await openTemplate(page, "Wait-Mode Play-Along");
  const sandbox = sandboxFrame(page);
  await frame.locator("#passage").selectOption("ode");
  await frame.locator("#hand").selectOption("right");
  // Ode to Joy's right hand: 15 notes, one step each.
  await expect
    .poll(() => sandbox.evaluate("steps.length"), { timeout: 8_000 })
    .toBe(15);
  // Played on MIDI and the keys on screen here (the microphone is the default: wait-mode-mic.spec.ts).
  await frame.locator("#advanced summary").click();
  await frame.locator("#input").selectOption("keys");
  await frame.locator("#advanced summary").click();
  await frame.locator("#go").click();
  await expect(frame.locator("#phase")).toHaveText("Play E4");
  await expect(frame.locator("lab-keyboard .lab-key.hint")).toHaveCount(1);
  // A wrong key from the MIDI keyboard doesn't move on.
  await playMidi(page, [60]);
  await expect(frame.locator("#wrong")).toHaveText("1");
  await expect(frame.locator("#last")).toHaveText("Not C4: this one is E4");
  await expect(frame.locator("#step")).toHaveText("1 / 15");
  // Then every right note.
  const melody = (await sandbox.evaluate(
    "steps.map((s) => s.pitches[0])",
  )) as number[];
  await playMidi(page, melody);
  await expect(frame.locator("#verdict")).toHaveText(
    /^14 of 15 right first try \(93%\), 1 wrong note, \d+ s\. A new best! Try both hands next, or play it in time\.$/,
  );
  await expect(frame.locator("#rh .lab-score-good")).not.toHaveCount(0);
  await expect(frame.locator("#best")).toHaveText("93% clean");

  // Both hands: the first step is the left-hand chord with the melody note, played on the screen keys.
  await frame.locator("#hand").selectOption("both");
  await frame.locator("#go").click();
  await expect(frame.locator("#phase")).toHaveText(
    "Play C3 + G3 + E4 together",
  );
  await frame
    .locator('lab-keyboard .lab-key[data-midi="48"]')
    .dispatchEvent("pointerdown");
  await expect(frame.locator("#last")).toHaveText("C3 ✓ and G3 + E4 to go");
  await frame
    .locator('lab-keyboard .lab-key[data-midi="55"]')
    .dispatchEvent("pointerdown");
  await frame
    .locator('lab-keyboard .lab-key[data-midi="64"]')
    .dispatchEvent("pointerdown");
  await expect(frame.locator("#phase")).toHaveText("Play E4");
  await expect(frame.locator("#step")).toHaveText("2 / 15");
  await frame.locator("#stop").click();

  // Play in time, right hand, every note 20 ms late.
  await frame.locator("#hand").selectOption("right");
  await frame.locator("#mode").selectOption("time");
  await expect(frame.locator("lab-note-highway")).toBeVisible();
  await frame.locator("lab-tempo input[type=range]").fill("160");
  // By keyboard: the frame resizes as the note highway appears, and the page can scroll back under a
  // mouse click, which then lands on the page heading instead of Start.
  await frame.locator("#go").press("Enter");
  await expect
    .poll(() => sandbox.evaluate("expected.length"), {
      timeout: 8_000,
      intervals: [20],
    })
    .toBe(15);
  await sandbox.evaluate(
    "for (const e of expected) press(e.pitch, e.time + 0.02)",
  );
  await expect(frame.locator("#verdict")).toHaveText(
    /^Score \d+: 15 of 15 notes right, 20 ms off on average/,
    { timeout: 10_000 },
  );
  await expect(frame.locator("#rh .lab-score-good")).not.toHaveCount(0);
  await expect(
    frame.locator("#rh .lab-score-bad, #rh .lab-score-ok"),
  ).toHaveCount(0);
});

test("the key signature writer checks the signature written, names the key written instead, and shows the answer", async ({
  page,
}) => {
  const frame = await openTemplate(page, "Key Signature Writer");
  const sandbox = page
    .frames()
    .find((f) => f.url().startsWith(SANDBOX_ORIGIN))!;
  // Wait for the first key (saved settings load first).
  await expect(frame.locator("#prompt")).not.toHaveText("…");
  // Sharp major keys only, up to three sharps: G, D or A major.
  await frame.locator("#kinds").selectOption("sharps");
  await frame.locator("#modes").selectOption("major");
  await sandbox.evaluate(
    `(() => { const most = document.getElementById("most"); most.value = 3; most.dispatchEvent(new Event("change")); })()`,
  );
  const prompt = (await frame.locator("#prompt").textContent())!;
  const answers: Record<string, string> = {
    "G major": "F# ",
    "D major": "F# C#",
    "A major": "F# C# G#",
  };
  expect(Object.keys(answers)).toContain(prompt);
  const entry = frame.locator("lab-staff-input .lab-staff-input-staff");
  await entry.focus();
  await page.keyboard.type(
    answers[prompt]!.replace(/#/g, "").replace(/\s/g, "").toLowerCase(),
  );
  await expect(entry).toHaveAttribute("aria-label", /^Key signature: F sharp/);
  // By keyboard: the frame resizes as the staff redraws, which can move a mouse click off the button.
  await frame.getByRole("button", { name: "Check" }).press("Enter");
  await expect(frame.locator("#feedback")).toContainText(`Right: ${prompt}`);
  await expect(frame.locator("#streak")).toHaveText("1");

  // A wrong one: the four sharps of E major are named, and the right signature is shown.
  await frame.getByRole("button", { name: "Next key" }).press("Enter");
  await entry.focus();
  await page.keyboard.type("fcgd");
  await expect(entry).toHaveAttribute(
    "aria-label",
    "Key signature: F sharp, C sharp, G sharp, D sharp",
  );
  await frame.getByRole("button", { name: "Check" }).press("Enter");
  await expect(frame.locator("#feedback")).toContainText(
    "That's the signature of E major (C♯ minor).",
  );
  const next = (await frame.locator("#prompt").textContent())!;
  expect(await sandbox.evaluate(`document.getElementById("entry").value`)).toBe(
    answers[next]!.trim(),
  );
  await expect(frame.locator("#streak")).toHaveText("0");
});

test("the tab riff trainer drops each riff note onto its fret and lights the tab as it loops", async ({
  page,
}) => {
  test.skip(
    !ENABLE_TAB_RIFF_TRAINER,
    "Tab Riff Trainer is off in the default build",
  );
  const frame = await openTemplate(page, "Tab Riff Trainer");
  const sandbox = page
    .frames()
    .find((f) => f.url().startsWith(SANDBOX_ORIGIN))!;
  // It takes a score passage, so the passage picker appears above it; wait for it so clicks land.
  await expect(page.getByTestId("excerpt-picker")).toBeVisible();
  // The pentatonic box: sixteen notes of tab on six strings.
  await expect(frame.locator("lab-tab .lab-tab-note text")).toHaveCount(16);
  await expect(
    frame.locator("lab-fretboard .lab-fret[data-string='5']"),
  ).toHaveCount(13);
  await frame.locator("#sound").uncheck();
  await frame.getByRole("button", { name: "Start" }).click();
  await expect(frame.locator("#status")).toContainText("Loop 1 at 70 BPM", {
    timeout: 6_000,
  });
  // Notes fall over the neck, showing frets; the first one, fret 5 on the low E, lands and lights up.
  await expect(
    frame.locator("lab-note-highway .lab-highway-note").first(),
  ).toBeVisible();
  expect(
    await sandbox.evaluate(`document.getElementById("highway").notes[0]`),
  ).toMatchObject({ string: 0, fret: 5, pitch: 45 });
  await expect(frame.locator("lab-tab .lab-tab-active")).toHaveCount(1, {
    timeout: 3_000,
  });
  await expect(frame.locator("lab-fretboard .lab-fret.active")).toHaveCount(1);
  // My own tab on bass: switching the riff stops play and redraws.
  await frame.locator("#riff").selectOption("basswalk");
  await expect(frame.getByRole("button", { name: "Start" })).toBeEnabled();
  await expect(
    frame.locator("lab-fretboard .lab-fret[data-string='3']"),
  ).toHaveCount(13);
  await expect(
    frame.locator("lab-fretboard .lab-fret[data-string='4']"),
  ).toHaveCount(0);
  await frame.locator("#riff").selectOption("custom");
  // The frame resizes as the riff changes, so retry the tap until Edit is on.
  await expect(async () => {
    await frame.locator("#mode-edit").click();
    await expect(frame.locator("#editor")).toBeVisible({ timeout: 1000 });
  }).toPass();
  await expect(async () => {
    if (!(await frame.locator("#custom").isVisible()))
      await frame.locator("summary", { hasText: "Edit as text" }).click();
    await expect(frame.locator("#custom")).toBeVisible({ timeout: 1000 });
  }).toPass();
  await frame.locator("#custom").fill("nonsense");
  await frame.locator("#custom").dispatchEvent("change");
  await expect(frame.locator("#status")).toContainText("No notes to play");
  await expect(frame.getByRole("button", { name: "Start" })).toBeDisabled();
});

test("the practice randomizer rolls a new progression and counts in", async ({
  page,
}) => {
  const frame = await openTemplate(page, "Random Chord Progression and Rhythm");
  await expect(frame.locator("#heading")).toContainText(/major|minor/);
  await expect(frame.locator("#chords button")).toHaveCount(4);
  await expect(frame.locator("#status")).toHaveText("Roll 1");
  const first = await frame.locator("#heading").textContent();
  await frame.locator("#roll").click();
  await expect(frame.locator("#status")).toHaveText("Roll 2");
  await frame.locator("#key").selectOption("G");
  await expect(frame.locator("#heading")).toHaveText("G major");
  await frame.locator("#play").click();
  await expect(frame.locator("#status")).toContainText("Count-in", {
    timeout: 4_000,
  });
  await frame.locator("#play").click();
  await expect(frame.locator("#status")).toHaveText(/Roll \d+/);
  expect(first).toBeTruthy();
});

test("the tab riff trainer's editor writes tab from keys and the keypad, adds bars and saves riffs", async ({
  page,
}) => {
  test.skip(
    !ENABLE_TAB_RIFF_TRAINER,
    "Tab Riff Trainer is off in the default build",
  );
  const frame = await openTemplate(page, "Tab Riff Trainer");
  await expect(page.getByTestId("excerpt-picker")).toBeVisible();
  await frame.locator("#riff").selectOption("custom");
  await expect(async () => {
    await frame.locator("#mode-edit").click();
    await expect(frame.locator("#editor")).toBeVisible({ timeout: 1000 });
  }).toPass();
  await expect(async () => {
    if (!(await frame.locator("#custom").isVisible()))
      await frame.locator("summary", { hasText: "Edit as text" }).click();
    await expect(frame.locator("#custom")).toBeVisible({ timeout: 1000 });
  }).toPass();
  const text = frame.locator("#custom");
  await text.fill("z:1 z:1 z:1 z:1");
  await text.dispatchEvent("change");
  await expect(frame.locator("#status")).toContainText("No notes to play yet");
  // Step by step here; "Move on after each fret" (on by default) is checked further down.
  await expect(frame.locator("#advance")).toBeChecked();
  await expect(async () => {
    await frame.locator("#advance").setChecked(false, { timeout: 1000 });
    await expect(frame.locator("#advance")).not.toBeChecked({ timeout: 500 });
  }).toPass();

  // Keys: the cursor starts on the first beat, top string; down to string 6, type 3, add a hammer-on.
  await frame.locator("#tab").focus();
  for (let i = 0; i < 5; i++) await frame.locator("#tab").press("ArrowDown");
  await frame.locator("#tab").press("3");
  await expect(text).toHaveValue("3@6 z z z");
  await frame.locator("#tab").press("h");
  await expect(text).toHaveValue("3@6h z z z");
  await expect(frame.locator("#moves [data-tech='hammer']")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(frame.locator("lab-tab .lab-tab-cursor")).toHaveCount(1);
  // Two digits typed together make one fret.
  await frame.locator("#tab").press("ArrowRight");
  await frame.locator("#tab").press("1");
  await frame.locator("#tab").press("2");
  await expect(text).toHaveValue("3@6h 12@6 z z");
  // The keypad writes on the cursor too; Undo takes it back.
  await frame.locator("#frets button[data-fret='5']").click();
  await expect(text).toHaveValue("3@6h 5@6 z z");
  await frame.locator("#undo").click();
  await expect(text).toHaveValue("3@6h 12@6 z z");
  await frame.locator("#tab").press("Delete");
  await expect(text).toHaveValue("3@6h z z z");
  await expect(frame.getByRole("button", { name: "Start" })).toBeEnabled();

  // Bars: one more is a bar of eighth-note rests; one fewer takes it away.
  await frame.locator("#bar-more").click();
  await expect(frame.locator("#bar-count")).toHaveText("2");
  await expect(text).toHaveValue(
    `3@6h z z z | ${Array(8).fill("z:1/2").join(" ")}`,
  );
  await frame.locator("#bar-less").click();
  await expect(frame.locator("#bar-count")).toHaveText("1");

  // The palette sits just under the line being edited and says where the cursor is.
  const gap = await frame.locator("#app").evaluate(() => {
    const cursor = document
      .querySelector("lab-tab .lab-tab-cursor")!
      .getBoundingClientRect();
    return (
      document.getElementById("palette")!.getBoundingClientRect().top -
      cursor.bottom
    );
  });
  expect(gap).toBeGreaterThan(0);
  expect(gap).toBeLessThan(60);
  await frame.locator("#tab").press("End");
  await expect(frame.locator("#where")).toContainText(
    "Bar 1, note 4 of 4 · string 6 (E)",
  );
  // ▶ past the last note adds a bar to write into; ▲ goes to a higher string.
  await frame.locator("#go-right").click();
  await expect(frame.locator("#bar-count")).toHaveText("2");
  await expect(frame.locator("#where")).toContainText("Bar 2, note 1 of 8");
  await frame.locator("#go-up").click();
  await expect(frame.locator("#where")).toContainText("string 5 (A)");
  // With "Move on" the keypad steps to the next note after each fret.
  await expect(async () => {
    await frame.locator("#advance").setChecked(true, { timeout: 1000 });
    await expect(frame.locator("#advance")).toBeChecked({ timeout: 500 });
  }).toPass();
  await frame.locator("#frets button[data-fret='2']").click();
  await expect(frame.locator("#where")).toContainText("Bar 2, note 2 of 8");
  await frame.locator("#bar-less").click();
  await expect(frame.locator("#bar-count")).toHaveText("1");

  // Saving puts it in My riffs and starts a fresh draft of two empty bars.
  await frame.locator("#name").fill("Test lick");
  await frame.locator("#save").click();
  await expect(frame.locator("#riff")).toHaveValue(/^mine:/);
  await expect(frame.locator("#riff option:checked")).toHaveText("Test lick");
  await frame.locator("#riff").selectOption("custom");
  await expect(frame.locator("#bar-count")).toHaveText("2");
  await expect(frame.locator("#status")).toContainText("No notes to play yet");
  // Done goes back to Practice and puts the palette away.
  await frame.locator("#done").click();
  await expect(frame.locator("#palette")).toBeHidden();
  await expect(frame.locator("#mode-practice")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("the tab riff trainer sets bars per line, loops the bars you tap and speeds up each loop", async ({
  page,
}) => {
  test.skip(
    !ENABLE_TAB_RIFF_TRAINER,
    "Tab Riff Trainer is off in the default build",
  );
  const frame = await openTemplate(page, "Tab Riff Trainer");
  await expect(page.getByTestId("excerpt-picker")).toBeVisible();
  const tab = frame.locator("#tab");
  await expect(frame.locator("lab-tab .lab-tab-note text")).toHaveCount(16);
  await frame.locator("#per-line").selectOption("1");
  await expect.poll(() => tab.evaluate((t: any) => t.lines)).toBe(2);
  await frame.locator("#per-line").selectOption("0");
  await expect.poll(() => tab.evaluate((t: any) => t.lines)).toBe(1);

  // Tap bar 2 to loop it, then bar 1 to loop both; "Play the whole riff" clears it.
  const tapBar = (bar: number) =>
    tab.evaluate((t: any, b: number) => {
      t.dispatchEvent(
        new CustomEvent("pick", { detail: { index: 0, bar: b, string: 1 } }),
      );
    }, bar);
  await tapBar(1);
  await expect(frame.locator("#loop-note")).toContainText("Looping bar 2");
  await expect(frame.locator("lab-tab .lab-tab-loop")).toHaveCount(1);
  await tapBar(0);
  await expect(frame.locator("#loop-note")).toContainText("Looping bars 1–2");
  await expect(async () => {
    if (await frame.locator("#whole").isVisible())
      await frame.locator("#whole").click({ timeout: 1000 });
    await expect(frame.locator("lab-tab .lab-tab-loop")).toHaveCount(0, {
      timeout: 500,
    });
  }).toPass();

  // A one-bar loop at 200 BPM, 10 BPM faster every loop.
  await tapBar(0);
  await frame.locator("#sound").uncheck();
  await frame.locator("#countin").uncheck();
  await frame.locator("#tempo").evaluate((t: any) => {
    t.value = 200;
    t.dispatchEvent(new Event("change"));
  });
  await frame.locator("#trainer").check();
  await frame.locator("#step").fill("10");
  await frame.locator("#every").fill("1");
  await frame.locator("#top").fill("240");
  await frame.getByRole("button", { name: "Start" }).click();
  await expect(frame.locator("#status")).toContainText("Loop 1 at 200 BPM");
  await expect(frame.locator("#status")).toContainText("Loop 3 at 220 BPM", {
    timeout: 10000,
  });
  await frame.getByRole("button", { name: "Stop" }).click();
});
