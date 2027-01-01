import { expect, test, type Frame } from "@playwright/test";
import { runTool, toolFile, toolFrame } from "../../helpers";

const valueOf = (id: string) =>
  `document.getElementById(${JSON.stringify(id)}).value`;

test("<lab-staff-input> writes notes by keyboard and by tapping, and says what it wrote", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "staff-input",
      `
    <lab-staff-input id="entry" key="G" meter="4/4"></lab-staff-input>
    <output id="changed">0</output>
    <script>
      let changes = 0;
      document.getElementById("entry").addEventListener("change", () => {
        document.getElementById("changed").textContent = String(++changes);
      });
    </script>`,
    ),
  );
  const frame = toolFrame(page);
  const sandbox = page.frames().find((f) => f.url().includes("/run"))!;
  const staff = frame.locator("lab-staff-input .lab-staff-input-staff");
  await expect(staff.locator("svg")).toBeVisible();

  // Letters land near the middle of the staff, in the key: F is F sharp in G major.
  await staff.focus();
  await page.keyboard.type("gaf");
  await expect.poll(() => sandbox.evaluate(valueOf("entry"))).toBe("G4 A4 F#4");
  await expect(frame.locator("#changed")).toHaveText("3");
  await expect(frame.locator(".lab-announcer")).toHaveText(
    "Added F sharp 4, quarter note",
  );

  // Up a step (in the key), a natural; then pick the note and make it a half note, then dotted.
  await page.keyboard.press("ArrowUp");
  await expect.poll(() => sandbox.evaluate(valueOf("entry"))).toBe("G4 A4 G4");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("=");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("5");
  await expect
    .poll(() => sandbox.evaluate(valueOf("entry")))
    .toBe("G4 A4 F4:2");
  await expect(frame.locator(".lab-announcer")).toHaveText("F 4, half note");
  await page.keyboard.press(".");
  await expect
    .poll(() => sandbox.evaluate(valueOf("entry")))
    .toBe("G4 A4 F4:3");

  // A bar line; quarter notes again, a chord built with Shift (C lands nearest the F before it);
  // a length key now sets the next note's length: an eighth rest. Then back one and delete the chord.
  await page.keyboard.press("|");
  await page.keyboard.press(".");
  await page.keyboard.press("4");
  await page.keyboard.type("c");
  await page.keyboard.press("Shift+E");
  await page.keyboard.press("Shift+G");
  await expect(frame.locator(".lab-announcer")).toHaveText(
    "Added G 4: C 4, E 4, G 4, quarter-note chord",
  );
  await page.keyboard.press("3");
  await page.keyboard.press("0");
  await expect
    .poll(() => sandbox.evaluate(valueOf("entry")))
    .toBe("G4 A4 F4:3 | C4+E4+G4 z:1/2");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Backspace");
  await expect
    .poll(() => sandbox.evaluate(valueOf("entry")))
    .toBe("G4 A4 F4:3 | z:1/2");
  expect(
    await sandbox.evaluate(
      `JSON.stringify(document.getElementById("entry").notes.map((n) => [n.midi.join("+"), n.beats, n.rest]))`,
    ),
  ).toBe(
    JSON.stringify([
      ["67", 1, false],
      ["69", 1, false],
      ["65", 3, false],
      ["", 0.5, true],
    ]),
  );
  // Three notes drawn (the rest is drawn as a rest), and the selection shown.
  await expect(staff.locator(".abcjs-note")).toHaveCount(3);
  await expect(staff.locator(".lab-staff-input-selected")).toHaveCount(1);

  // Tapping on the staff: the top line in treble is F5, sharpened by the key; it goes where it's tapped.
  await sandbox.evaluate(`document.getElementById("entry").value = ""`);
  await expect(staff.locator(".abcjs-note")).toHaveCount(0);
  // The toolbar sets the length of what comes next.
  await frame.locator("lab-staff-input button", { hasText: "Quarter" }).click();
  await expect(
    frame.locator("lab-staff-input button", { hasText: "Quarter" }),
  ).toHaveAttribute("aria-pressed", "true");
  const line = (await sandbox.evaluate(`(() => {
    const ys = [...document.querySelectorAll("lab-staff-input .abcjs-staff > path")].map((l) => l.getBoundingClientRect()).filter((b) => b.height < 4 && b.width > 20).map((b) => b.top + b.height / 2);
    const box = document.querySelector("lab-staff-input .lab-staff-input-staff").getBoundingClientRect();
    return { top: Math.min(...ys), bottom: Math.max(...ys), x: box.left + box.width * 0.6 };
  })()`)) as { top: number; bottom: number; x: number };
  const staffBox = (await sandbox.evaluate(
    `(() => { const b = document.querySelector("lab-staff-input .lab-staff-input-staff").getBoundingClientRect(); return { left: b.left, top: b.top }; })()`,
  )) as { left: number; top: number };
  await staff.click({
    position: { x: line.x - staffBox.left, y: line.top - staffBox.top },
    force: true,
  });
  await expect.poll(() => sandbox.evaluate(valueOf("entry"))).toBe("F#5");
  // The bottom line is E4, added at the end.
  const right = (await staff.boundingBox())!.width - 30;
  await staff.click({
    position: { x: right, y: line.bottom - staffBox.top },
    force: true,
  });
  await expect.poll(() => sandbox.evaluate(valueOf("entry"))).toBe("F#5 E4");
  // The middle line, between the two, is B4 and goes between them.
  const heads = (await sandbox.evaluate(
    `[...document.querySelectorAll("lab-staff-input .abcjs-note")].map((n) => { const b = n.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, top: b.top, bottom: b.bottom }; })`,
  )) as { x: number; y: number; top: number; bottom: number }[];
  const middle = (line.top + line.bottom) / 2;
  await staff.click({
    position: {
      x: (heads[0]!.x + heads[1]!.x) / 2 - staffBox.left,
      y: middle - staffBox.top,
    },
    force: true,
  });
  await expect.poll(() => sandbox.evaluate(valueOf("entry"))).toBe("F#5 B4 E4");
  // Tapping a note selects it without changing it.
  const first = (await sandbox.evaluate(
    `(() => { const b = document.querySelector("lab-staff-input .abcjs-note").getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.bottom - 4 }; })()`,
  )) as { x: number; y: number };
  await staff.click({
    position: { x: first.x - staffBox.left, y: first.y - staffBox.top },
    force: true,
  });
  await expect(frame.locator(".lab-announcer")).toHaveText(
    "F sharp 5, quarter note",
  );
  expect(await sandbox.evaluate(valueOf("entry"))).toBe("F#5 B4 E4");
});

