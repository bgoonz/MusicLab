/**
 * Render lab.band offline: the same clock, parts and band a tool uses, inside a Tone offline context,
 * so the file is what Improv Jam Tracks plays. Returns WAV bytes as base64.
 */
import * as Tone from "tone";
import { createSound } from "../../packages/sdk/src/sound/sound";
import { createClock } from "../../packages/sdk/src/timing/clock";
import {
  createParts,
  createBand,
  type BandOptions,
} from "../../packages/sdk/src/music/parts";
import { compNameFor } from "../../packages/sdk/src/music/comping/recorded-comp";
import { encodeWav } from "../../packages/sdk/src/recordings/wav";
import { STYLES } from "../../packages/sdk/src/music/patterns";
import {
  LayeredSampler,
  loadBassPhrases,
  loadRecordedComp,
  loadRecordedGroove,
} from "../../packages/sdk/src/sound/samples";

export interface RenderJob {
  /** One chord a bar: the form, played round and round. */
  chords: string[];
  /** Bars to render (default: once through the chords). */
  bars?: number;
  bpm: number;
  beats?: number;
  band: BandOptions;
}

// Count the notes played from velocity layers, so a render can say what it really used.
const counts = { layered: 0, plain: 0 };
const attack = LayeredSampler.prototype.triggerAttack;
LayeredSampler.prototype.triggerAttack = function (...args) {
  counts[this.layered ? "layered" : "plain"]++;
  return attack.apply(this, args);
};

async function renderBand(job: RenderJob) {
  counts.layered = counts.plain = 0;
  let recorded = false;
  let comp = false;
  const beats = job.beats ?? 4;
  const barSeconds = (beats * 60) / job.bpm;
  const seconds = (job.bars ?? job.chords.length) * barSeconds + 2;
  const instruments = [
    job.band.instrument ?? "piano",
    job.band.bassInstrument ?? "electric-bass",
    "drums",
  ];
  // Decode the samples on a live engine first; the offline engine reuses them (see render.ts).
  await createSound().load(...(instruments as never[]));
  // The band builds nodes lazily from the transport while it plays, so the offline context stays the
  // current one until the render has finished (Tone.Offline would put the live one back too early).
  const live = Tone.getContext();
  const offline = new Tone.OfflineContext(2, seconds, 44100);
  Tone.setContext(offline);
  let rendered: Tone.ToneAudioBuffer;
  try {
    const sound = createSound();
    await sound.load(...(instruments as never[]));
    const clock = createClock(sound);
    clock.bpm = job.bpm;
    clock.setMeter(beats);
    const band = createBand(clock, createParts(sound, clock), sound);
    // Dry (room: 0): the room reverb builds its impulse in a nested offline render.
    band({ ...job.band, room: 0, chords: job.chords, barsPerChord: 1 });
    // The band fetches its recorded drummer in the background; wait for it (and a turn for the band
    // to pick it up) so the first bar already has it.
    const groove =
      typeof job.band.groove === "string"
        ? job.band.groove
        : STYLES[job.band.style ?? ""]?.groove;
    if (groove) recorded = Boolean(await loadRecordedGroove(groove));
    if (job.band.players !== "written") {
      await loadBassPhrases("walking");
      await loadBassPhrases("two-feel");
    }
    const compName = compNameFor(groove, job.band.instrument ?? "piano");
    if (compName && job.band.players !== "written")
      comp = Boolean(await loadRecordedComp(compName));
    await new Promise((r) => setTimeout(r, 50));
    await clock.start();
    rendered = await offline.render();
  } finally {
    Tone.setContext(live);
  }
  const buffer = rendered.get()!;
  let peak = 0;
  for (let c = 0; c < buffer.numberOfChannels; c++)
    for (const v of buffer.getChannelData(c))
      peak = Math.max(peak, Math.abs(v));
  const wav = encodeWav(buffer);
  let binary = "";
  for (let i = 0; i < wav.length; i += 0x8000)
    binary += String.fromCharCode(...wav.subarray(i, i + 0x8000));
  return { wav: btoa(binary), seconds, peak, recorded, comp, ...counts };
}

(window as unknown as { renderBand: typeof renderBand }).renderBand =
  renderBand;
document.title = "ready";
