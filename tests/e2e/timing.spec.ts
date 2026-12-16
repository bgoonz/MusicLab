import { expect, test, type Page } from "@playwright/test";
import { runTool, status, toolFile, toolFrame } from "./helpers";

// Performance matching and microphone latency calibration. Chromium's fake microphone plays A4
// bursts every 0.5 s and can't hear the speakers, so a real measurement can't succeed here: these
// tests check that the flow fails clearly, that a measured value reaches tools, and matching via
// simulated input.

const sandbox = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run"))!;

const probe = `<output id="latency">…</output><script>document.getElementById("latency").textContent = String(Math.round(lab.mic.latency * 1000));</script>`;

// A tool that judges timing by ear: it listens for onsets once started.
const onsetTool = `<button id="go">Start</button><script>
  lab.mic.onOnset(() => {});
  document.getElementById("go").addEventListener("click", () => lab.mic.start());
</script>`;

test("a timing tool offers to calibrate once it starts listening, and fails clearly when it can't hear the clicks", async ({
  page,
}) => {
  test.setTimeout(60_000); // the failed calibration alone takes about 15 seconds
  await runTool(
    page,
    toolFile("onset-probe", onsetTool, { permissions: ["microphone"] }),
  );
  const bar = page.getByTestId("mic-timing");
  // Nothing until the tool opens the mic.
  await expect(bar).toHaveCount(0);
  await toolFrame(page).locator("#go").click();
  await expect(bar).toContainText("Clicks feel late?");
  await page.getByTestId("mic-measure").click();
  await expect(bar).toContainText("Measuring microphone timing");
  // The fake microphone's steady bursts don't line up with the irregular clicks.
  await expect(bar).toContainText(/hard to pick out|didn't hear the clicks/, {
    timeout: 15_000,
  });
  await bar.getByRole("button", { name: "Close" }).click();
  // Not now: gone, and it stays gone on this device.
  await page.getByTestId("mic-later").click();
  await expect(bar).toHaveCount(0);
  await runTool(
    page,
    toolFile("onset-probe-2", onsetTool, { permissions: ["microphone"] }),
  );
  await toolFrame(page).locator("#go").click();
  await expect(page.getByTestId("listening")).toBeVisible();
  await expect(page.getByTestId("mic-timing")).toHaveCount(0);
});

test("a tool that only listens for pitch never shows mic calibration", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "pitch-probe",
      `<button id="go">Start</button><script>
    lab.mic.onPitch(() => {});
    document.getElementById("go").addEventListener("click", () => lab.mic.start());
  </script>`,
      { permissions: ["microphone"] },
    ),
  );
  await toolFrame(page).locator("#go").click();
  await expect(page.getByTestId("listening")).toBeVisible();
  await expect(page.getByTestId("mic-timing")).toHaveCount(0);
});

test("once measured, tools that listen get the device's latency and offer Recalibrate", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() =>
    localStorage.setItem(
      "practice-lab:mic-latency",
      JSON.stringify({
        latencyMs: 42,
        source: "measured",
        at: new Date().toISOString(),
      }),
    ),
  );
  await runTool(
    page,
    toolFile("latency-probe", probe + onsetTool, {
      permissions: ["microphone"],
    }),
  );
  await expect(toolFrame(page).locator("#latency")).toHaveText("42");
  // Nothing about the mic until the tool opens it (it may be taking taps instead).
  await expect(page.getByTestId("mic-timing")).toHaveCount(0);
  await toolFrame(page).locator("#go").click();
  // It judges timing, so once listening: one quiet line with Recalibrate.
  await expect(page.getByTestId("mic-timing")).toContainText(
    "Mic timing: 42 ms on this device",
  );
  await expect(page.getByTestId("mic-recalibrate")).toBeVisible();
  // A tool that doesn't listen isn't told.
  await runTool(page, toolFile("latency-probe-quiet", probe));
  await expect(toolFrame(page).locator("#latency")).toHaveText("0");
});

