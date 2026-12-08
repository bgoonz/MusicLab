/**
 * Test browsers make no sound (8 December: Bryan heard test runs over the site he was using).
 * Audio still runs and can be measured (AudioContext, analysers, recordings); only the speakers stay quiet.
 *
 * - Chromium: `--mute-audio` mutes its output.
 * - Firefox: `media.volume_scale` 0 sets every output to silence.
 * - WebKit has no switch, so MUTE_SCRIPT (a context init script) routes Web Audio through a silent gain
 *   and sets media elements' volume to 0 as they play.
 */
export const CHROMIUM_MUTE = "--mute-audio";

export const FIREFOX_MUTE = { "media.volume_scale": "0.0" } as const;

export const MUTE_SCRIPT = `(() => {
  const Node = window.AudioNode;
  if (Node && !Node.prototype.__muted) {
    const connect = Node.prototype.connect;
    Node.prototype.connect = function (target, ...rest) {
      if (typeof AudioDestinationNode !== "undefined" && target instanceof AudioDestinationNode) {
        const ctx = target.context;
        if (!ctx.__silence) {
          ctx.__silence = ctx.createGain();
          ctx.__silence.gain.value = 0;
          connect.call(ctx.__silence, target);
        }
        return connect.call(this, ctx.__silence, ...rest);
      }
      return connect.call(this, target, ...rest);
    };
    Node.prototype.__muted = true;
  }
  document.addEventListener("play", (event) => {
    if (event.target instanceof HTMLMediaElement) event.target.volume = 0;
  }, true);
})();`;
