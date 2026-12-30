import { useCallback, useEffect, useRef, useState } from "react";
import type { Role } from "../services/lessons/live";
import { liveAudio, outputDelay, resumeLiveAudio } from "./audio";

/**
 * A metronome both people hear at the same moment, played locally on each side, so the network
 * delay doesn't smear the beat. The two clocks are lined up over the call's data channel
 * (NTP-style pings); a start time is agreed in the host's clock, a little in the future.
 *
 * Each person plays in time with their own click. They still hear the other person's playing late
 * by the network delay, so this suits playing to a shared pulse (scales, exercises, a groove),
 * not tight ensemble playing.
 */

type Message =
  | { t: "ping"; a: number }
  | { t: "pong"; a: number; b: number }
  | { t: "start"; bpm: number; beats: number; at: number }
  | { t: "stop" };

export interface MetronomeState {
  running: boolean;
  bpm: number;
  beatsPerBar: number;
  /** Estimated host clock minus this clock, in ms (0 on the host). */
  offsetMs: number;
  /** Whether the guest has lined its clock up with the host's (the host's clock is the reference). */
  synced: boolean;
  /** When beat one of the running click falls, in this side's clock (ms), for the beat light. */
  startedAt: number | null;
}

const LEAD_MS = 800;

/** One NTP-style sample: how far the remote clock is ahead, given send, remote and receive times. */
export function clockOffset(
  sentAt: number,
  remoteAt: number,
  receivedAt: number,
) {
  return remoteAt - (sentAt + receivedAt) / 2;
}

/** The median of the samples with the shortest round trips, which are the least delayed. */
export function bestOffset(samples: { offset: number; rtt: number }[]) {
  if (!samples.length) return 0;
  const best = [...samples]
    .sort((a, b) => a.rtt - b.rtt)
    .slice(0, Math.max(1, Math.ceil(samples.length / 2)))
    .map((s) => s.offset)
    .sort((a, b) => a - b);
  return best[Math.floor(best.length / 2)]!;
}

/** The first beat on the pattern `from`/`beatMs` that falls at or after `notBefore` (all in ms). */
export function nextBeatAt(from: number, beatMs: number, notBefore: number) {
  if (notBefore <= from) return from;
  return from + Math.ceil((notBefore - from) / beatMs) * beatMs;
}