test("<lab-staff-input key-signature> writes a key signature and says which key it is", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "key-signature-input",
      `<lab-staff-input id="entry" key-signature clef="treble"></lab-staff-input>`,
    ),
  );
  const frame = toolFrame(page);
  const sandbox = page.frames().find((f) => f.url().includes("/run"))!;
  const staff = frame.locator("lab-staff-input .lab-staff-input-staff");
  const signature = () =>
    sandbox.evaluate(
      `JSON.stringify((({ key, minor, inOrder }) => [key, minor, inOrder])(document.getElementById("entry").signature))`,
    );
  await expect(staff.locator("svg")).toBeVisible();
  // Only the sharp, flat and delete buttons.
  await expect(
    frame.locator("lab-staff-input button", { hasText: "Quarter" }),
  ).toBeHidden();
  await expect(
    frame.locator("lab-staff-input button", { hasText: "Sharps" }),
  ).toBeVisible();

  // Sharps by keyboard, in order: A major. Each one is drawn.
  await staff.focus();
  await page.keyboard.type("fcg");
  await expect.poll(() => sandbox.evaluate(valueOf("entry"))).toBe("F# C# G#");
  await expect(frame.locator(".lab-announcer")).toHaveText(
    "Added G sharp: F sharp, C sharp, G sharp",
  );
  await expect(
    staff.locator(".abcjs-key-signature path, .abcjs-key-signature use"),
  ).toHaveCount(3);
  expect(await signature()).toBe(JSON.stringify(["A", "F#m", true]));

  // Out of order is no key; Backspace takes the last one off.
  await page.keyboard.type("a");
  await page.keyboard.press("Backspace");
  await page.keyboard.press("Backspace");
  await page.keyboard.type("d");
  expect(await signature()).toBe(JSON.stringify([null, null, false]));

  // Flats by tapping: the middle line in treble is B.
  await sandbox.evaluate(`document.getElementById("entry").value = ""`);
  await frame.locator("lab-staff-input button", { hasText: "Flats" }).click();
  const box = (await sandbox.evaluate(`(() => {
    const ys = [...document.querySelectorAll("lab-staff-input .abcjs-staff > path")].map((l) => l.getBoundingClientRect()).filter((b) => b.height < 4 && b.width > 20).map((b) => b.top + b.height / 2);
    const s = document.querySelector("lab-staff-input .lab-staff-input-staff").getBoundingClientRect();
    return { y: (Math.min(...ys) + Math.max(...ys)) / 2 - s.top, x: s.width * 0.6 };
  })()`)) as { x: number; y: number };
  await staff.click({ position: box, force: true });
  await expect.poll(() => sandbox.evaluate(valueOf("entry"))).toBe("Bb");
  expect(await signature()).toBe(JSON.stringify(["F", "Dm", true]));
  await expect(staff).toHaveAttribute("aria-label", "Key signature: B flat");
});

