import { CATEGORIES } from "@practice-lab/protocol";
import { ABOUT_FAQ } from "../app/public-faq";
import {
  APP_HOME_DESCRIPTION,
  APP_HOME_TITLE,
  HOME_DESCRIPTION,
  HOME_TITLE,
  TEMPLATES_DESCRIPTION,
  TEMPLATES_TITLE,
} from "../library/site-meta";
import { PRACTICE_PAGES, SKILL_NAMES, firstPracticeStep } from "../library/seo";

/**
 * Text the app shows with `t(value)` that is written in modules it can't mark with msg(): the shared
 * protocol package (the Worker reads the same words), and the SEO and site modules the pre-render
 * imports in Node. Listed here so the catalog check knows them (extract.ts). Node only, like extract.ts.
 *
 * Only what a page actually shows belongs here; the search-only fields (a practice page's `detail`,
 * structured data) stay English.
 */
export function sharedMessages(
  add: (file: string, ...texts: string[]) => void,
): void {
  add(
    "library/site-meta.ts",
    HOME_TITLE,
    HOME_DESCRIPTION,
    APP_HOME_TITLE,
    APP_HOME_DESCRIPTION,
    TEMPLATES_TITLE,
    TEMPLATES_DESCRIPTION,
  );
  add("library/seo.ts", ...CATEGORIES, ...Object.values(SKILL_NAMES));
  for (const page of PRACTICE_PAGES) {
    add(
      "library/seo.ts",
      page.title,
      page.description,
      page.trains,
      page.example,
      firstPracticeStep(page, false),
      firstPracticeStep(page, true),
    );
    if (page.searchTitle) add("library/seo.ts", page.searchTitle);
    if (page.guide) add("library/seo.ts", page.guide.label);
  }
  for (const faq of Object.values(ABOUT_FAQ))
    add("app/public-faq.ts", faq.question, faq.answer);
}
