import { Link } from "react-router";
import { useServices } from "../services";
import { BETA_FEATURES } from "@practice-lab/protocol";
import { IS_NATIVE } from "../../platform";
import { Art, type Drawing } from "../../art/Art";
import {
  bookArt,
  calendarArt,
  deviceArt,
  playArt,
  shareArt,
  timerArt,
} from "../../art/scenes";
import { useAiOff, useUserSettings } from "../settings/settings";
import { useHiddenPaths, WEB_ONLY_BETA } from "../features";
import { workflowsFor } from "../frame/tour";
import { classes } from "../interaction/classes";
import { Icon, type IconName } from "../frame/icons";
import styles from "../../guides/GuidesPage.module.css";
import { Button, ButtonLink, Card, Section } from "../../ui";
import { msg, t } from "../../i18n";
import { Text } from "../text/RichText";

const c = classes(styles);

type Step = { to: string; label: string; text: string; art: Drawing };
const PICK: Step = {
  to: "/templates",
  label: msg("Pick tools"),
  text: msg("Ready to play"),
  art: bookArt,
};
const ROUTINE: Step = {
  to: "/tools",
  label: msg("Make a routine"),
  text: msg("Minutes for each tool"),
  art: timerArt,
};

/** The core loop, without the calendar and with it. */
const loopFor = (aiOff: boolean, calendar: boolean): readonly Step[] =>
  calendar
    ? [
        PICK,
        { ...ROUTINE, to: "/calendar" },
        {
          to: "/calendar",
          label: msg("Plan your week"),
          text: msg("Routines on your days"),
          art: calendarArt,
        },
        {
          to: "/calendar",
          label: msg("Play"),
          text: msg("Timed and logged"),
          art: playArt,
        },
      ]
    : [
        PICK,
        aiOff
          ? {
              to: "/community",
              label: msg("Add more"),
              text: msg("From the community"),
              art: shareArt,
            }
          : {
              to: "/",
              label: msg("Build your own"),
              text: msg("Describe it, AI makes it"),
              art: deviceArt,
            },
        ROUTINE,
        {
          to: "/tools",
          label: msg("Play"),
          text: msg("With a timer"),
          art: playArt,
        },
      ];

const PATH_ICONS: Record<string, IconName> = {
  daily: "calendar",
  lessons: "lessons",
  make: "build",
  teach: "live",
};

/** The beta features this build offers: live lessons are on the website only. */
const OFFERED = BETA_FEATURES.filter(
  (name) => !IS_NATIVE || !(WEB_ONLY_BETA as readonly string[]).includes(name),
);

/**
 * How the parts of Practice Lab fit together: the core loop, then a few paths through the site that link
 * each page. It tells the story of what's in this person's menu: without the beta features, until the one
 * button here turns them all on (Bryan, 19 December). The top of the Guides page (/guides); /start sends there.
 */
export function HowItFits() {
  const aiOff = useAiOff();
  const { user } = useServices();
  const { settings, update } = useUserSettings();
  const hidden = useHiddenPaths();
  const beta = settings.betaFeatures;
  const workflows = workflowsFor({
    aiOff,
    signedIn: !user.isGuest,
    hidden,
    beta,
    app: IS_NATIVE,
  });
  const allOn = OFFERED.every((name) => beta.includes(name));

  return (
    <div className={c("start-page")} data-testid="start-page">
      <ol className={c("loop")} aria-label={t("How it fits together")}>
        {loopFor(aiOff, beta.includes("calendar")).map((step, index) => (
          <li key={step.label}>
            <span className={c("loop-num")} aria-hidden="true">
              {index + 1}
            </span>
            <Art drawing={step.art} />
            <Link to={step.to}>{t(step.label)}</Link>
            <span>{t(step.text)}</span>
          </li>
        ))}
      </ol>

      <Card as="section" className={c("beta")} aria-labelledby="beta-title">
        <div>
          <h2 id="beta-title">
            {allOn ? t("Beta features are on") : t("There's more in beta")}
          </h2>
          <p>
            {IS_NATIVE
              ? t("Calendar, lessons and a YouTube library.")
              : t("Calendar, lessons, live lessons and a YouTube library.")}
          </p>
        </div>
        {allOn ? (
          <ButtonLink to="/settings#beta">{t("Change in Settings")}</ButtonLink>
        ) : (
          <Button
            variant="primary"
            size="lg"
            data-testid="test-beta"
            onClick={() => update({ betaFeatures: [...OFFERED] })}
          >
            {t("Test beta features")}
          </Button>
        )}
      </Card>

      <Section headingId="paths-title" title={t("Where should I start?")}>
        <div className={c("paths")}>
          {workflows.map((workflow) => (
            <Card
              as="section"
              pad="lg"
              className={c("path")}
              key={workflow.id}
              aria-labelledby={`wf-${workflow.id}`}
              data-testid={`workflow-${workflow.id}`}
            >
              <div className={c("path-head")}>
                <span className={c("path-icon")}>
                  <Icon name={PATH_ICONS[workflow.id] ?? "guides"} />
                </span>
                <div>
                  <h3 id={`wf-${workflow.id}`}>{t(workflow.title)}</h3>
                  <p>{t(workflow.forWhom)}</p>
                </div>
              </div>
              {workflow.needsAccount && (
                <p className={c("path-note")}>
                  {t(
                    "Sign in to use this: it shares things with other people.",
                  )}
                </p>
              )}
              <ol className={c("steps")}>
                {workflow.steps.map((step) => (
                  <li key={step.text}>
                    <Link to={step.to}>{t(step.label)}</Link>
                    <span>
                      {t(step.text)}
                      {step.account && user.isGuest && (
                        <em> {t("Needs an account.")}</em>
                      )}
                    </span>
                  </li>
                ))}
              </ol>
            </Card>
          ))}
        </div>
      </Section>
    </div>
  );
}

/** Short notes that apply across the site, for the bottom of the Guides page. */
export function GoodToKnow() {
  const aiOff = useAiOff();
  return (
    <details className={`fold ${c("notes")}`} data-testid="good-to-know">
      <summary>
        <h2>{t("Good to know")}</h2>
      </summary>
      <ul>
        <li>
          <Text>
            {IS_NATIVE
              ? t(
                  "Without an account everything is kept on this device. **Sign in** (in Settings) to keep it in your account and use it on other devices.",
                )
              : t(
                  "Without an account everything is kept in this browser. **Sign in** (in the menu) to keep it in your account, use it on other devices, publish to the community and have live lessons.",
                )}
          </Text>
        </li>
        <li>
          <Text>
            {aiOff
              ? t(
                  "[Settings](/settings) apply everywhere: default tempo, sound and clef for tools, the routine timer and the theme.",
                )
              : t(
                  "[Settings](/settings) apply everywhere: default tempo, sound and clef for tools, the routine timer, your instrument for AI and the theme.",
                )}
          </Text>
        </li>
        {/* The app has no AI to switch on or off. */}
        {!IS_NATIVE && (
          <li>
            <Text>
              {aiOff
                ? t(
                    "AI is off. Everything here works without it; turn it back on in [Settings](/settings#ai) any time.",
                  )
                : t(
                    "Rather not use AI? Turn on [No AI](/settings#ai) and the site works without any AI features.",
                  )}
            </Text>
          </li>
        )}
        <li>
          <Text>
            {t(
              "The **?** in the top-right corner of each page says what it's for and what it works with. You can turn these off in Settings.",
            )}
          </Text>
        </li>
      </ul>
    </details>
  );
}
