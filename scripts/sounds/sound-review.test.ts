/**
 * The sound review covers what the app can play (every band style, instrument, drone sound and click),
 * and the committed clips match the manifest. A new sound fails here until it is rendered:
 *   npm run sounds:review -- --only <id>
 */
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GAP_SECONDS, type Manifest } from "../../apps/web/src/admin/sound-review/sound-review";
import { STYLES } from "../../packages/sdk/src/music/patterns";
import { SAMPLED_INSTRUMENTS } from "../../packages/sdk/src/sound/sound-catalog";
import { clipSpecs, DRONE_PICKER, DRONE_WAVES } from "../sound-review/clips";

const read = (path: string) =>
  readFileSync(new URL(path, import.meta.url), "utf8");
const manifest = JSON.parse(
  read("../../apps/web/src/admin/sound-review/manifest.json"),
) as Manifest;
const ids = clipSpecs().map((s) => s.id);

describe("sound review clips", () => {
  it("has a clip for every band style and every instrument", () => {
    expect(new Set(ids).size).toBe(ids.length);
    for (const style of Object.keys(STYLES))
      expect(ids).toContain(`style-${style.replace(/[^a-z0-9]+/g, "-")}`);
    for (const { id } of SAMPLED_INSTRUMENTS)
      expect(ids).toContain(`instrument-${id}`);
    for (const synth of ["keys", "synth", "bass"])
      expect(ids).toContain(`instrument-${synth}`);
  });

  // Tuner and Drone's Drone (Intonation Drone until 12 December 2026).
  it("has the sounds the Drone's picker offers", () => {
    const picker = /<select id="wave">([\s\S]*?)<\/select>/.exec(
      read("../../templates/chromatic-tuner.html"),
    )![1]!;
    const offered = [...picker.matchAll(/<option value="([^"]+)"/g)].map(
      (m) => m[1],
    );
    expect(offered).toEqual([...DRONE_WAVES, ...DRONE_PICKER]);
  });

  it("has rendered every one (npm run sounds:review)", () => {
    const rendered = manifest.clips.map((c) => c.id);
    expect(ids.filter((id) => !rendered.includes(id))).toEqual([]);
  });

  it("has no clip with a hole in it (a render that lost notes)", () => {
    const holed = manifest.clips.filter((c) => c.measures.gap >= GAP_SECONDS);
    expect(holed.map((c) => c.id)).toEqual([]);
  });

  it("keeps a file for each rendered clip, and no other", () => {
    const files = readdirSync(
      new URL("../../apps/web/src/admin/sound-review/clips", import.meta.url),
    ).filter((f) => f.endsWith(".mp3"));
    expect(files.sort()).toEqual(manifest.clips.map((c) => c.file).sort());
  });
});
