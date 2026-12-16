/**
 * Give Tone a silent offline context before Tone's own module runs (S-6 of professionalization
 * pass 3). Tone's index reads getContext() as it loads (its old Transport, Destination and context
 * exports), which makes a real AudioContext at page load, before any press: Chrome then warns that
 * it "was not allowed to start", once for the context and once for each node started on it. With
 * this stand-in in place first, no audio context exists until the first press, when
 * sound-recovery.ts makes the real one (as a renewal does).
 *
 * It must be index.ts's first import, ahead of anything that imports "tone": it reaches Tone's
 * Global module directly, which doesn't load Tone's index. Nothing in the SDK uses those old
 * exports (they stay bound to this stand-in). Where there is no Web Audio (tests in Node) it does
 * nothing.
 */
import { setContext } from "tone/build/esm/core/Global.js";
import { OfflineContext } from "tone/build/esm/core/context/OfflineContext.js";

/** One tenth of a second of mono at 44.1 kHz: nothing ever renders on it. */
export function makeStandIn() {
  return new OfflineContext(1, 0.1, 44_100);
}

if (typeof OfflineAudioContext !== "undefined") {
  try {
    setContext(makeStandIn());
  } catch {
    /* Tone then makes its context as it always has */
  }
}