test("<lab-tab> draws tab on its own, on the strings it's given", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "tab",
      `<lab-tab id="tab" notes="3@6 G3@4 | C3@5+E3+G3+C4+E4:2 z"></lab-tab>
    <lab-tab id="bass" tab="bass" notes="E1 G2"></lab-tab>`,
    ),
  );
  const frame = toolFrame(page);
  const sandbox = page.frames().find((f) => f.url().includes("/run"))!;
  const tab = frame.locator("#tab");
  await expect(tab.locator("svg")).toBeVisible();
  // Six strings, a bar line, and the frets as numbers.
  await expect(tab.locator(".lab-tab-strings line")).toHaveCount(8);
  await expect(tab.locator(".lab-tab-bar")).toHaveCount(1);
  await expect(tab.locator(".lab-tab-note text")).toHaveText([
    "3",
    "5",
    "0",
    "1",
    "0",
    "2",
    "3",
  ]);
  await expect(tab.locator("svg")).toHaveAttribute(
    "aria-label",
    /^Tab, 6 strings: string 6 fret 3; string 4 fret 5; bar line; string 1 open, string 2 fret 1/,
  );
  expect(
    await sandbox.evaluate(
      `JSON.stringify(document.getElementById("tab").notes.map((n) => [n.midi.join("+"), n.beats, n.rest]))`,
    ),
  ).toBe(
    JSON.stringify([
      ["43", 1, false],
      ["55", 1, false],
      ["64+60+55+52+48", 2, false],
      ["", 1, true],
    ]),
  );
  // A note can be marked, and the bass has four strings.
  await sandbox.evaluate(`document.getElementById("tab").highlight(1)`);
  await expect(tab.locator(".lab-tab-active")).toHaveCount(1);
  await expect(frame.locator("#bass .lab-tab-strings line")).toHaveCount(6);
  await expect(frame.locator("#bass .lab-tab-note text")).toHaveText([
    "0",
    "0",
  ]);
});

test("<lab-tab> draws bends, hammer-ons, pull-offs and slides, and says them", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "tab-techniques",
      `<lab-tab id="tab" notes="5@3h 7@3p 5@3 | 7@2b 7@2b1 | 5@3s 9@3 7@1h"></lab-tab>`,
    ),
  );
  const frame = toolFrame(page);
  const tab = frame.locator("#tab");
  await expect(tab.locator("svg")).toBeVisible();
  await expect(tab.locator(".lab-tab-note text")).toHaveText([
    "5",
    "7",
    "5",
    "7",
    "7",
    "5",
    "9",
    "7",
  ]);
  await expect(tab.locator(".lab-tab-hammer")).toHaveCount(1); // the last has no note to land on
  await expect(tab.locator(".lab-tab-hammer text")).toHaveText("H");
  await expect(tab.locator(".lab-tab-pull text")).toHaveText("P");
  await expect(tab.locator(".lab-tab-bend text")).toHaveText(["full", "½"]);
  await expect(tab.locator(".lab-tab-slide line")).toHaveCount(1);
  await expect(tab.locator("svg")).toHaveAttribute(
    "aria-label",
    "Tab, 6 strings: string 3 fret 5, hammer-on to fret 7; string 3 fret 7, pull-off to fret 5; string 3 fret 5; bar line; " +
      "string 2 fret 7, bent up a whole step; string 2 fret 7, bent up a half step; bar line; " +
      "string 3 fret 5, slide up to fret 9; string 3 fret 9; string 1 fret 7, hammer-on",
  );
  // Everything stays inside the drawing, the bend labels included.
  const inside = await tab.evaluate((el) => {
    const svg = el.querySelector("svg")!.getBoundingClientRect();
    return [
      ...el.querySelectorAll(".lab-tab-bend text, .lab-tab-hammer text"),
    ].every((t) => t.getBoundingClientRect().top >= svg.top - 0.5);
  });
  expect(inside).toBe(true);
  await tab.screenshot({
    path: test.info().outputPath("lab-tab-techniques.png"),
  });
});

