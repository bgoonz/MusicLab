// Writes drop-d.gp and extras.gp (Guitar Pro 7) for guitar-pro.test.ts and the e2e test, from alphaTex with
// alphaTab's own Gp7Exporter. Run from the repo root: node apps/web/src/excerpts/fixtures/make-gp7-fixture.mjs
//
// One guitar in drop D (D2 A2 D3 G3 B3 E4), no capo, 90 BPM, E minor:
//   Bar 1 (4/4): 0 on string 6 (low D), 3h5 on string 4, 5p3 on string 4, a power chord (0 on 6,
//     0 on 5, 0 on 4), 7 on string 3 bent a half step, then 5 on string 2 tied into bar 2.
//   Bar 2 (4/4): the tied 5 with vibrato, 7 on string 1 sliding (shift) to 9; a second voice
//     plays 0 on string 6 as a half note under the first two beats.
import { writeFileSync } from "node:fs";
import * as alphaTab from "@coderline/alphatab";

const tex = `\\title "Drop D Riff"
\\tempo 90
\\track "Rhythm Guitar"
\\staff {tabs}
\\tuning (E4 B3 G3 D3 A2 D2)
\\voice
\\ts (4 4) \\ks (eminor)
0.6.8 3.4{h}.8 5.4{h}.8 3.4.8 (0.6 0.5 0.4).4 7.3{b (0 2)}.8 5.2.8 |
-.2{v}.4 7.1{ss}.4 9.1.2
\\voice
r.1 |
0.6.2 r.2`;

const settings = new alphaTab.Settings();
const score = alphaTab.importer.ScoreLoader.loadAlphaTex(tex, settings);
const bytes = new alphaTab.exporter.Gp7Exporter().export(score, settings);
writeFileSync(new URL("./drop-d.gp", import.meta.url), bytes);
console.log("wrote drop-d.gp", bytes.length, "bytes");

// extras.gp: what the import leaves out, for the "Not in the passage" note. One guitar, standard
// tuning. Bar 1 opens a repeat: a grace note into 5 on string 3, 7 let ring, 5 tapped, an
// artificial harmonic at 12 on string 2. Bar 2 closes the repeat (play twice): a whammy-bar dip on
// 5, then 5 and a half rest.
const extras = `\\title "Extras"
\\track "Lead"
\\staff {tabs}
\\ro 3.3{gr}.16 5.3.4 7.3{lr}.4 5.3{tt}.4 12.2{ah}.4 | \\rc 2 5.3{tb (0 -4 0)}.4 5.3.4 r.2`;
const extrasBytes = new alphaTab.exporter.Gp7Exporter().export(
  alphaTab.importer.ScoreLoader.loadAlphaTex(extras, settings),
  settings,
);
writeFileSync(new URL("./extras.gp", import.meta.url), extrasBytes);
console.log("wrote extras.gp", extrasBytes.length, "bytes");
