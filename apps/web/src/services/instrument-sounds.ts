import type { InstrumentSounds } from "@practice-lab/protocol";

/**
 * The sound set the musician chose for each instrument (Settings › Instrument sounds), for every tool on
 * the page: the settings provider keeps it current, and the sandbox controller hands it to each tool as
 * it starts and again when it changes.
 */
let current: Readonly<InstrumentSounds> = {};
const listeners = new Set<(sounds: Readonly<InstrumentSounds>) => void>();

const same = (a: Readonly<InstrumentSounds>, b: Readonly<InstrumentSounds>) => {
  const keys = Object.keys(a);
  return (
    keys.length === Object.keys(b).length &&
    keys.every((key) => a[key] === b[key])
  );
};

export function instrumentSounds(): Readonly<InstrumentSounds> {
  return current;
}

/** Use these choices from now on; listeners hear of it only when something changed. */
export function setInstrumentSounds(sounds: Readonly<InstrumentSounds>) {
  if (same(current, sounds)) return;
  current = { ...sounds };
  for (const listener of [...listeners]) {
    try {
      listener(current);
    } catch {
      /* one listener's trouble never stops the others */
    }
  }
}

/** Hear of every change. Returns an unsubscribe function. */
export function onInstrumentSoundsChange(
  listener: (sounds: Readonly<InstrumentSounds>) => void,
) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
