import { useCallback, useEffect, useRef, useState } from "react";
import { classes } from "../../app/interaction/classes";
import { Button, Notice, TryAgain } from "../../ui";
import type { LiveRoom, Role } from "../../services/lessons/live";
import { openMedia } from "./open-media";
import { mediaProblem, type Devices } from "../call/useCall";
import { DevicePicker, LevelMeter } from "./MicLevel";
import { liveAudio, resumeLiveAudio } from "./audio";
import { EchoChecker, Ears } from "../echo/echo-listen";
import { testHeard } from "../echo/echo-match";
import { TEST_LISTEN_S, testSound } from "./test-sound";
import { t } from "../../i18n";
import styles from "../Live.module.css";

const c = classes(styles);

/**
 * A look in the mirror before the lesson: your picture, your microphone level, which microphone and
 * camera, music mode, and a test sound that the microphone listens for (in music mode). Problems (a blocked camera, the wrong
 * interface, speakers instead of headphones) get fixed here rather than live in front of the other
 * person. Joining hands the chosen devices to the call; the preview stops first.
 *
 * Shown when a page first opens an open lesson. A reload, "Rejoin" or "Use it here instead" skips it:
 * that person has already checked.
 */
export function PreCallCheck({
  room,
  role,
  account,
  music,
  setMusic,
  audioInput,
  videoInput,
  setAudioInput,
  setVideoInput,
  onJoin,
}: {
  room: LiveRoom;
  role: Role;
  /** The account they are joining with: on a shared computer it can be someone else's. */
  account: string;
  music: boolean;
  setMusic: (on: boolean) => void;
  audioInput: string | null;
  videoInput: string | null;
  setAudioInput: (id: string | null) => void;
  setVideoInput: (id: string | null) => void;
  onJoin: () => void;
}) {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [devices, setDevices] = useState<Devices>({ audio: [], video: [] });
  const video = useRef<HTMLVideoElement>(null);
  /** Whether the test sound came back through the microphone; "" before one, or when it can't be told here. */
  const [test, setTest] = useState<
    "" | "listening" | ReturnType<typeof testHeard>
  >("");
  const testing = useRef<AbortController | null>(null);

  const listDevices = useCallback(async () => {
    const list = await navigator.mediaDevices.enumerateDevices();
    return {
      audio: list.filter((d) => d.kind === "audioinput" && d.label),
      video: list.filter((d) => d.kind === "videoinput" && d.label),
    };
  }, []);

  // Headphones or an interface plugged in while this is open are in the list at once.
  useEffect(() => {
    const media = navigator.mediaDevices;
    if (!media?.addEventListener) return;
    let live = true;
    const again = () =>
      void listDevices().then(
        (found) => live && setDevices(found),
        () => {},
      );
    media.addEventListener("devicechange", again);
    return () => {
      live = false;
      media.removeEventListener("devicechange", again);
    };
  }, [listDevices]);

  // The preview reopens when a device or music mode changes, as the call would.
  useEffect(() => {
    let live = true;
    let opened: MediaStream | null = null;
    setError("");
    const media = navigator.mediaDevices;
    if (!media?.getUserMedia) {
      setError("This browser can't use a camera or microphone here.");
      return;
    }
    openMedia(media, music, audioInput, videoInput)
      .then(async (next) => {
        if (!live) {
          for (const track of next.getTracks()) track.stop();
          return;
        }
        opened = next;
        setStream(next);
        const found = await listDevices();
        if (live) setDevices(found);
      })
      .catch((e: unknown) => {
        if (!live) return;
        setStream(null);
        setError(mediaProblem(e));
      });
    return () => {
      live = false;
      for (const track of opened?.getTracks() ?? []) track.stop();
    };
  }, [music, audioInput, videoInput, listDevices, attempt]);

  useEffect(() => {
    if (video.current && video.current.srcObject !== stream)
      video.current.srcObject = stream;
  }, [stream]);

  // An answer is about this microphone and mode; a change asks for a new one.
  useEffect(() => {
    setTest("");
    return () => testing.current?.abort();
  }, [stream, music]);

  /**
   * A short chord through the shared audio context. In music mode the microphone listens for it, on this
   * device, and says whether it came through the speakers. In speech mode the browser removes it itself.
   */
  async function playTest() {
    const { context } = liveAudio();
    resumeLiveAudio();
    const samples = testSound(context.sampleRate);
    const buffer = context.createBuffer(1, samples.length, context.sampleRate);
    buffer.copyToChannel(samples, 0);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    source.onended = () => source.disconnect();
    let playing = false;
    const play = () => {
      if (!playing) source.start();
      playing = true;
    };
    const mic = stream?.getAudioTracks()[0];
    if (!music || !mic || typeof AudioWorkletNode === "undefined") {
      play();
      return;
    }
    const stop = new AbortController();
    testing.current = stop;
    setTest("listening");
    const checker = new EchoChecker();
    let ears: Ears | null = null;
    try {
      ears = await Ears.open(context, source, new MediaStream([mic]));
      const heard = await ears.listen({
        seconds: TEST_LISTEN_S,
        wait: 0,
        signal: stop.signal,
        started: play,
      });
      const check = heard && (await checker.check(heard));
      if (!stop.signal.aborted) setTest(check ? testHeard(check) : "");
    } catch {
      // It can't listen here: the sound still plays, to judge by ear.
      if (!stop.signal.aborted) {
        play();
        setTest("");
      }
    } finally {
      ears?.close();
      checker.close();
    }
  }

  // They joined and didn't press Leave since; whether their page is still open isn't known.
  const otherJoined =
    role === "host" ? Boolean(room.guestSession) : Boolean(room.hostSession);
  const other = role === "host" ? room.guestName : room.hostName;
  const hasVideo = Boolean(stream?.getVideoTracks().length);

  return (
    <section
      className={c("precall")}
      data-testid="live-precall"
      aria-labelledby="precall-heading"
    >
      <h2 id="precall-heading">Check your sound and picture</h2>
      <p className={c("muted small")} data-help-private>
        {otherJoined && other
          ? `${other} has already joined.`
          : role === "host"
            ? "Nobody else is here yet."
            : "The host hasn't opened the lesson yet; you can join and wait."}{" "}
        {t("You're joining as {account}.", { account })}
      </p>
      <div className={c("precall-grid")}>
        <div className={c("stage precall-preview")}>
          <video ref={video} autoPlay playsInline muted />
          {!hasVideo && (
            <div className={c("stage-empty")}>
              {stream
                ? "No camera: the lesson works with sound only."
                : error
                  ? "Your camera and microphone are off."
                  : "Starting your camera…"}
            </div>
          )}
          <LevelMeter stream={stream} />
        </div>
        <div className={c("precall-controls")}>
          {error && (
            <Notice tone="bad" role="alert">
              {error}{" "}
              <TryAgain
                variant="link"
                reads={false}
                onRetry={() => setAttempt((n) => n + 1)}
              />
            </Notice>
          )}
          <p className={c("small")}>
            Play or speak: the bar under your picture should move. Red means too
            loud; turn your interface's gain down.
          </p>
          <DevicePicker
            label="Microphone"
            kind="audio"
            devices={devices}
            value={audioInput}
            onChange={setAudioInput}
          />
          <DevicePicker
            label="Camera"
            kind="video"
            devices={devices}
            value={videoInput}
            onChange={setVideoInput}
          />
          <label className={c("small row")}>
            <input
              type="checkbox"
              checked={music}
              onChange={(event) => setMusic(event.target.checked)}
            />
            Music mode: full-range stereo without the speech filters (needs
            headphones)
          </label>
          <p className={c("row")}>
            <Button
              size="sm"
              disabled={test === "listening"}
              onClick={() => void playTest()}
            >
              Play a test sound
            </Button>
            {(test === "" || test === "listening") && (
              <span className={c("muted small")}>
                {music
                  ? "Hear it in your headphones, not the room."
                  : "Check you can hear it."}
              </span>
            )}
          </p>
          <div role="status" data-testid="live-test-heard" data-heard={test}>
            {test === "speakers" && (
              <Notice tone="warn">
                {t(
                  "The test sound came out of your speakers and into your microphone, so the other person would hear themselves back. Put headphones on and play it again, or turn music mode off.",
                )}
              </Notice>
            )}
            {test === "nothing" && (
              <p className={c("small")}>
                {t(
                  "Your microphone didn't pick up the test sound, so the other person won't hear themselves back. If you didn't hear it either, turn your volume up.",
                )}
              </p>
            )}
            {test === "unsure" && (
              <p className={c("small")}>
                {t(
                  "Couldn't tell whether your microphone heard it. Play it again while nothing else is sounding.",
                )}
              </p>
            )}
          </div>
          <Button
            variant="primary"
            data-testid="live-join"
            onClick={() => {
              // Hand the devices to the call; the preview lets go of them first (some interfaces allow one user).
              for (const track of stream?.getTracks() ?? []) track.stop();
              resumeLiveAudio();
              onJoin();
            }}
          >
            Join the lesson
          </Button>
        </div>
      </div>
    </section>
  );
}
