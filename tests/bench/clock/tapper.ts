/**
 * The latency bench's simulated listener, run inside the tool's frame (tests/e2e/tool-page/mic-and-sound/listening-latency.spec.ts).
 *
 * Nothing delays the audio (the bench has no speakers): the listener is assumed to hear each click
 * at its scheduled audio time plus L, and acts then. The tapper polls the audio clock (the playing
 * context's `currentTime`) on a 1 ms interval, and on a MessageChannel loop from 20 ms before each
 * target, and when the clock reaches a target it dispatches the input a musician would make:
 *
 * - "tool": `pointerdown` on the Timing Trainer's pad (#pad), for every beat the clock plays after the
 *   count-in, clicked or silent (a musician keeps the pulse through the silent bars);
 * - "measure": `pointerdown` on the SDK's own measuring dialog's tap button (.lab-timing-tap), for the
 *   eight clicks that count. The dialog opens only where there is no app; in the app, Check timing runs the
 *   app's automatic sound check, which nobody taps along to (the bench reads its result from `checks`).
 *
 * It records, inside the frame: each tap's target, the audio clock when it went out (the bench's own
 * dispatch jitter), and the time the tool computed for it (lab.clock.inputTime() is wrapped; lab
 * itself is frozen, lab.clock is not); every beat's ui() callback with the audio clock when it ran;
 * every lab.score.drift result the tool computed (its own per-beat offsets); and every measurement
 * result (lab.timing.begin is wrapped to read `done`).
 *
 * CONTEXT_SCRIPT is a Playwright init script: it keeps every audio context that connects to its
 * speakers, so the bench can read the native context's clock and its reported latencies (Tone's
 * rawContext is standardized-audio-context's wrapper, which has no `outputLatency`).
 */

export const CONTEXT_SCRIPT = `(() => {
  const Node = window.AudioNode;
  if (!Node || Node.prototype.__benchContexts) return;
  const connect = Node.prototype.connect;
  const contexts = (window.__benchContexts = []);
  Node.prototype.connect = function (target, ...rest) {
    if (typeof AudioDestinationNode !== "undefined" && target instanceof AudioDestinationNode && !contexts.includes(target.context))
      contexts.push(target.context);
    return connect.call(this, target, ...rest);
  };
  Node.prototype.__benchContexts = true;
})();`;

