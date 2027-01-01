import { explainActionError } from "../app/load-state";
import { raiseRetry } from "../app/interaction/undo-and-retry/retry-notice";
import { showNotice } from "../app/interaction/undo-and-retry/undo";
import { t } from "../i18n";
import { WRITE_WAIT_MS, sentOrQueued } from "../services/firestore/queued-write";

/** What to say when a recap didn't reach the teacher, with why when it is known. */
export function recapMissed(teacher: string, error?: unknown): string {
  const missed = t(
    "Your practice is saved, but the recap didn't reach {teacher}.",
    { teacher },
  );
  return error === undefined ? missed : explainActionError(missed, error);
}

/**
 * Sends a recap to its teacher. Throws when it is refused while the student waits (`ms`), so the page can
 * stay and say so. Offline it is kept on this device and goes by itself: the student is told, and if it is
 * refused after they have left the page, a notice says so and sends it again with one press.
 */
export async function deliverRecap(
  send: () => Promise<unknown>,
  teacher: string,
  ms = WRITE_WAIT_MS,
): Promise<void> {
  const sending = send();
  if (await sentOrQueued(sending, ms)) return;
  showNotice(
    t(
      "Your recap hasn't reached {teacher} yet. It will be sent when this device is back online.",
      { teacher },
    ),
  );
  sending.catch((error: unknown) => sayMissed(send, teacher, error));
}

function sayMissed(
  send: () => Promise<unknown>,
  teacher: string,
  error: unknown,
) {
  const close = raiseRetry({
    message: recapMissed(teacher, error),
    reads: false,
    testId: "recap-unsent",
    retry: () => {
      close();
      deliverRecap(send, teacher).catch((again: unknown) =>
        sayMissed(send, teacher, again),
      );
    },
    close: () => close(),
  });
}