test("lab.mic.calibrate runs the app's measurement, shows the listening indicator and reports failure", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "calibrate-check",
      `
    <button id="go">Measure</button><output id="out">…</output>
    <script>
      document.getElementById("go").addEventListener("click", async () => {
        try {
          const r = await lab.mic.calibrate();
          document.getElementById("out").textContent = r.ok ? "ok " + r.latencyMs : r.reason + " " + r.heard + "/" + r.clicks;
        } catch (e) { document.getElementById("out").textContent = "error " + e.message; }
      });
    </script>`,
      { permissions: ["microphone"] },
    ),
  );
  const frame = toolFrame(page);
  await frame.locator("#go").click();
  await expect(page.getByTestId("listening")).toContainText(
    "Listening to the microphone",
  );
  await expect(frame.locator("#out")).toHaveText(
    /^(inconsistent|not-heard) \d+\/8$/,
    { timeout: 20_000 },
  );
  await expect(page.getByTestId("listening")).toHaveCount(0);
  // Nothing was saved for the device.
  expect(
    await sandbox(page).evaluate(
      () =>
        (window as unknown as { lab: { mic: { latency: number } } }).lab.mic
          .latency,
    ),
  ).toBe(0);
});

test("lab.mic.calibrate needs the microphone permission", async ({ page }) => {
  await runTool(
    page,
    toolFile(
      "calibrate-denied",
      `
    <output id="out">…</output>
    <script>lab.mic.calibrate().catch((e) => { document.getElementById("out").textContent = e.message; });</script>`,
    ),
  );
  await expect(toolFrame(page).locator("#out")).toHaveText(
    /needs "microphone" in its manifest permissions/,
  );
});

test("lab.score.match scores simulated input in the sandbox, applying the latency offset", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "match-check",
      `
    <output id="out">…</output>
    <script>
      const expected = [{ beat: 0 }, { beat: 1 }, { beat: 2, pitch: "E4" }, { beat: 4 }];
      const played = [10.01, { time: 10.56 }, { time: 11.03, midi: 64 }, 13.5];
      const r = lab.score.match(expected, played, { bpm: 120, start: 10, latencyMs: 10 });
      document.getElementById("out").textContent = JSON.stringify({
        offsets: r.results.map((n) => n.offsetMs), ratings: r.results.map((n) => n.rating),
        extra: r.extra, bars: r.bars.map((b) => [b.bar, b.score]), score: r.score, windows: lab.score.windows,
      });
    </script>`,
    ),
  );
  const out = JSON.parse(
    (await toolFrame(page).locator("#out").textContent())!,
  );
  expect(out).toEqual({
    offsets: [0, 50, 20, null],
    ratings: ["good", "ok", "good", "missed"],
    extra: 1,
    bars: [
      [0, 92],
      [1, 0],
    ],
    score: 56,
    windows: { goodMs: 35, okMs: 75, missMs: 150 },
  });
});

test("a clock range loops bars with a tempo per pass, stops after its repeats, and matching scores each pass", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "range-check",
      `
    <button id="go">Go</button><output id="out">…</output>
    <script>
      const beats = [];
      lab.clock.bpm = 100;
      lab.clock.setRange({ from: 2, bars: 1, repeat: 2, tempo: { passes: [200, 240] } });
      lab.clock.onBeat(({ time, bar, beat, pass, passStart, bpm }) => beats.push({ time, bar, beat, pass, passStart, bpm: Math.round(bpm) }));
      lab.clock.on("stop", () => {
        const expected = beats.map((b) => ({ time: b.time, bar: b.bar, pass: b.pass }));
        const played = beats.map((b, i) => b.time + (b.pass === 0 ? 0.01 : (i % 2 ? 0.06 : -0.02)));
        const r = lab.score.match(expected, played);
        document.getElementById("out").textContent = JSON.stringify({
          bars: beats.map((b) => b.bar), passes: beats.map((b) => b.pass), starts: beats.filter((b) => b.passStart).length,
          bpm: beats.map((b) => b.bpm), increasing: beats.every((b, i) => i === 0 || b.time > beats[i - 1].time),
          after: Math.round(lab.clock.bpm), scores: r.passes.map((p) => [p.pass, p.notes, p.good, p.ok]),
        });
      });
      document.getElementById("go").addEventListener("click", () => lab.clock.start());
    </script>`,
    ),
  );
  const frame = toolFrame(page);
  await frame.locator("#go").click();
  await expect(frame.locator("#out")).not.toHaveText("…", { timeout: 10_000 });
  expect(JSON.parse((await frame.locator("#out").textContent())!)).toEqual({
    bars: [2, 2, 2, 2, 2, 2, 2, 2],
    passes: [0, 0, 0, 0, 1, 1, 1, 1],
    starts: 2,
    bpm: [200, 200, 200, 200, 240, 240, 240, 240],
    increasing: true,
    after: 100, // the tempo play was pressed at comes back
    scores: [
      [0, 4, 4, 0],
      [1, 4, 2, 2],
    ],
  });
});

