import { expect, test } from "@playwright/test";
import { runTool, toolFile, toolFrame } from "./helpers";

// SDK features that need a real browser and the real sandbox, checked through a tool.

test("seeded random repeats an exercise exactly, inside a tool", async ({ page }) => {
  await runTool(page, toolFile("seeded", `
    <output id="out"></output>
    <script>
      const a = lab.random.seeded("week-49");
      const b = lab.random.seeded("week-49");
      const notes = ["C4", "D4", "E4", "F4", "G4", "A4", "B4"];
      const one = Array.from({ length: 12 }, () => a.pick(notes)).join(" ");
      const two = Array.from({ length: 12 }, () => b.pick(notes)).join(" ");
      document.getElementById("out").textContent = (one === two ? "same" : "different") + " " + /^[a-z2-9]{6}$/.test(lab.random.makeSeed());
    </script>`));
  await expect(toolFrame(page).locator("#out")).toHaveText("same true");
});

test("performance matching judges a passage bar by bar, inside a tool", async ({ page }) => {
  await runTool(page, toolFile("performance", `
    <output id="out"></output>
    <script>
      const expected = [0, 0.5, 1, 1.5].map((time, i) => ({ time, bar: Math.floor(i / 2) }));
      const result = lab.score.performance(expected, [0.01, 0.44, 1.08], { latency: 0 });
      document.getElementById("out").textContent = result.events.map((e) => e.verdict).join(",") + " | " + result.bars.map((b) => b.bar + ":" + b.missed).join(",");
    </script>`));
  await expect(toolFrame(page).locator("#out")).toHaveText("on time,early,late,missed | 0:0,1:1");
});

test("the clock loops a range of bars, ramps the tempo each pass and stops after the last", async ({ page }) => {
  await runTool(page, toolFile("loop-clock", `
    <button id="go">Go</button><output id="out"></output><output id="loops"></output>
    <script>
      const seen = [];
      let loops = 0;
      lab.clock.setMeter(2);
      lab.clock.loop({ from: 3, to: 4, repeats: 3, ramp: { start: 300, target: 340, step: 20 } });
      lab.clock.onBeat(({ bar, beat, bpm }) => seen.push(bar + "." + beat + "@" + Math.round(bpm)), { duringCountIn: true });
      lab.clock.on("loop", () => { loops += 1; document.getElementById("loops").textContent = String(loops); });
      lab.clock.on("stop", () => { document.getElementById("out").textContent = seen.join(" ") + " | " + lab.clock.running; });
      document.getElementById("go").onclick = () => lab.clock.start({ countIn: 1 });
    </script>`));
  await toolFrame(page).locator("#go").click();
  await expect(toolFrame(page).locator("#out")).toHaveText(
    "-1.0@300 -1.1@300 3.0@300 3.1@300 4.0@300 4.1@300 3.0@320 3.1@320 4.0@320 4.1@320 3.0@340 3.1@340 4.0@340 4.1@340 | false",
    { timeout: 15_000 },
  );
  await expect(toolFrame(page).locator("#loops")).toHaveText("2");
});

test("practice speed scales the tempo heard but keeps the written tempo", async ({ page }) => {
  await runTool(page, toolFile("speed-clock", `
    <output id="out"></output>
    <script>
      lab.clock.bpm = 100;
      lab.clock.speed = 0.7;
      const a = [lab.clock.bpm, Math.round(lab.clock.effectiveBpm)];
      lab.clock.bpm = 120;
      const b = [lab.clock.bpm, Math.round(lab.clock.effectiveBpm)];
      lab.clock.speed = 5;
      document.getElementById("out").textContent = [...a, ...b, lab.clock.speed, Math.round(lab.clock.bpm)].join(",");
    </script>`));
  await expect(toolFrame(page).locator("#out")).toHaveText("100,70,120,84,2,120");
});