test("<lab-tab> wraps bars into lines, takes bars-per-line, and reports taps", async ({
  page,
}) => {
  const bar = "0@6:1/2 3@6:1/2 5@6:1/2 3@6:1/2 0@5:1/2 2@5:1/2 3@5:1/2 2@5:1/2";
  const sixteen = Array.from({ length: 16 }, () => bar).join(" | ");
  await runTool(
    page,
    toolFile(
      "tab-lines",
      `<div style="width: 360px"><lab-tab id="auto" notes="${sixteen}"></lab-tab></div>
    <lab-tab id="fixed" bars-per-line="2" notes="${bar} | ${bar} | ${bar} | 7@2v x@4 12@3n 3@6m"></lab-tab>
    <output id="picked"></output>
    <script>
      document.getElementById("fixed").addEventListener("pick", (e) => {
        document.getElementById("picked").textContent = JSON.stringify(e.detail);
      });
    </script>`,
    ),
  );
  const frame = toolFrame(page);
  const sandbox = page.frames().find((f) => f.url().includes("/run"))!;
  const auto = frame.locator("#auto");
  await expect(auto.locator("svg")).toBeVisible();
  // Sixteen bars don't fit 360px: several lines, each numbered, nothing wider than the box.
  await expect
    .poll(() => sandbox.evaluate(`document.getElementById("auto").lines`))
    .toBeGreaterThan(3);
  expect(await sandbox.evaluate(`document.getElementById("auto").bars`)).toBe(
    16,
  );
  expect(
    await auto.evaluate(
      (el) =>
        el.querySelector("svg")!.getBoundingClientRect().width <=
        el.getBoundingClientRect().width + 1,
    ),
  ).toBe(true);
  await expect(auto.locator(".lab-tab-number").first()).toHaveText("1");
  expect(
    await sandbox.evaluate(`document.getElementById("auto").notes[9].bar`),
  ).toBe(1);
  // Two bars a line: four bars on two lines; the last bar's vibrato, dead note, harmonic, palm mute.
  const fixed = frame.locator("#fixed");
  expect(await sandbox.evaluate(`document.getElementById("fixed").lines`)).toBe(
    2,
  );
  await expect(fixed.locator(".lab-tab-number")).toHaveText(["1", "3"]);
  await expect(fixed.locator(".lab-tab-note[data-bar='3'] text")).toHaveText([
    "7",
    "x",
    "<12>",
    "3",
  ]);
  await expect(fixed.locator(".lab-tab-vibrato")).toHaveCount(1);
  await expect(fixed.locator(".lab-tab-pm")).toHaveText("P.M.");
  await expect(fixed.locator("svg")).toHaveAttribute(
    "aria-label",
    /4 bars on 2 lines.*string 2 fret 7, vibrato; string 4 dead note; string 3 harmonic at fret 12; string 6 fret 3, palm muted$/,
  );
  // A tap says the nearest note, its bar and string; the loop and cursor draw over the tab.
  const note = fixed.locator(".lab-tab-note[data-index='9'] text").first();
  // The tool writes #picked after the tap: wait for it rather than read it at once. The tab may still be
  // redrawing its lines when the first tap lands (a node replaced under the pointer), so tap again until
  // one counts.
  await expect(async () => {
    await note.click();
    const text = await frame.locator("#picked").textContent();
    expect(text ? JSON.parse(text) : null).toEqual({
      index: 9,
      bar: 1,
      string: 6,
    });
  }).toPass({ timeout: 10_000 });
  await sandbox.evaluate(`document.getElementById("fixed").loop(1, 2)`);
  await expect(fixed.locator(".lab-tab-loop")).toHaveCount(2);
  await sandbox.evaluate(`document.getElementById("fixed").cursor(3, 2)`);
  await expect(fixed.locator(".lab-tab-cursor")).toHaveCount(1);
  await sandbox.evaluate(
    `document.getElementById("fixed").loop(null); document.getElementById("fixed").cursor(null)`,
  );
  await expect(fixed.locator(".lab-tab-loop, .lab-tab-cursor")).toHaveCount(0);
  await page.screenshot({
    path: test.info().outputPath("lab-tab-lines.png"),
    fullPage: true,
  });
});

test("<lab-staff-input rhythm> writes rhythms on one line", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "rhythm-input",
      `<lab-staff-input id="entry" rhythm meter="4/4"></lab-staff-input>`,
    ),
  );
  const frame = toolFrame(page);
  const sandbox = page.frames().find((f) => f.url().includes("/run"))!;
  const staff = frame.locator("lab-staff-input .lab-staff-input-staff");
  await expect(staff.locator("svg")).toBeVisible();
  // No pitch buttons in rhythm mode.
  await expect(frame.locator("lab-staff-input [data-action='#']")).toBeHidden();
  await staff.focus();
  await page.keyboard.press("5");
  await page.keyboard.press("Space");
  await page.keyboard.press("3");
  await page.keyboard.press("Space");
  await page.keyboard.press("Space");
  await page.keyboard.press("4");
  await page.keyboard.press("0");
  await expect
    .poll(() =>
      sandbox.evaluate(
        `JSON.stringify(document.getElementById("entry").notes.map((n) => [n.beats, n.rest]))`,
      ),
    )
    .toBe(
      JSON.stringify([
        [2, false],
        [0.5, false],
        [0.5, false],
        [1, true],
      ]),
    );
  await expect(frame.locator(".lab-announcer")).toHaveText(
    "Added quarter rest",
  );
  // Tapping adds a note too.
  await staff.click({ position: { x: 280, y: 40 } });
  await expect
    .poll(() =>
      sandbox.evaluate(`document.getElementById("entry").notes.length`),
    )
    .toBe(5);
});