test("setRange explains a bad range", async ({ page }) => {
  await runTool(
    page,
    toolFile(
      "range-bad",
      `
    <output id="out">…</output>
    <script>try { lab.clock.setRange({ from: 1, repeat: 3 }); } catch (e) { document.getElementById("out").textContent = e.message; }</script>`,
    ),
  );
  await expect(toolFrame(page).locator("#out")).toHaveText(
    "setRange: repeat needs a length (bars or beats)",
  );
});

test("a tempo map changes tempo on its bars, scaled by the practice speed", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "tempo-map-check",
      `
    <button id="go">Go</button><output id="out">…</output>
    <script>
      const beats = [];
      lab.clock.bpm = 100;
      lab.clock.speed = 0.5;
      lab.clock.setTempoMap([{ bar: 1, bpm: 240 }, { bar: 0, bpm: 160 }]);
      lab.clock.onBeat(({ bar, bpm, writtenBpm }) => {
        if (bar >= 2) { lab.clock.stop(); return; }
        beats.push([bar, Math.round(bpm), Math.round(writtenBpm)]);
      });
      lab.clock.on("stop", () => {
        document.getElementById("out").textContent = JSON.stringify({ beats, after: Math.round(lab.clock.bpm), at1: lab.clock.tempoAt(1), speed: lab.clock.speed });
      });
      document.getElementById("go").addEventListener("click", () => lab.clock.start());
    </script>`,
    ),
  );
  const frame = toolFrame(page);
  await frame.locator("#go").click();
  await expect(frame.locator("#out")).not.toHaveText("…", { timeout: 10_000 });
  const out = JSON.parse((await frame.locator("#out").textContent())!);
  expect(out.beats).toEqual([
    [0, 80, 160],
    [0, 80, 160],
    [0, 80, 160],
    [0, 80, 160],
    [1, 120, 240],
    [1, 120, 240],
    [1, 120, 240],
    [1, 120, 240],
  ]);
  expect(out).toMatchObject({ after: 100, at1: 240, speed: 0.5 });
});

