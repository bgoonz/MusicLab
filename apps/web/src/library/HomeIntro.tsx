import { t } from "../i18n";
import { Link } from "react-router";
import { LISTED_PRACTICE_PAGES, SITE_NAME } from "./practice-pages/seo";
import { PopularTools } from "./templates/PopularTools";
import { Icon } from "../app/frame/icons";
import { classes } from "../app/interaction/classes";
import styles from "./HomeIntro.module.css";

const c = classes(styles);

/**
 * For visitors who aren't signed in, at the foot of home: what Practice Lab Music is, in plain words, with
 * links to the free tools. Folded to its question, so home stays two sections (Bryan, 19 December); the words
 * are in the page either way, so a search for the site finds them. Loaded on its own so the practice-page
 * data stays out of the home page's first download.
 */
export function HomeIntro({ aiOff }: { aiOff: boolean }) {
  return (
    <details className={c("intro")} data-testid="home-intro">
      <summary>
        <h2>{t("What is {site}?", { site: SITE_NAME })}</h2>
        <Icon name="more" size={18} />
      </summary>
      <p>
        {t(
          "{site} is a free, browser-based practice lab for musicians: metronomes, ear trainers, tuners, rhythm and reading drills you can open with no account, plus routines that give each drill a few minutes and a calendar to plan your week.",
          { site: SITE_NAME },
        )}{" "}
        {!aiOff &&
          `${t("When no ready-made tool fits, describe the drill and AI builds one for you.")} `}
        <Link to="/about">{t("More about Practice Lab")}</Link> ·{" "}
        <Link to="/templates">
          {t("All {count} free tools", { count: LISTED_PRACTICE_PAGES.length })}
        </Link>
      </p>
      <PopularTools testId="home-popular" />
    </details>
  );
}