test("guitar and bass tab under the staff, with tunings and a capo, coloured with the score", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "tab",
      `
    <lab-staff id="guitar" tab="guitar" notes="E3 A3 D4 G4 B4 E5 A5"></lab-staff>
    <lab-staff id="dropd" tab="guitar" tuning="D2 A2 D3 G3 B3 E4" capo="2" notes="E3 F#3"></lab-staff>
    <lab-score id="bass" tab="bass" clef="bass" abc="X:1&#10;M:4/4&#10;L:1/4&#10;K:C clef=bass&#10;E,, A,, D, G, | C4 |"></lab-score>
    <lab-score id="chords" tab="guitar" abc="X:1&#10;M:4/4&#10;L:1/4&#10;K:C&#10;[CEG]2 A2 |"></lab-score>`,
    ),
  );
  const frame = toolFrame(page);
  const sandbox = page.frames().find((f) => f.url().includes("/run"))!;
  const frets = (id: string) =>
    sandbox.evaluate(
      `[...document.querySelectorAll("#${id} .abcjs-tab-number")].map((n) => n.textContent).join(" ")`,
    );
  // Open strings, then A on the top string at the fifth fret.
  await expect.poll(() => frets("guitar")).toBe("0 0 0 0 0 0 5");
  // Drop D with a capo on 2: frets count from the capo, so E is the open low string.
  await expect.poll(() => frets("dropd")).toBe("0 2");
  // Bass, written an octave up: open E, A, D, G, then C on the G string's fifth fret.
  await expect.poll(() => frets("bass")).toBe("0 0 0 0 5");
  await expect(frame.locator("#bass .abcjs-tab-number").first()).toBeVisible();
  // Marks colour the tab number with its note.
  await sandbox.evaluate(
    `document.getElementById("bass").highlight(4, "good")`,
  );
  await expect(
    frame.locator("#bass .abcjs-tab-number.lab-score-good"),
  ).toHaveCount(1);
  // A chord's numbers count as one note.
  await expect.poll(() => frets("chords")).toBe("3 2 0 2");
  await sandbox.evaluate(
    `document.getElementById("chords").highlight(0, "bad")`,
  );
  await expect(
    frame.locator("#chords .abcjs-tab-number.lab-score-bad"),
  ).toHaveCount(3);
});

test("notes sound as written against the key signature, on the staff, the score and the tab", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "spelling",
      `
    <lab-score id="sharps" key="G" notes="F4 F#4 F4 | F4 D4+F#4+A4 D4+F4+A4"></lab-score>
    <lab-score id="flats" key="F" notes="B4 Bb4 | E4 Eb4"></lab-score>
    <lab-staff id="tab" key="G" tab="guitar" notes="F4 F#4"></lab-staff>`,
    ),
  );
  const sandbox = page.frames().find((f) => f.url().includes("/run"))!;
  const pitches = (id: string) =>
    sandbox.evaluate(
      `JSON.stringify(document.getElementById("${id}").notes.map((n) => n.pitches.join("+")))`,
    );
  // In G, F4 is F natural (65) even after an F sharp in the bar, and chords follow suit.
  await expect
    .poll(() => pitches("sharps"))
    .toBe(JSON.stringify(["65", "66", "65", "65", "62+66+69", "62+65+69"]));
  // In F, B4 is B natural (71) and Bb4 needs no sign; E4 stays E.
  await expect
    .poll(() => pitches("flats"))
    .toBe(JSON.stringify(["71", "70", "64", "63"]));
  // Written F4 and F#4 sound an octave down on guitar: the D string's third and fourth frets.
  await expect
    .poll(() =>
      sandbox.evaluate(
        `[...document.querySelectorAll("#tab .abcjs-tab-number")].map((n) => n.textContent).join(" ")`,
      ),
    )
    .toBe("3 4");
});

/** What the falling notes say comes next, from now on. Each shows for half a second or so, and expect looks once a second. */
const watchNext = (sandbox: Frame) =>
  sandbox.evaluate(() => {
    const highway = document.getElementById("hw")!;
    const seen: string[] = [];
    new MutationObserver(() =>
      seen.push(highway.getAttribute("aria-label") ?? ""),
    ).observe(highway, { attributeFilter: ["aria-label"] });
    (window as unknown as { nextSeen: string[] }).nextSeen = seen;
  });
const nextSeen = (sandbox: Frame) =>
  sandbox.evaluate(
    () => (window as unknown as { nextSeen: string[] }).nextSeen,
  );

