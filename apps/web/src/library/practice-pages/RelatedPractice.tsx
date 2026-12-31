import { t } from "../../i18n";
import type { Category } from "@practice-lab/protocol";
import { LISTED_PRACTICE_PAGES, type PracticePage, type Skill } from "./seo";
import { PopularTools } from "../templates/PopularTools";
import { Section } from "../../ui";

/** The skills each community category practices, best match first. */
const CATEGORY_SKILLS: Record<Category, Skill[]> = {
  Metronome: ["timing", "rhythm"],
  "Play-along": ["timing", "harmony", "rhythm"],
  Rhythm: ["rhythm", "timing"],
  "Ear training": ["ear", "pitch"],
  Technique: ["focus", "timing", "guitar", "piano"],
  "Sight-reading": ["reading"],
  Theory: ["harmony", "reading"],
};

/** A community tool's instrument tag, as a practice page skill. */
const INSTRUMENT_SKILL: Record<string, Skill> = {
  guitar: "guitar",
  bass: "guitar",
  "piano and keys": "piano",
};

/**
 * Built-in practice pages that suit a community tool: ones that practice its category's skills,
 * with tools for its instrument ranked ahead. Stable order, at most `limit`.
 */
export function relatedPracticePages(
  category: Category,
  instrument?: string,
  limit = 3,
): PracticePage[] {
  const wanted = CATEGORY_SKILLS[category] ?? [];
  const extra = instrument ? INSTRUMENT_SKILL[instrument] : undefined;
  const fit = (page: PracticePage) =>
    wanted.reduce(
      (sum, skill, i) =>
        sum + (page.skills.includes(skill) ? (i === 0 ? 4 : 2) : 0),
      0,
    );
  // Only pages that practice the category count; the instrument then lifts the ones for it.
  return LISTED_PRACTICE_PAGES.map((page, index) => ({
    page,
    index,
    fit: fit(page),
    score: fit(page) + (extra && page.skills.includes(extra) ? 3 : 0),
  }))
    .filter((s) => s.fit >= 2)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, limit)
    .map((s) => s.page);
}

/**
 * Under a community tool: free built-in tools for the same kind of practice. Plain links, so the
 * pre-rendered page ties the community into the rest of the site for search engines too. Loaded on
 * its own so the practice-page data stays out of the community page's first download.
 */
export function RelatedPractice({
  category,
  instrument,
}: {
  category: Category;
  instrument?: string;
}) {
  const pages = relatedPracticePages(category, instrument);
  if (!pages.length) return null;
  return (
    <Section
      title={t("Free tools for the same practice")}
      headingId="related-title"
      data-testid="related-practice"
    >
      <PopularTools testId="related-practice-links" pages={pages} />
    </Section>
  );
}
