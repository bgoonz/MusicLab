import { useEffect, useState } from "react";
import { useServices } from "../app/services";
import { RATING_MAX, REVIEW_MAX_CHARS, formatRating, publicName, type RatingSummary, type Review } from "../services/community";
import { classes } from "../app/classes";
import styles from "./Ratings.module.css";

const c = classes(styles);

/** Ten stars, filled up to `value`. */
export function Stars({ value, size = "small" }: { value: number | null; size?: "small" | "large" }) {
  const filled = value === null ? 0 : Math.round(value);
  return (
    <span className={c(`stars ${size}`)} aria-hidden="true">
      {Array.from({ length: RATING_MAX }, (_, i) => <span key={i} className={c(i < filled ? "on" : "")}>★</span>)}
    </span>
  );
}

/** "★ 8.4 / 10 · 12 ratings", compact for cards. */
export function RatingBadge({ summary }: { summary: RatingSummary | null | undefined }) {
  if (!summary) return <span className={c("rating-badge muted")}>…</span>;
  if (!summary.count) return <span className={c("rating-badge muted")}>No ratings yet</span>;
  return (
    <span className={c("rating-badge")} aria-label={`Rated ${formatRating(summary.average)} out of ${RATING_MAX} by ${summary.count} ${summary.count === 1 ? "person" : "people"}`}>
      <span className={c("star")}>★</span> {formatRating(summary.average)}<span className={c("muted")}>/{RATING_MAX} · {summary.count} {summary.count === 1 ? "rating" : "ratings"}</span>
    </span>
  );
}

