import { useCallback, useEffect, useState } from "react";
import { liveAudio } from "./audio";
import { EchoChecker, listen } from "./echo-listen";
import { EchoVerdict } from "./echo-match";

/** Seconds of sound in a check. */
const STRETCH_S = 4;
/** Pauses between checks (ms): at first, usually, to look again at something found, and while the notice shows. */
const PAUSE = { first: 5000, usual: 20_000, again: 1000, showing: 5000 };
/** The other person counts as sounding over this peak (about -40 dBFS). */
const FLOOR = 0.01;

const dismissedKey = (roomId: string) => `practice-lab:live-echo:${roomId}`;
function wasDismissed(roomId: string) {
  try {
    return sessionStorage.getItem(dismissedKey(roomId)) === "1";
  } catch {
    return false;
  }
}

/**
 * Notices when this side's speakers leak into this side's microphone, so the other person hears themselves
 * back: now and then a few seconds of what they sent is looked for in the microphone (echo-match.ts).
 * `watching` is false whenever it can't matter: speech mode (the browser removes the echo itself), muted, or
 * nobody there. It also waits while the page is hidden. It never touches the call's own sound.
 */
export function useEchoWatch({
  roomId,
  watching,
  local,
  remote,
}: {
  roomId: string;
  watching: boolean;
  local: MediaStream | null;
  remote: MediaStream | null;
}) {
  const [leaking, setLeaking] = useState(false);
  const [dismissed, setDismissed] = useState(() => wasDismissed(roomId));
  // The microphone alone: a new camera or a shared screen brings a new stream, but not a new sound.
  const mic = local?.getAudioTracks()[0] ?? null;
  const theirs = remote?.getAudioTracks()[0] ?? null;

  useEffect(() => {
    if (!watching || dismissed || !mic || !theirs) return;
    if (typeof AudioWorkletNode === "undefined") return;
    const checker = new EchoChecker();
    const verdict = new EchoVerdict();
    const stop = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const look = async () => {
      const { context } = liveAudio();
      // Not resumed from here: browsers allow that only on a press, and other parts of the lesson do it.
      if (document.visibilityState === "hidden" || context.state !== "running")
        return;
      const heard = await listen({
        context,
        played: new MediaStream([theirs]),
        mic: new MediaStream([mic]),
        seconds: STRETCH_S,
        floor: FLOOR,
        signal: stop.signal,
      });
      const at = context.currentTime;
      const check = heard && (await checker.check(heard));
      if (check && !stop.signal.aborted) setLeaking(verdict.add(check, at));
    };
    const again = (pause: number) => {
      timer = setTimeout(() => {
        void look()
          // A browser that can't do this has a lesson without the notice, as before.
          .catch(() => {})
          .then(() => {
            if (stop.signal.aborted) return;
            again(
              verdict.leaking
                ? PAUSE.showing
                : verdict.suspicious
                  ? PAUSE.again
                  : PAUSE.usual,
            );
          });
      }, pause);
    };
    again(PAUSE.first);
    return () => {
      stop.abort();
      clearTimeout(timer);
      checker.close();
      setLeaking(false);
    };
  }, [watching, dismissed, mic, theirs]);

  /** Not said again in this lesson, also after a reload. */
  const dismiss = useCallback(() => {
    setDismissed(true);
    try {
      sessionStorage.setItem(dismissedKey(roomId), "1");
    } catch {
      // Without storage it holds until the page is reloaded.
    }
  }, [roomId]);

  return { leaking, dismiss };
}