test("a tempo map's meter marks give each bar its own beats, and bar callbacks follow them", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "meter-map-check",
      `
    <button id="go">Go</button><output id="out">…</output>
    <script>
      const beats = [], bars = [], downbeats = [];
      let meterEvents = 0;
      lab.clock.bpm = 240;
      lab.clock.setTempoMap([{ bar: 1, meter: [3, 4] }, { bar: 2, meter: [6, 8] }, { bar: 3, meter: [4, 4] }]);
      lab.clock.onBeat(({ time, bar, beat, meter }) => {
        if (bar >= 4) { lab.clock.stop(); return; }
        if (beat === 0) downbeats[bar] = time;
        beats.push([bar, beat, meter.beats + "/" + meter.unit]);
      });
      lab.clock.every("1m", ({ bar }) => { if (bar < 4) bars.push(bar); });
      lab.clock.on("stop", () => {
        const lengths = downbeats.slice(1).map((t, i) => Math.round((t - downbeats[i]) * 100) / 100);
        const m = lab.clock.meterAt(2);
        document.getElementById("out").textContent = JSON.stringify({ beats, bars, lengths, at2: m.beats + "/" + m.unit, meterEvents });
      });
      document.getElementById("go").addEventListener("click", () => { lab.clock.on("meter", () => meterEvents++); lab.clock.start(); });
    </script>`,
    ),
  );
  const frame = toolFrame(page);
  await frame.locator("#go").click();
  await expect(frame.locator("#out")).not.toHaveText("…", { timeout: 10_000 });
  const out = JSON.parse((await frame.locator("#out").textContent())!);
  const bar = (n: number, count: number, meter: string) =>
    Array.from({ length: count }, (_, beat) => [n, beat, meter]);
  expect(out.beats).toEqual([
    ...bar(0, 4, "4/4"),
    ...bar(1, 3, "3/4"),
    ...bar(2, 6, "6/8"),
    ...bar(3, 4, "4/4"),
  ]);
  expect(out.bars).toEqual([0, 1, 2, 3]);
  // At 240 quarter notes a minute: 4/4 lasts 1 s, 3/4 and 6/8 0.75 s.
  expect(out.lengths).toEqual([1, 0.75, 0.75]);
  expect(out.at2).toBe("6/8");
  expect(out.meterEvents).toBeGreaterThanOrEqual(2);
});

test("the band changes style at a chart section and back at the top of the chart", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "band-sections-check",
      `
    <button id="go">Go</button><output id="out">…</output>
    <script>
      const hits = [];
      const drum = lab.sound.drum.bind(lab.sound);
      lab.sound.drum = (name, time, o) => { hits.push([name, time]); drum(name, time, o); };
      lab.clock.bpm = 240;
      let error = "";
      try { lab.band({ chart: "[A] | C |", sections: { B: { style: "bossa" } } }); } catch (e) { error = e.message; }
      const band = lab.band({ chart: "[A] | C | C | [B] G | G7 |", style: "rock", comping: "off", sections: { B: { style: "bossa", comping: "off" } }, feel: "strict" });
      const downbeats = [];
      lab.clock.onBeat(({ time, bar, beat }) => {
        if (beat === 0) downbeats[bar] = time;
        if (bar === 5 && beat === 0) lab.clock.stop();
      });
      lab.clock.on("stop", () => {
        const inBar = (bar) => [...new Set(hits.filter(([, t]) => t >= downbeats[bar] - 0.001 && t < downbeats[bar + 1] - 0.001).map(([name]) => name))].sort();
        document.getElementById("out").textContent = JSON.stringify({
          bars: [0, 1, 2, 3, 4].map(inBar), error, section: band.sectionAt(3), groove: band.styleAt(2).groove, bass: band.styleAt(0).bass,
        });
      });
      document.getElementById("go").addEventListener("click", () => lab.clock.start());
    </script>`,
    ),
  );
  const frame = toolFrame(page);
  await frame.locator("#go").click();
  await expect(frame.locator("#out")).not.toHaveText("…", { timeout: 10_000 });
  const out = JSON.parse((await frame.locator("#out").textContent())!);
  const rock = ["hat", "kick", "snare"];
  const bossa = ["kick", "rim", "shaker"];
  // A crash at the top of the chart and where section B changes the style.
  expect(out.bars).toEqual([
    ["crash", ...rock],
    rock,
    ["crash", ...bossa],
    bossa,
    ["crash", ...rock],
  ]);
  expect(out).toMatchObject({ section: "B", groove: "bossa", bass: "roots" });
  expect(out.error).toBe('band: the chart has no section "B" (it has A)');
});

