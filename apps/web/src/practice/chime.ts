import { preferPlayback } from "../services/sound/audio-session";

/**
 * The app's own short, quiet two-note chime for when a drill's time is up. Nobody presses anything at that moment,
 * and Safari keeps a context made without a press silent. So the presses that start a routine or a drill make one
 * context ready (readyChime), and it rests until the chime.
 */

let context: AudioContext | null = null;
let ready = false;

/** Call inside a press (a click or a key), before anything is waited for. */
export function readyChime() {
  if (ready) return;
  try {
    context ??= new AudioContext();
    const made = context;
    void made.resume().then(
      () => {
        ready = true;
        void made.suspend().catch(() => {});
      },
      () => {},
    );
  } catch {
    // No audio: the banner is enough.
  }
}

/** A chime that could only sound this much later is left out. */
const LATE_MS = 1_000;

export async function chime() {
  try {
    // Heard with the silent switch on, like the tools' sound.
    preferPlayback();
    context ??= new AudioContext();
    const sounding = context;
    const due = Date.now();
    await sounding.resume();
    ready = true;
    if (Date.now() - due > LATE_MS) {
      void sounding.suspend().catch(() => {});
      return;
    }
    for (const [i, frequency] of [880, 1318.5].entries()) {
      const osc = sounding.createOscillator();
      const gain = sounding.createGain();
      const start = sounding.currentTime + i * 0.18;
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.12, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.6);
      osc.connect(gain).connect(sounding.destination);
      osc.start(start);
      osc.stop(start + 0.65);
    }
    setTimeout(() => void sounding.suspend().catch(() => {}), 1500);
  } catch {
    // No audio: the banner is enough.
  }
}
