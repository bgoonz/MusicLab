import { Text } from "../../app/text/RichText";
import { t } from "../../i18n";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useSignIn } from "../../app/interaction/action";
import { useServices } from "../../app/services";
import type { SandboxEvent } from "../../sandbox/controller";
import { moveDeviceProgress } from "../../services/account/move";
import { Button, Notice } from "../../ui";
import {
  KEEP_SCORE_DISMISSED,
  KEEP_SCORE_PENDING,
  KEEP_SCORE_QUIET_MS,
  isScoredResult,
  session,
} from "./keep-score";
import styles from "./KeepScore.module.css";

/**
 * Public tool pages: after a signed-out visitor's scored run, a small card at the bottom of the screen
 * asks them to sign in to keep the score (see keep-score.ts). It floats, so nothing on the page moves,
 * and "Not now" puts it away for the rest of the visit. `progressKey` is where the tool saves (its
 * manifest id, or `community:<id>`). While a score moves into the account after signing in, `ready` is
 * false: render the tool only when it's true, so it opens with the moved score.
 */
export function useKeepScore(progressKey: string | null): {
  ready: boolean;
  onEvent: (event: SandboxEvent) => void;
  onActivity: () => void;
  prompt: ReactNode;
} {
  const { auth, user, device, progress } = useServices();
  const { signIn: askToSignIn, error } = useSignIn();
  // A setup's score moves with the setup itself, as the page looks that up (bringPendingSetup).
  const pendingHere = () =>
    progressKey !== null &&
    !progressKey.startsWith("setup:") &&
    !user.isGuest &&
    session.get(KEEP_SCORE_PENDING) === progressKey;
  const [ready, setReady] = useState(() => !pendingHere());
  const [ask, setAsk] = useState(false);
  const scored = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Signed in from the prompt: bring this tool's score from the device into the account.
  useEffect(() => {
    if (!pendingHere()) return;
    let active = true;
    setReady(false);
    void moveDeviceProgress(device.progress, progress, [progressKey!])
      .catch(() => 0) // Still on the device; the Library offers to move it.
      .then(() => {
        session.remove(KEEP_SCORE_PENDING);
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- pendingHere is rebuilt each render and reads only what is listed
  }, [user.isGuest, progressKey, progress, device]);

  const canAsk = user.isGuest && auth.canSignIn && progressKey !== null;
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (!canAsk) setAsk(false);
  }, [canAsk]);

  // Ask once the tool goes quiet after a score, so the card doesn't pop up between a question and its sound.
  const wait = useCallback(() => {
    clearTimeout(timer.current);
    if (!scored.current || !canAsk || session.get(KEEP_SCORE_DISMISSED)) return;
    timer.current = setTimeout(() => setAsk(true), KEEP_SCORE_QUIET_MS);
  }, [canAsk]);

  const onEvent = useCallback(
    (event: SandboxEvent) => {
      if (event.kind !== "result") return;
      if (!isScoredResult(event.result, progressKey)) return;
      scored.current = true;
      wait();
    },
    [wait, progressKey],
  );

  const onActivity = useCallback(() => {
    if (!ask) wait();
  }, [ask, wait]);

  const dismiss = () => {
    session.set(KEEP_SCORE_DISMISSED, "1");
    clearTimeout(timer.current);
    setAsk(false);
  };
  const signIn = () => {
    session.set(KEEP_SCORE_PENDING, progressKey!);
    // Closed or failed: nothing to move. The card stays, with why, until they're signed in.
    void askToSignIn().then(
      (done) => done || session.remove(KEEP_SCORE_PENDING),
    );
  };

  const prompt =
    ask && canAsk ? (
      <Notice
        className={styles["keep-score"]}
        role="status"
        data-testid="keep-score"
        action={
          <span className="row">
            <Button variant="primary" size="sm" onClick={signIn}>
              {t("Sign in")}
            </Button>
            <Button variant="link" size="sm" onClick={dismiss}>
              {t("Not now")}
            </Button>
          </span>
        }
      >
        <Text>
          {t(
            "**Sign in to keep your score.** Signed out, it stays only in this browser.",
          )}
        </Text>
        {error && <Text>{error}</Text>}
      </Notice>
    ) : null;

  return { ready, onEvent, onActivity, prompt };
}
