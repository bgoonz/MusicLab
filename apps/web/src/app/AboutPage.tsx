import { Link } from "react-router";
import { shareImage, usePageMeta } from "./page-meta";
import { ContactForm } from "./ContactForm";
import { useServices } from "./services";
import { useTheme } from "./theme";
import { ToolFrame } from "../sandbox/ToolFrame";
import { useTemplateTool } from "../library/useTemplate";
import { PAGE_ART, SITE_NAME } from "../library/site-meta";
import { ABOUT_FAQ } from "./public-faq";
import { SANDBOX_ORIGIN } from "../config";
import { classes } from "./classes";
import styles from "./AboutPage.module.css";
import { ButtonLink, PageHeader, Section } from "../ui";
import { Icon } from "./icons";
import { useAiOff } from "./settings";
import { IS_NATIVE } from "../platform";
import { PopularTools } from "../library/PopularTools";
import { PRACTICE_PAGES } from "../library/seo";

const c = classes(styles);

const TITLE = "About Practice Lab";
const DESCRIPTION =
  "Practice Lab Music turns lessons and ideas into custom music practice tools. Try a free ear trainer and learn how your data is handled.";

/** A short public About page: what Practice Lab is, how data is handled, and a contact form. */
export function AboutPage() {
  usePageMeta(`About ${SITE_NAME}`, DESCRIPTION, {
    image: shareImage(PAGE_ART.about),
  });
  const { progress } = useServices();
  const { theme } = useTheme();
  // The demo is a real tool, live: it shows what Practice Lab makes better than a video, and never goes stale.
  const demo = useTemplateTool("interval-ear");
  const aiOff = useAiOff();

  return (
    <main className={c("page narrow about")}>
      <PageHeader
        title={TITLE}
        lede={
          <>
            Practice Lab Music is a set of free music practice tools
            {IS_NATIVE ? "" : " that run in your browser"}: metronomes, ear
            trainers, tuners and rhythm drills, with no account needed.{" "}
            {aiOff
              ? "Keep the ones you like, put them in a routine, and plan it on your calendar."
              : "When you need something more specific, describe it and AI builds a practice tool made for you."}
          </>
        }
        actions={
          <div className={c("about-actions")}>
            <ButtonLink
              to="/practice/metronome-with-silent-bars"
              variant="primary"
              size="lg"
              icon={<Icon name="play" size={18} />}
              data-testid="about-start-drill"
            >
              Try a two-minute drill
            </ButtonLink>
            <ButtonLink to="/templates" size="lg" data-testid="about-browse">
              Browse {PRACTICE_PAGES.length} free tools
            </ButtonLink>
            {!aiOff && (
              <ButtonLink
                to="/"
                variant="ghost"
                icon={<Icon name="build" size={18} />}
                data-testid="about-build"
              >
                Build your own tool
              </ButtonLink>
            )}
          </div>
        }
      />

      <Section
        id="start"
        title="Start practicing"
        headingId="start-title"
        sub={`Each tool opens straight away, free and without signing in. Your progress is saved ${IS_NATIVE ? "on this device" : "in this browser"}.`}
      >
        <PopularTools testId="about-popular" />
        <p className={c("muted small")}>
          Wondering how far to trust the tuner and the timing tools? See{" "}
          <Link to="/accuracy" data-testid="about-accuracy">
            how accurate Practice Lab is
          </Link>
          , with the measured figures and what they leave out.
        </p>
      </Section>

      {demo && (
        <Section id="demo" title="Try one right here" headingId="demo-title">
          <p>
            This is a real Practice Lab tool, running on this page: the Ear
            Trainer, on intervals. Press Start, listen, and pick the interval.
            No account needed.
          </p>
          <div className={c("about-demo")} data-testid="about-demo">
            <ToolFrame tool={demo} theme={theme} progress={progress} />
          </div>
          <p className={c("muted small")}>
            Every tool works like this. Keep the ones you like, put them in a
            routine with a few minutes each, and plan the routine on your
            calendar. <Link to="/guides">How it all fits together</Link> ·{" "}
            <Link to="/practice/interval-ear-training">Open it full size</Link>
          </p>
        </Section>
      )}

      {/* The app has no builder, lessons AI or pricing (docs/plans/capacitor-app.md), so it says what it does have. */}
      {IS_NATIVE ? (
        <Section title="What you can do">
          <ul>
            <li>
              <strong>Practice with ready-made tools</strong> from the{" "}
              <Link to="/templates">templates</Link>.
            </li>
            <li>
              <strong>Find tools other musicians made</strong> in the{" "}
              <Link to="/community">community library</Link>.
            </li>
            <li>
              <strong>Make your own</strong> on practicelabmusic.com: sign in
              with the same account and it shows up in your library here.
            </li>
          </ul>
          <p>
            New here? The <Link to="/guides">guides</Link> walk through{" "}
            <Link to="/guides/practice-routines">practicing with routines</Link>{" "}
            and <Link to="/guides/save-and-share">saving and sharing</Link>.
          </p>
        </Section>
      ) : (
        <>
          <Section title="What you can do">
            <ul>
              <li>
                <strong>Build a tool</strong> from a sentence, or start from one
                of the <Link to="/templates">ready-made templates</Link>.
              </li>
              <li>
                <strong>Turn a lesson into a plan.</strong>{" "}
                <Link to="/lessons/new">Paste your notes or a transcript</Link>{" "}
                to get clean notes and drills.
              </li>
              <li>
                <strong>Practice on a schedule</strong> with routines and the{" "}
                <Link to="/calendar">practice calendar</Link>.
              </li>
              <li>
                <strong>Share and find tools</strong> in the{" "}
                <Link to="/community">community library</Link>.
              </li>
            </ul>
            <p>
              New here? The <Link to="/guides">guides</Link> walk through{" "}
              <Link to="/guides/build-a-tool">building a tool</Link>,{" "}
              <Link to="/guides/practice-routines">
                practicing with routines
              </Link>
              ,{" "}
              <Link to="/guides/lessons-to-routines">
                turning a lesson into a routine
              </Link>{" "}
              and <Link to="/guides/save-and-share">saving and sharing</Link>.
              Developers: see the{" "}
              <Link to="/guides/developers">developer guide</Link>.
            </p>
          </Section>

          <Section title={ABOUT_FAQ.cost.question}>
            <p>{ABOUT_FAQ.cost.answer}</p>
            <p>
              <Link to="/pricing" data-testid="about-pricing">
                See pricing
              </Link>{" "}
              · <Link to="/templates">Browse the free practice tools</Link>
            </p>
          </Section>
        </>
      )}

      <Section title="Your data">
        <h3>{ABOUT_FAQ.data.question}</h3>
        <p>{ABOUT_FAQ.data.answer}</p>
        <ul>
          {!IS_NATIVE && (
            <li>
              If you use your own OpenRouter key, it is encrypted in your
              browser.
            </li>
          )}
          <li>
            Every tool runs in a locked-down sandbox on a separate site. It
            can't read your key, your account or your other tools. If a tool
            uses the microphone, it gets pitch and timing from the app, never
            the raw audio.
          </li>
          <li>
            You can export or delete everything from{" "}
            <Link to="/settings">Settings</Link>.{" "}
            <Link to="/guides/your-data">Where your data goes</Link> explains
            each place it's kept, and the{" "}
            <Link to="/privacy">privacy policy</Link> has the details.
          </li>
        </ul>
      </Section>

      <Section id="sound-credits" title="Sound credits">
        <ul data-testid="sound-credits">
          <li>
            Grand piano: the{" "}
            <a
              href="https://archive.org/details/SalamanderGrandPianoV3"
              target="_blank"
              rel="noreferrer"
            >
              Salamander Grand Piano
            </a>{" "}
            by Alexander Holm (
            <a
              href="https://creativecommons.org/licenses/by/3.0/"
              target="_blank"
              rel="noreferrer"
            >
              CC BY 3.0
            </a>
            ).
          </li>
          <li>
            Drum kit:{" "}
            <a
              href="https://freepats.zenvoid.org/Percussion/acoustic-drum-kit.html"
              target="_blank"
              rel="noreferrer"
            >
              MuldjordKit
            </a>{" "}
            by Lars Muldjord, FreePats version (
            <a
              href="https://creativecommons.org/licenses/by/4.0/"
              target="_blank"
              rel="noreferrer"
            >
              CC BY 4.0
            </a>
            ).
          </li>
          <li>
            Drum grooves (the band's drummer in rock, pop, ballad, funk, fusion,
            hip-hop, shuffle, 12/8 blues, gospel, disco and samba): played by
            the drummers of the{" "}
            <a
              href="https://magenta.tensorflow.org/datasets/groove"
              target="_blank"
              rel="noreferrer"
            >
              Groove MIDI Dataset
            </a>{" "}
            by Jon Gillick, Adam Roberts, Jesse Engel, Douglas Eck and David
            Bamman, Google Magenta (
            <a
              href="https://creativecommons.org/licenses/by/4.0/"
              target="_blank"
              rel="noreferrer"
            >
              CC BY 4.0
            </a>
            ); a few bars of each, moved onto the click.
          </li>
          <li>
            Guitar strumming in the band: twelve bars a style from{" "}
            <a
              href="https://zenodo.org/records/3371780"
              target="_blank"
              rel="noreferrer"
            >
              GuitarSet
            </a>{" "}
            by Qingyang Xi, Rachel M. Bittner, Johan Pauwels, Xuzhou Ye and Juan
            P. Bello (
            <a
              href="https://creativecommons.org/licenses/by/4.0/"
              target="_blank"
              rel="noreferrer"
            >
              CC BY 4.0
            </a>
            ); the rhythm and strum only, on the band's own chords.
          </li>
          <li>
            Walking bass and two-feel phrases: the phrase database of{" "}
            <a
              href="https://github.com/jjazzboss/JJazzLab"
              target="_blank"
              rel="noreferrer"
            >
              JJazzLab
            </a>{" "}
            by Jerome Lelasseux, licensed under the{" "}
            <a
              href="https://www.gnu.org/licenses/old-licenses/lgpl-2.1.html"
              target="_blank"
              rel="noreferrer"
            >
              GNU LGPL 2.1
            </a>
            . It ships as its own file (sounds/ms-basic/bass-phrases/), which
            you may replace with your own; the original is in the JJazzLab
            repository.
          </li>
          <li>
            Electric bass:{" "}
            <a
              href="https://github.com/sfzinstruments/karoryfer.fashionbass"
              target="_blank"
              rel="noreferrer"
            >
              Fashionbass
            </a>{" "}
            by Karoryfer Samples. Upright bass: the{" "}
            <a
              href="https://github.com/sfzinstruments/dsmolken.double-bass"
              target="_blank"
              rel="noreferrer"
            >
              Rubner double bass
            </a>{" "}
            by D. Smolken. Clean electric guitar:{" "}
            <a
              href="https://github.com/sfzinstruments/karoryfer.black-and-green-guitars"
              target="_blank"
              rel="noreferrer"
            >
              Black And Green Guitars
            </a>{" "}
            by Karoryfer Samples. Cello, bowed double bass and clarinet: the{" "}
            <a
              href="https://github.com/sgossner/VSCO-2-CE"
              target="_blank"
              rel="noreferrer"
            >
              Versilian Community Sample Library
            </a>{" "}
            by Versilian Studios. Trumpet: the same library. Nylon-string
            guitar:{" "}
            <a
              href="https://freepats.zenvoid.org/Guitar/acoustic-guitar.html"
              target="_blank"
              rel="noreferrer"
            >
              Spanish classical guitar
            </a>{" "}
            from FreePats. Steel-string guitar: a Martin HD28 sampled by Jeff
            Learman for the{" "}
            <a
              href="https://github.com/sfzinstruments/Discord-SFZ-GM-Bank"
              target="_blank"
              rel="noreferrer"
            >
              Discord SFZ GM Bank
            </a>
            . All are public domain (
            <a
              href="https://creativecommons.org/publicdomain/zero/1.0/"
              target="_blank"
              rel="noreferrer"
            >
              CC0
            </a>
            ).
          </li>
          <li>
            Other instruments and percussion: MuseScore's MS Basic SoundFont,
            from FluidR3 by Frank Wen (MIT).
          </li>
        </ul>
        <p className={c("muted small")}>
          All are recorded samples, trimmed and re-encoded to load quickly.
        </p>
      </Section>

      <Section id="score-credits" title="Score credits">
        <p>
          The scores and tabs in the library (Library… beside a tool's music,
          and in tools that open scores) are public domain or free to share with
          credit:
        </p>
        <ul data-testid="score-credits">
          <li>
            Songs for voice and piano: the{" "}
            <a
              href="https://github.com/OpenScore/Lieder"
              target="_blank"
              rel="noreferrer"
            >
              OpenScore Lieder Corpus
            </a>{" "}
            by its volunteer transcribers (CC0), from the{" "}
            <a
              href="https://github.com/MarkGotham/When-in-Rome"
              target="_blank"
              rel="noreferrer"
            >
              When in Rome
            </a>{" "}
            corpus.
          </li>
          <li>
            Guitar, piano, cello, string and fiddle pieces: the{" "}
            <a
              href="https://www.mutopiaproject.org/"
              target="_blank"
              rel="noreferrer"
            >
              Mutopia Project
            </a>
            . Giuliani's Op. 50 typeset by Stephen Rhen; Carulli, Sor and Mertz
            from the Guitar-Skole typeset by Louie van Bommel (
            <a
              href="https://creativecommons.org/licenses/by/3.0/"
              target="_blank"
              rel="noreferrer"
            >
              CC BY 3.0
            </a>{" "}
            and{" "}
            <a
              href="https://creativecommons.org/licenses/by/4.0/"
              target="_blank"
              rel="noreferrer"
            >
              4.0
            </a>
            ); the rest public domain. Practice Lab made the Guitar Pro, tab,
            MusicXML and ABC versions from their files.
          </li>
          <li>Simple melodies in ABC: written out by Practice Lab (CC0).</li>
        </ul>
        <p className={c("muted small")}>
          Every file, with its source and licence:{" "}
          <a
            href={`${SANDBOX_ORIGIN}/scores/CREDITS.md`}
            target="_blank"
            rel="noreferrer"
          >
            the full list
          </a>
          .
        </p>
      </Section>

      <Section id="contact" title="Get in touch">
        <ContactForm
          subject="Practice Lab: message from the About page"
          page="/about"
          intro={
            <>
              <p className={c("muted")}>
                Questions, ideas, bugs, or a tool you wish existed: it goes
                straight to the person who builds Practice Lab.
              </p>
              <p className={c("muted")}>
                This form is also the private place to report a security
                problem. It is emailed and is not posted on GitHub. Don't
                include a live key or password.
              </p>
            </>
          }
          sent={
            <p data-testid="feedback-sent">
              Thanks! Your message was sent. You can send another below.
            </p>
          }
        />
      </Section>
    </main>
  );
}
