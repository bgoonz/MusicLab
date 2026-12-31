import { expect, test, type Frame, type Page } from "@playwright/test";
import { status, toolFrame } from "../../helpers";

/**
 * Wait-Mode Play-Along (Play It as Written's Wait for me since 11 December 2026) listens by microphone (Bryan, 10 December: "can the default mode be to play it on
 * your instrument into the microphone and it scores the accuracy of your reading?"). The microphone is
 * faked: the app's pitch readings and attacks are posted to the tool, as the app sends them.
 */

const sandboxFrame = (page: Page): Frame =>
  page
    .frames()
    .find((f) => f !== page.mainFrame() && f.url().includes("/run"))!;

async function open(page: Page) {
  await page.goto("/templates/sight-reading-listen/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  const wait = frame.locator('[data-switch="wait"]');
  await wait.press("Enter");
  await expect(wait).toHaveAttribute("aria-pressed", "true");
  await expect(frame.locator("#go")).toBeVisible();
  const sandbox = sandboxFrame(page);
  await frame.locator("#passage").selectOption("ode");
  await frame.locator("#hand").selectOption("right");
  await expect
    .poll(() => sandbox.evaluate("steps.length"), { timeout: 8_000 })
    .toBe(15);
  return { frame, sandbox };
}

/** A microphone that is always allowed (or refused with `error`). */
async function fakeMic(sandbox: Frame, error?: string) {
  await sandbox.evaluate((error) => {
    window.lab.mic.start = async () => {
      if (error) throw new Error(error);
    };
    window.lab.mic.stop = async () => {};
  }, error ?? "");
}

/**
 * Notes into the microphone: an attack, pitch readings 40 times a second for `seconds`, then silence.
 * Each note is [midi, seconds]; with `at`, note i starts at wall time `at[i]` (`performance.timeOrigin +
 * performance.now()` ms, the same in every frame), else one after another.
 */
async function sing(page: Page, notes: [number, number][], at?: number[]) {
  await page.evaluate(
    async ({ notes, at }) => {
      const tool = document.querySelector<HTMLIFrameElement>(
        'iframe[data-testid="tool-iframe"]',
      )!.contentWindow!;
      const now = () => performance.timeOrigin + performance.now();
      const send = (event: unknown) =>
        tool.postMessage({ type: "input", event }, "*");
      const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
      for (let i = 0; i < notes.length; i++) {
        const [midi, seconds] = notes[i]!;
        if (at) {
          const wait = at[i]! - now();
          if (wait > 0) await sleep(wait);
        }
        send({ kind: "onset", level: 0.5, at: now() });
        const hz = 440 * 2 ** ((midi - 69) / 12);
        const start = performance.now();
        while (performance.now() - start < seconds * 1000) {
          send({ kind: "pitch", hz, clarity: 0.95, at: now() });
          await sleep(25);
        }
        send({ kind: "silence", at: now() });
        if (!at) await sleep(90);
      }
    },
    { notes, at },
  );
}

const melody = (sandbox: Frame) =>
  sandbox.evaluate("steps.map((s) => s.pitches.at(-1))") as Promise<number[]>;

test("by default it listens: right notes move on, a wrong note counts, another octave counts as right", async ({
  page,
}) => {
  const { frame, sandbox } = await open(page);
  await expect(frame.locator("#input")).toHaveValue("mic");
  await fakeMic(sandbox);
  const notes = await melody(sandbox);
  await frame.locator("#go button").press("Enter");
  await expect(frame.locator("#last")).toHaveText("Listening. Headphones help.");
  await expect(frame.locator("#phase")).toHaveText("Play E4");

  // E4 (a little sharp), then a wrong note, then F4 an octave up.
  await sing(page, [[notes[0]! + 0.2, 0.25]]);
  await expect(frame.locator("#step")).toHaveText("2 / 15");
  await sing(page, [[notes[1]! + 2, 0.25]]);
  await expect(frame.locator("#wrong")).toHaveText("1");
  await expect(frame.locator("#step")).toHaveText("2 / 15");
  await sing(page, [[notes[1]! + 12, 0.25]]);
  await expect(frame.locator("#step")).toHaveText("3 / 15");

  // The rest, clean.
  await sing(
    page,
    notes.slice(2).map((m): [number, number] => [m, 0.2]),
  );
  await expect(frame.locator("#verdict")).toHaveText(
    /^14 of 15 right first try \(93%\), 1 wrong note, \d+ s\./,
    { timeout: 10_000 },
  );
  await expect(frame.locator("#go")).toHaveText("Start");
});

test("the other hand the tool plays isn't taken for yours", async ({
  page,
}) => {
  const { frame, sandbox } = await open(page);
  await fakeMic(sandbox);
  const notes = await melody(sandbox);
  await frame.locator("#go button").press("Enter");
  await expect(frame.locator("#phase")).toHaveText("Play E4");
  await sing(page, [[notes[0]!, 0.25]]);
  await expect(frame.locator("#step")).toHaveText("2 / 15");
  // The left hand's C3 + G3 now sounds from the speaker: the microphone hears its G3 and C3.
  await sing(page, [
    [55, 0.2],
    [48, 0.2],
  ]);
  await expect(frame.locator("#wrong")).toHaveText("0");
  await expect(frame.locator("#step")).toHaveText("2 / 15");
  // A wrong note of your own still counts.
  await sing(page, [[notes[1]! + 1, 0.2]]);
  await expect(frame.locator("#wrong")).toHaveText("1");
  await frame.locator("#go button").press("Enter") /* Stop */;
});

test("a refused microphone falls back to the keys on screen", async ({
  page,
}) => {
  const { frame, sandbox } = await open(page);
  await fakeMic(sandbox, "The microphone isn't allowed.");
  const notes = await melody(sandbox);
  await frame.locator("#go button").press("Enter");
  await expect(frame.locator("#last")).toHaveText("The microphone isn't allowed.");
  await expect(frame.locator("#phase")).toHaveText("Play E4");
  const key = (midi: number) =>
    frame.locator(`lab-keyboard [data-midi="${midi}"]`).first();
  await key(notes[0]!).click();
  await expect(frame.locator("#step")).toHaveText("2 / 15");
  await frame.locator("#go button").press("Enter") /* Stop */;
  // In time there are no keys on screen, and nothing to listen to: it says what to do.
  await frame.locator("#mode").selectOption("time");
  await expect(frame.locator("lab-keyboard")).toBeHidden();
  await frame.locator("#go button").press("Enter");
  await expect(frame.locator("#phase")).toHaveText(
    "Nothing to listen to. Set Timing to Waits to play it on screen.",
  );
  await expect(frame.locator("#go")).toHaveText("Start");
});

test("a key tapped on screen counts with the microphone on too", async ({
  page,
}) => {
  const { frame, sandbox } = await open(page);
  await fakeMic(sandbox);
  const notes = await melody(sandbox);
  await frame.locator("#go button").press("Enter");
  await expect(frame.locator("#phase")).toHaveText("Play E4");
  await frame
    .locator(`lab-keyboard .lab-key[data-midi="${notes[0]}"]`)
    .dispatchEvent("pointerdown");
  await expect(frame.locator("#step")).toHaveText("2 / 15");
  await frame.locator("#go button").press("Enter") /* Stop */;
});

test("Stop silences the other hand, and Hear it has its own Stop", async ({
  page,
}) => {
  const { frame, sandbox } = await open(page);
  await fakeMic(sandbox);
  await sandbox.evaluate(
    "window.silenced = 0; { const stop = lab.sound.stopAll.bind(lab.sound); lab.sound.stopAll = () => { silenced += 1; stop(); }; }",
  );
  await frame.locator("#hear").press("Enter");
  await expect(frame.locator("#hear")).toHaveText("Stop");
  await frame.locator("#hear").press("Enter");
  await expect(frame.locator("#hear")).toHaveText("Hear it");
  const after = (await sandbox.evaluate("silenced")) as number;
  expect(after).toBeGreaterThan(0);
  await frame.locator("#go button").press("Enter");
  await expect(frame.locator("#phase")).toHaveText("Play E4");
  await frame.locator("#go button").press("Enter");
  await expect(frame.locator("#go")).toHaveText("Resume");
  expect(await sandbox.evaluate("silenced")).toBeGreaterThan(after);
});

test("in time, by microphone: notes right, wrong and the timing spread", async ({
  page,
}) => {
  const { frame, sandbox } = await open(page);
  await fakeMic(sandbox);
  const notes = await melody(sandbox);
  await frame.locator("#mode").selectOption("time");
  await sandbox.evaluate("lab.clock.bpm = 120");
  await frame.locator("#go button").press("Enter");
  // The beats, worked out from the first click of the count-in (a bar of four at 120), so the notes
  // can be sent ahead of time. Mic times are on the clock's input timeline: read it beside the wall time.
  await expect
    .poll(() => sandbox.evaluate("clicks.length"), { timeout: 8_000 })
    .toBeGreaterThan(0);
  const [first, beats, now, wall] = (await sandbox.evaluate(
    "[clicks[0], steps.map((s) => s.beat), lab.clock.inputTime(), performance.timeOrigin + performance.now()]",
  )) as [number, number[], number, number];
  const times = beats.map((beat) => first + (4 + beat) * 0.5);
  // Each note on its beat give or take 20 ms; the fifth a semitone off.
  const jitter = [10, -20, 15, 0, -10, 20, -15, 5, 10, -5, 0, 15, -20, 10, -10];
  const sent = notes.map((m, i): [number, number] => [
    i === 4 ? m + 1 : m,
    0.2,
  ]);
  await sing(
    page,
    sent,
    times.map((t, i) => wall + (t - now) * 1000 + jitter[i]!),
  );
  await expect(frame.locator("#verdict")).toHaveText(
    /^Score \d+: 14 of 15 notes right, 1 wrong, (on time|\d+ ms off on average.*), (evenly placed|timing spread ±\d+ ms)\./,
    { timeout: 15_000 },
  );
});