test("the human band plays a style's bass line, voiced chords and a fill in real time, without errors", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "band-feel-check",
      `
    <button id="go">Go</button><output id="out">…</output>
    <script>
      const errors = [];
      window.addEventListener("error", (e) => errors.push(e.message));
      window.addEventListener("unhandledrejection", (e) => errors.push(String(e.reason)));
      const hits = { drum: [], note: [], notes: [] };
      for (const kind of ["drum", "note", "notes"]) {
        const real = lab.sound[kind].bind(lab.sound);
        lab.sound[kind] = (a, b, c, d) => { hits[kind].push({ a, t: kind === "drum" ? b : c, instrument: (kind === "drum" ? c : d)?.instrument }); return real(a, b, c, d); };
      }
      lab.clock.bpm = 240;
      lab.band({ chords: ["Dm7", "G7"], style: "funk", instrument: "electric-piano" });
      const downbeats = [];
      lab.clock.onBeat(({ time, bar, beat }) => {
        if (beat === 0) downbeats[bar] = time;
        if (bar === 4 && beat === 0) lab.clock.stop();
      });
      lab.clock.on("stop", () => {
        const inBar = (list, bar) => list.filter((h) => h.t >= downbeats[bar] - 0.025 && h.t < downbeats[bar + 1] - 0.025);
        document.getElementById("out").textContent = JSON.stringify({
          errors,
          bass: [0, 1, 2, 3].map((bar) => inBar(hits.note, bar).filter((h) => h.instrument === "electric-bass").length),
          fill: inBar(hits.drum, 3).filter((h) => h.a === "snare" || h.a.startsWith("tom")).length,
          offGrid: hits.drum.some((h) => downbeats.every((d) => Math.abs(((h.t - d) * 16) - Math.round((h.t - d) * 16)) > 0.01)),
        });
      });
      document.getElementById("go").addEventListener("click", () => lab.clock.start());
    </script>`,
    ),
  );
  const frame = toolFrame(page);
  await frame.locator("#go").click();
  await expect(frame.locator("#out")).not.toHaveText("…", { timeout: 10_000 });
  const out = JSON.parse((await frame.locator("#out").textContent())!);
  expect(out.errors).toEqual([]);
  // Funk bass: a line on the drummer's kick, busier than roots on 1 and 3. Under the fill in the
  // fourth bar it leaves the drummer room.
  for (const count of out.bass.slice(0, 3))
    expect(count).toBeGreaterThanOrEqual(4);
  expect(out.bass[3]).toBeGreaterThanOrEqual(2);
  // The fourth bar ends the phrase with a snare fill.
  expect(out.fill).toBeGreaterThanOrEqual(4);
  // The drummer is human: not every hit sits exactly on the sixteenth grid.
  expect(out.offGrid).toBe(true);
});

test("the acoustic kit plays soft and hard hits from their own velocity layers, and the Salamander piano loads", async ({
  page,
}) => {
  const sounds: { url: string; status: number }[] = [];
  page.on("response", (response) => {
    if (response.url().includes("/sounds/ms-basic/"))
      sounds.push({ url: response.url(), status: response.status() });
  });
  await runTool(
    page,
    toolFile(
      "kit-layers-check",
      `
    <button id="go">Go</button><output id="out">…</output>
    <script>
      const errors = [];
      window.addEventListener("error", (e) => errors.push(e.message));
      window.addEventListener("unhandledrejection", (e) => errors.push(String(e.reason)));
      lab.sound.volume = 0;
      document.getElementById("go").addEventListener("click", async () => {
        await lab.sound.load("drums", "piano");
        const loaded = { drums: lab.sound.isLoaded("drums"), piano: lab.sound.isLoaded("piano") };
        const now = lab.clock.now() + 0.05;
        lab.sound.drum("snare", now, { velocity: 0.2 });
        lab.sound.drum("snare", now + 0.1, { velocity: 1 });
        lab.sound.drum("ride", now + 0.2, { velocity: 0.5 });
        lab.sound.notes(["C4", "E4", "G4"], "4n", now + 0.3, { instrument: "piano" });
        setTimeout(() => { document.getElementById("out").textContent = JSON.stringify({ errors, loaded }); }, 600);
      });
    </script>`,
    ),
  );
  const frame = toolFrame(page);
  await frame.locator("#go").click();
  await expect(frame.locator("#out")).not.toHaveText("…", { timeout: 15_000 });
  const out = JSON.parse((await frame.locator("#out").textContent())!);
  expect(out.errors).toEqual([]);
  expect(out.loaded).toEqual({ drums: true, piano: true });
  const fetched = (part: string) =>
    sounds.some((s) => s.url.includes(part) && s.status < 400);
  for (const layer of [
    "snare-v40",
    "snare-v80",
    "snare-v120",
    "ride-v40",
    "kick-v120",
    "piano/60.mp3",
  ])
    expect(fetched(layer), layer).toBe(true);
  expect(sounds.filter((s) => s.status >= 400)).toEqual([]);
});

