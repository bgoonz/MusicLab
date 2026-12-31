import { t } from "../../i18n";
import { Link } from "react-router";
import { pageBySlug, type PracticePage } from "../practice-pages/seo";
import { classes } from "../../app/interaction/classes";
import { Art } from "../../art/Art";
import { TEMPLATE_ART } from "../../art/templates";
import styles from "./PopularTools.module.css";
import { useListedTemplates } from "./useTemplateStatus";

const c = classes(styles);

/** Free tools that work with no account, in the order a new visitor is most likely to want them. */
const POPULAR = [
  "online-metronome",
  "interval-ear-training",
  "chromatic-tuner",
  "online-drum-machine",
  // Fretboard Shapes (Fretboard Finder joined it, 11 December 2026).
  "guitar-fretboard-intervals-chords",
  // In chord ear training's place: that is the Ear Trainer's Chords now, the first entry above.
  "note-reading-practice",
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
  // Templates an admin hid or deleted drop out (admins still see hidden ones).
  const { listed } = useListedTemplates();
  const shown = pages.filter((page) => listed(page.file));
  if (!shown.length) return null;
  return (
    <ul className={c("popular")} data-testid={testId}>
      {shown.map((page) => (
        <li key={page.slug}>
          <Link to={`/practice/${page.slug}`} className={c("popular-card")}>
            {TEMPLATE_ART[page.file] && (
              <Art
                drawing={TEMPLATE_ART[page.file]!}
                className={c("popular-art")}
              />
            )}
            <strong>{t(page.searchTitle ?? page.title)}</strong>
            <span>{t(page.description)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