/** Choose a rating from 1 to 10 with stars (keyboard: arrow keys). */
function StarInput({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  const [hover, setHover] = useState<number | null>(null);
  const shown = hover ?? value;
  return (
    <div className={c("star-input")} role="radiogroup" aria-label={`Your rating out of ${RATING_MAX}`} onMouseLeave={() => setHover(null)}>
      {Array.from({ length: RATING_MAX }, (_, i) => {
        const rating = i + 1;
        return (
          <button
            key={rating}
            type="button"
            role="radio"
            aria-checked={value === rating}
            aria-label={`${rating} out of ${RATING_MAX}`}
            tabIndex={value === rating || (value === 0 && rating === 1) ? 0 : -1}
            className={c(rating <= shown ? "on" : "")}
            onMouseEnter={() => setHover(rating)}
            onClick={() => onChange(rating)}
            onKeyDown={(event) => {
              if (event.key === "ArrowRight" || event.key === "ArrowUp") { event.preventDefault(); onChange(Math.min(RATING_MAX, (value || 0) + 1)); }
              if (event.key === "ArrowLeft" || event.key === "ArrowDown") { event.preventDefault(); onChange(Math.max(1, (value || 2) - 1)); }
            }}
          >
            ★
          </button>
        );
      })}
      <span className={c("star-value")}>{shown ? `${shown}/${RATING_MAX}` : ""}</span>
    </div>
  );
}

/**
 * Ratings and reviews for one public tool (or post: `subject`): the average out of 10, your own
 * rating and review, and what others wrote. `ownerId` hides the form from its publisher.
 */
export function Ratings({ toolKey, ownerId, onChange, subject = "tool" }: { toolKey: string; ownerId?: string; onChange?: (summary: RatingSummary) => void; subject?: "tool" | "post" }) {
  const { community, user, auth } = useServices();
  const [summary, setSummary] = useState<RatingSummary | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [rating, setRating] = useState(0);
  const [text, setText] = useState("");
  const [state, setState] = useState<{ kind: "idle" | "saving" | "saved" } | { kind: "error"; message: string }>({ kind: "idle" });
  const mine = reviews.find((r) => r.uid === user.id);
  const canWrite = community.canWrite(user);
  const isOwner = ownerId !== undefined && ownerId === user.id;

  async function refresh() {
    const [nextSummary, list] = await Promise.all([community.summary(toolKey), community.reviews(toolKey, 50)]);
    setSummary(nextSummary);
    setReviews(list);
    onChange?.(nextSummary);
    return list;
  }

  useEffect(() => {
    let live = true;
    setSummary(null);
    void refresh().then((list) => {
      if (!live) return;
      // A rating picked before signing in stays until there's a saved one to show instead.
      const own = list.find((r) => r.uid === user.id);
      if (own) {
        setRating(own.rating);
        setText(own.text);
      }
    }).catch(() => live && setSummary({ average: null, count: 0 }));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toolKey, community, user.id]);

  async function save() {
    if (!rating) return;
    if (!canWrite) {
      setState({ kind: "idle" });
      await auth.signIn().catch((error: unknown) => {
        const code = (error as { code?: string }).code ?? "";
        if (!code.includes("popup-closed") && !code.includes("cancelled")) setState({ kind: "error", message: (error as Error).message });
      });
      return;
    }
    setState({ kind: "saving" });
    try {
      await community.saveReview({ toolKey, uid: user.id, name: publicName(user), rating, text });
      await refresh();
      setState({ kind: "saved" });
    } catch (error) {
      setState({ kind: "error", message: (error as Error).message });
    }
  }

  async function remove() {
    await community.removeReview(toolKey, user.id);
    setRating(0);
    setText("");
    setState({ kind: "idle" });
    await refresh();
  }

  return (
    <section className={c("ratings")} aria-labelledby={`ratings-${toolKey}`} data-testid="ratings">
      <div className={c("ratings-head")}>
        <h2 id={`ratings-${toolKey}`}>Ratings and reviews</h2>
        {summary && (
          <div className={c("ratings-summary")} data-testid="rating-summary">
            <strong>{formatRating(summary.average)}</strong><span className={c("muted")}>/{RATING_MAX}</span>
            <Stars value={summary.average} />
            <span className={c("muted small")}>{summary.count === 0 ? "No ratings yet" : `${summary.count} ${summary.count === 1 ? "rating" : "ratings"}`}</span>
          </div>
        )}
      </div>

      {isOwner ? (
        <p className={c("muted small")}>{subject === "post" ? "You wrote this post" : "You published this tool"}, so you can't rate it.</p>
      ) : (
        <form className={c("review-form")} onSubmit={(event) => { event.preventDefault(); void save(); }}>
          <span className={c("small")}>{mine ? "Your rating" : `Rate this ${subject}: tap a star from 1 to ${RATING_MAX}`}</span>
          <StarInput value={rating} onChange={(value) => { setRating(value); setState({ kind: "idle" }); }} />
          <textarea rows={3} maxLength={REVIEW_MAX_CHARS} value={text} placeholder="What did it help you practice? (optional)" data-testid="review-text"
            onChange={(event) => { setText(event.target.value); setState({ kind: "idle" }); }} />
          <div className={c("row")}>
            <button type="submit" className={c("primary")} data-testid="save-review" disabled={!rating || state.kind === "saving"}>
              {!canWrite ? "Sign in to post" : mine ? "Update review" : "Post review"}
            </button>
            {!canWrite && <span className={c("muted small")}>Ratings are posted under your first name.</span>}
            {mine && <button type="button" onClick={() => void remove()}>Delete my review</button>}
            {state.kind === "saved" && <span className={c("muted small")} role="status">Thanks! Your review is posted as {publicName(user)}.</span>}
            {state.kind === "error" && <span className={c("error small")} role="alert">{state.message}</span>}
          </div>
        </form>
      )}

      {reviews.filter((r) => r.text).length > 0 && (
        <ul className={c("review-list")} data-testid="reviews">
          {reviews.filter((r) => r.text).map((review) => (
            <li key={review.id}>
              <div className={c("review-head")}>
                <strong>{review.name}</strong>
                <span className={c("small")}><span className={c("star")}>★</span> {review.rating}/{RATING_MAX}</span>
                <span className={c("muted small")}>{new Date(review.updatedAt).toLocaleDateString()}</span>
              </div>
              <p>{review.text}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