test("the band's parts mute and come back on downbeats, and solo leaves only the soloed part", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "band-check",
      `
    <button id="go">Go</button><output id="out">…</output>
    <script>
      const hits = { drum: [], bass: [] };
      const drum = lab.sound.drum.bind(lab.sound);
      const note = lab.sound.note.bind(lab.sound);
      lab.sound.drum = (name, time, o) => { hits.drum.push(time); drum(name, time, o); };
      lab.sound.note = (p, d, time, o) => { hits.bass.push(time); note(p, d, time, o); };
      lab.clock.bpm = 240;
      const band = lab.band({ chords: ["C", "G"], groove: "rock", comping: "off", feel: "strict" });
      const downbeats = [];
      lab.clock.onBeat(({ time, bar, beat }) => {
        if (beat === 0) downbeats[bar] = time;
        if (bar === 1 && beat === 1) band.parts.drums.mute();          // lands on bar 2
        if (bar === 2 && beat === 1) { band.parts.drums.unmute(); band.parts.bass.solo(); } // bar 3: bass only
        if (bar === 4 && beat === 0) lab.clock.stop();
      });
      lab.clock.on("stop", () => {
        const count = (times, bar) => times.filter((t) => t >= downbeats[bar] - 0.001 && t < downbeats[bar + 1] - 0.001).length;
        document.getElementById("out").textContent = JSON.stringify([0, 1, 2, 3].map((bar) => [count(hits.drum, bar), count(hits.bass, bar)]));
      });
      document.getElementById("go").addEventListener("click", () => lab.clock.start());
    </script>`,
    ),
  );
  const frame = toolFrame(page);
  await frame.locator("#go").click();
  await expect(frame.locator("#out")).not.toHaveText("…", { timeout: 10_000 });
  const bars = JSON.parse((await frame.locator("#out").textContent())!) as [
    number,
    number,
  ][];
  // Rock: 12 drum hits a bar (plus a crash at the top of each pass through C G); bass on 1 and 3.
  expect(bars).toEqual([
    [13, 2],
    [12, 2],
    [0, 2],
    [0, 2],
  ]);
});

test("effects on a part and the band play through real Tone nodes, before and after the reverb is ready", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "effects-check",
      `
    <button id="go">Go</button><output id="out">…</output>
    <script>
      const errors = [];
      window.addEventListener("error", (e) => errors.push(e.message));
      window.addEventListener("unhandledrejection", (e) => errors.push(String(e.reason)));
      lab.clock.bpm = 240;
      const band = lab.band({ chords: ["C", "G"], groove: "rock", instrument: "keys", bassInstrument: "bass" });
      const lead = lab.parts.create("lead", { instrument: "synth" });
      let beats = 0;
      lab.clock.onBeat(({ time, bar }) => {
        lead.note("E5", "8n", time);
        if (++beats === 6) band.effects({ eq: null, drive: 0, delay: null }); // off again mid-play
        if (bar === 3) lab.clock.stop();
      });
      lab.clock.on("stop", async () => {
        await lead.effectsReady();
        lead.note("G5", "8n");
        band.effects({ reverb: 0 });
        document.getElementById("out").textContent = JSON.stringify({ errors, band: band.effects(), lead: lead.effects() });
      });
      document.getElementById("go").addEventListener("click", () => {
        // Turned on just before playing: notes go out before the reverb's impulse exists.
        band.effects({ reverb: 0.3, eq: { high: -4 }, drive: 0.3, delay: { time: "8n", wet: 0.2 } });
        lead.effects({ reverb: 0.5, delay: 0.3 });
        lab.clock.start();
      });
    </script>`,
    ),
  );
  const frame = toolFrame(page);
  await frame.locator("#go").click();
  await expect(frame.locator("#out")).not.toHaveText("…", { timeout: 10_000 });
  const out = JSON.parse((await frame.locator("#out").textContent())!);
  expect(out.errors).toEqual([]);
  expect(out.band).toEqual({ eq: null, reverb: 0, delay: null, drive: 0 });
  expect(out.lead).toEqual({
    eq: null,
    reverb: 0.5,
    delay: { time: "8n", feedback: 0.3, wet: 0.3 },
    drive: 0,
  });
});

