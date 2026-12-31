import { useState, type ReactNode } from "react";
import { IS_NATIVE } from "../../platform";
import { FREE_API } from "../../services/ai/builds/generation";
import {
  PictureCamera,
  PromptPictureList,
  usePromptImages,
  type PromptImageControls,
} from "../../workshop/request/PromptPictures";
import { classes } from "../interaction/classes";
import {
  deliverFeedback,
  deliverPictures,
  messageHasSecret,
  type FeedbackDelivery,
} from "./public-feedback";
import { FEEDBACK_FORM } from "./feedback-form";
import styles from "./ContactForm.module.css";
import { Button, Field, MicButton, Notice } from "../../ui";
import { t } from "../../i18n";

const c = classes(styles);

const MAX_MESSAGE = 5000;

/**
 * Pictures need the Worker, which emails them. Not in the phone apps yet: Apple's privacy answers and the camera
 * permission's words don't cover them (docs/features/app/feedback-pictures.md).
 */
const PICTURES_OK = Boolean(FREE_API) && !IS_NATIVE;

type SendState =
  | { kind: "idle" }
  | { kind: "sending" }
  | { kind: "error"; message: string }
  | { kind: "sent"; delivery: FeedbackDelivery };

interface ContactFormProps {
  /** Subject line of the email Formspree sends. */
  subject: string;
  /** The page the message is about, included so replies have context. */
  page?: string;
  intro?: ReactNode;
  messageLabel?: string;
  sendLabel?: string;
  /** Shown above the form once a message is sent; the form stays, empty, for another one. */
  sent: ReactNode;
  /** Also file the message (never the email) as a public GitHub issue, so requests become a work queue. */
  fileIssue?: boolean;
  /** Text the message box starts with. */
  initialMessage?: string;
  /** Extra fields for the email only (never the public issue), e.g. the account to credit. */
  extra?: Record<string, string>;
  /** Speak the message, and add pictures (emailed privately, never in the public issue). */
  speakAndShow?: boolean;
}

/** The message box with the home builder's microphone and camera in its corner. Field gives it its id. */
function MessageBox({
  value,
  onChange,
  pictures,
  disabled,
  ...box
}: {
  value: string;
  onChange: (text: string) => void;
  /** Leave out for a plain box. */
  pictures?: PromptImageControls;
  disabled: boolean;
  id?: string;
}) {
  const textarea = (
    <textarea
      {...box}
      required
      rows={7}
      maxLength={MAX_MESSAGE}
      value={value}
      data-testid="feedback-message"
      onChange={(event) => onChange(event.target.value)}
      onPaste={PICTURES_OK && !disabled ? pictures?.onPaste : undefined}
    />
  );
  if (!pictures) return textarea;
  return (
    <div className={c("message-box")}>
      {textarea}
      <span className={c("message-tools")}>
        <MicButton
          value={value}
          onChange={(text) => onChange(text.slice(0, MAX_MESSAGE))}
          label={t("Speak your message")}
          disabled={disabled}
        />
        {PICTURES_OK && (
          <PictureCamera
            images={pictures.images}
            busy={pictures.busy || disabled}
            add={pictures.add}
          />
        )}
      </span>
    </div>
  );
}

