import { AUDIO_PEAKS, AUDIO_RATES, type AudioControl, type AudioOffer, type AudioState } from "@practice-lab/protocol";
import { useEffect, useRef, useState } from "react";
import { clampLoop, formatTime, waveformPeaks } from "../services/takes";
import { classes } from "../app/classes";

const c = classes();

/**
 * The app's audio player for lab.audio (phase 16), drawn outside the sandbox. The musician opens a
 * file from their device; it plays here (pitch preserved when slowed) and never reaches the tool.
 * The tool controls it through `commands` and hears its state through `onState`.
 */
export function AudioPanel({ offer, commands, onState, onClose }: {
  offer: AudioOffer;
  /** Commands from the tool, newest last; each is applied once. */
  commands: { id: number; command: AudioControl }[];
  onState: (state: AudioState) => void;
  onClose: () => void;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const [url, setUrl] = useState("");
  const [name, setName] = useState("");
  const [peaks, setPeaks] = useState<number[]>([]);
  const [duration, setDuration] = useState(0);
  const [range, setRange] = useState<{ start: number; end: number } | null>(null);
  const [loop, setLoop] = useState(offer.loop ?? true);
  const [rate, setRate] = useState(offer.rate ?? 1);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState("");
  const applied = useRef(0);
  const sentPeaks = useRef(false);
  const latest = useRef({ range, loop, rate, duration, name, peaks, playing });
  latest.current = { range, loop, rate, duration, name, peaks, playing };

  const state = (): AudioState => {
    const { range: r, loop: l, rate: rt, duration: d, name: n, peaks: p } = latest.current;
    const el = audio.current;
    const base: AudioState = {
      loaded: Boolean(url && d), ...(n ? { name: n } : {}), duration: Math.min(86_400, d), time: Math.min(86_400, el?.currentTime ?? 0),
      playing: Boolean(el && !el.paused), rate: rt, start: r?.start ?? 0, end: r?.end ?? d, loop: l,
    };
    if (!sentPeaks.current && p.length) {
      sentPeaks.current = true;
      return { ...base, peaks: p };
    }
    return base;
  };
  const report = () => onState(state());

  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  async function open(file: File | undefined) {
    if (!file) return;
    setError("");
    if (url) URL.revokeObjectURL(url);
    setUrl(URL.createObjectURL(file));
    setName(file.name.slice(0, 200));
    sentPeaks.current = false;
    try {
      const context = new AudioContext();
      const buffer = await context.decodeAudioData(await file.arrayBuffer());
      void context.close();
      setDuration(buffer.duration);
      setPeaks(waveformPeaks(Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i)), AUDIO_PEAKS).map((p) => Math.min(1, p)));
      setRange(offer.start !== undefined || offer.end !== undefined ? clampLoop(offer.start ?? 0, offer.end ?? buffer.duration, buffer.duration) : null);
    } catch {
      setError("This browser can't read that file. Try an MP3, M4A, WAV or OGG.");
    }
  }

  // Speed, with pitch preserved.
  useEffect(() => {
    const el = audio.current as (HTMLAudioElement & { preservesPitch?: boolean; webkitPreservesPitch?: boolean }) | null;
    if (!el) return;
    el.preservesPitch = true;
    el.webkitPreservesPitch = true;
    el.playbackRate = rate;
  }, [rate, url]);

  // Tell the tool when anything changes, and the position a few times a second while playing.
  useEffect(() => { report(); }, [url, duration, peaks, range, loop, rate, playing]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      const el = audio.current;
      const r = latest.current.range;
      if (el && r && el.currentTime >= r.end) {
        if (latest.current.loop) el.currentTime = r.start;
        else el.pause();
      }
      report();
    }, 100);
    return () => clearInterval(timer);
  }, [playing]); // eslint-disable-line react-hooks/exhaustive-deps

  // Commands from the tool.
  useEffect(() => {
    const el = audio.current;
    for (const { id, command } of commands) {
      if (id <= applied.current) continue;
      applied.current = id;
      if (!el || !url) continue;
      const d = latest.current.duration || el.duration || 0;
      switch (command.action) {
        case "play": void el.play().catch(() => setError("Press Play to start; the browser needs a click first.")); break;
        case "pause": el.pause(); break;
        case "seek": el.currentTime = Math.min(d, command.time); report(); break;
        case "range": setRange(clampLoop(command.start, command.end, d)); break;
        case "rate": setRate(Math.min(AUDIO_RATES.max, Math.max(AUDIO_RATES.min, command.rate))); break;
        case "loop": setLoop(command.loop); break;
      }
    }
  }, [commands, url]); // eslint-disable-line react-hooks/exhaustive-deps

  const current = audio.current?.currentTime ?? 0;
  return (
    <section className={c("banner")} style={{ display: "grid", gap: 8, marginBottom: 8 }} aria-label="Audio player for this tool" data-testid="audio-panel">
      <div className={c("row spread")}>
        <strong className={c("small")}>{offer.prompt || "Open a recording to practice with"}</strong>
        <button type="button" className={c("link small")} onClick={onClose}>Close</button>
      </div>
      <p className={c("muted small")}>The recording stays on this device and plays here; the tool only sees where it's playing.</p>
      <label className={c("button small-button")} style={{ justifySelf: "start", cursor: "pointer" }}>
        {url ? "Open another file" : "Open an audio file"}
        <input type="file" hidden accept="audio/*" data-testid="audio-panel-file" onChange={(event) => void open(event.target.files?.[0])} />
      </label>
      {error && <p className={c("error small")} role="alert">{error}</p>}
      {url && (
        <>
          <audio ref={audio} src={url} preload="auto" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />
          <div className={c("row small")}>
            <strong>{name}</strong>
            <button type="button" onClick={() => (playing ? audio.current?.pause() : void audio.current?.play())}>{playing ? "Pause" : "Play"}</button>
            <span style={{ fontVariantNumeric: "tabular-nums" }}>{formatTime(current)} / {formatTime(duration)}</span>
            <label className={c("row")}>Speed
              <select value={rate} onChange={(event) => setRate(Number(event.target.value))}>
                {[0.5, 0.6, 0.7, 0.75, 0.8, 0.9, 1].map((r) => <option key={r} value={r}>{Math.round(r * 100)}%</option>)}
                {![0.5, 0.6, 0.7, 0.75, 0.8, 0.9, 1].includes(rate) && <option value={rate}>{Math.round(rate * 100)}%</option>}
              </select>
            </label>
            <label className={c("row")}><input type="checkbox" checked={loop} onChange={(event) => setLoop(event.target.checked)} /> Loop</label>
            {range && <span className={c("muted")}>{formatTime(range.start)} – {formatTime(range.end)} <button type="button" className={c("link")} onClick={() => setRange(null)}>Whole file</button></span>}
          </div>
        </>
      )}
    </section>
  );
}