test("<lab-score> knows its notes' timing, follows the clock, takes clicks on measures and shows match results", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "score-check",
      `
    <lab-score id="score" selectable clock start-bar="0" abc="X:1&#10;M:4/4&#10;L:1/4&#10;K:C&#10;C D E2 | [CEG] z G G |"></lab-score>
    <output id="sel">none</output>
    <script>
      const score = document.getElementById("score");
      score.addEventListener("select", (e) => { document.getElementById("sel").textContent = JSON.stringify(e.detail); });
    </script>`,
    ),
  );
  const frame = toolFrame(page);
  const sandbox = page.frames().find((f) => f.url().includes("/run"))!;
  await expect(frame.locator("lab-score svg")).toBeVisible();
  await expect
    .poll(() =>
      sandbox.evaluate("document.getElementById('score').notes.length"),
    )
    .toBe(6);
  expect(
    await sandbox.evaluate(
      "JSON.stringify(document.getElementById('score').notes.map((n) => [n.measure, n.beat, n.beats, n.pitches.length]))",
    ),
  ).toBe(
    JSON.stringify([
      [0, 0, 1, 1],
      [0, 1, 1, 1],
      [0, 2, 2, 1],
      [1, 4, 1, 3],
      [1, 6, 1, 1],
      [1, 7, 1, 1],
    ]),
  );
  expect(
    await sandbox.evaluate(
      "JSON.stringify(document.getElementById('score').expected({ start: 10, bpm: 120 }).map((n) => [n.time, n.bar, n.id]))",
    ),
  ).toBe(
    JSON.stringify([
      [10, 0, 0],
      [10.5, 0, 1],
      [11, 0, 2],
      [12, 1, 3],
      [13, 1, 4],
      [13.5, 1, 5],
    ]),
  );

  // Timing results colour the notes.
  await sandbox.evaluate(`(() => {
    const score = document.getElementById("score");
    const expected = score.expected({ start: 10, bpm: 120 });
    score.mark(lab.score.match(expected, [10.01, 10.56, 12.2, 13, 13.5]));
  })()`);
  await expect(frame.locator(".lab-score-good")).not.toHaveCount(0);
  await expect(frame.locator(".lab-score-ok")).not.toHaveCount(0);
  await expect(frame.locator(".lab-score-bad")).not.toHaveCount(0);

  // Clicking the first measure, then the second, selects both.
  // abcjs can miss a click in the first moments after drawing; a person never clicks that fast.
  await expect(async () => {
    await frame.locator("lab-score .abcjs-note").first().click({ force: true });
    await expect(frame.locator("#sel")).toHaveText('{"from":0,"to":0}', {
      timeout: 500,
    });
  }).toPass({ timeout: 6_000 });
  await frame.locator("lab-score .abcjs-note").last().click({ force: true });
  await expect(frame.locator("#sel")).toHaveText('{"from":0,"to":1}');
  expect(
    await sandbox.evaluate(
      "document.getElementById('score').measureBox(1).width",
    ),
  ).toBeGreaterThan(20);

  // The playhead follows the clock.
  await sandbox.evaluate(
    "document.getElementById('score').clear(); lab.clock.bpm = 60; lab.clock.start()",
  );
  await expect(frame.locator(".lab-score-active").first()).toBeVisible({
    timeout: 4_000,
  });
});

