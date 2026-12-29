/**
 * Real bleed with known playing: `quiet.wav` is an overdub nobody played in, saved on a phone (real.mjs says how).
 * Clean recorded playing is mixed into it, so both halves are known and the clean-ups can be scored exactly.
 * Rumble under 80 Hz and everything over 15.5 kHz, which few adults hear, are left out.
 *
 *   node tests/bench/bleed/phone.mjs quiet.wav ["today;with the seam"]
 */
import { biquad, power, stft, istft } from "./dsp.mjs";
import { METHODS } from "./methods.mjs";
import { stereo } from "./real.mjs";
import { scene } from "./scenes.mjs";
import { score } from "./score.mjs";

const hearable = (x) => {
  const s = stft(biquad(biquad(Float64Array.from(x), 48000, "hp", 80), 48000, "hp", 80), 2048, 512);
  for (let m = 0; m < s.frames; m++)
    for (let k = Math.round((15500 * 2048) / 48000); k < s.bins; k++) s.Re[m * s.bins + k] = s.Im[m * s.bins + k] = 0;
  return istft({ ...s, n: x.length });
};

const [path, names = "today;Looper chat, now;with the seam"] = process.argv.slice(2);
const { take: quiet, reference, rate } = stereo(path);
if (rate !== 48_000) throw new Error(`Saved at ${rate} Hz; the bench works at 48000.`);
const echo = hearable(quiet);
const parts = { solo: scene("solo over strumming", "B").play, voice: scene("singing over guitar", "B").play };
for (const [part, over] of [[null, 0], ["solo", 0], ["solo", 10], ["voice", 0], ["voice", -15]]) {
  const raw = Float64Array.from(quiet, (_, i) => (part ? parts[part][i % parts[part].length] : 0));
  const g = part ? Math.sqrt((power(echo) / power(raw)) * 10 ** (over / 10)) : 0;
  const play = part ? hearable(raw.map((v) => v * g)) : raw;
  const s = { take: Float32Array.from(echo, (v, i) => v + play[i]), echo, play, reference, rate, silent: !part, fromSilence: true, seam: 576 };
  console.log(part ? `\n${part}, ${over} dB over the bleed` : "\nnobody playing");
  for (const name of names.split(";")) {
    const r = score(s, METHODS[name](s));
    const f = (v) => (Number.isFinite(v) ? v.toFixed(1) : "–").padStart(5);
    console.log(`  ${name.padEnd(30)} loop out ${f(r.removed)}   harm under the playing ${f(r.clean)}`);
  }
}
