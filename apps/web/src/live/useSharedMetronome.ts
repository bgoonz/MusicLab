import { useCallback, useEffect, useRef, useState } from "react";
import type { Role } from "../services/live";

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
}

const LEAD_MS = 800;

/** One NTP-style sample: how far the remote clock is ahead, given send, remote and receive times. */
export function clockOffset(sentAt: number, remoteAt: number, receivedAt: number) {
  return remoteAt - (sentAt + receivedAt) / 2;
}

/** The median of the samples with the shortest round trips, which are the least delayed. */
export function bestOffset(samples: { offset: number; rtt: number }[]) {
  if (!samples.length) return 0;
  const best = [...samples].sort((a, b) => a.rtt - b.rtt).slice(0, Math.max(1, Math.ceil(samples.length / 2))).map((s) => s.offset).sort((a, b) => a - b);
  return best[Math.floor(best.length / 2)]!;
}

export function useSharedMetronome(channel: RTCDataChannel | null, role: Role | null) {
  // `role` is still null when the room page first renders, so the host's "synced" is worked out below.
  const [state, setState] = useState<MetronomeState>({ running: false, bpm: 80, beatsPerBar: 4, offsetMs: 0, synced: false });
  const audio = useRef<AudioContext | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const samples = useRef<{ offset: number; rtt: number }[]>([]);
  const offset = useRef(0);

  const stopLocal = useCallback(() => {
    clearInterval(timer.current);
    timer.current = undefined;
    setState((s) => ({ ...s, running: false }));
  }, []);

  /** Click from `hostStart` (host clock, ms) at `bpm`, scheduling a little ahead with the audio clock. */
  const startLocal = useCallback((bpm: number, beats: number, hostStart: number) => {
    stopLocal();
    audio.current ??= new AudioContext();
    const ctx = audio.current;
    void ctx.resume();
    const localStart = hostStart - offset.current;
    const beat = 60_000 / bpm;
    // Map wall-clock ms to the audio clock once.
    const audioAt = (wallMs: number) => ctx.currentTime + (wallMs - Date.now()) / 1000;
    let next = Math.max(0, Math.ceil((Date.now() - localStart) / beat));
    const schedule = () => {
      const horizon = Date.now() + 200;
      while (localStart + next * beat < horizon) {
        const when = audioAt(localStart + next * beat);
        if (when >= ctx.currentTime) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.frequency.value = next % beats === 0 ? 1600 : 1000;
          gain.gain.setValueAtTime(0.0001, when);
          gain.gain.exponentialRampToValueAtTime(0.5, when + 0.002);
          gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.06);
          osc.connect(gain).connect(ctx.destination);
          osc.start(when);
          osc.stop(when + 0.08);
        }
        next++;
      }
    };
    schedule();
    timer.current = setInterval(schedule, 50);
    setState((s) => ({ ...s, running: true, bpm, beatsPerBar: beats }));
  }, [stopLocal]);

  // Messages from the other side, and clock sync for the guest.
  useEffect(() => {
    if (!channel) return;
    const send = (message: Message) => { if (channel.readyState === "open") channel.send(JSON.stringify(message)); };
    channel.onmessage = (event) => {
      let message: Message;
      try { message = JSON.parse(String(event.data)) as Message; } catch { return; }
      if (message.t === "ping") send({ t: "pong", a: message.a, b: Date.now() });
      else if (message.t === "pong") {
        const now = Date.now();
        samples.current = [...samples.current.slice(-15), { offset: clockOffset(message.a, message.b, now), rtt: now - message.a }];
        offset.current = bestOffset(samples.current);
        setState((s) => ({ ...s, offsetMs: Math.round(offset.current), synced: samples.current.length >= 3 }));
      } else if (message.t === "start") startLocal(message.bpm, message.beats, message.at);
      else if (message.t === "stop") stopLocal();
    };
    if (role !== "guest") return;
    samples.current = [];
    const ping = () => send({ t: "ping", a: Date.now() });
    ping();
    const fast = setInterval(ping, 250);
    const slow = setTimeout(() => clearInterval(fast), 3000);
    const keep = setInterval(ping, 5000);
    return () => { clearInterval(fast); clearTimeout(slow); clearInterval(keep); };
  }, [channel, role, startLocal, stopLocal]);

  useEffect(() => () => { stopLocal(); void audio.current?.close(); }, [stopLocal]);

  const start = useCallback((bpm: number, beats = 4) => {
    const hostStart = Date.now() + offset.current + LEAD_MS;
    startLocal(bpm, beats, hostStart);
    if (channel?.readyState === "open") channel.send(JSON.stringify({ t: "start", bpm, beats, at: hostStart } satisfies Message));
  }, [channel, startLocal]);

  const stop = useCallback(() => {
    stopLocal();
    if (channel?.readyState === "open") channel.send(JSON.stringify({ t: "stop" } satisfies Message));
  }, [channel, stopLocal]);

  return { ...state, synced: role === "host" || state.synced, available: Boolean(channel), start, stop };
}