/** In the tool frame once lab exists; returns false until then. */
export const TAPPER_SCRIPT = `(() => {
  if (window.__latency) return true;
  if (!window.lab || !window.__benchContexts) return false;
  const lab = window.lab;
  const realInputTime = lab.clock.inputTime;
  const playing = () => {
    const live = window.__benchContexts.filter((c) => typeof AudioContext !== "undefined" && c instanceof AudioContext && c.state !== "closed");
    return live[live.length - 1] || null;
  };
  // The audio clock: the playing context's currentTime (what lab.clock.inputTime() starts from).
  const audioNow = () => {
    const c = playing();
    return c ? c.currentTime : realInputTime.call(lab.clock) + lab.timing.offset;
  };
  const state = (window.__latency = {
    mode: null,
    latency: 0,
    jitterMs: 0,
    seed: 0,
    index: 0,
    clickIndex: 0,
    leadIn: 4,
    queue: [],
    current: null,
    taps: [],
    beats: [],
    flashes: [],
    drift: [],
    results: [],
    errors: [],
    audioNow,
  });

  // A steady person's scatter (tests/bench/clock/latency.ts seededJitterMs, the same maths).
  const jitter = (index) => {
    if (!state.jitterMs) return 0;
    let t = (state.seed ^ Math.imul(index + 1, 0x9e3779b9)) >>> 0;
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    const unit = ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    return (unit * 2 - 1) * state.jitterMs;
  };

  const channel = new MessageChannel();
  let spinning = false;
  let timer = 0;
  const dispatch = (job, now) => {
    const target = state.mode === "measure" ? document.querySelector(".lab-timing-tap") : document.getElementById("pad");
    state.current = job;
    try {
      if (!target) job.missing = true;
      else target.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true, composed: true, button: 0, buttons: 1, pointerType: "mouse", isPrimary: true }));
    } catch (error) {
      state.errors.push(String(error));
    } finally {
      state.current = null;
    }
    state.taps.push({ mode: job.mode, heard: job.heard, target: job.target, dispatched: now, computed: job.computed ?? null, missing: !!job.missing });
  };
  const pump = () => {
    clearTimeout(timer);
    const now = audioNow();
    while (state.queue.length && now >= state.queue[0].target) dispatch(state.queue.shift(), now);
    if (!state.queue.length) { spinning = false; return; }
    const wait = (state.queue[0].target - now) * 1000;
    if (wait > 25) { spinning = false; timer = setTimeout(pump, wait - 20); }
    else { spinning = true; channel.port2.postMessage(0); }
  };
  channel.port1.onmessage = () => { if (spinning) pump(); };
  setInterval(() => { if (!spinning) pump(); }, 1);

  /** The listener hears audio time \`heard\` (a click or a beat) L late, and taps then. */
  const listen = (heard, mode) => {
    const target = heard + state.latency + jitter(state.index++) / 1000;
    state.queue.push({ mode, heard, target });
    state.queue.sort((a, b) => a.target - b.target);
    pump();
  };

  // What the tool computed for each tap (Timing Trainer: tap() reads lab.clock.inputTime()).
  lab.clock.inputTime = function () {
    const value = realInputTime.apply(this, arguments);
    if (state.current) state.current.computed = value;
    return value;
  };
  // The tool's own per-beat offsets.
  const realDrift = lab.score.drift;
  lab.score.drift = function () {
    const result = realDrift.apply(this, arguments);
    try { state.drift.push(JSON.parse(JSON.stringify(result))); } catch {}
    return result;
  };
  // Every measurement's result: the app's automatic sound check, which <lab-timing>'s button and
  // lab.timing.measure() ask for (state.checks), and the SDK's own tap dialog where there is no app.
  const realMeasure = lab.timing.measure;
  state.checks = [];
  lab.timing.measure = async function () {
    try {
      const result = await realMeasure.apply(this, arguments);
      state.checks.push(result === null ? { ok: false, reason: "null" } : result);
      return result;
    } catch (error) {
      state.checks.push({ ok: false, reason: String(error) });
      throw error;
    }
  };
  const realBegin = lab.timing.begin;
  lab.timing.begin = async function () {
    const measurement = await realBegin.apply(this, arguments);
    state.leadIn = measurement.leadIn;
    measurement.done.then((result) => state.results.push(result), (error) => state.results.push({ ok: false, reason: String(error) }));
    return measurement;
  };
  // The dialog's clicks: tap on the ones that count.
  const realClick = lab.sound.click;
  lab.sound.click = function (time) {
    if (state.mode === "measure" && typeof time === "number") {
      const index = state.clickIndex++;
      if (index >= state.leadIn) listen(time, "measure");
    }
    return realClick.apply(this, arguments);
  };
  // Every beat: a light scheduled the way a tool schedules one, and (in "tool" mode) a tap.
  lab.clock.onBeat((e) => {
    if (!state.mode) return;
    state.beats.push({ t: e.time, bar: e.bar, beat: e.beat, countingIn: !!e.countingIn });
    e.ui(() => state.flashes.push({ beatTime: e.time, firedAt: audioNow(), countingIn: !!e.countingIn }));
    if (state.mode === "tool" && !e.countingIn) listen(e.time, "tool");
  }, { duringCountIn: true });

  /** Start a phase: who taps, how late they hear, and their scatter. */
  state.begin = (mode, latency, jitterMs, seed) => {
    state.mode = mode;
    state.latency = latency;
    state.jitterMs = jitterMs;
    state.seed = seed;
    state.index = 0;
    state.clickIndex = 0;
    state.queue = [];
    state.taps = [];
    state.beats = [];
    state.flashes = [];
    state.drift = [];
    state.results = [];
    state.errors = [];
    return true;
  };
  state.end = () => {
    state.mode = null;
    state.queue = [];
    return { taps: state.taps, beats: state.beats, flashes: state.flashes, drift: state.drift, results: state.results, errors: state.errors };
  };
  /** What the browser reports, and what the SDK uses. */
  state.reported = () => {
    const c = playing();
    return {
      outputLatency: c && typeof c.outputLatency === "number" ? c.outputLatency : null,
      baseLatency: c && typeof c.baseLatency === "number" ? c.baseLatency : null,
      sampleRate: c ? c.sampleRate : null,
      offset: lab.timing.offset,
      measured: lab.timing.measured,
      kind: lab.timing.kind,
    };
  };
  return true;
})()`;
