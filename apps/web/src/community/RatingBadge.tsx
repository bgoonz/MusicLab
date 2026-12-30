import {
  RATING_MAX,
  formatRating,
  type RatingSummary,
} from "../services/community/community";
import { classes } from "../app/interaction/classes";
import { tn } from "../i18n";
import styles from "./Ratings.module.css";

const c = classes(styles);

/** "★ 8.4 / 10 · 12 ratings", compact for cards. Nothing until someone has rated. */
export function RatingBadge({
  summary,
}: {
  summary: RatingSummary | null | undefined;
}) {
  if (!summary?.count) return null;
  return (
    <span
      className={c("rating-badge")}
      aria-label={tn(
        summary.count,
        "Rated {rating} out of {max} by {count} person",
        "Rated {rating} out of {max} by {count} people",
        { rating: formatRating(summary.average), max: RATING_MAX },
      )}
    >
      <span className={c("star")}>★</span> {formatRating(summary.average)}
      <span className={c("muted")}>
        /{RATING_MAX} · {tn(summary.count, "{count} rating", "{count} ratings")}
      </span>
    </span>
  );
}
