import { Link } from "react-router";
import { pageBySlug, type PracticePage } from "./seo";
import { classes } from "../app/classes";
import styles from "./PopularTools.module.css";

const c = classes(styles);

/** Free tools that work with no account, in the order a new visitor is most likely to want them. */
const POPULAR = [
  "metronome-with-silent-bars",
  "interval-ear-training",
  "chromatic-tuner",
  "online-drum-machine",
  "guitar-fretboard-notes",
  "chord-ear-training",
];

export const popularPages = (): PracticePage[] =>
  POPULAR.map(pageBySlug).filter((page): page is PracticePage => Boolean(page));

/**
 * A grid of free practice tools, each a plain link to its /practice page with a one-line description.
 * Pre-rendered, so search engines and visitors both get real links to the tools.
 */
export function PopularTools({
  testId = "popular-tools",
  pages = popularPages(),
}: {
  testId?: string;
  pages?: PracticePage[];
}) {
  if (!pages.length) return null;
  return (
    <ul className={c("popular")} data-testid={testId}>
      {pages.map((page) => (
        <li key={page.slug}>
          <Link to={`/practice/${page.slug}`} className={c("popular-card")}>
            <strong>{page.searchTitle ?? page.title}</strong>
            <span>{page.description}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
