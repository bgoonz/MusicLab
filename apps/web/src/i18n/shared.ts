import { CATEGORIES, GLOSSARY, parseToolFile } from "@practice-lab/protocol";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { isTemplateAvailable } from "../../../../templates/feature-flags";
import { ABOUT_FAQ, GUIDES_FAQ } from "../app/credits/public-faq";
import {
  APP_HOME_DESCRIPTION,
  APP_HOME_TITLE,
  HOME_DESCRIPTION,
  HOME_TITLE,
  TEMPLATES_DESCRIPTION,
  TEMPLATES_TITLE,
} from "../library/practice-pages/site-meta";
import { PRACTICE_PAGES, SKILL_NAMES, firstPracticeStep } from "../library/practice-pages/seo";

/**
 * Text the app shows with `t(value)` that is written in modules it can't mark with msg(): the shared
 * protocol package (the Worker reads the same words), and the SEO and site modules the pre-render
 * imports in Node. Listed here so the catalog check knows them (extract.ts). Node only, like extract.ts.
 *
 * Only what a page actually shows belongs here; the search-only fields (a practice page's `detail`,
 * structured data) stay English.
 *
 * The templates' manifests (templates/*.html) are listed too: the app shows a template's description with
 * `t()`, and its instructions ("How to practice") too, so changing either in a template means translating it again (`npx tsx scripts/i18n.ts todo`). Titles
 * are tool names and stay English.
 */
export function sharedMessages(
  add: (file: string, ...texts: string[]) => void,
): void {
  add(
    "library/practice-pages/site-meta.ts",
    HOME_TITLE,
    HOME_DESCRIPTION,
    APP_HOME_TITLE,
    APP_HOME_DESCRIPTION,
    TEMPLATES_TITLE,
    TEMPLATES_DESCRIPTION,
  );
  add("library/practice-pages/seo.ts", ...CATEGORIES, ...Object.values(SKILL_NAMES));
  for (const page of PRACTICE_PAGES) {
    add(
      "library/practice-pages/seo.ts",
      page.title,
      page.description,
      page.trains,
      page.example,
      firstPracticeStep(page, false),
      firstPracticeStep(page, true),
    );
    if (page.searchTitle) add("library/practice-pages/seo.ts", page.searchTitle);
    if (page.guide) add("library/practice-pages/seo.ts", page.guide.label);
  }
  for (const faq of Object.values(ABOUT_FAQ))
    add("app/credits/public-faq.ts", faq.question, faq.answer);
  for (const faq of GUIDES_FAQ)
    add("app/credits/public-faq.ts", faq.question, faq.answer, faq.label);
  for (const { term, meaning } of GLOSSARY)
    add("guides/glossary.ts", term, meaning);
  for (const [file, manifest] of templateManifests())
    add(
      `templates/${file}.html`,
      manifest.description,
      ...(manifest.instructions ? [manifest.instructions] : []),
    );
}

const TEMPLATES_DIR = fileURLToPath(
  new URL("../../../../templates/", import.meta.url),
);

/** The listed templates' manifests, by file name, in file order. */
function templateManifests() {
  return readdirSync(TEMPLATES_DIR)
    .filter((name) => name.endsWith(".html"))
    .map((name) => name.replace(/\.html$/, ""))
    .filter(isTemplateAvailable)
    .sort()
    .map(
      (file) =>
        [
          file,
          parseToolFile(readFileSync(`${TEMPLATES_DIR}${file}.html`, "utf8"))
            .manifest,
        ] as const,
    );
}