export function useSharedMetronome(
  channel: RTCDataChannel | null,
  role: Role | null,
) {
  // `role` is still null when the room page first renders, so the host's "synced" is worked out below.
  const [state, setState] = useState<MetronomeState>({
    running: false,
    bpm: 70,
    beatsPerBar: 4,
    offsetMs: 0,
    synced: false,
    startedAt: null,
  });
  const [volume, setVolumeState] = useState(0.6);
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const samples = useRef<{ offset: number; rtt: number }[]>([]);
  const offset = useRef(0);
  /** The running pattern in this side's clock, so a tempo change can land on its next beat. */
  const pattern = useRef<{ start: number; beatMs: number } | null>(null);

  const stopLocal = useCallback(() => {
    clearInterval(timer.current);
    timer.current = undefined;
    pattern.current = null;
    setState((s) => ({ ...s, running: false, startedAt: null }));
  }, []);

  /**
   * Click from `hostStart` (host clock, ms) at `bpm`. The start is turned into a time on the audio
   * clock once and every beat is counted from there, so the clicks never drift or jitter with the
   * main thread; they are played early by the output delay (Bluetooth headphones add 150 ms or more),
   * so both people hear the beat at the agreed moment rather than when their speakers get round to it.
   */
  const startLocal = useCallback(
    (bpm: number, beats: number, hostStart: number) => {
      clearInterval(timer.current);
      const { context, clickBus } = liveAudio();
      resumeLiveAudio();
      const localStart = hostStart - offset.current;
      const beatMs = 60_000 / bpm;
      const beatSec = beatMs / 1000;
      const anchor =
        context.currentTime +
        (localStart - Date.now()) / 1000 -
        outputDelay(context);
      let next = Math.max(
        0,
        Math.ceil((context.currentTime - anchor) / beatSec),
      );
      const schedule = () => {
        // A wider window while the tab is hidden, where timers run late.
        const horizon =
          context.currentTime +
          (document.visibilityState === "hidden" ? 1.2 : 0.25);
        for (
          let when = anchor + next * beatSec;
          when < horizon;
          when = anchor + ++next * beatSec
        ) {
          if (when < context.currentTime) continue;
          const osc = context.createOscillator();
          const gain = context.createGain();
          osc.frequency.value = next % beats === 0 ? 1600 : 1000;
          gain.gain.setValueAtTime(0.0001, when);
          gain.gain.exponentialRampToValueAtTime(0.8, when + 0.002);
          gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.06);
          osc.connect(gain).connect(clickBus);
          osc.start(when);
          osc.stop(when + 0.08);
        }
      };
      schedule();
      timer.current = setInterval(schedule, 50);
      pattern.current = { start: localStart, beatMs };
      setState((s) => ({
        ...s,
        running: true,
        bpm,
        beatsPerBar: beats,
        startedAt: localStart,
      }));
    },
    [],
  );

  useEffect(() => {
    const { context, clickBus } = liveAudio();
    clickBus.gain.setTargetAtTime(volume, context.currentTime, 0.02);
  }, [volume]);

  // Messages from the other side, and clock sync for the guest. Listeners are added (not assigned)
  // because the call uses the same channel for its own messages.
  useEffect(() => {
    if (!channel) return;
    const send = (message: Message) => {
      if (channel.readyState === "open") channel.send(JSON.stringify(message));
    };
    const onMessage = (event: MessageEvent) => {
      let message: Message;
      try {
        message = JSON.parse(String(event.data)) as Message;
      } catch {
        return;
      }
      if (message.t === "ping")
        send({ t: "pong", a: message.a, b: Date.now() });
      else if (message.t === "pong") {
        const now = Date.now();
        samples.current = [
          ...samples.current.slice(-15),
          {
            offset: clockOffset(message.a, message.b, now),
            rtt: now - message.a,
          },
        ];
        offset.current = bestOffset(samples.current);
        const synced = samples.current.length >= 3;
        const offsetMs = Math.round(offset.current);
        setState((s) =>
          s.synced === synced && s.offsetMs === offsetMs
            ? s
            : { ...s, offsetMs, synced },
        );
      } else if (message.t === "start")
        startLocal(message.bpm, message.beats, message.at);
      else if (message.t === "stop") stopLocal();
    };
    channel.addEventListener("message", onMessage);
    // The other side stops hearing our ticks when the channel closes, so stop ours too.
    const onClose = () => stopLocal();
    channel.addEventListener("close", onClose);
    const cleanup = () => {
      channel.removeEventListener("message", onMessage);
      channel.removeEventListener("close", onClose);
    };
    if (role !== "guest") return cleanup;
    samples.current = [];
    const ping = () => send({ t: "ping", a: Date.now() });
    ping();
    const fast = setInterval(ping, 250);
    const slow = setTimeout(() => clearInterval(fast), 3000);
    const keep = setInterval(ping, 5000);
    return () => {
      cleanup();
      clearInterval(fast);
      clearTimeout(slow);
      clearInterval(keep);
    };
  }, [channel, role, startLocal, stopLocal]);

  useEffect(() => () => stopLocal(), [stopLocal]);

  /** Start the click for both, or change its tempo: a change lands on the next beat instead of restarting. */
  const start = useCallback(
    (bpm: number, beats = 4) => {
      const now = Date.now();
      const running = pattern.current;
      const localStart = running
        ? nextBeatAt(running.start, running.beatMs, now + 150)
        : now + LEAD_MS;
      const hostStart = localStart + offset.current;
      startLocal(bpm, beats, hostStart);
      if (channel?.readyState === "open")
        channel.send(
          JSON.stringify({
            t: "start",
            bpm,
            beats,
            at: hostStart,
          } satisfies Message),
        );
    },
    [channel, startLocal],
  );

  const stop = useCallback(() => {
    stopLocal();
    if (channel?.readyState === "open")
      channel.send(JSON.stringify({ t: "stop" } satisfies Message));
  }, [channel, stopLocal]);

  return {
    ...state,
    synced: role === "host" || state.synced,
    available: Boolean(channel),
    start,
    stop,
    volume,
    setVolume: setVolumeState,
  };
}