test("<lab-note-highway> drops notes onto the keys of a keyboard, coloured by results", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "highway",
      `
    <lab-note-highway id="hw" for="keys" lead="2"></lab-note-highway>
    <lab-keyboard id="keys" from="C4" to="B4"></lab-keyboard>`,
    ),
  );
  const frame = toolFrame(page);
  const sandbox = page.frames().find((f) => f.url().includes("/run"))!;
  await expect(frame.locator("lab-keyboard .lab-key").first()).toBeVisible();
  await watchNext(sandbox);
  await sandbox.evaluate(`(() => {
    lab.clock.start();
    const t = lab.clock.inputTime();
    document.getElementById("hw").show([
      { time: t + 1, pitch: "E4", duration: 0.3, id: "a" },
      { time: t + 1.6, pitch: 66, id: "b" },
      { time: t + 6, pitch: "C4", id: "c" },
    ]);
  })()`);
  const notes = frame.locator("lab-note-highway .lab-highway-note");
  // C is still more than two seconds away, so only two are in view.
  await expect(notes).toHaveCount(2);
  // Each note sits over its key, the F sharp over the black key.
  const centres = (selector: string) =>
    sandbox.evaluate((sel) => {
      const box = document.querySelector(sel)!.getBoundingClientRect();
      return box.left + box.width / 2;
    }, selector);
  expect(
    Math.abs(
      (await centres('.lab-highway-note[data-id="a"]')) -
        (await centres('.lab-key[data-midi="64"]')),
    ),
  ).toBeLessThan(2);
  expect(
    Math.abs(
      (await centres('.lab-highway-note[data-id="b"]')) -
        (await centres('.lab-key[data-midi="66"]')),
    ),
  ).toBeLessThan(2);
  await expect(frame.locator('.lab-highway-note[data-id="b"]')).toHaveClass(
    /black/,
  );
  // It falls.
  const top = () =>
    sandbox.evaluate(
      `document.querySelector('.lab-highway-note[data-id="a"]').getBoundingClientRect().top`,
    ) as Promise<number>;
  const before = await top();
  await page.waitForTimeout(300);
  expect(await top()).toBeGreaterThan(before + 10);
  // Results colour it.
  await sandbox.evaluate(
    `document.getElementById("hw").mark({ results: [{ id: "a", rating: "good", pitchOk: true }, { id: "b", rating: "late", pitchOk: false }] })`,
  );
  await expect(frame.locator('.lab-highway-note[data-id="a"]')).toHaveClass(
    /good/,
  );
  await expect(frame.locator('.lab-highway-note[data-id="b"]')).toHaveClass(
    /bad/,
  );
  // Each is announced once the one before has been played and gone.
  await expect
    .poll(async () => (await nextSeen(sandbox)).slice(0, 3), { timeout: 8_000 })
    .toEqual([
      "Falling notes. Next: E4",
      "Falling notes. Next: F#4",
      "Falling notes. Next: C4",
    ]);
  await sandbox.evaluate("lab.clock.stop()");
});

test("<lab-note-highway> drops notes onto the frets of a fretboard, with the fret and a colour per string", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "fret-highway",
      `
    <lab-note-highway id="hw" for="neck" lead="2"></lab-note-highway>
    <lab-fretboard id="neck" frets="5"></lab-fretboard>`,
    ),
  );
  const frame = toolFrame(page);
  const sandbox = page.frames().find((f) => f.url().includes("/run"))!;
  await expect(frame.locator("lab-fretboard .lab-fret").first()).toBeVisible();
  await watchNext(sandbox);
  await sandbox.evaluate(`(() => {
    lab.clock.start();
    const t = lab.clock.inputTime();
    document.getElementById("hw").show([
      { time: t + 1, string: 0, fret: 3, id: "low" },
      { time: t + 1.4, pitch: "E4", id: "high" },
      { time: t + 1.6, pitch: "B5", id: "off" },
    ]);
  })()`);
  const notes = frame.locator("lab-note-highway .lab-highway-note");
  // B5 isn't on a five-fret neck, so it's left out.
  await expect(notes).toHaveCount(2);
  expect(
    await sandbox.evaluate(
      `JSON.stringify(document.getElementById("hw").notes.map((n) => [n.id, n.pitch, n.string, n.fret]))`,
    ),
  ).toBe(
    JSON.stringify([
      ["low", 43, 0, 3],
      ["high", 64, 5, 0],
    ]),
  );
  await expect
    .poll(async () => (await nextSeen(sandbox))[0])
    .toBe("Falling notes. Next: G2, string 6 fret 3");
  // Each falls over its fret, showing the fret, coloured by its string (1 is the highest).
  const low = frame.locator('.lab-highway-note[data-id="low"]');
  await expect(low).toHaveText("3");
  await expect(low).toHaveAttribute("data-string", "6");
  await expect(
    frame.locator('.lab-highway-note[data-id="high"]'),
  ).toHaveAttribute("data-string", "1");
  const centre = (selector: string) =>
    sandbox.evaluate((sel) => {
      const box = document.querySelector(sel)!.getBoundingClientRect();
      return box.left + box.width / 2;
    }, selector);
  expect(
    Math.abs(
      (await centre('.lab-highway-note[data-id="low"]')) -
        (await centre('.lab-fret[data-string="0"][data-fret="3"]')),
    ),
  ).toBeLessThan(2);
  expect(
    Math.abs(
      (await centre('.lab-highway-note[data-id="high"]')) -
        (await centre('.lab-fret[data-string="5"][data-fret="0"]')),
    ),
  ).toBeLessThan(2);
  await sandbox.evaluate("lab.clock.stop()");
});

