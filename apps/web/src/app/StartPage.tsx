import { Link } from "react-router";
import { useServices } from "./services";
import { useAiOff } from "./settings";
import { usePageMeta } from "./page-meta";
import { useHiddenPaths } from "./features";
import { workflowsFor } from "./tour";

/** /start: how the parts of Practice Lab fit together, as a few workflows that link each page. */
export function StartPage() {
  usePageMeta(
    "How Practice Lab fits together | Practice Lab",
    "Tools, routines, the calendar, lessons, repertoire and the community: how to use them together for a practice habit, lessons, learning a piece and teaching.",
  );
  const aiOff = useAiOff();
  const { user } = useServices();
  const hidden = useHiddenPaths();
  const workflows = workflowsFor({ aiOff, signedIn: !user.isGuest, hidden });

  return (
    <main className="page start-page" data-testid="start-page">
      <header className="start-intro">
        <h1>How Practice Lab fits together</h1>
        <p className="muted">
          Everything here builds on one idea: <strong>tools</strong> are small practice exercises, a <strong>routine</strong> strings
          tools together with minutes for each, and the <strong>calendar</strong> plans routines across your week.
          {aiOff
            ? " Lessons, your pieces and the community feed into that plan."
            : " Lessons, your pieces, the community and AI all feed into that plan."}{" "}
          Pick the path that sounds like you.
        </p>
      </header>

      <ol className="start-map" aria-label="The core loop">
        <li><Link to="/">Library</Link><span className="muted small">tools to practice with</span></li>
        <li><Link to="/calendar">Routines</Link><span className="muted small">tools + minutes</span></li>
        <li><Link to="/calendar">Calendar</Link><span className="muted small">routines on your days</span></li>
        <li><Link to="/calendar">Play</Link><span className="muted small">practice with a timer; it's logged</span></li>
      </ol>

      <div className="start-workflows">
        {workflows.map((workflow) => (
          <section key={workflow.id} className="start-workflow" aria-labelledby={`wf-${workflow.id}`} data-testid={`workflow-${workflow.id}`}>
            <h2 id={`wf-${workflow.id}`}>{workflow.title}</h2>
            <p className="muted small">{workflow.forWhom}</p>
            {workflow.needsAccount && <p className="small">Sign in (top right) to use this: it shares things with other people.</p>}
            <ol>
              {workflow.steps.map((step) => (
                <li key={step.text}>
                  <Link to={step.to}>{step.label}</Link>
                  <span> {step.text}</span>
                  {step.account && user.isGuest && <span className="muted small"> (needs an account)</span>}
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>

      <section className="start-extras" aria-labelledby="start-extras-title">
        <h2 id="start-extras-title">Good to know</h2>
        <ul>
          <li>
            Without an account everything is kept in this browser. <strong>Sign in</strong> to keep it in your account, use it on
            other devices, publish to the community and have live lessons.
          </li>
          <li>
            <Link to="/settings">Settings</Link> apply everywhere: default tempo, sound and clef for tools, the routine timer
            {aiOff ? "" : ", your instrument for AI"} and the theme.
          </li>
          {aiOff
            ? <li>AI is off. Everything above works without it; turn it back on in <Link to="/settings#ai">Settings</Link> any time.</li>
            : <li>Rather not use AI? Turn on <Link to="/settings#ai">No AI</Link> and the site works without any AI features.</li>}
          <li><Link to="/guides">Guides</Link> explain how to practice specific skills, with tools to try.</li>
          <li>Each page has a short tip at the top with what it's for and what it works with. You can hide them in Settings.</li>
        </ul>
      </section>
    </main>
  );
}
