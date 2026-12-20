import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
} from "react";
import { usePageMeta } from "../app/page-meta";
import { t } from "../i18n";
import { classes } from "../app/classes";
import { failuresOfOneRun, micFailure } from "../services/failures";
import { loadLatency } from "../services/latency";
import { micProblem } from "../services/mic-access";
import { rawAudio, stopTracks } from "../services/raw-mic";
import { RecordingSession } from "./recording-session";
import { decodeAudio } from "../services/decode-audio";
import {
  clampLoop,
  deleteLoop,
  deleteTake,
  fileKey,
  formatTime,
  listLoops,
  listTakes,
  newId,
  refTimeFor,
  saveLoop,
  saveTake,
  takeCovers,
  takeTimeFor,
  waveformPeaks,
  type SavedLoop,
  type Take,
} from "../services/takes";
import { Button, Card, Notice, PageHeader, Section } from "../ui";
import { downloadBlob } from "../services/download";
import { YOUR_AUDIO } from "../files/layout";
import { FromMyFiles } from "../files/pick";

/** What the page opens, for its own chooser and for From My files. */
const AUDIO_ACCEPT = "audio/*,.mp3,.m4a,.wav,.ogg,.flac,.aac";
import styles from "./AudioPracticePage.module.css";
import { audioScene } from "../art/pages";

const c = classes(styles);
const RATES = [0.5, 0.6, 0.7, 0.75, 0.8, 0.85, 0.9, 1];
const BUCKETS = 800;

type Source = "reference" | string;

function preservePitch(audio: HTMLAudioElement) {
  const media = audio as HTMLAudioElement & {
    preservesPitch?: boolean;
    webkitPreservesPitch?: boolean;
    mozPreservesPitch?: boolean;
  };
  media.preservesPitch = true;
  media.webkitPreservesPitch = true;
  media.mozPreservesPitch = true;
}

function click(context: AudioContext, at: number, accent: boolean) {
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.frequency.value = accent ? 1500 : 1000;
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(0.6, at + 0.002);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.08);
  osc.connect(gain).connect(context.destination);
  osc.start(at);
  osc.stop(at + 0.1);
}

/**
 * Practice with your own audio (phase 16): open a recording from your device, loop a passage,
 * slow it down without changing pitch, and record takes over it that line up with the
 * reference, so you can switch between them at the same point in the music.
 */
