/** Every clean-up the bench compares: (scene) => { subtracted, gains, note }. */
import * as fork from "./prototypes/fit.ts";
import { kalmanEcho } from "./prototypes/kalman.mjs";
import { before, now } from "./versions.mjs";

/** The replaced `cleanTake`, taken apart so the echo and the playing can be measured alone. */
function replaced(s, { reference = s.reference, maxSeconds, latest } = {}) {
  const found = before.findDelay(s.take, reference, s.rate, latest ? { latest } : {});
  const delay = found.sure ? found.delay : 0;
  const linear = before.cancelBleed(s.take, reference, s.rate, { delay, ...(maxSeconds ? { maxSeconds } : {}) });
  const rest = found.sure || linear ? before.suppressResidual(linear?.data ?? s.take, reference, s.rate, delay) : null;
  return {
    subtracted: linear ? linear.echo : null,
    gains: rest ? { apply: (x) => Float64Array.from(before.applyGains(x, rest.gains)) } : null,
    note: `${Math.round((found.delay / s.rate) * 1000)}ms${found.sure ? "" : "?"} ${linear ? `fit ${linear.fit.toFixed(2)} ${Math.round(linear.tail * 1000)}ms` : "NO FIT"} ${rest ? "" : "NO RESIDUAL"}`,
  };
}

export const METHODS = {
  nothing: () => ({ subtracted: null, gains: null, note: "" }),
  before: (s) => replaced(s),
  app: (s) => newClean(s),
};

/** The app's steps (`removeLoop`, before it moves the take), or the prototype's (`by`), with the bench's options. */
export function newClean(s, { residual = true, by = now, leftover = {}, tail = false, follow = true, pass = false } = {}) {
  const found = by.findLoop(s.take, s.reference, s.rate);
  if (!found?.sure) return { subtracted: null, gains: null, note: "not found" };
  if (!follow) found.path.fill(found.delay);
  const fromSilence = s.fromSilence ?? !s.before;
  let o = { silentBefore: fromSilence && !s.passes };
  // As its `passesOf`: how often each moment was recorded, less the first time when the loop hadn't arrived yet.
  if (fromSilence) o.passes = Uint8Array.from(s.take, (_, i) => (s.passes?.[i] ?? 1) - (i < found.delay ? 1 : 0));
  if (s.seam) o.seam = s.seam;
  const loop = by.followed(s.take, s.reference, s.rate, found);
  let note = `${Math.round(found.delay / 48)}ms`;
  if (tail) {
    o = fork.chooseFit(s.take, loop, s.rate, o);
    note += ` tail ${o.tail}`;
  }
  if (pass) {
    if (fork.heardAlone(s.before, loop, s.rate, fromSilence ? { silentBefore: true, passes: o.passes } : {})) o.heardBefore = s.before;
    else note += " pass refused";
  }
  const echo = by.fitEcho(s.take, loop, s.rate, o);
  const data = s.take.map((v, i) => v - echo[i]);
  const rest = residual ? now.dsp.suppressResidual(data, echo, s.rate, leftover) : null;
  return { subtracted: echo, gains: rest ? { apply: (x) => Float64Array.from(now.dsp.applyGains(x, rest.gains)) } : null, note };
}

/** The earlier pass subtracted as it is, sample for sample. */
const plainRepeat = (s) => ({ subtracted: s.before, gains: null, note: "" });
const withBefore = (moved, method, noodle = 0) => Object.assign(method, { needs: { earlier: true, moved, noodle } });

const all = { by: fork, tail: true, leftover: { most: 0.01 } };
Object.assign(METHODS, {
  "one delay, not followed": (s) => newClean(s, { follow: false }),
  "tail chosen": (s) => newClean(s, { ...all, leftover: {} }),
  "tail chosen, leftover capped": (s) => newClean(s, all),
  "listening pass": withBefore(0.3, (s) => newClean(s, { ...all, pass: true })),
  "listening pass, played over": withBefore(0.3, (s) => newClean(s, { ...all, pass: true }), 0.5),
  "pass just subtracted": withBefore(0.3, plainRepeat),
  "Kalman": (s) => {
    const found = before.findDelay(s.take, s.reference, s.rate, { latest: 0.6 });
    return { subtracted: kalmanEcho(s.take, s.reference, { delay: found.delay }), gains: null, note: `${Math.round(found.delay / 48)}ms` };
  },
});
