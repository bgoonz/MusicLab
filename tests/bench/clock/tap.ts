/**
 * What a tool really sends to the speakers, heard inside its own frame.
 *
 * TAP_SCRIPT is a Playwright init script. In the sandbox's run page it reroutes every connection to an
 * AudioDestinationNode through one gain per context, and hangs a recorder worklet on that gain. The
 * worklet runs on the audio thread and finds each attack there (no work on the page's own thread,
 * which the bench slows down), sending a 10 ms snippet around it, its audio-clock frame and its peak.
 * The sound still reaches the destination, and Chromium's --mute-audio (tests/mute.ts) keeps the
 * speakers silent: the graph runs, nothing is heard.
 *
 * SPY_SCRIPT runs in the tool frame once the tool has loaded: it records every lab.sound.click the tool
 * asks for (the time it asked for, and the audio clock when it asked) and every clock beat.
 * "The audio clock" is the playing context's currentTime, the clock the tap's frames count.
 */

/** Audio thread. One onset per attack: a jump of the 2 ms envelope to 4× its level 5 ms before. */
const WORKLET = `
class BenchTap extends AudioWorkletProcessor {
  constructor() {
    super();
    this.on = false;
    this.pre = Math.round(sampleRate * 0.0025);
    this.post = Math.round(sampleRate * 0.0075);
    this.peakLength = Math.round(sampleRate * 0.03);
    this.refractory = Math.round(sampleRate * 0.01);
    this.ring = new Float32Array(4096);
    this.lag = Math.round(sampleRate * 0.005);
    this.history = new Float32Array(this.lag);
    this.decay = Math.exp(-1 / (sampleRate * 0.002));
    this.envelope = 0;
    this.last = -1e12;
    this.pending = null;
    this.port.onmessage = (event) => { this.on = event.data === "start"; };
  }
  process(inputs) {
    const input = inputs[0] || [];
    const length = input[0] ? input[0].length : 128;
    for (let i = 0; i < length; i++) {
      const at = currentFrame + i;
      let x = 0;
      for (let c = 0; c < input.length; c++) {
        const v = input[c][i];
        if (Math.abs(v) > Math.abs(x)) x = v;
      }
      this.ring[at & 4095] = x;
      const a = Math.abs(x);
      this.envelope = Math.max(a, this.envelope * this.decay);
      const before = this.history[at % this.lag];
      this.history[at % this.lag] = this.envelope;
      const p = this.pending;
      if (p) {
        if (at - p.frame < this.pre + this.post) p.snippet[at - p.frame] = x;
        if (a > p.peak) p.peak = a;
        if (at - p.frame >= this.pre + this.peakLength) {
          this.port.postMessage({ frame: p.frame, snippet: p.snippet, peak: p.peak, rate: sampleRate });
          this.pending = null;
        }
      } else if (this.on && at - this.last > this.refractory && this.envelope > 0.001 && this.envelope > 4 * before) {
        this.last = at;
        const snippet = new Float32Array(this.pre + this.post);
        for (let k = 0; k <= this.pre; k++) snippet[this.pre - k] = this.ring[(at - k) & 4095];
        this.pending = { frame: at - this.pre, snippet, peak: a };
      }
    }
    return true;
  }
}
registerProcessor("bench-tap", BenchTap);`;

export const TAP_SCRIPT = `(() => {
  if (!/\\/run(\\.html)?$/.test(location.pathname)) return;
  const Node = window.AudioNode;
  if (!Node || Node.prototype.__benchTap || typeof AudioWorkletNode === "undefined") return;
  const connect = Node.prototype.connect;
  const disconnect = Node.prototype.disconnect;
  const url = URL.createObjectURL(new Blob([${JSON.stringify(WORKLET)}], { type: "text/javascript" }));
  const taps = new Map();
  const order = [];
  const state = { on: false, onsets: [], contexts: 0, kinds: [], errors: [] };
  const tapFor = (context) => {
    let tap = taps.get(context);
    if (tap) return tap;
    const gain = context.createGain();
    connect.call(gain, context.destination);
    tap = { gain, node: null, id: ++state.contexts };
    state.kinds.push(context.constructor.name);
    taps.set(context, tap);
    order.push(context);
    context.audioWorklet.addModule(url).then(() => {
      const node = new AudioWorkletNode(context, "bench-tap", { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] });
      const sink = context.createGain();
      sink.gain.value = 0;
      connect.call(gain, node);
      connect.call(node, sink);
      connect.call(sink, context.destination);
      node.port.onmessage = (event) => {
        const m = event.data;
        state.onsets.push({ context: tap.id, frame: m.frame, rate: m.rate, peak: m.peak, snippet: Array.from(m.snippet) });
      };
      tap.node = node;
      if (state.on) node.port.postMessage("start");
    }).catch((error) => state.errors.push(String(error)));
    return tap;
  };
  // An offline context never plays (the SDK's stand-in before the first press): only real ones are heard.
  const isDestination = (target) => typeof AudioDestinationNode !== "undefined" && target instanceof AudioDestinationNode && !(typeof OfflineAudioContext !== "undefined" && target.context instanceof OfflineAudioContext);
  Node.prototype.connect = function (target, ...rest) {
    if (isDestination(target)) {
      connect.call(this, tapFor(target.context).gain, ...rest);
      return target;
    }
    return connect.call(this, target, ...rest);
  };
  Node.prototype.disconnect = function (target, ...rest) {
    if (isDestination(target)) {
      const tap = taps.get(target.context);
      if (tap) return disconnect.call(this, tap.gain, ...rest);
    }
    return disconnect.apply(this, arguments);
  };
  Node.prototype.__benchTap = true;
  window.__benchTap = {
    start() { state.on = true; for (const tap of taps.values()) tap.node && tap.node.port.postMessage("start"); },
    stop() { state.on = false; for (const tap of taps.values()) tap.node && tap.node.port.postMessage("stop"); },
    /** The audio clock (currentTime) of the first context that played, the one onsets are dated on. */
    now() { return order.length ? order[0].currentTime : null; },
    take() { const onsets = state.onsets; state.onsets = []; return { onsets, contexts: state.contexts, kinds: state.kinds, ready: [...taps.values()].filter((t) => t.node).length, errors: state.errors }; },
  };
})();`;

/** In the tool frame, after it loads. Records requested clicks and clock beats; returns false until lab exists. */
export const SPY_SCRIPT = `(() => {
  if (window.__benchSpy) return true;
  if (!window.lab) return false;
  const spy = (window.__benchSpy = { clicks: [], beats: [] });
  const sound = lab.sound;
  const click = sound.click;
  sound.click = function (time, options) {
    // now(): where the scheduler works (Tone's look-ahead in front); audio(): the audio clock itself.
    const now = lab.clock.now();
    const tapNow = window.__benchTap && window.__benchTap.now();
    const audio = tapNow != null ? tapNow : lab.clock.inputTime();
    const volume = options && typeof options.volume === "number" ? options.volume : 1;
    spy.clicks.push({ t: typeof time === "number" ? time : now, now, audio, accent: !!(options && options.accent), volume });
    return click.apply(this, arguments);
  };
  lab.clock.onBeat((e) => spy.beats.push({ t: e.time, bar: e.bar, beat: e.beat, bpm: e.bpm, countingIn: !!e.countingIn }), { duringCountIn: true });
  return true;
})()`;

/** Take what the spy has recorded so far (and forget it, so a ten-minute run stays small). */
export const TAKE_SPY = `(() => { const s = window.__benchSpy; const out = { clicks: s.clicks, beats: s.beats, now: lab.clock.now() }; s.clicks = []; s.beats = []; return out; })()`;