export function AudioPracticePage() {
  usePageMeta(
    "Practice with your own audio | Practice Lab",
    "Loop and slow down a recording, and record takes to compare.",
    { index: false },
  );
  const [sectionName, setSectionName] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState("");
  const [key, setKey] = useState("");
  const [duration, setDuration] = useState(0);
  const [peaks, setPeaks] = useState<number[]>([]);
  const [loop, setLoop] = useState<{ start: number; end: number } | null>(null);
  const [looping, setLooping] = useState(true);
  const [rate, setRate] = useState(1);
  const [position, setPosition] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [source, setSource] = useState<Source>("reference");
  const [underlay, setUnderlay] = useState(true);
  const [loops, setLoops] = useState<SavedLoop[]>([]);
  const [takes, setTakes] = useState<Take[]>([]);
  const [recording, setRecording] = useState<"idle" | "count-in" | "recording">(
    "idle",
  );
  const [countIn, setCountIn] = useState(4);
  const [bpm, setBpm] = useState(90);
  const [error, setError] = useState("");

  const reference = useRef<HTMLAudioElement>(null);
  const takeAudio = useRef<HTMLAudioElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const takeUrls = useRef(new Map<string, string>());
  const recorder = useRef<{
    media: MediaRecorder;
    stream: MediaStream;
    started: number;
    refStart: number;
    rate: number;
  } | null>(null);
  // One take at a time; Stop and leaving the page let go of its microphone, recorder and count-in.
  const session = useRef(new RecordingSession());
  // A microphone that can't be opened is counted once per visit to this page.
  const countFailure = useRef(failuresOfOneRun(true));
  useEffect(() => () => session.current.end(), []);

  const activeTake = takes.find((t) => t.id === source) ?? null;

  /** The current musical position, whichever audio is playing. */
  const refPosition = useCallback(() => {
    if (activeTake && takeAudio.current)
      return refTimeFor(
        takeAudio.current.currentTime - activeTake.latencyCut,
        activeTake,
      );
    return reference.current?.currentTime ?? 0;
  }, [activeTake]);

  // Opening a file: decode it once for the waveform; loops and takes come from storage.
  async function open(next: File | undefined) {
    if (!next) return;
    setError("");
    if (url) URL.revokeObjectURL(url);
    const k = fileKey(next);
    setFile(next);
    setUrl(URL.createObjectURL(next));
    setKey(k);
    setSource("reference");
    setLoop(null);
    setPeaks([]);
    try {
      const buffer = await decodeAudio(next.arrayBuffer());
      setDuration(buffer.duration);
      setPeaks(
        waveformPeaks(
          Array.from({ length: buffer.numberOfChannels }, (_, i) =>
            buffer.getChannelData(i),
          ),
          BUCKETS,
        ),
      );
    } catch {
      setError(
        "This browser can't read that file. Try an MP3, M4A, WAV or OGG.",
      );
    }
    setLoops(await listLoops(k));
    setTakes(await listTakes(k));
  }

  useEffect(
    () => () => {
      for (const u of takeUrls.current.values()) URL.revokeObjectURL(u);
    },
    [],
  );

  const takeUrl = (take: Take) => {
    let u = takeUrls.current.get(take.id);
    if (!u) {
      u = URL.createObjectURL(take.blob);
      takeUrls.current.set(take.id, u);
    }
    return u;
  };

  // Speed applies to the reference (and to the reference under a take).
  useEffect(() => {
    if (!reference.current) return;
    preservePitch(reference.current);
    reference.current.playbackRate = rate;
  }, [rate, url]);

  // Playhead, looping and the reference underlay, every frame while playing.
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const tick = () => {
      const pos = refPosition();
      setPosition(pos);
      if (looping && loop && recording === "idle" && pos >= loop.end)
        seekTo(loop.start, true);
      if (recording === "recording" && loop && pos >= loop.end)
        void stopRecording();
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  });

  // The waveform, loop region and playhead.
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    const { width, height } = el;
    const style = getComputedStyle(el);
    ctx.clearRect(0, 0, width, height);
    if (loop && duration) {
      ctx.fillStyle =
        style.getPropertyValue("--loop-fill") || "rgba(80,120,255,0.18)";
      ctx.fillRect(
        (loop.start / duration) * width,
        0,
        ((loop.end - loop.start) / duration) * width,
        height,
      );
    }
    ctx.fillStyle = style.getPropertyValue("--wave") || "#888";
    const bar = width / Math.max(1, peaks.length);
    peaks.forEach((peak, i) => {
      const h = Math.max(1, peak * height * 0.9);
      ctx.fillRect(i * bar, (height - h) / 2, Math.max(1, bar - 0.5), h);
    });
    if (duration) {
      ctx.fillStyle = style.getPropertyValue("--playhead") || "#e0312f";
      ctx.fillRect((position / duration) * width - 1, 0, 2, height);
    }
  }, [peaks, loop, position, duration]);

  function seekTo(refTime: number, keepPlaying = playing) {
    const ref = reference.current;
    if (!ref) return;
    ref.currentTime = Math.max(
      0,
      Math.min(duration || ref.duration || 0, refTime),
    );
    if (activeTake && takeAudio.current)
      takeAudio.current.currentTime = Math.max(
        0,
        takeTimeFor(refTime, activeTake) + activeTake.latencyCut,
      );
    setPosition(refTime);
    if (keepPlaying) void play();
  }

  async function play() {
    const ref = reference.current;
    if (!ref) return;
    try {
      if (activeTake && takeAudio.current) {
        takeAudio.current.currentTime = Math.max(
          0,
          takeTimeFor(ref.currentTime, activeTake) + activeTake.latencyCut,
        );
        ref.playbackRate = activeTake.rate;
        ref.volume = underlay ? 0.5 : 0;
        await Promise.all([takeAudio.current.play(), ref.play()]);
      } else {
        ref.volume = 1;
        ref.playbackRate = rate;
        await ref.play();
      }
      setPlaying(true);
    } catch (e) {
      setError(`Couldn't play: ${(e as Error).message}`);
    }
  }

  function pause() {
    reference.current?.pause();
    takeAudio.current?.pause();
    setPlaying(false);
  }

  /** Listen to the reference or a take, staying at the same point in the music. */
  function listenTo(next: Source) {
    const pos = refPosition();
    const wasPlaying = playing;
    pause();
    setSource(next);
    const take = takes.find((t) => t.id === next);
    if (take && takeAudio.current) {
      takeAudio.current.src = takeUrl(take);
      takeAudio.current.currentTime = Math.max(
        0,
        takeTimeFor(pos, take) + take.latencyCut,
      );
    }
    if (reference.current) reference.current.currentTime = pos;
    if (wasPlaying) setTimeout(() => void play(), 0);
  }

  async function startRecording() {
    const ref = reference.current;
    if (!ref) return;
    // A second click while the first take starts is ignored.
    const run = session.current.begin();
    if (!run) return;
    setError("");
    pause();
    setSource("reference");
    setRecording("count-in");
    // The count-in's context starts here, inside the tap: on an iPhone a context made after the
    // microphone prompt (no tap left) stays suspended, and the count-in was silent.
    const context = new AudioContext();
    void context.resume().catch(() => {});
    const closeContext = () => {
      if (context.state !== "closed") void context.close().catch(() => {});
    };
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: rawAudio() });
    } catch (e) {
      countFailure.current(micFailure(e));
      closeContext();
      session.current.end();
      setRecording("idle");
      setError(micProblem(e).text);
      return;
    }
    // Stopped, or the page left, while the browser asked.
    if (!run.alive) {
      closeContext();
      stopTracks(stream);
      return;
    }
    const refStart = loop?.start ?? ref.currentTime;
    ref.currentTime = refStart;
    ref.playbackRate = rate;
    ref.volume = 1;
    const media = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    media.ondataavailable = (event) => {
      if (event.data.size) chunks.push(event.data);
    };
    media.onstop = async () => {
      stopTracks(stream);
      const state = recorder.current;
      recorder.current = null;
      if (!state || !chunks.length) return;
      const take: Take = {
        id: newId("take"),
        fileKey: key,
        refStart: state.refStart,
        rate: state.rate,
        latencyCut: (loadLatency()?.latencyMs ?? 0) / 1000,
        duration: (performance.now() - state.started) / 1000,
        blob: new Blob(chunks, { type: media.mimeType }),
        note: "",
        createdAt: Date.now(),
      };
      await saveTake(take);
      setTakes(await listTakes(key));
    };
    // Ending the take: what was recorded is kept (onstop saves it); during the count-in only the mic goes.
    run.onEnd(() => {
      if (media.state === "recording") media.stop();
      else stopTracks(stream);
    });

    // Count in, then start the reference and the recording together. Opening the microphone
    // reconfigures the iPhone's audio session, which can suspend the context again: resume it.
    run.onEnd(closeContext);
    if (context.state !== "running") await context.resume().catch(() => {});
    if (!run.alive) return;
    const beat = 60 / bpm;
    const start = context.currentTime + 0.1;
    for (let i = 0; i < countIn; i++) click(context, start + i * beat, i === 0);
    const begin = (start + countIn * beat - context.currentTime) * 1000;
    run.later(
      () => {
        closeContext();
        media.start();
        recorder.current = {
          media,
          stream,
          started: performance.now(),
          refStart,
          rate,
        };
        setRecording("recording");
        void ref.play().then(() => setPlaying(true));
      },
      Math.max(0, begin),
    );
  }

  async function stopRecording() {
    reference.current?.pause();
    setPlaying(false);
    setRecording("idle");
    // Cancels a count-in, stops the recorder (its take is saved) and lets the microphone go.
    session.current.end();
  }

  // One press does it: the name is typed beside Save this section (or left as "Bars at 0:12"), so the
  // press saves at once instead of opening a dialog with a second Keep button.
  async function keepLoop() {
    if (!loop) return;
    const name =
      sectionName.trim() ||
      t("Bars at {time}", { time: formatTime(loop.start) });
    setSectionName("");
    await saveLoop({
      id: newId("loop"),
      fileKey: key,
      name: name.slice(0, 80),
      start: loop.start,
      end: loop.end,
      rate,
      note: "",
      createdAt: Date.now(),
    });
    setLoops(await listLoops(key));
  }

  function onWaveClick(event: MouseEvent<HTMLCanvasElement>) {
    if (!duration) return;
    const box = event.currentTarget.getBoundingClientRect();
    const t = ((event.clientX - box.left) / box.width) * duration;
    if (event.shiftKey && loop) setLoop(clampLoop(loop.start, t, duration));
    else if (event.altKey)
      setLoop(clampLoop(t, loop?.end ?? Math.min(duration, t + 4), duration));
    else seekTo(t);
  }

  return (
    <main className={c("page audio-page")}>
      <PageHeader
        glow="peach"
        art={audioScene}
        title="Practice with your own audio"
        lede={
          <>
            Loop a passage, slow it down at the same pitch, and record takes
            over it. The file stays on this device.
          </>
        }
      />

      <Button
        variant="primary"
        className={c("open-file")}
        onClick={() => fileInput.current?.click()}
      >
        {file ? "Open another file" : "Open an audio file"}
      </Button>
      <FromMyFiles
        accept={AUDIO_ACCEPT}
        size="md"
        className={c("open-file")}
        onFile={(chosen) => void open(chosen)}
      />
      <input
        ref={fileInput}
        type="file"
        accept={AUDIO_ACCEPT}
        hidden
        data-testid="audio-file"
        onChange={(event) => void open(event.target.files?.[0])}
      />
      {error && (
        <Notice tone="bad" role="alert">
          {error}
        </Notice>
      )}

      {url && (
        <>
          <audio
            ref={reference}
            src={url}
            preload="auto"
            onLoadedMetadata={(event) =>
              setDuration((d) => d || event.currentTarget.duration)
            }
            onEnded={() => setPlaying(false)}
          />
          <audio ref={takeAudio} preload="auto" onEnded={() => pause()} />
          <p className={c("small")}>
            <strong>{file?.name}</strong>{" "}
            <span className={c("muted")}>· {formatTime(duration)}</span>
          </p>

          <canvas
            ref={canvas}
            className={c("wave")}
            width={1600}
            height={160}
            role="img"
            aria-label={`Waveform. Position ${formatTime(position)}${loop ? `, loop ${formatTime(loop.start)} to ${formatTime(loop.end)}` : ""}`}
            data-testid="waveform"
            onClick={onWaveClick}
          />
          <p className={c("muted small")}>
            Click to jump. Alt-click sets the loop start, Shift-click its end,
            or use the buttons.
          </p>

          <div className={c("row")}>
            {playing ? (
              <button type="button" onClick={pause} data-testid="audio-pause">
                Pause
              </button>
            ) : (
              <Button
                variant="primary"
                onClick={() => void play()}
                data-testid="audio-play"
              >
                Play
              </Button>
            )}
            <span className={c("time")} aria-live="off">
              {formatTime(position)}
            </span>
            <button
              type="button"
              onClick={() =>
                setLoop(
                  clampLoop(
                    refPosition(),
                    loop?.end ?? Math.min(duration, refPosition() + 4),
                    duration,
                  ),
                )
              }
            >
              Set A here
            </button>
            <button
              type="button"
              onClick={() =>
                setLoop(
                  clampLoop(
                    loop?.start ?? Math.max(0, refPosition() - 4),
                    refPosition(),
                    duration,
                  ),
                )
              }
            >
              Set B here
            </button>
            <label className={c("row")}>
              <input
                type="checkbox"
                checked={looping}
                onChange={(event) => setLooping(event.target.checked)}
              />{" "}
              Loop
            </label>
            {loop && (
              <button type="button" onClick={() => seekTo(loop.start)}>
                Back to A
              </button>
            )}
            {loop && (
              <button type="button" onClick={() => setLoop(null)}>
                Clear loop
              </button>
            )}
            <label className={c("row")}>
              Speed
              <select
                value={rate}
                data-testid="audio-rate"
                onChange={(event) => setRate(Number(event.target.value))}
              >
                {RATES.map((r) => (
                  <option key={r} value={r}>
                    {Math.round(r * 100)}%
                  </option>
                ))}
              </select>
            </label>
          </div>
          {loop && (
            <p className={c("small")}>
              Loop: {formatTime(loop.start)} – {formatTime(loop.end)}{" "}
              <input
                type="text"
                aria-label={t("Name")}
                data-testid="section-name"
                placeholder={t("Bars at {time}", {
                  time: formatTime(loop.start),
                })}
                maxLength={80}
                value={sectionName}
                onChange={(event) => setSectionName(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") void keepLoop();
                }}
              />{" "}
              <Button variant="link" onClick={() => void keepLoop()}>
                Save this section
              </Button>
            </p>
          )}

          {loops.length > 0 && (
            <Section title="Saved sections" headingId="loops-title">
              <ul className={c("plain-list")}>
                {loops.map((saved) => (
                  <li key={saved.id}>
                    <Button
                      variant="link"
                      onClick={() => {
                        setLoop({ start: saved.start, end: saved.end });
                        setRate(saved.rate);
                        seekTo(saved.start, false);
                      }}
                    >
                      {saved.name}
                    </Button>{" "}
                    <span className={c("muted small")}>
                      {formatTime(saved.start)} – {formatTime(saved.end)} ·{" "}
                      {Math.round(saved.rate * 100)}%
                    </span>{" "}
                    <input
                      type="text"
                      aria-label={`Note for ${saved.name}`}
                      placeholder="Note"
                      defaultValue={saved.note}
                      maxLength={300}
                      onBlur={(event) =>
                        void saveLoop({
                          ...saved,
                          note: event.target.value,
                        }).then(async () => setLoops(await listLoops(key)))
                      }
                    />{" "}
                    <Button
                      variant="link"
                      onClick={() =>
                        void deleteLoop(saved.id).then(async () =>
                          setLoops(await listLoops(key)),
                        )
                      }
                    >
                      Delete
                    </Button>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          <Card
            as="section"
            className={c("takes")}
            aria-labelledby="takes-title"
          >
            <h2 id="takes-title">Record, listen, retry</h2>
            <p className={c("muted small")}>
              Wear headphones. A count-in plays, then the reference starts{" "}
              {loop ? "at the loop start" : "where it is"} at{" "}
              {Math.round(rate * 100)}% while you play along.{" "}
              {loop
                ? "Recording stops at the loop end."
                : "Stop when you're done."}{" "}
              Takes line up with the reference, so you can switch between them
              at the same point.
            </p>
            <div className={c("row")}>
              {recording === "idle" ? (
                <Button
                  variant="primary"
                  data-testid="record-take"
                  onClick={() => void startRecording()}
                >
                  Record a take
                </Button>
              ) : (
                <Button
                  variant="danger"
                  data-testid="stop-take"
                  onClick={() => void stopRecording()}
                >
                  {recording === "count-in" ? "Counting in…" : "Stop"}
                </Button>
              )}
              <label className={c("row")}>
                Count-in{" "}
                <input
                  type="number"
                  min={0}
                  max={8}
                  value={countIn}
                  onChange={(event) =>
                    setCountIn(
                      Math.max(0, Math.min(8, Number(event.target.value) || 0)),
                    )
                  }
                />{" "}
                beats
              </label>
              <label className={c("row")}>
                at{" "}
                <input
                  type="number"
                  min={40}
                  max={240}
                  value={bpm}
                  onChange={(event) =>
                    setBpm(
                      Math.max(
                        40,
                        Math.min(240, Number(event.target.value) || 90),
                      ),
                    )
                  }
                />{" "}
                BPM
              </label>
            </div>

            <fieldset className={c("listen")}>
              <legend>Listen to</legend>
              <label className={c("row")}>
                <input
                  type="radio"
                  name="source"
                  checked={source === "reference"}
                  onChange={() => listenTo("reference")}
                />{" "}
                The reference
              </label>
              {takes.map((take, i) => (
                <div key={take.id} className={c("row take")}>
                  <label className={c("row")}>
                    <input
                      type="radio"
                      name="source"
                      checked={source === take.id}
                      onChange={() => listenTo(take.id)}
                    />
                    Take {i + 1}
                  </label>
                  <span className={c("muted small")}>
                    {formatTime(take.refStart)} –{" "}
                    {formatTime(take.refStart + take.duration * take.rate)} ·{" "}
                    {Math.round(take.rate * 100)}%
                    {source === take.id && !takeCovers(position, take)
                      ? " · not in this take here"
                      : ""}
                  </span>
                  <input
                    type="text"
                    aria-label={`What changed in take ${i + 1}`}
                    placeholder="What improved?"
                    defaultValue={take.note}
                    maxLength={300}
                    onBlur={(event) =>
                      void saveTake({ ...take, note: event.target.value })
                    }
                  />
                  <Button
                    variant="link"
                    onClick={() =>
                      downloadBlob(
                        `take-${i + 1}.${take.blob.type.includes("mp4") ? "m4a" : "webm"}`,
                        take.blob,
                        { hint: { folder: "recordings", sub: YOUR_AUDIO } },
                      )
                    }
                  >
                    Save
                  </Button>
                  <Button
                    variant="link"
                    onClick={() =>
                      void deleteTake(take.id).then(async () => {
                        if (source === take.id) setSource("reference");
                        setTakes(await listTakes(key));
                      })
                    }
                  >
                    Delete
                  </Button>
                </div>
              ))}
              {takes.length > 0 && (
                <label className={c("row small")}>
                  <input
                    type="checkbox"
                    checked={underlay}
                    onChange={(event) => setUnderlay(event.target.checked)}
                  />{" "}
                  Play the reference quietly under a take
                </label>
              )}
            </fieldset>
          </Card>
        </>
      )}
    </main>
  );
}
