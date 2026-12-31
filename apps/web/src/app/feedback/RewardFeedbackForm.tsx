import { useEffect, useState, type ReactNode } from "react";
import { timeAgo } from "../../library/export/files";
import { FREE_API } from "../../services/ai/builds/generation";
import {
  RewardFeedbackError,
  myRewardFeedback,
  sendRewardFeedback,
  type RewardFeedback,
  type RewardTopic,
} from "../../services/credits/reward-feedback";
import { classes } from "../interaction/classes";
import { FEEDBACK_FORM } from "./feedback-form";
import { explainError } from "../load-state";
import { deliverFeedback } from "./public-feedback";
import { useServices } from "../services";
import { explainSignInError } from "../account/sign-in-error";
import styles from "./ContactForm.module.css";
import { Button, Card, Field, Notice, Section } from "../../ui";
import { msg, t } from "../../i18n";
import { Text } from "../text/RichText";

const c = classes(styles);

const STATUS: Record<RewardFeedback["status"], string> = {
  new: msg("Waiting to be read"),
  awarded: msg("Used: credits added"),
  declined: msg("Read, not used this time"),
};

/**
 * Feedback that can earn credits (the promotion banner, the paid-limit report). It goes to the
 * Worker with the account attached, so staff can award credits from the admin page; an email copy
 * through Formspree tells the maintainer it came in. Signed out, it asks to sign in first.
 */
export function RewardFeedbackForm({
  topic,
  page,
  intro,
  initialMessage = "",
  sendLabel = t("Send feedback"),
  sent,
}: {
  topic: RewardTopic;
  page: string;
  intro: ReactNode;
  initialMessage?: string;
  sendLabel?: string;
  sent: ReactNode;
}) {
  const { auth, user } = useServices();
  const [message, setMessage] = useState(initialMessage);
  const [state, setState] = useState<
    { kind: "idle" | "sending" | "sent" } | { kind: "error"; message: string }
  >({ kind: "idle" });
  const [mine, setMine] = useState<RewardFeedback[] | null>(null);
  const [signInError, setSignInError] = useState("");

  useEffect(() => {
    if (user.isGuest) return;
    let live = true;
    void auth
      .idToken()
      .then((token) => (token ? myRewardFeedback(token) : []))
      .then(
        (items) => live && setMine(items),
        () => live && setMine([]),
      );
    return () => {
      live = false;
    };
  }, [auth, user.id, user.isGuest]);

  if (!FREE_API)
    return (
      <p className={c("muted")}>
        {t("Feedback rewards aren't set up on this copy of Practice Lab.")}
      </p>
    );

  if (user.isGuest) {
    return (
      <div className={c("feedback-form")}>
        {intro}
        <p>{t("Sign in first, so the credits reach your account.")}</p>
        <div className={c("row")}>
          <Button
            variant="primary"
            data-testid="reward-sign-in"
            onClick={() => {
              setSignInError("");
              auth
                .signIn()
                .catch((e: unknown) =>
                  setSignInError(explainSignInError(e) ?? ""),
                );
            }}
          >
            {t("Sign in")}
          </Button>
        </div>
        {signInError && (
          <p className={c("error")} role="alert">
            {signInError}
          </p>
        )}
      </div>
    );
  }

  async function send() {
    setState({ kind: "sending" });
    try {
      const token = await auth.idToken();
      if (!token) throw new RewardFeedbackError(t("Sign in again, then send."));
      const saved = await sendRewardFeedback(token, {
        topic,
        message,
        ...(page ? { page } : {}),
      });
      setMine((current) => [saved, ...(current ?? [])]);
      setState({ kind: "sent" });
      // What was typed while it was on its way stays.
      setMessage((now) => (now === message ? "" : now));
      // A heads-up email for the maintainer; the feedback is already saved, so a failure here is fine. It doesn't say
      // whose it is: the admin page does, until the account is deleted, and a sent email can't forget.
      if (FEEDBACK_FORM) {
        void deliverFeedback({
          formId: FEEDBACK_FORM,
          api: FREE_API,
          fileIssue: false,
          message: saved.message,
          email: "",
          page,
          subject: `Practice Lab: feedback for credits (${topic})`,
          extra: {},
        }).catch(() => {});
      }
    } catch (error) {
      setState({
        kind: "error",
        message:
          error instanceof RewardFeedbackError
            ? error.message
            : explainError(error),
      });
    }
  }

  return (
    <>
      <form
        className={c("feedback-form")}
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        {intro}
        {state.kind === "sent" && (
          <Notice tone="good" className={c("feedback-sent")} role="status">
            {sent}
          </Notice>
        )}
        <Field label={t("Your feedback")}>
          <textarea
            required
            rows={8}
            maxLength={5000}
            value={message}
            data-testid="reward-message"
            onChange={(event) => {
              setMessage(event.target.value);
              if (state.kind === "sent") setState({ kind: "idle" });
            }}
          />
        </Field>
        <div className={c("row")}>
          <Button
            type="submit"
            variant="primary"
            data-testid="reward-send"
            disabled={state.kind === "sending" || !message.trim()}
          >
            {state.kind === "sending" ? t("Sending…") : sendLabel}
          </Button>
          {state.kind === "error" && (
            <span className={c("error")} role="alert">
              {t("Couldn't send: {error}", { error: state.message })}
            </span>
          )}
        </div>
        <p className={c("muted small")}>
          {t(
            "Your account is attached so the credits reach you. Only the people who run Practice Lab read it; it isn't posted anywhere.",
          )}
        </p>
      </form>
      {mine && mine.length > 0 && (
        <Section
          title={t("Your feedback")}
          headingId="reward-mine-title"
          data-testid="reward-mine"
        >
          <ul className={c("reward-mine")}>
            {mine.map((item) => (
              <Card as="li" pad="sm" key={item.id}>
                <span className={c("muted small")}>
                  {timeAgo(item.createdAt)} ·{" "}
                  {item.status === "awarded" && item.awardedCredits
                    ? t("Used: {count} credits added", {
                        count: item.awardedCredits,
                      })
                    : t(STATUS[item.status])}
                </span>
                <p>
                  {item.message.length > 200
                    ? `${item.message.slice(0, 199)}…`
                    : item.message}
                </p>
              </Card>
            ))}
          </ul>
          <p className={c("muted small")}>
            <Text>
              {t(
                "Credits you're given show in [Settings › Plan & billing](/settings#billing).",
              )}
            </Text>
          </p>
        </Section>
      )}
    </>
  );
}
