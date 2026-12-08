import {
  RATING_MAX,
  formatRating,
  type RatingSummary,
} from "../services/community";
import { classes } from "../app/classes";
import styles from "./Ratings.module.css";

const c = classes(styles);

/** "★ 8.4 / 10 · 12 ratings", compact for cards. */
export function RatingBadge({
  summary,
}: {
  summary: RatingSummary | null | undefined;
}) {
  if (!summary) return <span className={c("rating-badge muted")}>…</span>;
  if (!summary.count)
    return <span className={c("rating-badge muted")}>No ratings yet</span>;
  return (
    <span
      className={c("rating-badge")}
      aria-label={`Rated ${formatRating(summary.average)} out of ${RATING_MAX} by ${summary.count} ${summary.count === 1 ? "person" : "people"}`}
    >
      <span className={c("star")}>★</span> {formatRating(summary.average)}
      <span className={c("muted")}>
        /{RATING_MAX} · {summary.count}{" "}
        {summary.count === 1 ? "rating" : "ratings"}
      </span>
    </span>
  );
}