test("a loop can play on after its last pass, and starting again repeats it", async ({ page }) => {
  await runTool(page, toolFile("loop-continue", `
    <button id="go">Go</button><output id="out"></output>
    <script>
      let seen = [];
      const runs = [];
      lab.clock.setMeter(1);
      lab.clock.bpm = 400;
      lab.clock.loop({ from: 1, to: 1, repeats: 2, then: "continue" });
      lab.clock.onBeat(({ bar }) => {
        seen.push(bar);
        if (bar === 3) lab.clock.stop();
      });
      lab.clock.on("stop", () => {
        runs.push(seen.join(","));
        seen = [];
        if (runs.length === 1) lab.clock.start();
        else document.getElementById("out").textContent = runs.join(" | ");
      });
      document.getElementById("go").onclick = () => lab.clock.start();
    </script>`));
  await toolFrame(page).locator("#go").click();
  await expect(toolFrame(page).locator("#out")).toHaveText("1,1,2,3 | 1,1,2,3", { timeout: 15_000 });
});

test("a part change at the next bar lands on the downbeat while the clock plays", async ({ page }) => {
  await runTool(page, toolFile("parts-bar", `
    <button id="go">Go</button><output id="out"></output>
    <script>
      lab.clock.bpm = 240;
      const downbeats = [];
      let changeAt = null;
      lab.clock.onBeat(({ beat, time, bar }) => {
        if (beat === 0) downbeats.push(time);
        if (bar === 1 && beat === 1 && changeAt === null) changeAt = lab.parts.set("bass", { mute: true }, { at: "bar" });
        if (bar === 3) {
          lab.clock.stop();
          const next = downbeats.find((t) => t >= changeAt - 0.001);
          document.getElementById("out").textContent = [
            Math.abs(next - changeAt) < 0.01,
            lab.parts.gain("bass", changeAt - 0.05),
            lab.parts.gain("bass", changeAt + 0.01),
            lab.parts.get("bass").mute,
          ].join(" ");
        }
      });
      document.getElementById("go").onclick = () => lab.clock.start();
    </script>`));
  await toolFrame(page).locator("#go").click();
  await expect(toolFrame(page).locator("#out")).toHaveText("true 1 0 true", { timeout: 10_000 });
});


test("a pattern plays on the clock: drums on their steps, bass from each bar's chord, only in the bars asked", async ({ page }) => {
  await runTool(page, toolFile("patterns-play", `
    <button id="go">Go</button><output id="out"></output>
    <script>
      lab.clock.bpm = 240;
      const heard = [];
      const drum = lab.sound.drum.bind(lab.sound), note = lab.sound.note.bind(lab.sound);
      lab.sound.drum = (name, time, options) => { heard.push(["drum", lab.clock.position().bar, name, options.velocity]); drum(name, time, options); };
      lab.sound.note = (pitch, duration, time, options) => { heard.push(["note", pitch, Math.round(duration * 1000)]); note(pitch, duration, time, options); };
      const call = lab.patterns.grid({ rim: "X.x.....", kick: "X......." }, { velocity: { kick: 0.5 } });
      lab.patterns.play(call, { when: (bar) => bar % 2 === 0 });
      lab.patterns.play(lab.patterns.bass["root-fifth"], { chord: (bar) => ["C", "Am"][bar % 2] });
      lab.clock.onBeat(({ bar }) => {
        if (bar < 4) return;
        lab.clock.stop();
        const drums = heard.filter((h) => h[0] === "drum");
        document.getElementById("out").textContent = JSON.stringify({
          drums: drums.length,
          bars: [...new Set(drums.map((h) => h[1]))],
          kick: drums.find((h) => h[2] === "kick")[3],
          bass: heard.filter((h) => h[0] === "note").slice(0, 4).map((h) => h[1] + "/" + h[2]),
        });
      });
      document.getElementById("go").onclick = () => lab.clock.start();
    </script>`));
  await toolFrame(page).locator("#go").click();
  // Bars 0 and 2: rim on 1 and the and of 1, kick on 1. Bass quarter notes at 240 BPM are 250 ms; the fifth is above the root.
  await expect(toolFrame(page).locator("#out")).toHaveText(JSON.stringify({ drums: 6, bars: [0, 2], kick: 0.5, bass: ["C2/250", "G2/250", "A2/250", "E3/250"] }), { timeout: 10_000 });
});
