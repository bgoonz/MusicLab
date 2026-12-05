import { Link } from "react-router";
import { shareImage, usePageMeta } from "./page-meta";
import { ContactForm } from "./ContactForm";
import { useServices } from "./services";
import { useTheme } from "./theme";
import { ToolFrame } from "../sandbox/ToolFrame";
import { useTemplateTool } from "../library/useTemplate";
import { PAGE_ART, SITE_NAME } from "../library/site-meta";
import { ABOUT_FAQ } from "./public-faq";
import { classes } from "./classes";
import styles from "./AboutPage.module.css";

const c = classes(styles);

const TITLE = "About Practice Lab";
const DESCRIPTION =
  "Practice Lab Music turns lessons and ideas into custom music practice tools. Try a free ear trainer and learn how your data is handled.";

/** A short public About page: what Practice Lab is, how data is handled, and a contact form. */
export function AboutPage() {
  usePageMeta(`About ${SITE_NAME}`, DESCRIPTION, { image: shareImage(PAGE_ART.about) });
  const { progress } = useServices();
  const { theme } = useTheme();
  // The demo is a real tool, live: it shows what Practice Lab makes better than a video, and never goes stale.
  const demo = useTemplateTool("interval-ear");

  return (
    <main className={c("page narrow about")}>
      <h1>{TITLE}</h1>
      <img className="search-art" src={PAGE_ART.about} alt="A quiet practice desk with a notebook and a metronome" width={1200} height={630} decoding="async" />
      <p className={c("about-lead")}>
        Practice Lab Music turns a lesson or an idea into a practice tool made for you. Describe what you want to work on, and AI
        builds a small app for it: a metronome that drops out, an ear trainer for the chords you keep missing, a drill
        with a countdown.
      </p>

      {demo && (
        <section id="demo" aria-labelledby="demo-title">
          <h2 id="demo-title">Try one right here</h2>
          <p>
            This is a real Practice Lab tool, running on this page: the Interval Ear Trainer. Press Start, listen, and pick the
            interval. No account needed.
          </p>
          <div className={c("about-demo")} data-testid="about-demo">
            <ToolFrame tool={demo} theme={theme} progress={progress} />
          </div>
          <p className={c("muted small")}>
            Every tool works like this. Keep the ones you like, put them in a routine with a few minutes each, and plan the routine
            on your calendar. <Link to="/guides">How it all fits together</Link> · <Link to="/practice/interval-ear-training">Open it full size</Link>
          </p>
        </section>
      )}

      <section>
        <h2>What you can do</h2>
        <ul>
          <li><strong>Build a tool</strong> from a sentence, or start from one of the <Link to="/templates">ready-made templates</Link>.</li>
          <li><strong>Turn a lesson into a plan.</strong> <Link to="/lessons/new">Paste your notes or a transcript</Link> to get clean notes and drills.</li>
          <li><strong>Practice on a schedule</strong> with routines and the <Link to="/calendar">practice calendar</Link>.</li>
          <li><strong>Share and find tools</strong> in the <Link to="/community">community library</Link>.</li>
        </ul>
        <p>
          New here? The <Link to="/guides">guides</Link> walk through <Link to="/guides/build-a-tool">building a tool</Link>,{" "}
          <Link to="/guides/practice-routines">practicing with routines</Link>, <Link to="/guides/lessons-to-routines">turning a lesson into a routine</Link>{" "}
          and <Link to="/guides/save-and-share">saving and sharing</Link>. Developers: see the <Link to="/guides/developers">developer guide</Link>.
        </p>
      </section>

      <section>
        <h2>{ABOUT_FAQ.cost.question}</h2>
        <p>{ABOUT_FAQ.cost.answer}</p>
        <p><Link to="/templates">Browse the free practice tools</Link></p>
      </section>

      <section>
        <h2>Your data</h2>
        <h3>{ABOUT_FAQ.data.question}</h3>
        <p>{ABOUT_FAQ.data.answer}</p>
        <ul>
          <li>If you use your own OpenRouter key, it is encrypted in your browser.</li>
          <li>
            Every tool runs in a locked-down sandbox on a separate site. It can't read your key, your account or your
            other tools. If a tool uses the microphone, it gets pitch and timing from the app, never the raw audio.
          </li>
          <li>You can export or delete everything from <Link to="/settings">Settings</Link>. <Link to="/guides/your-data">Where your data goes</Link> explains each place it's kept, and the <Link to="/privacy">privacy policy</Link> has the details.</li>
        </ul>
      </section>

      <section id="contact">
        <h2>Get in touch</h2>
        <ContactForm
          subject="Practice Lab: message from the About page"
          page="/about"
          intro={
            <>
              <p className={c("muted")}>Questions, ideas, bugs, or a tool you wish existed: it goes straight to the person who builds Practice Lab.</p>
              <p className={c("muted")}>This form is also the private place to report a security problem. It is emailed and is not posted on GitHub. Don't include a live key or password.</p>
            </>
          }
          sent={<p data-testid="feedback-sent">Thanks! Your message was sent. You can send another below.</p>}
        />
      </section>
    </main>
  );
}
