/**
 * Renders a sound review job in the browser with the SDK, and returns it as WAV bytes (base64).
 * Instrument, click and drum clips go through lab.render.wav, exactly as a tool calls it. The band
 * and the drone need the clock or timers, which lab.render.wav doesn't run (its callback must not wait
 * on anything), so they keep an offline context current until the render is done, as
 * scripts/band-render does. Nothing is ever heard: the browser is muted and the context offline.
 */
import * as Tone from "tone";
import { createClock } from "../../packages/sdk/src/clock";
import { compNameFor } from "../../packages/sdk/src/music/recorded-comp";
import { createParts, createBand } from "../../packages/sdk/src/parts";
import { STYLES } from "../../packages/sdk/src/patterns";
import { createRender } from "../../packages/sdk/src/render";
import {
  LayeredSampler,
  loadBassPhrases,
  loadRecordedComp,
  loadRecordedGroove,
} from "../../packages/sdk/src/samples";
import { createSound, type Instrument } from "../../packages/sdk/src/sound";
import { encodeWav } from "../../packages/sdk/src/wav";
import { mulberry32, seedNumber } from "../../packages/sdk/src/random";
import type { Job } from "./clips";

const RATE = 44_100;

// Count the notes played from velocity layers, so a clip can say what it really used.
const counts = { layered: 0, plain: 0 };
const attack = LayeredSampler.prototype.triggerAttack;
LayeredSampler.prototype.triggerAttack = function (...args) {
  counts[this.layered ? "layered" : "plain"]++;
  return attack.apply(this, args);
};

export interface Used {
  /** The band played a real drummer's bars. */
  drummer: boolean;
  /** …and a real guitarist's or pianist's rhythm. */
  comping: boolean;
}

export interface Rendered {
  wav: string;
  used: Used;
}

function base64(bytes: Uint8Array) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000)
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

/** Every sampled instrument named must really be loaded: a synth stand-in is not what's being rated. */
function mustHave(
  sound: ReturnType<typeof createSound>,
  names: (Instrument | "drums")[],
) {
  for (const name of names)
    if (!sound.isLoaded(name)) throw new Error(`${name}'s samples didn't load`);
}

async function renderPassage(
  job: Extract<Job, { kind: "passage" }>,
): Promise<Rendered> {
  const live = createSound();
  await live.load(...job.load);
  mustHave(live, job.load);
  const render = createRender(live);
  const bytes = await render.wav(
    { seconds: job.seconds, instruments: job.load },
    (sound) => {
      mustHave(sound, job.load);
      for (const event of job.events) {
        if (event.kind === "drum")
          sound.drum(event.drum, event.at, { velocity: event.vel });
        else if (event.kind === "click")
          sound.click(event.at, { sound: event.sound, accent: event.accent });
        else
          sound.notes(event.midi, event.dur, event.at, {
            instrument: job.instrument,
            velocity: event.vel,
          });
      }
    },
  );
  return { wav: base64(bytes), used: { drummer: false, comping: false } };
}

/** Keep an offline context current until everything (clock, timers) has played into it. */
async function inOfflineContext(
  seconds: number,
  play: () => Promise<void>,
): Promise<string> {
  const live = Tone.getContext();
  const offline = new Tone.OfflineContext(2, seconds, RATE);
  Tone.setContext(offline);
  try {
    await play();
    const buffer = await offline.render();
    return base64(encodeWav(buffer.get()!));
  } finally {
    Tone.setContext(live);
  }
}

async function renderBand(
  job: Extract<Job, { kind: "band" }>,
): Promise<Rendered> {
  const instruments: (Instrument | "drums")[] = [
    job.instrument,
    job.bassInstrument,
    "drums",
  ];
  // Decode the samples on a live engine first; the offline engine reuses them (see render.ts).
  await createSound().load(...instruments);
  const used: Used = { drummer: false, comping: false };
  const wav = await inOfflineContext(job.seconds, async () => {
    const sound = createSound();
    await sound.load(...instruments);
    mustHave(sound, instruments);
    const clock = createClock(sound);
    clock.bpm = job.bpm;
    clock.setMeter(job.beats);
    const band = createBand(clock, createParts(sound, clock), sound);
    band({
      style: job.style,
      chords: job.chords,
      barsPerChord: 1,
      instrument: job.instrument,
      bassInstrument: job.bassInstrument,
    });
    // The band fetches its recorded drummer, comping and walking lines in the background: wait for
    // them, so the first bar already has them. A groove with no take plays its written pattern.
    const groove = STYLES[job.style]!.groove;
    used.drummer = Boolean(await loadRecordedGroove(groove));
    await loadBassPhrases("walking");
    await loadBassPhrases("two-feel");
    const comp = compNameFor(groove, job.instrument);
    if (comp) used.comping = Boolean(await loadRecordedComp(comp));
    // The band's room reverb builds its impulse in the background too.
    await sound.effectsReady();
    await new Promise((resolve) => setTimeout(resolve, 100));
    await clock.start();
  });
  return { wav, used };
}

async function renderDrone(
  job: Extract<Job, { kind: "drone" }>,
): Promise<Rendered> {
  if (job.instrument) await createSound().load(job.instrument);
  const wav = await inOfflineContext(job.seconds, async () => {
    const sound = createSound();
    if (job.instrument) {
      await sound.load(job.instrument);
      mustHave(sound, [job.instrument]);
    }
    sound.drone(job.midi, {
      ...(job.instrument ? { instrument: job.instrument } : {}),
      ...(job.waveform ? { waveform: job.waveform } : {}),
      volume: job.volume,
    });
    // The loop starts once the samples' promise resolves. It is left playing: stopping it frees its
    // output on a real-time timer, which could cut the render off; render.ts fades the end instead.
    await new Promise((resolve) => setTimeout(resolve, 50));
  });
  return { wav, used: { drummer: false, comping: false } };
}

// An offline render runs Tone's timers before any audio is made, so a source the SDK disposes from
// one is cut off before it is heard: a drone's loop copies, an open hi-hat cut by the next hit, a
// sampled slide. Live, disposing is only cleanup. Each clip has a fresh page, so nothing needs it here,
// and the clips come out as the app plays them. (lab.render.wav in the app still has this.)
Tone.ToneBufferSource.prototype.dispose = function () {
  return this;
};

async function renderJob(job: Job, seed: string): Promise<Rendered> {
  // The same clip renders the same way every time, so a rating only goes stale when the sound changes.
  Math.random = mulberry32(seedNumber(seed));
  if (job.kind === "band") return renderBand(job);
  if (job.kind === "drone") return renderDrone(job);
  return renderPassage(job);
}

(window as unknown as { renderJob: typeof renderJob }).renderJob = renderJob;
document.title = "ready";
