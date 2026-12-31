import { useEffect, useRef, useState, type FormEvent } from "react";
import { afterFirstTool } from "../services/after-startup";
import { Button, Card, Field } from "../ui";
import { useServices } from "../app/services";
import {
  RATING_MAX,
  REVIEW_MAX_CHARS,
  formatRating,
  publicName,
  type RatingSummary,
  type Review,
} from "../services/community/community";
import { classes } from "../app/interaction/classes";
import styles from "./Ratings.module.css";
import { explainSignInError } from "../app/account/sign-in-error";
import { explainActionError } from "../app/load-state";
import { showUndo } from "../app/interaction/undo-and-retry/undo";
import { intlLocale, t, tn } from "../i18n";
import { canBlock, useBlockPerson, useBlocking } from "./blocking";

// The badge has its own file so cards (on the home page) don't bring the whole ratings form with them.
export { RatingBadge } from "./RatingBadge";

const c = classes(styles);

/** Choose a rating from 1 to 10: a row of numbered buttons (keyboard: arrow keys, which take the focus along). */
export function ScoreInput({
  value,
  onChange,
}: {
  value: number;
  onChange: (value: number) => void;
}) {
  const move = (from: HTMLElement, next: number) => {
    onChange(next);
    (
      from.parentElement?.children[next - 1] as HTMLElement | undefined
    )?.focus();
  };
  return (
    <div
      className={c("score-input")}
      role="radiogroup"
      aria-label={t("Your rating out of {max}", { max: RATING_MAX })}
    >
      {Array.from({ length: RATING_MAX }, (_, i) => {
        const rating = i + 1;
        return (
          <button
            key={rating}
            type="button"
            role="radio"
            aria-checked={value === rating}
            aria-label={t("{rating} out of {max}", {
              rating,
              max: RATING_MAX,
            })}
            tabIndex={
              value === rating || (value === 0 && rating === 1) ? 0 : -1
            }
            className={c(
              value === rating ? "on" : rating < value ? "below" : "",
            )}
            onClick={() => onChange(rating)}
            onKeyDown={(event) => {
              if (event.key === "ArrowRight" || event.key === "ArrowUp") {
                event.preventDefault();
                move(
                  event.currentTarget,
                  Math.min(RATING_MAX, (value || 0) + 1),
                );
              }
              if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
                event.preventDefault();
                move(event.currentTarget, Math.max(1, (value || 2) - 1));
              }
            }}
          >
            {rating}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Ratings and reviews for one public tool (or post: `subject`): the average out of 10, your own
 * rating and review, and what others wrote. `ownerId` hides the form from its publisher.
 */
export function Ratings(props: RatingsProps) {
  // Another tool on the same page starts with an empty form: what was written is about the last one.
  return <RatingsOf key={props.toolKey} {...props} />;
}

interface RatingsProps {
  toolKey: string;
  ownerId?: string;
  onChange?: (summary: RatingSummary) => void;
  subject?: "tool" | "post";
}

export function RatingsOf({
  toolKey,
  ownerId,
  onChange,
  subject = "tool",
}: RatingsProps) {
  const { community, user, auth } = useServices();
  const [summary, setSummary] = useState<RatingSummary | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [rating, setRating] = useState(0);
  const [text, setText] = useState("");
  const [state, setState] = useState<
    { kind: "idle" | "saving" | "saved" } | { kind: "error"; message: string }
  >({ kind: "idle" });
  const [mine, setMine] = useState<Review | null>(null);
  /** The ratings couldn't be read: not the same as having none. */
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  const canWrite = community.canWrite(user);
  const isOwner = ownerId !== undefined && ownerId === user.id;
  // Reviews by people you blocked are hidden from you (blocking.tsx); the average still counts them.
  const { isBlocked } = useBlocking();
  const { dialog: blockDialog, askToBlock } = useBlockPerson();
  const written = reviews.filter((r) => r.text && !isBlocked(r.uid));

  async function refresh() {
    // Mine by itself: the list has only the newest.
    const [nextSummary, list, own] = await Promise.all([
      community.summary(toolKey),
      community.reviews(toolKey, 50),
      canWrite ? community.review(toolKey, user.id) : null,
    ]);
    setSummary(nextSummary);
    setReviews(list);
    setMine(own);
    setFailed(false);
    onChange?.(nextSummary);
    return own;
  }

  const writer = useRef(user);
  /** What was changed here since the reading began: your review, arriving late, doesn't replace it. */
  const touched = useRef({ rating: false, text: false });
  useEffect(() => {
    let live = true;
    // A rating picked before signing in stays; one by another account goes with it.
    if (!writer.current.isGuest && writer.current.id !== user.id) {
      setRating(0);
      setText("");
      setState({ kind: "idle" });
    }
    writer.current = user;
    touched.current = { rating: false, text: false };
    setSummary(null);
    setMine(null);
    setFailed(false);
    const cancel = afterFirstTool(() => {
      void refresh()
        .then((own) => {
          if (!live) return;
          // A rating picked before signing in stays until there's a saved one to show instead.
          if (own && !touched.current.rating) setRating(own.rating);
          if (own && !touched.current.text) setText(own.text);
        })
        .catch(() => live && setFailed(true));
    });
    return () => {
      cancel();
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refresh is rebuilt each render; reload for another tool or account only
  }, [toolKey, community, user.id, tries]);

  async function save() {
    if (!rating || (canWrite && summary === null)) return;
    if (!canWrite) {
      setState({ kind: "idle" });
      await auth.signIn().catch((error: unknown) => {
        const message = explainSignInError(error);
        if (message) setState({ kind: "error", message });
      });
      return;
    }
    setState({ kind: "saving" });
    try {
      const saved = await community.saveReview({
        toolKey,
        uid: user.id,
        name: publicName(user),
        rating,
        text,
      });
      setMine(saved);
      setReviews((list) => [saved, ...list.filter((r) => r.uid !== user.id)]);
      setState({ kind: "saved" });
    } catch (error) {
      setState({
        kind: "error",
        message: explainActionError(t("Couldn't save your review."), error),
      });
      return;
    }
    // Saved, even if the average can't be read again.
    await refresh().catch(() => {});
  }

  async function remove() {
    const removed = mine;
    setState({ kind: "saving" });
    try {
      await community.removeReview(toolKey, user.id);
    } catch (error) {
      setState({
        kind: "error",
        message: explainActionError(t("Couldn't delete your review."), error),
      });
      return;
    }
    setRating(0);
    setText("");
    setState({ kind: "idle" });
    // It is gone even if the list can't be read again: take it off the page here.
    setReviews((list) => list.filter((r) => r.uid !== user.id));
    setMine(null);
    await refresh().catch(() => {});
    // The review goes at once; Undo posts the same rating and words again.
    if (removed)
      showUndo({
        message: t("Your review was deleted."),
        onUndo: async () => {
          await community.saveReview({
            toolKey,
            uid: user.id,
            name: removed.name,
            rating: removed.rating,
            text: removed.text,
          });
          const own = await refresh();
          if (own) {
            setRating(own.rating);
            setText(own.text);
          }
        },
      });
  }

  return (
    <Card
      as="section"
      pad="lg"
      className={c("ratings")}
      aria-labelledby={`ratings-${toolKey}`}
      data-testid="ratings"
    >
      <div className={c("ratings-head")}>
        <h2 id={`ratings-${toolKey}`}>{t("Ratings and reviews")}</h2>
        {summary && (
          <div className={c("ratings-summary")} data-testid="rating-summary">
            {summary.count > 0 && (
              <strong>{formatRating(summary.average)}</strong>
            )}
            <span className={c("summary-count")}>
              {summary.count > 0 && `/${RATING_MAX} · `}
              {summary.count === 0
                ? t("No ratings yet")
                : tn(summary.count, "{count} rating", "{count} ratings")}
            </span>
          </div>
        )}
      </div>

      {failed ? (
        <div className={c("row")} role="alert">
          <span className={c("muted small")}>
            {t("The ratings couldn't be loaded.")}
          </span>
          <Button size="sm" onClick={() => setTries((n) => n + 1)}>
            {t("Try again")}
          </Button>
        </div>
      ) : isOwner ? (
        <p className={c("muted small")}>
          {subject === "post"
            ? t("You wrote this post, so you can't rate it.")
            : t("You published this tool, so you can't rate it.")}
        </p>
      ) : (
        <Card
          as="form"
          tone="sunken"
          className={c("review-form")}
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            void save();
          }}
        >
          <span className="field-label">
            {mine
              ? t("Your rating")
              : subject === "post"
                ? t("Rate this post from 1 to {max}", { max: RATING_MAX })
                : t("Rate this tool from 1 to {max}", { max: RATING_MAX })}
          </span>
          <ScoreInput
            value={rating}
            onChange={(value) => {
              setRating(value);
              touched.current.rating = true;
              setState({ kind: "idle" });
            }}
          />
          {/* The words come after the number: an unrated tool shows ten buttons and nothing to read. */}
          {(rating > 0 || state.kind !== "idle") && (
            <>
              <Field label={t("Short review")}>
                <textarea
                  id={`review-${toolKey}`}
                  rows={3}
                  maxLength={REVIEW_MAX_CHARS}
                  value={text}
                  placeholder={t("What did it help you practice? (optional)")}
                  data-testid="review-text"
                  onChange={(event) => {
                    setText(event.target.value);
                    touched.current.text = true;
                    setState({ kind: "idle" });
                  }}
                />
              </Field>
              <div className={c("row")}>
                <Button
                  type="submit"
                  variant="primary"
                  data-testid="save-review"
                  // Until your own review has been read, posting would write over it unseen.
                  disabled={
                    !rating ||
                    state.kind === "saving" ||
                    (canWrite && summary === null)
                  }
                >
                  {!canWrite
                    ? t("Sign in to post")
                    : mine
                      ? t("Update review")
                      : t("Post review")}
                </Button>
                {!canWrite && (
                  <span className={c("muted small")}>
                    {t("Ratings are posted under your first name.")}
                  </span>
                )}
                {mine && (
                  <Button
                    disabled={state.kind === "saving"}
                    onClick={() => void remove()}
                  >
                    {t("Delete my review")}
                  </Button>
                )}
                {state.kind === "saved" && (
                  <span className={c("muted small")} role="status">
                    {t("Thanks! Your review is posted as {name}.", {
                      name: publicName(user),
                    })}
                  </span>
                )}
                {state.kind === "error" && (
                  <span className={c("error small")} role="alert">
                    {state.message}
                  </span>
                )}
              </div>
            </>
          )}
        </Card>
      )}

      {blockDialog}
      {written.length > 0 && (
        <ul className={c("review-list")} data-testid="reviews">
          {written.map((review) => (
            <li key={review.id}>
              <span
                className={c("review-score")}
                aria-label={t("{rating} out of {max}", {
                  rating: review.rating,
                  max: RATING_MAX,
                })}
              >
                {review.rating}
              </span>
              <div className={c("review-body")}>
                <span className={c("review-head")}>
                  <strong>{review.name}</strong>{" "}
                  <span>
                    ·{" "}
                    {new Date(review.updatedAt).toLocaleDateString(
                      intlLocale(),
                    )}
                  </span>
                  {canBlock(review.uid, user.id) && (
                    <>
                      {" · "}
                      <Button
                        variant="link"
                        className={c("block-link")}
                        data-testid="block-reviewer"
                        onClick={() => void askToBlock(review.uid, review.name)}
                      >
                        {t("Block")}
                      </Button>
                    </>
                  )}
                </span>
                <p>{review.text}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
