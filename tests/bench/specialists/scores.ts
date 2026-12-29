/**
 * The four whole band scores of ../roundtrip/band.ts, rendered with every part's truth beside the audio
 * (`truth-parts.json`): `npx tsx tests/bench/specialists/scores.ts`. Seconds, no sound.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { BAND_PIECES, renderBand } from "../roundtrip/band";

for (const piece of BAND_PIECES) {
  const { truth, dir } = renderBand(piece);
  writeFileSync(
    join(dir, "truth-parts.json"),
    JSON.stringify({ sounds: truth.sounds, drums: truth.drums }),
  );
  console.log(
    dir,
    truth.sounds
      .map((s) => `${s.role} ${s.instrument} ${s.notes.length}`)
      .join(", "),
  );
}