/** A message (and optional reply email) sent straight to the maintainer through Formspree. */
export function ContactForm({
  subject,
  page = "",
  intro,
  messageLabel = t("Message"),
  sendLabel = t("Send"),
  sent,
  fileIssue = false,
  initialMessage = "",
  extra = {},
  speakAndShow = false,
}: ContactFormProps) {
  const [message, setMessage] = useState(initialMessage);
  const [email, setEmail] = useState("");
  const [state, setState] = useState<SendState>({ kind: "idle" });
  const pictures = usePromptImages();
  const showPictures = speakAndShow && PICTURES_OK;
  const sending = state.kind === "sending";
  /** The message whose pictures didn't go: trying again sends only the pictures. */
  const [unsent, setUnsent] = useState("");
  const [retry, setRetry] = useState<"" | "sending" | "sent">("");
  const busy = sending || retry === "sending";

  if (!FEEDBACK_FORM)
    return (
      <p className={c("muted")}>
        {t("The contact form isn't set up on this copy of Practice Lab.")}
      </p>
    );

  async function send() {
    setState({ kind: "sending" });
    setRetry("");
    const delivery = await deliverFeedback({
      formId: FEEDBACK_FORM,
      api: FREE_API,
      fileIssue,
      message,
      email,
      page,
      subject,
      extra,
      pictures: pictures.images,
    });
    // The pictures' email carries the message too, so it counts as delivered.
    if (!delivery.email.ok && !delivery.issue?.ok && !delivery.pictures?.ok) {
      const parts = [delivery.email.error];
      if (delivery.issue && !delivery.issue.ok)
        parts.push(delivery.issue.error);
      setState({ kind: "error", message: parts.join(" ") });
      return;
    }
    setState({ kind: "sent", delivery });
    // What was typed while it was on its way stays.
    setMessage((now) => (now === message ? "" : now));
    if (delivery.pictures) picturesDone(delivery.pictures.ok, message);
  }

  /** Pictures that didn't go stay, with the message they belong to. */
  function picturesDone(ok: boolean, text: string) {
    setUnsent(ok ? "" : text);
    if (ok) pictures.clear();
  }

  function removePicture(index: number) {
    if (busy) return;
    pictures.remove(index);
    // None left to try again: the next picture belongs to a new message.
    if (pictures.images.length === 1) setUnsent("");
  }

  async function sendPicturesAgain() {
    setRetry("sending");
    const { ok } = await deliverPictures({
      api: FREE_API,
      message: unsent,
      page,
      pictures: pictures.images,
    });
    picturesDone(ok, unsent);
    setRetry(ok ? "sent" : "");
  }

  return (
    <form
      className={c("feedback-form")}
      onSubmit={(event) => {
        event.preventDefault();
        void send();
      }}
      onDragOver={showPictures ? pictures.onDragOver : undefined}
      onDrop={
        showPictures
          ? (event) => (busy ? event.preventDefault() : pictures.onDrop(event))
          : undefined
      }
    >
      {intro}
      {state.kind === "sent" &&
        (state.delivery.email.ok || !state.delivery.issue?.ok) && (
          <Notice tone="good" className={c("feedback-sent")} role="status">
            {sent}
            {state.delivery.issue?.ok && (
              <p data-testid="feedback-issue">
                {t("Also filed as public GitHub issue #{number}.", {
                  number: state.delivery.issue.number,
                })}
              </p>
            )}
            {state.delivery.issue && !state.delivery.issue.ok && (
              <p data-testid="feedback-issue-error">
                {t(
                  "The public issue wasn't filed: {error} Your message was still delivered.",
                  { error: state.delivery.issue.error },
                )}
              </p>
            )}
          </Notice>
        )}
      {state.kind === "sent" &&
        !state.delivery.email.ok &&
        state.delivery.issue?.ok && (
          <Notice tone="good" className={c("feedback-sent")} role="status">
            <p data-testid="feedback-issue">
              {t(
                "Filed as public GitHub issue #{number}. The email didn't send: {error}",
                {
                  number: state.delivery.issue.number,
                  error: state.delivery.email.error,
                },
              )}
            </p>
          </Notice>
        )}
      {unsent && pictures.images.length > 0 && !sending && (
        <Notice
          tone="bad"
          role="alert"
          data-testid="feedback-pictures-error"
          action={
            <Button
              data-testid="feedback-pictures-again"
              disabled={busy || pictures.busy}
              onClick={() => void sendPicturesAgain()}
            >
              {retry === "sending"
                ? t("Sending…")
                : t("Send the pictures again")}
            </Button>
          }
        >
          {t("Your message was sent, but not the pictures.")}
        </Notice>
      )}
      {retry === "sent" && (
        <Notice tone="good" role="status" data-testid="feedback-pictures-sent">
          {t("The pictures were sent.")}
        </Notice>
      )}
      <Field label={messageLabel}>
        <MessageBox
          value={message}
          onChange={(text) => {
            setMessage(text);
            if (state.kind === "sent") setState({ kind: "idle" });
          }}
          pictures={speakAndShow ? pictures : undefined}
          disabled={busy}
        />
      </Field>
      {showPictures && (
        <div className={c("message-pictures")} data-testid="feedback-pictures">
          {pictures.images.length > 0 || pictures.error ? (
            <PromptPictureList
              images={pictures.images}
              error={pictures.error}
              remove={removePicture}
              describe={(number) => t("Picture {number}", { number })}
            />
          ) : (
            <p className={c("muted small")}>
              {pictures.busy
                ? t("Reading picture…")
                : t(
                    "Add up to 3 pictures, such as screenshots: press the camera, or paste or drop them here.",
                  )}
            </p>
          )}
        </div>
      )}
      <Field
        label={
          <>
            {t("Your email")}{" "}
            <span className={c("muted")}>
              {t("(optional, if you'd like a reply)")}
            </span>
          </>
        }
      >
        <input
          type="email"
          maxLength={200}
          value={email}
          autoComplete="email"
          onChange={(event) => setEmail(event.target.value)}
        />
      </Field>
      <div className={c("row")}>
        <Button
          type="submit"
          variant="primary"
          data-testid="feedback-send"
          disabled={busy || pictures.busy || !message.trim()}
        >
          {sending ? t("Sending…") : sendLabel}
        </Button>
        {state.kind === "error" && (
          <span className={c("error")} role="alert">
            {t("Couldn't send: {error}", { error: state.message })}
          </span>
        )}
      </div>
      {fileIssue && messageHasSecret(message) && (
        <p className={c("error small")} role="status">
          {t(
            "This looks like a key or token. It will be emailed privately and will not be posted on GitHub. Take it out if you didn't mean to include it.",
          )}
        </p>
      )}
      <p className={c("muted small")}>
        {t(
          "Sent with Formspree. Your message and email (if you give one) are only used to read and answer it.",
        )}
        {fileIssue &&
          FREE_API &&
          ` ${t("The same message, without your email, is also posted as an issue on Practice Lab's public GitHub page. The email and the issue are sent separately, so one can succeed if the other doesn't. Leave out anything private, including keys.")}`}
      </p>
      {showPictures && (
        <p className={c("muted small")}>
          {t(
            "Pictures are never posted. They are emailed privately to the person who builds Practice Lab, and only they see them.",
          )}
        </p>
      )}
    </form>
  );
}
