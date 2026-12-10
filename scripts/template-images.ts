/** Capture the shipped tools as share images. Run the local app and sandbox, then
 * `npx tsx scripts/template-images.ts [template-file ...]` and `npm run card-thumbs`.
 * Set TEMPLATE_ART_ORIGIN if the app is on a spare port, or TEMPLATE_ART_DIR for a proof run.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, expect, type Frame, type Page } from "@playwright/test";
import { songChordDemo } from "./song-chord-demo";
import { PRACTICE_PAGES } from "../apps/web/src/library/seo.ts";

const origin = process.env.TEMPLATE_ART_ORIGIN ?? "http://localhost:5173";
const output =
  process.env.TEMPLATE_ART_DIR ??
  join(import.meta.dirname, "../apps/web/public/social");
const width = 1200;
const height = 630;

// Each crop keeps the controls or feedback that explain the exercise at card size.
const previews: Record<string, [headline: string, crop: string]> = {
  "video-loop-practice": ["Loop a short video passage", ".setup"],
  "song-chord-map": ["Follow the changes in your recording", ".song-map"],
  "transcribe-helper": [
    "Mark phrases and play them by ear",
    "#markers, lab-keyboard",
  ],
  "gap-click-ramp": [
    "Keep the beat when the click drops out",
    ".ramp > .lab-center, #pad",
  ],
  "offbeat-click-ladder": ["Hold the beat against an offbeat click", ".stage"],
  "metric-modulation-metronome": [
    "Hear the next tempo before it starts",
    ".stage",
  ],
  "tempo-switch-practice": ["Find your cleanest tempo", ".stage, #summary"],
  "chord-play-along": ["Play along with a chord progression", ".now, #grid"],
  "groove-pads": ["Build a beat on a 16-step grid", ".controls, #pads"],
  "rhythm-reading": ["Read a rhythm, then tap it", ".score-card, #pad"],
  "interval-ear": [
    "Hear two notes and name the interval",
    "#feedback, #choices",
  ],
  "chord-quality-ear": [
    "Hear a chord and name its quality",
    "#feedback, #choices",
  ],
  "roman-numeral-decoder": [
    "Turn Roman numerals into chords",
    ".question, .answers",
  ],
  "scale-ear": ["Tell a scale or mode by ear", "#feedback, #notes, #choices"],
  "vibrato-range-coach": [
    "Hear a note, hold it, see your vibrato",
    "#round, .meters",
  ],
  "vocal-warm-ups": ["Warm up in your own range", ".now"],
  "chromatic-tuner": ["Tune any instrument", "#tuner, .controls"],
  "intonation-drone": ["Tune against a steady drone", "#orb, #phase, #play"],
  "intonation-long-tones": [
    "Track tuning across the notes you hold",
    ".top, #map",
  ],
  "note-reader": [
    "Find the written note on the keys",
    ".staff-card, lab-keyboard",
  ],
  "keyboard-note-finder": [
    "Find a named note on the keyboard",
    ".target, lab-keyboard",
  ],
  "fretboard-finder": [
    "Name the marked note on the fretboard",
    "#neck, #names",
  ],
  "tab-riff-trainer": ["Read a riff in guitar tab", "#tab, #neck"],
  "trade-fours": ["Hear a rhythm and play your answer", "#turn, #pad"],
  "chord-voicing-lab": ["Try different fingerings for a chord", ".detail"],
  "practice-timer": ["Time a practice goal and count reps", ".clock, .reps"],
  "polyrhythm-trainer": [
    "Play two rhythms over the same pulse",
    ".rows, #pads",
  ],
  "functional-ear": [
    "Hear where a note fits in the key",
    "#key-name, #choices",
  ],
  "chord-change-minute": [
    "Switch between two chord shapes",
    ".shapes, .status",
  ],
  "improv-jam-tracks": [
    "Improvise as the backing changes key",
    ".now, #view, #order-row",
  ],
  "sight-reading-placement": [
    "Test your sight-reading level",
    ".head, #score, #phase",
  ],
  "sight-reading-listen": [
    "Play it as written: every note checked",
    ".top, #score, .result-row",
  ],
  "spaced-repetition-quiz": [
    "Review the music theory cards due today",
    "#boxes, .card",
  ],
  "key-signature-writer": [
    "Put sharps or flats on the staff",
    "#prompt, #entry, #feedback",
  ],
  "wait-mode-play-along": [
    "Play the next note when you’re ready",
    ".head, #rh, #lh, #phase",
  ],
  "sing-back": [
    "Sing back an interval and check each note",
    "#notes, #staff, #verdict",
  ],
  looper: [
    "Stack layers on a looping phrase",
    "section[aria-labelledby=layers-heading]",
  ],
  "accidental-helper": [
    "Choose the accidental a note needs",
    ".question, #answers, .staff-card",
  ],
  "echo-phrase": ["Listen, then echo the phrase", "#phase, #keys"],
  "practice-randomizer": ["Roll a progression and play it", ".shot"],
  "score-player": ["Play your own score, bar by bar", "lab-sheet"],
  "pop-schema-ear": ["Name the chord progression by ear", "#bars, #choices"],
  "interval-reader": [
    "Name the interval on the staff",
    ".staff-card, .answers",
  ],
  "chord-reader": ["Name the chord on the staff", ".staff-card, .answers"],
  "scale-reader": ["Name the scale on the staff", ".staff-card, .answers"],
  "key-signature-reader": [
    "Name the key from its signature",
    ".staff-card, .answers",
  ],
  "keyboard-shapes": [
    "Name the shape on the keys",
    "#kind, #keys-host, #roots, #qualities",
  ],
  "fretboard-shapes": [
    "Name the shape on the neck",
    "#kind, #neck-host, #roots, #qualities",
  ],
  "note-ear": [
    "Hear a note and name it",
    ".ear > .top, .ask, #choices, .ear > .actions",
  ],
  "staff-paper": ["Print blank staff paper", ".paper"],
  "staff-writer": ["Write it on the staff", "#modes, #prompt, #work"],
  "theory-calculator": ["Name any set of notes", "#typed, #headline, #facts"],
};

// Original, synthesized audio for these demos. The browser never opens a real microphone or recording.
function demoWave(kind: "phrase" | "vibrato", transpose = 0) {
  const rate = 48_000;
  const samples = rate * 8;
  const wav = Buffer.alloc(44 + samples * 2);
  wav.write("RIFF", 0);
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(rate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(samples * 2, 40);
  const pitches = [220, 330, 261.63, 392, 349.23, 329.63, 261.63, 220].map(
    (pitch) => pitch * 2 ** (transpose / 12),
  );
  for (let i = 0; i < samples; i++) {
    const t = i / rate;
    const beat = t % 0.25;
    const phase =
      kind === "vibrato"
        ? 2 * Math.PI * 440 * t +
          (t < 3.7 ? 1.65 * Math.sin(2 * Math.PI * 5.5 * t) : 0)
        : 2 * Math.PI * pitches[Math.floor(t / 0.5) % pitches.length]! * t;
    const gain =
      kind === "vibrato"
        ? 0.45
        : Math.min(1, beat * 170) *
          Math.exp(-beat * (5 + (Math.floor(t / 0.25) % 3))) *
          0.6;
    wav.writeInt16LE(
      Math.round(
        32767 * gain * (Math.sin(phase) * 0.85 + Math.sin(2 * phase) * 0.15),
      ),
      44 + i * 2,
    );
  }
  return wav;
}

const phrase = demoWave("phrase");
async function loadRecording(page: Page, frame: Frame, filename: string) {
  await frame.locator("#open").press("Enter");
  await page
    .getByTestId("media-panel-file")
    .setInputFiles({ name: filename, mimeType: "audio/wav", buffer: phrase });
  await expect(frame.locator("#file")).toContainText(filename);
}

const click = (selector: string) => async (_: Page, frame: Frame) =>
  frame.locator(selector).press("Enter");
const startBacking = (chord: string) => async (_: Page, frame: Frame) => {
  await frame.locator("lab-play-button button").press("Enter");
  await expect(frame.locator(chord)).toHaveText(/^[A-G]/, { timeout: 9000 });
};
const prepare: Partial<
  Record<string, (page: Page, frame: Frame) => Promise<void>>
> = {
  "offbeat-click-ladder": async (_, frame) => {
    await frame.locator("lab-play-button button").press("Enter");
    await expect(frame.locator("#phase")).toHaveText("Click on &", {
      timeout: 9_000,
    });
  },
  "tempo-switch-practice": async (_, frame) => {
    await frame.locator("#bars").fill("1");
    await frame.locator("#bars").press("Tab");
    await frame.locator("#next").press("Enter");
    await expect(frame.locator("#clean")).toBeVisible({ timeout: 9_000 });
    await frame.locator("#clean").press("Enter");
  },
  "video-loop-practice": async (_, frame) => {
    await frame.locator("#advanced summary").click();
    await frame.locator("#start").fill("4");
    await frame.locator("#end").fill("11");
  },
  "song-chord-map": async (page, frame) => {
    await frame.locator("#open").press("Enter");
    await page
      .getByTestId("media-panel-file")
      .setInputFiles({
        name: "Chorus.wav",
        mimeType: "audio/wav",
        buffer: songChordDemo(),
      });
    await expect(frame.locator("#find")).toBeEnabled();
    await frame.locator("#find").press("Enter");
    await expect(frame.locator("#find")).toBeEnabled({ timeout: 120_000 });
    await expect(frame.locator("#status")).toContainText("Play to follow");
    await frame.locator("#changes button").first().click();
  },
  "transcribe-helper": async (page, frame) => {
    await loadRecording(page, frame, "Melody sketch.wav");
    await frame.evaluate(
      'lab.media.set({ markers: [{ time: 0.5, name: "Opening phrase" }, { time: 3.2, name: "Answer" }] })',
    );
    await expect(frame.locator("#markers li")).toHaveCount(2);
  },
  "gap-click-ramp": async (_, frame) => {
    await frame.evaluate("lab.clock.bpm = 180");
    await frame.locator("lab-play-button button").press("Enter");
    await expect(frame.locator("#state")).toHaveText(
      "Silent: keep the pulse going",
      { timeout: 8000 },
    );
  },
  "chord-play-along": startBacking("#current"),
  "improv-jam-tracks": startBacking("#chord"),
  "interval-ear": click("#start"),
  "note-ear": async (_, frame) => {
    await frame.locator("#noteSet").selectOption("key");
    await frame.locator("#start").press("Enter");
    await expect(frame.locator("#choices button").first()).toBeVisible();
  },
  "staff-writer": async (_, frame) => {
    await frame.locator('#modes [data-mode="chord"]').press("Enter");
    await frame.locator("#show").press("Enter");
    await expect(frame.locator("#answer-card")).toBeVisible();
  },
  "theory-calculator": async (_, frame) => {
    await frame.locator("#typed").fill("Ab C Eb F#");
    await expect(frame.locator("#headline")).not.toBeEmpty();
  },
  "staff-paper": async (_, frame) => {
    await frame.locator("#paper").selectOption("grand");
    await frame.locator("#title").fill("Theory homework, week 3");
  },
  "chord-quality-ear": click("#start"),
  "scale-ear": click("#start"),
  "functional-ear": click("#start"),
  "spaced-repetition-quiz": click("#start"),
  "intonation-drone": click("#play button"),
  "trade-fours": async (_, frame) => {
    await frame.locator("#bars").selectOption("1");
    await frame.locator("#play button").press("Enter");
    await expect(frame.locator("#turn")).toHaveAttribute("data-phase", "you", {
      timeout: 9000,
    });
  },
  "tab-riff-trainer": async (_, frame) => {
    await frame.locator("#start").press("Enter");
    await expect(frame.locator("#status")).toHaveText(/^Loop 1 at/, {
      timeout: 8000,
    });
  },
  "practice-timer": async (_, frame) => {
    await frame.locator("#goal").fill("Bars 12–16, steady at 80 BPM");
    await frame.locator("#plus").press("Enter");
    await frame.locator("#plus").press("Enter");
  },
  "echo-phrase": async (_, frame) => {
    await frame.locator("#start").press("Enter");
    await expect(frame.locator("#phase")).toHaveText(
      "Your turn: tap the rhythm",
      { timeout: 9000 },
    );
  },
  "score-player": async (_, frame) => {
    await frame
      .locator('lab-sheet input[type="file"]')
      .setInputFiles(
        join(
          import.meta.dirname,
          "../apps/web/src/excerpts/fixtures/melody.mxl",
        ),
      );
    await expect(frame.locator("lab-sheet svg").first()).toBeVisible({
      timeout: 20_000,
    });
  },
  "pop-schema-ear": async (_, frame) => {
    await frame.locator("#next").press("Enter");
    await expect(frame.locator("#choices button")).toHaveCount(6);
  },
  "practice-randomizer": async (_, frame) => {
    await expect(frame.locator("#status")).toHaveText(/^Roll \d+$/);
    await expect(frame.locator("#chords button")).toHaveCount(4);
  },
  "vibrato-range-coach": async (_, frame) => {
    await frame.locator("#go").press("Enter");
    await expect(frame.locator("#prompt")).toHaveText(/^Now sing/, {
      timeout: 10000,
    });
  },
  "vocal-warm-ups": async (_, frame) => {
    await frame.locator("#voice").selectOption("alto");
    await frame.locator("#start").press("Enter");
    await expect(frame.locator("#phase")).toHaveText("Your turn: sing it.", {
      timeout: 9000,
    });
  },
  "intonation-long-tones": async (_, frame) => {
    await frame.locator("#listen").press("Enter");
    await expect(frame.locator(".lab-tuner-status")).toHaveText("In tune", {
      timeout: 9000,
    });
  },
  "chromatic-tuner": async (_, frame) => {
    await frame.locator("#listen").click();
    await expect(frame.locator(".lab-tuner-note strong")).toHaveText(/^A4$/, {
      timeout: 9000,
    });
    await expect(frame.locator(".lab-tuner-cents")).toHaveText(/¢$/);
  },
  "sing-back": async (_, frame) => {
    await frame.locator("#mode").selectOption("interval");
    await frame.locator("#next").press("Enter");
    await expect(frame.locator("#prompt")).toHaveText(/^Now sing it/);
    // Pass two example readings through the tool's regular score and notation renderer.
    await frame.evaluate(`{
      sung = current.notes.map((note, i) => note + (i === 0 ? -0.08 : 0.34));
      finish();
      document.querySelector('#trace').hidden = true;
    }`);
    await expect(frame.locator("#notes li.good")).toHaveCount(1);
  },
  looper: async (page, frame) => {
    await frame.locator("#input-details summary").press("Enter");
    await frame.locator("#src-file").press("Enter");
    for (const [index, name] of [
      "Guitar phrase.wav",
      "Harmony.wav",
    ].entries()) {
      const picker = page.waitForEvent("filechooser");
      await frame.locator("#pick-file").press("Enter");
      await (
        await picker
      ).setFiles({
        name,
        mimeType: "audio/wav",
        buffer: index === 0 ? phrase : demoWave("phrase", 7),
      });
      await expect(frame.locator("#layers li")).toHaveCount(index + 1);
    }
  },
  "key-signature-writer": click("#show"),
  "accidental-helper": async (_, frame) => {
    const label = await frame.evaluate<string>(
      "CHOICES.find(([value]) => value === current.answer)[1]",
    );
    await frame
      .locator("#answers")
      .getByRole("button", { name: label, exact: true })
      .press("Enter");
    await expect(frame.locator("#staff")).toBeVisible();
  },
  "sight-reading-listen": async (page, frame) => {
    // A real result on the music: Ode to Joy played at its own pace with five slips (so it plays back), the notes posted as
    // the app's microphone readings (as tests/e2e/sight-reading-listen.spec.ts does).
    await frame.evaluate("lab.mic.start = async () => {}");
    await frame.locator("#timing").evaluate((select: HTMLSelectElement) => {
      select.value = "free";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await frame.locator("#start").press("Enter");
    // A string, not a function: tsx's helpers aren't defined in the page.
    await page.evaluate(`(async () => {
      const tool = document.querySelector('iframe[data-testid="tool-iframe"]').contentWindow;
      const phrase = [64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64];
      const notes = [...phrase, 64, 62, 62, ...phrase, 62, 60, 60];
      const at = () => performance.timeOrigin + performance.now();
      const send = (event) => tool.postMessage({ type: "input", event }, "*");
      for (const [i, midi] of notes.entries()) {
        const played = [3, 6, 13, 20, 26].includes(i) ? midi + 2 : midi;
        send({ kind: "onset", level: 0.5, at: at() });
        for (let k = 0; k < 7; k++) {
          send({ kind: "pitch", hz: 440 * 2 ** ((played - 69) / 12), clarity: 0.95, at: at() });
          await new Promise((resolve) => setTimeout(resolve, 25));
        }
        send({ kind: "silence", at: at() });
        await new Promise((resolve) => setTimeout(resolve, 60));
      }
    })()`);
    await expect(frame.locator("#feedback")).toHaveText(/%/, { timeout: 15_000 });
    // It starts playing the passage back after a miss; stop that so the marks show.
    await expect(frame.locator("#hear")).toHaveText("Stop");
    await frame.locator("#hear").press("Enter");
    await expect(frame.locator("#hear")).toHaveText("Hear it");
  },
};

function escapeHtml(text: string) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

async function capture(page: Page, file: string, crop: string) {
  await page.goto(new URL(`/templates/${file}/edit`, origin).href);
  await expect(page.getByTestId("status")).toHaveText("running");
  const iframe = await page.getByTestId("tool-iframe").elementHandle();
  const frame = await iframe?.contentFrame();
  if (!frame) throw new Error(`Sandbox iframe missing for ${file}`);
  await frame.waitForFunction(() => document.body.children.length > 0);
  // Compose the screenshot from the tool iframe, excluding app badges overlaid on its edge.
  await page.addStyleTag({
    content: '[data-testid="listening"] { visibility: hidden }',
  });
  await prepare[file]?.(page, frame);
  await page.evaluate(() => window.scrollTo(0, 0));
  await frame.evaluate(() => document.fonts.ready.then(() => undefined));

  const areas = (
    await Promise.all(
      (await frame.locator(crop).all()).map((part) => part.boundingBox()),
    )
  )
    .filter((box) => box !== null)
    .filter(({ height }) => height > 0);
  if (areas.length === 0)
    throw new Error(`No visible crop for ${file}: ${crop}`);
  const x = Math.floor(Math.min(...areas.map((box) => box.x))) - 10;
  const y = Math.floor(Math.min(...areas.map((box) => box.y))) - 10;
  const right =
    Math.ceil(Math.max(...areas.map((box) => box.x + box.width))) + 10;
  const bottom =
    Math.ceil(Math.max(...areas.map((box) => box.y + box.height))) + 10;
  return page.screenshot({
    clip: { x, y, width: right - x, height: bottom - y },
    animations: "disabled",
  });
}

function artwork(headline: string, image: Buffer) {
  return `<!doctype html><meta charset="utf-8"><style>
    * { box-sizing: border-box; }
    body { margin: 0; background: #f2f0e9; color: #1a1d23; font-family: system-ui, sans-serif; }
    main { width: ${width}px; height: ${height}px; padding: 36px 66px 40px; display: grid; grid-template-rows: 113px 1fr; }
    header { display: flex; align-items: center; justify-content: space-between; gap: 32px; padding-bottom: 15px; }
    h1 { margin: 0; font-size: 47px; line-height: 1.04; font-weight: 720; letter-spacing: -0.05em; max-width: 840px; }
    p { flex: none; display: flex; align-items: center; gap: 9px; margin: 0; font-size: 22px; font-weight: 650; letter-spacing: -0.035em; }
    i { display: block; width: 11px; height: 11px; border-radius: 50%; background: #bd7100; }
    .preview { min-height: 0; background: #1a1d23; border-radius: 21px; display: grid; place-items: center; padding: 22px 26px; }
    img { display: block; width: 100%; height: 100%; min-height: 0; object-fit: contain; }
    </style><main><header><h1>${escapeHtml(headline)}</h1><p><i></i>Practice Lab</p></header>
    <div class="preview"><img alt="" src="data:image/png;base64,${image.toString("base64")}"></div></main>`;
}

const requested = new Set(process.argv.slice(2));
const pages = PRACTICE_PAGES.filter(
  ({ file }) => requested.size === 0 || requested.has(file),
);
if (requested.size && pages.length !== requested.size)
  throw new Error("Pass template filenames without .html.");
mkdirSync(output, { recursive: true });
const temp = mkdtempSync(join(tmpdir(), "practice-lab-template-art-"));
const mic = join(temp, "vibrato.wav");
writeFileSync(mic, demoWave("vibrato"));
const browser = await chromium.launch({
  args: [
    "--mute-audio",
    "--use-fake-ui-for-media-stream",
    "--use-fake-device-for-media-stream",
    `--use-file-for-fake-audio-capture=${mic}`,
    "--autoplay-policy=no-user-gesture-required",
  ],
});
try {
  const context = await browser.newContext({
    viewport: { width: 1480, height: 2000 },
    deviceScaleFactor: 2,
    colorScheme: "dark",
    permissions: ["microphone"],
  });
  await context.route(
    /^https?:\/\/(?!127\.0\.0\.1[:/]|localhost[:/])/,
    (route) => route.abort(),
  );
  const render = await browser.newPage({ viewport: { width, height } });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  const errors: string[] = [];
  for (const { file, slug } of pages) {
    const preview = previews[file];
    if (!preview) throw new Error(`Add a capture for ${file}`);
    try {
      const image = await capture(page, file, preview[1]);
      await render.setContent(artwork(preview[0], image));
      await render
        .locator("img")
        .evaluate((img: HTMLImageElement) => img.decode());
      await render.screenshot({
        path: join(output, `${slug}.jpg`),
        type: "jpeg",
        quality: 86,
      });
      console.log(`${slug}.jpg`);
    } catch (error) {
      console.error(`${file}: ${String(error)}`);
      errors.push(file);
    }
  }
  if (errors.length) throw new Error(`Could not capture: ${errors.join(", ")}`);
} finally {
  await browser.close();
  rmSync(temp, { recursive: true, force: true });
}
