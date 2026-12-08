import { Link } from "react-router";
import { useServices } from "./services";
import { useAiOff } from "./settings";
import { useHiddenPaths } from "./features";
import { workflowsFor } from "./tour";
import { classes } from "./classes";
import { Icon, type IconName } from "./icons";
import styles from "../guides/GuidesPage.module.css";
import { Card, Section } from "../ui";

const c = classes(styles);

const LOOP: { to: string; label: string; text: string; icon: IconName }[] = [
  {
    to: "/",
    label: "Library",
    text: "Tools to practice with",
    icon: "library",
  },
  {
    to: "/calendar",
    label: "Routines",
    text: "Tools with minutes for each",
    icon: "timer",
  },
  {
    to: "/calendar",
    label: "Calendar",
    text: "Routines on your days",
    icon: "calendar",
  },
  {
    to: "/calendar",
    label: "Play",
    text: "Practice with a timer; it's logged",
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
        title="How do I plan and track my practice?"
        sub="Choose tools from the Library, give each drill a time limit in a routine, and schedule that routine on the calendar. Finished sessions are logged there."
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
              <Link to={step.to}>{step.label}</Link>
              <span>{step.text}</span>
            </li>
          ))}
        </ol>
      </Section>

      <Section
        headingId="paths-title"
        title="Where should I start?"
        sub="For daily practice, start with a short routine. If you take lessons, start by adding notes from your latest lesson."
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
                  <h3 id={`wf-${workflow.id}`}>{workflow.title}</h3>
                  <p>{workflow.forWhom}</p>
                </div>
              </div>
              {workflow.needsAccount && (
                <p className={c("path-note")}>
                  Sign in to use this: it shares things with other people.
                </p>
              )}
              <ol className={c("steps")}>
                {workflow.steps.map((step) => (
                  <li key={step.text}>
                    <Link to={step.to}>{step.label}</Link>
                    <span>
                      {step.text}
                      {step.account && user.isGuest && (
                        <em> Needs an account.</em>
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
      <h2 id="notes-title">Good to know</h2>
      <ul>
        <li>
          Without an account everything is kept in this browser.{" "}
          <strong>Sign in</strong> (bottom of the sidebar) to keep it in your
          account, use it on other devices, publish to the community and have
          live lessons.
        </li>
        <li>
          <Link to="/settings">Settings</Link> apply everywhere: default tempo,
          sound and clef for tools, the routine timer
          {aiOff ? "" : ", your instrument for AI"} and the theme.
        </li>
        {aiOff ? (
          <li>
            AI is off. Everything here works without it; turn it back on in{" "}
            <Link to="/settings#ai">Settings</Link> any time.
          </li>
        ) : (
          <li>
            Rather not use AI? Turn on <Link to="/settings#ai">No AI</Link> and
            the site works without any AI features.
          </li>
        )}
        <li>
          The <strong>?</strong> in the top-right corner of each page says what
          it's for and what it works with. You can turn these off in Settings.
        </li>
      </ul>
    </Card>
  );
}