test("<lab-score> can hide the bar being played and lay the music out on one scrolling line", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "score-display",
      `
    <lab-score id="score" clock hide="current" layout="line" style="width: 320px"
      abc="X:1&#10;M:4/4&#10;L:1/4&#10;K:C&#10;C D E F | G A B c |&#10;d c B A | G F E D | C4 |]"></lab-score>`,
    ),
  );
  const frame = toolFrame(page);
  const sandbox = page.frames().find((f) => f.url().includes("/run"))!;
  await expect(frame.locator("lab-score svg")).toBeVisible();
  await expect
    .poll(() => sandbox.evaluate("document.getElementById('score').measures"))
    .toBe(5);
  // Two lines of ABC drawn as one line, wider than the score, so it scrolls.
  await expect(frame.locator("lab-score .abcjs-l1")).toHaveCount(0);
  expect(
    await sandbox.evaluate(
      "(() => { const s = document.getElementById('score'); return s.scrollWidth > s.clientWidth + 100; })()",
    ),
  ).toBe(true);
  await expect(frame.locator("lab-score .lab-score-hidden")).toHaveCount(0);

  // Playing hides the measure being played, and only that one.
  const hiddenMeasures = `[...new Set([...document.querySelectorAll("#score .lab-score-hidden")].map((e) => /abcjs-mm(\\d+)/.exec(e.getAttribute("class"))[1]))].join(",")`;
  await sandbox.evaluate("lab.clock.bpm = 160; lab.clock.start()");
  await expect
    .poll(() => sandbox.evaluate(hiddenMeasures), { timeout: 6_000 })
    .toMatch(/^\d$/);
  // "played" hides everything up to the bar being played.
  await sandbox.evaluate(
    "document.getElementById('score').setAttribute('hide', 'played')",
  );
  await expect
    .poll(() => sandbox.evaluate(hiddenMeasures), { timeout: 6_000 })
    .toMatch(/^0,1,2/);
  // The line has scrolled to follow the playhead.
  expect(
    await sandbox.evaluate("document.getElementById('score').scrollLeft"),
  ).toBeGreaterThan(0);
  // Stopping shows everything again.
  await sandbox.evaluate("lab.clock.stop()");
  await expect(frame.locator("lab-score .lab-score-hidden")).toHaveCount(0);
});

test("the Timing Trainer's Advanced measures the speakers' or headphones' timing, and Cancel leaves the tool playing", async ({
  page,
}) => {
  await page.goto("/templates/gap-click-ramp/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  const drill = frame.locator('[data-switch="gaps"]');
  await drill.press("Enter");
  await expect(drill).toHaveAttribute("aria-pressed", "true");
  const advanced = frame.locator("details#advanced");
  // Not on the main screen until Advanced is opened.
  await expect(frame.locator("lab-timing .lab-timing-status")).toBeHidden();
  await expect(async () => {
    if ((await advanced.getAttribute("open")) === null)
      await advanced.locator("summary").press("Enter");
    await expect(advanced).toHaveAttribute("open", "", { timeout: 1_000 });
  }).toPass();
  await expect(frame.locator("lab-timing .lab-timing-status")).toHaveText(
    /^Timing: /,
  );
  const measure = frame.locator("lab-timing .lab-timing-measure");
  await expect(measure).toBeEnabled();
  await measure.press("Enter");
  const dialog = frame.getByRole("dialog", { name: "Measure timing" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel" }).press("Enter");
  await expect(dialog).toBeHidden();
  // The tool still plays.
  const play = frame.locator("lab-play-button button");
  await expect(play).toBeEnabled();
  await play.press("Enter");
  await expect(play).toHaveAttribute("data-playing", "true");
  await play.press("Enter");
  await expect(play).toHaveAttribute("data-playing", "false");
});
