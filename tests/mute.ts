/**
 * Test browsers make no sound (8 December: Bryan heard test runs over the site he was using).
 * Audio still runs and can be measured (AudioContext, analysers, recordings); only the speakers stay quiet.
 *
 * - Chromium: `--mute-audio` mutes its output.
 * - Firefox: `media.volume_scale` 0 sets every output to silence.
 * - WebKit has no switch, so MUTE_SCRIPT (a context init script) routes Web Audio through a silent gain
 *   and keeps media elements' real volume at 0. The Playwright configs load it into every WebKit page
 *   (tests/mute-webkit.ts); a script that launches WebKit itself adds it to its contexts.
 */
export const CHROMIUM_MUTE = "--mute-audio";

export const FIREFOX_MUTE = { "media.volume_scale": "0.0" } as const;

/** `window.__silenced`: the silent gain of each AudioContext the page has played through (mute-webkit.spec.ts). */
export const MUTE_SCRIPT = `(() => {
  const Node = window.AudioNode;
  if (Node && !Node.prototype.__muted) {
    const { connect, disconnect } = Node.prototype;
    const speakers = (target) =>
      typeof AudioDestinationNode !== "undefined" && target instanceof AudioDestinationNode &&
      !(typeof OfflineAudioContext !== "undefined" && target.context instanceof OfflineAudioContext);
    window.__silenced = [];
    Node.prototype.connect = function (target, ...rest) {
      if (!speakers(target)) return connect.call(this, target, ...rest);
      const ctx = target.context;
      if (!ctx.__silence) {
        ctx.__silence = ctx.createGain();
        ctx.__silence.gain.value = 0;
        connect.call(ctx.__silence, target);
        window.__silenced.push(ctx.__silence);
      }
      connect.call(this, ctx.__silence, ...rest);
      return target;
    };
    Node.prototype.disconnect = function (target, ...rest) {
      if (speakers(target) && target.context.__silence)
        return disconnect.call(this, target.context.__silence, ...rest);
      return arguments.length ? disconnect.call(this, target, ...rest) : disconnect.call(this);
    };
    Node.prototype.__muted = true;
  }
  const Media = window.HTMLMediaElement;
  if (Media && !Media.prototype.__muted) {
    // The page reads back the volume it asked for; the speakers get 0.
    const real = Object.getOwnPropertyDescriptor(Media.prototype, "volume");
    const play = Media.prototype.play;
    const asked = new WeakMap();
    Object.defineProperty(Media.prototype, "volume", {
      ...real,
      get() { return asked.get(this) ?? 1; },
      set(value) {
        const volume = Number(value);
        if (!(volume >= 0 && volume <= 1)) return real.set.call(this, value);
        asked.set(this, volume);
        real.set.call(this, 0);
      },
    });
    Media.prototype.play = function () {
      real.set.call(this, 0);
      return play.call(this);
    };
    document.addEventListener("play", (event) => {
      if (event.target instanceof Media) real.set.call(event.target, 0);
    }, true);
    Media.prototype.__muted = true;
  }
})();`;
