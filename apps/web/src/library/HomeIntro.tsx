import { t } from "../i18n";
import { Link } from "react-router";
import { listedPracticeCount } from "./practice-pages/practice-routes";
import { SITE_NAME } from "./practice-pages/site-meta";
import { PopularTools } from "./templates/PopularTools";
import { Icon } from "../app/frame/icons";
import { classes } from "../app/interaction/classes";
import styles from "./HomeIntro.module.css";

const c = classes(styles);

/**
 * For visitors who aren't signed in, at the foot of home: what Practice Lab Music is, in plain words, with
 * links to the free tools. Folded to its question, so home stays two sections (Bryan, 19 December); the words
 * are in the page either way, so a search for the site finds them. Nothing here may import practice-pages/seo.ts:
 * every practice page's text would come with it.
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
          {t("All {count} free tools", { count: listedPracticeCount() })}
        </Link>
      </p>
      <PopularTools testId="home-popular" />
    </details>
  );
}
