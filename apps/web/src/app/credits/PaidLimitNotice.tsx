import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { onPaidLimit } from "../../services/credits/paid-limit";
import { classes } from "../interaction/classes";
import { Modal } from "../interaction/dialogs/Modal";
import { Button } from "../../ui";
import { requestCreditRefund } from "../../services/credits/billing";
import {
  readCreditsState,
  type CreditsState,
} from "../../services/credits/credits-state";
import {
  refundOutcome,
  RefundRefused,
} from "../../services/credits/refund-outcome";
import { BILLING } from "./Credits.messages";
import { useServices } from "../services";
import styles from "../interaction/dialogs/ConfirmDialog.module.css";
import { localize, money, t } from "../../i18n";
import { Text } from "../text/RichText";

const c = classes(styles);

/** The feedback page's topic for reporting a paid spending limit (it asks for the $5 reward). */
export const PAID_LIMIT_TOPIC = "paid-limit";

type RefundState =
  | { kind: "idle" }
  | { kind: "busy" }
  | { kind: "done"; text: string }
  | { kind: "error"; text: string };

/**
 * Shown when a paid AI request was blocked by one of Practice Lab's spending limits (the Worker's
 * `paid_limit`): explains that the app is in testing, and offers a refund of unused credits or a
 * $5 credit reward for reporting it through the feedback form.
 */
export function PaidLimitNotice() {
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => onPaidLimit(setMessage), []);
  return message ? (
    <Notice message={message} onClose={() => setMessage(null)} />
  ) : null;
}

function Notice({
  message,
  onClose,
}: {
  message: string;
  onClose: () => void;
}) {
  const { auth } = useServices();
  const navigate = useNavigate();
  const location = useLocation();
  const [refund, setRefund] = useState<RefundState>({ kind: "idle" });

  // What had been refunded when this opened, to tell what became of a refund whose answer was lost.
  const before = useRef<Promise<CreditsState | null> | null>(null);
  const readCredits = async () => {
    const token = await auth.idToken();
    return token ? readCreditsState(token) : null;
  };
  useEffect(() => {
    before.current = readCredits().catch(() => null);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- read once, as it opens
  }, []);
  async function lostAnswer(error: unknown) {
    if (error instanceof RefundRefused) return "failed" as const;
    const then = await before.current;
    return refundOutcome(then, await readCredits().catch(() => null));
  }

  async function askRefund() {
    setRefund({ kind: "busy" });
    const token = await auth.idToken().catch(() => null);
    const result = token
      ? await requestCreditRefund(
          token,
          "requested",
          "Paid AI spending limit",
        ).catch(lostAnswer)
      : "failed";
    if (result === "unknown") {
      setRefund({ kind: "done", text: localize(BILLING).refunds.unknown });
    } else if (result === "failed") {
      setRefund({
        kind: "error",
        text: t(
          "Couldn't refund right now. Try again from Settings › Plan & billing, or report it below.",
        ),
      });
    } else if (result && "setAsideMicro" in result) {
      setRefund({
        kind: "done",
        text: t(
          "Your refund is on its way; we'll finish it by hand within 10 days.",
        ),
      });
    } else if (result && result.refundedCents > 0) {
      setRefund({
        kind: "done",
        text: [
          t(
            "Refunded {amount} to your card. Banks usually show it within 5–10 business days.",
            { amount: money(result.refundedCents) },
          ),
          ...(result.pendingMicro > 0
            ? [t("We'll refund the rest by hand within 10 days.")]
            : []),
        ].join(" "),
      });
    } else if (result && result.pendingMicro > 0) {
      setRefund({
        kind: "done",
        text: t(
          "Your refund is on its way; we'll finish it by hand within 10 days.",
        ),
      });
    } else {
      setRefund({
        kind: "done",
        text: t("You don't have any unused purchased credits to refund."),
      });
    }
  }

  function report() {
    onClose();
    navigate("/feedback", {
      state: { from: location.pathname, topic: PAID_LIMIT_TOPIC },
    });
  }

  return (
    <Modal
      className={c("confirm-dialog")}
      aria-labelledby="paid-limit-title"
      data-testid="paid-limit"
      onClose={onClose}
    >
      <h2 id="paid-limit-title">{t("Paid AI reached a limit")}</h2>
      <div className={c("confirm-body")}>
        <p>{message}</p>
        <p>
          <Text>
            {t(
              "**Get a refund:** your unused purchased credits go straight back to your card, sales tax included.",
            )}
          </Text>
        </p>
        <p>
          <Text>
            {t(
              "**Or report it:** tell us what you were doing, and we'll add **$5 of credits** (500) to your account once we've read it.",
            )}
          </Text>
        </p>
        {refund.kind === "done" && (
          <p role="status" data-testid="paid-limit-refunded">
            {refund.text}
          </p>
        )}
        {refund.kind === "error" && <p role="alert">{refund.text}</p>}
      </div>
      <div className={c("row confirm-actions")}>
        <Button onClick={onClose}>{t("Close")}</Button>
        <Button
          data-testid="paid-limit-refund"
          disabled={refund.kind === "busy" || refund.kind === "done"}
          onClick={() => void askRefund()}
        >
          {refund.kind === "busy"
            ? t("Refunding…")
            : t("Refund unused credits")}
        </Button>
        <Button
          variant="primary"
          data-testid="paid-limit-report"
          onClick={report}
        >
          {t("Report it, get $5 of credits")}
        </Button>
      </div>
    </Modal>
  );
}
