/**
 * Playwright init scripts for the after-deploy check, run in every frame before the page's own code.
 *
 * LISTEN_SCRIPT hears what a muted page plays (the way the clock bench's tap does, tests/bench/clock/tap.ts):
 * whatever connects to the speakers also feeds an analyser, which reads the real signal. The speakers stay
 * silent through tests/mute.ts. It also notes media elements that are played, and drops sendBeacon.
 *
 * SILENCE_SCRIPT is for WebKit, which has no mute switch: every media element is muted at volume 0 as it
 * plays, and a page's own settings of either do nothing. tests/mute.ts alone sets the volume once, and a
 * player can set it back.
 *
 * MIC_SCRIPT stands in for the microphone: a quiet 440 Hz sine made in the page, so no real input is opened,
 * nothing is heard and every browser gets the same note.
 */
export const LISTEN_SCRIPT = `(() => {
  if (window.__golden) return;
  const taps = new Map();
  const elements = new Set();
  const Node = window.AudioNode;
  if (Node) {
    const connect = Node.prototype.connect;
    const disconnect = Node.prototype.disconnect;
    const isSpeakers = (target) =>
      typeof AudioDestinationNode !== "undefined" &&
      target instanceof AudioDestinationNode &&
      !(typeof OfflineAudioContext !== "undefined" && target.context instanceof OfflineAudioContext);
    const tapFor = (context) => {
      let analyser = taps.get(context);
      if (analyser) return analyser;
      analyser = context.createAnalyser();
      analyser.fftSize = 32768;
      const sink = context.createGain();
      sink.gain.value = 0;
      connect.call(analyser, sink);
      connect.call(sink, context.destination);
      taps.set(context, analyser);
      return analyser;
    };
    Node.prototype.connect = function (target, ...rest) {
      const result = connect.call(this, target, ...rest);
      if (isSpeakers(target)) connect.call(this, tapFor(target.context), rest[0] || 0);
      return result;
    };
    Node.prototype.disconnect = function (...args) {
      const target = args[0];
      if (!target || !isSpeakers(target)) return disconnect.apply(this, args);
      let result;
      try {
        result = disconnect.apply(this, args);
      } catch (error) {
        // tests/mute.ts puts a silent gain in front of the speakers (WebKit).
        if (!target.context.__silence) throw error;
        result = disconnect.call(this, target.context.__silence);
      }
      const analyser = taps.get(target.context);
      if (analyser) try { disconnect.call(this, analyser); } catch {}
      return result;
    };
  }
  if (window.HTMLMediaElement) {
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      // Not the SDK's silent loop for headset buttons (sdk/src/timing/remote.ts): only real players count.
      if (!this.hasAttribute("data-lab-remote")) elements.add(this);
      return play.apply(this, arguments);
    };
  }
  try { navigator.sendBeacon = () => true; } catch {}
  window.__golden = {
    read() {
      let peak = 0;
      let running = 0;
      for (const [context, analyser] of taps) {
        // A suspended or closed context makes no sound, whatever its analyser still holds.
        if (context.state !== "running") continue;
        running += 1;
        const data = new Float32Array(analyser.fftSize);
        analyser.getFloatTimeDomainData(data);
        for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i]));
      }
      const media = [...elements].map((e) => ({ playing: !e.paused && !e.ended, time: e.currentTime }));
      return { peak, contexts: taps.size, running, media };
    },
  };
})();`;

export const SILENCE_SCRIPT = `(() => {
  const Media = window.HTMLMediaElement;
  if (!Media || Media.prototype.__goldenSilenced) return;
  const proto = Media.prototype;
  const muted = Object.getOwnPropertyDescriptor(proto, "muted");
  const volume = Object.getOwnPropertyDescriptor(proto, "volume");
  const hush = (element) => {
    muted.set.call(element, true);
    volume.set.call(element, 0);
  };
  Object.defineProperty(proto, "muted", { ...muted, set() {} });
  Object.defineProperty(proto, "volume", { ...volume, set() {} });
  const play = proto.play;
  proto.play = function () {
    hush(this);
    return play.apply(this, arguments);
  };
  // An element that starts by itself (autoplay) never calls play() from the page.
  document.addEventListener("play", (event) => {
    if (event.target instanceof Media) hush(event.target);
  }, true);
  proto.__goldenSilenced = true;
})();`;

export const MIC_SCRIPT = `(() => {
  const devices = window.MediaDevices;
  if (!devices || devices.prototype.__goldenMic) return;
  let context = null;
  devices.prototype.getUserMedia = async function (constraints) {
    if (!constraints || !constraints.audio || constraints.video)
      throw new DOMException("The golden-path check has a microphone only", "NotFoundError");
    context = context || new AudioContext();
    context.resume().catch(() => {});
    const tone = context.createOscillator();
    tone.frequency.value = 440;
    const level = context.createGain();
    level.gain.value = 0.2;
    const out = context.createMediaStreamDestination();
    tone.connect(level).connect(out);
    tone.start();
    return out.stream;
  };
  devices.prototype.__goldenMic = true;
})();`;