test("<lab-lanes> shows timed chords and lyrics at a playhead, seeks on a tap and can be edited", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "lanes",
      `
    <lab-lanes id="ln" seconds="8" editable style="width: 560px"></lab-lanes>
    <output id="events"></output>
    <script>
      const ln = document.getElementById("ln");
      const log = (text) => { document.getElementById("events").textContent += text + ";"; };
      ln.addEventListener("seek", (e) => log("seek " + e.detail.time));
      ln.addEventListener("change", (e) => log("change " + e.detail.lanes[0].items.map((i) => i.text + "@" + i.time).join(",")));
      ln.show([
        { name: "Chords", items: [{ time: 0, text: "G" }, { time: 2, text: "C" }, { time: 4, end: 5, text: "D" }] },
        { name: "Lyrics", items: [{ time: 0, text: "Hello there" }, { time: 2.5, text: "world" }] },
      ]);
    </script>`,
    ),
  );
  const frame = toolFrame(page);
  const sandbox = page.frames().find((f) => f.url().includes("/run"))!;
  const items = frame.locator("lab-lanes .lab-lane-item");
  await expect(items).toHaveCount(5);
  await expect(frame.getByRole("group", { name: "Chords" })).toBeVisible();
  // At 2.1 s: C is sounding, and so is the first lyric line.
  await sandbox.evaluate(`document.getElementById("ln").time = 2.1`);
  await expect(frame.locator('lab-lanes [aria-current="true"]')).toHaveText([
    "C",
    "Hello there",
  ]);
  // Tapping D jumps there: D sits on the playhead, a quarter of the way along.
  await frame.getByRole("button", { name: "D, at 0:04" }).click();
  await expect(frame.locator("#events")).toHaveText("seek 4;");
  await expect(frame.locator('lab-lanes [aria-current="true"]')).toHaveText([
    "D",
    "world",
  ]);
  const offset = (await sandbox.evaluate(`(() => {
    const track = document.querySelector(".lab-lane-track").getBoundingClientRect();
    const d = document.querySelector('.lab-lane-item[data-index="2"]').getBoundingClientRect();
    return d.left - (track.left + track.width / 4);
  })()`)) as number;
  expect(Math.abs(offset)).toBeLessThan(2);
  // Editing: place a chord, nudge it back a tenth, then delete it.
  await sandbox.evaluate(
    `document.getElementById("ln").place("Chords", "Em", 6)`,
  );
  await expect(frame.locator("#events")).toContainText(
    "change G@0,C@2,D@4,Em@6;",
  );
  await frame.getByRole("button", { name: "Em, at 0:06" }).focus();
  await page.keyboard.press("ArrowLeft");
  await expect(frame.locator("#events")).toContainText(
    "change G@0,C@2,D@4,Em@5.9;",
  );
  await expect(frame.locator(".lab-announcer")).toHaveText("Em at 0:05.9");
  await page.keyboard.press("Delete");
  await expect(frame.locator("#events")).toContainText("change G@0,C@2,D@4;");
  await expect(items).toHaveCount(5);
});

