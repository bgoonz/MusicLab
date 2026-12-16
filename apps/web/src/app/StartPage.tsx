import { Link } from "react-router";
import { useServices } from "./services";
import { useAiOff } from "./settings";
import { useHiddenPaths } from "./features";
import { workflowsFor } from "./tour";
import { classes } from "./classes";
import { Icon, type IconName } from "./icons";
import styles from "../guides/GuidesPage.module.css";
import { Card, Section } from "../ui";
import { msg, t } from "../i18n";
import { Text } from "./RichText";

const c = classes(styles);

const LOOP: { to: string; label: string; text: string; icon: IconName }[] = [
  {
    to: "/",
    label: msg("Library"),
    text: msg("Tools to practice with"),
    icon: "library",
  },
  {
    to: "/calendar",
    label: msg("Routines"),
    text: msg("Tools with minutes for each"),
    icon: "timer",
  },
  {
    to: "/calendar",
    label: msg("Calendar"),
    text: msg("Routines on your days"),
    icon: "calendar",
  },
  {
    to: "/calendar",
    label: msg("Play"),
    text: msg("Practice with a timer; it's logged"),
    icon: "play",
  },
];

const PATH_ICONS: Record<string, IconName> = {
  daily: "calendar",
  lessons: "lessons",
  make: "build",
  teach: "live",
};

/**
 * How the parts of Practice Lab fit together: the core loop, then a few paths through the site that
 * link each page. The top of the Guides page (/guides); /start sends there.
 */
export function HowItFits() {
  const aiOff = useAiOff();
  const { user } = useServices();
  const hidden = useHiddenPaths();
  const workflows = workflowsFor({ aiOff, signedIn: !user.isGuest, hidden });

  return (
    <div className={c("start-page")} data-testid="start-page">
      <Section
        headingId="loop-title"
        title={t("How do I plan and track my practice?")}
        sub={t(
          "Choose tools from the Library, give each drill a time limit in a routine, and schedule that routine on the calendar. Finished sessions are logged there.",
        )}
      >
        <ol className={c("loop")}>
          {LOOP.map((step, index) => (
            <li key={step.label}>
              <div className={c("loop-top")}>
                <span className={c("loop-icon")}>
                  <Icon name={step.icon} />
                </span>
                <span className={c("loop-num")}>0{index + 1}</span>
              </div>
              <Link to={step.to}>{t(step.label)}</Link>
              <span>{t(step.text)}</span>
            </li>
          ))}
        </ol>
      </Section>

      <Section
        headingId="paths-title"
        title={t("Where should I start?")}
        sub={t(
          "For daily practice, start with a short routine. If you take lessons, start by adding notes from your latest lesson.",
        )}
      >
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
    <Card
      as="section"
      tone="muted"
      pad="lg"
      className={c("notes")}
      aria-labelledby="notes-title"
    >
      <h2 id="notes-title">{t("Good to know")}</h2>
      <ul>
        <li>
          <Text>
            {t(
              "Without an account everything is kept in this browser. **Sign in** (bottom of the sidebar) to keep it in your account, use it on other devices, publish to the community and have live lessons.",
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
        <li>
          <Text>
            {t(
              "The **?** in the top-right corner of each page says what it's for and what it works with. You can turn these off in Settings.",
            )}
          </Text>
        </li>
      </ul>
    </Card>
  );
}
