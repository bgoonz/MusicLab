import { t } from "../i18n";
import { Link } from "react-router";
import { PRACTICE_PAGES, SITE_NAME } from "./seo";
import { PopularTools } from "./PopularTools";
import { Section } from "../ui";

/**
 * For visitors who aren't signed in, under the home page's builder: what Practice Lab Music is, in plain
 * words, with links to the free tools. It names the site, so a search for it finds the home page and its
 * tools. Loaded on its own so the practice-page data stays out of the home page's first download.
 */
export function HomeIntro({ aiOff }: { aiOff: boolean }) {
  return (
    <Section
      headingId="intro-title"
      title={t("What is {site}?", { site: SITE_NAME })}
      data-testid="home-intro"
      sub={
        <>
          {t(
            "{site} is a free, browser-based practice lab for musicians: metronomes, ear trainers, tuners, rhythm and reading drills you can open with no account, plus routines that give each drill a few minutes and a calendar to plan your week.",
            { site: SITE_NAME },
          )}{" "}
          {!aiOff &&
            `${t("When no ready-made tool fits, describe the drill and AI builds one for you.")} `}
          <Link to="/about">{t("More about Practice Lab")}</Link> ·{" "}
          <Link to="/templates">
            {t("All {count} free tools", { count: PRACTICE_PAGES.length })}
          </Link>
        </>
      }
    >
      <PopularTools testId="home-popular" />
    </Section>
  );
}