test("<lab-lanes> lights each word of a timed lyric line as it's sung, quietly", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await runTool(
    page,
    toolFile(
      "karaoke",
      `
    <lab-lanes id="ln" seconds="8" editable style="width: 560px"></lab-lanes>
    <script>
      document.getElementById("ln").show([
        { name: "Chords", items: [{ time: 0, text: "G" }] },
        { name: "Lyrics", items: [
          { time: 0, text: "Intro" },
          { time: 2, text: "Hello there world", words: [{ time: 2, text: "Hello" }, { time: 2.6, text: "there" }, { time: 3.2, text: "world" }] },
        ] },
      ]);
    </script>`,
    ),
  );
  const frame = toolFrame(page);
  const sandbox = page.frames().find((f) => f.url().includes("/run"))!;
  const line = frame.getByRole("button", {
    name: "Hello there world, at 0:02",
  });
  await expect(line.locator(".lab-lane-word")).toHaveText([
    "Hello",
    "there",
    "world",
  ]);
  // Before the line, no word is lit; the plain line and the chord still work as before.
  await sandbox.evaluate(`document.getElementById("ln").time = 1`);
  await expect(frame.locator('lab-lanes [aria-current="true"]')).toHaveText([
    "G",
    "Intro",
  ]);
  await expect(frame.locator(".lab-lane-word-current")).toHaveCount(0);
  const announced = (await frame.locator(".lab-announcer").count())
    ? await frame.locator(".lab-announcer").textContent()
    : "";
  // On "there": "Hello" is sung, "there" is lit.
  await sandbox.evaluate(`document.getElementById("ln").time = 2.7`);
  await expect(line).toHaveAttribute("aria-current", "true");
  await expect(line.locator(".lab-lane-word-current")).toHaveText("there");
  await expect(line.locator(".lab-lane-word-sung")).toHaveText(["Hello"]);
  await sandbox.evaluate(`document.getElementById("ln").time = 3.3`);
  await expect(line.locator(".lab-lane-word-current")).toHaveText("world");
  await expect(line.locator(".lab-lane-word-sung")).toHaveText([
    "Hello",
    "there",
  ]);
  // Words aren't announced, and with reduced motion they change without a transition.
  expect(
    (await frame.locator(".lab-announcer").count())
      ? await frame.locator(".lab-announcer").textContent()
      : "",
  ).toBe(announced);
  expect(
    await line
      .locator(".lab-lane-word")
      .first()
      .evaluate((el) => getComputedStyle(el).transitionDuration),
  ).toBe("0s");
  // Moving the line moves its words; they come back with .lanes, ready to save.
  await line.focus();
  await page.keyboard.press("Shift+ArrowRight");
  expect(
    await sandbox.evaluate(
      `JSON.stringify(document.getElementById("ln").lanes[1].items[1].words.map((w) => w.time))`,
    ),
  ).toBe("[3,3.6,4.2]");
  await sandbox.evaluate(`document.getElementById("ln").time = 3.7`);
  await expect(
    frame.locator(
      '.lab-lane-item[data-lane="1"][aria-current="true"] .lab-lane-word-current',
    ),
  ).toHaveText("there");
});

test("<lab-tab> keeps room under the cursor's line, and the room follows the cursor", async ({
  page,
}) => {
  const bar = "0@6:1/2 3@6:1/2 5@6:1/2 3@6:1/2 0@5:1/2 2@5:1/2 3@5:1/2 2@5:1/2";
  await runTool(
    page,
    toolFile(
      "tab-room",
      `<lab-tab id="t" bars-per-line="1" notes="${bar} | ${bar} | ${bar}"></lab-tab>`,
    ),
  );
  const frame = toolFrame(page);
  const sandbox = page.frames().find((f) => f.url().includes("/run"))!;
  await expect(frame.locator("#t svg")).toBeVisible();
  const height = () =>
    frame
      .locator("#t svg")
      .evaluate((svg) => svg.getBoundingClientRect().height);
  const plain = await height();
  expect(
    await sandbox.evaluate(`document.getElementById("t").roomTop`),
  ).toBeNull();
  // Room under line 1 (the cursor's): the drawing grows by it, and it starts under line 1's strings.
  await sandbox.evaluate(
    `(() => { const t = document.getElementById("t"); t.cursor(0, 6); t.room(100); })()`,
  );
  expect(await height()).toBeGreaterThan(plain + 95);
  const first = (await sandbox.evaluate(
    `document.getElementById("t").roomTop`,
  )) as number;
  expect(first).toBeGreaterThan(0);
  expect(first).toBeLessThan(plain / 3 + 20);
  // The cursor on line 3: the room moves under it.
  await sandbox.evaluate(`document.getElementById("t").cursor(16, 1)`);
  expect(
    await sandbox.evaluate(`document.getElementById("t").roomTop`),
  ).toBeGreaterThan(first + plain / 2);
  await sandbox.evaluate(`document.getElementById("t").room(0)`);
  expect(
    await sandbox.evaluate(`document.getElementById("t").roomTop`),
  ).toBeNull();
  expect(Math.abs((await height()) - plain)).toBeLessThan(2);
});

test("<lab-tab> .notes is the same array until the notes change, and the cursor doesn't scroll a visible note", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "tab-cache",
      `<lab-tab id="t" notes="0@6 3@6 5@6 3@6"></lab-tab><div style="height: 3000px"></div>`,
    ),
  );
  const frame = toolFrame(page);
  const sandbox = page.frames().find((f) => f.url().includes("/run"))!;
  await expect(frame.locator("#t svg")).toBeVisible();
  expect(
    await sandbox.evaluate(
      `(() => { const t = document.getElementById("t"); return t.notes === t.notes && t.notes.length; })()`,
    ),
  ).toBe(4);
  expect(
    await sandbox.evaluate(
      `(() => { const t = document.getElementById("t"); const before = t.notes; t.show("0@6 5@6"); return before !== t.notes && t.notes.length; })()`,
    ),
  ).toBe(2);
  // The note is on screen: moving the cursor leaves the page where it is.
  await page.evaluate(() => window.scrollTo(0, 40));
  const before = await page.evaluate(() => window.scrollY);
  await sandbox.evaluate(`document.getElementById("t").cursor(1, 6)`);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.scrollY)).toBe(before);
});
