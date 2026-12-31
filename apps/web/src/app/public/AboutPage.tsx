import { Link } from "react-router";
import { shareImage, usePageMeta } from "../page-meta";
import { ContactForm } from "../feedback/ContactForm";
import { NotesCredits } from "./NotesCredits";
import { useServices } from "../services";
import { useTheme } from "../settings/theme";
import { ToolFrame } from "../../sandbox/ToolFrame";
import { useTemplateTool } from "../../library/templates/useTemplate";
import { PAGE_ART, SITE_NAME } from "../../library/practice-pages/site-meta";
import { ABOUT_FAQ } from "../credits/public-faq";
import { SANDBOX_ORIGIN } from "../../config";
import { classes } from "../interaction/classes";
import styles from "./AboutPage.module.css";
import { ButtonLink, PageHeader, Section } from "../../ui";
import { Icon } from "../frame/icons";
import { useAiOff } from "../settings/settings";
import { IS_NATIVE } from "../../platform";
import { PopularTools } from "../../library/templates/PopularTools";
import { LISTED_PRACTICE_PAGES } from "../../library/practice-pages/seo";
import { msg, t } from "../../i18n";
import { Sentence, Text } from "../text/RichText";
import { aboutScene } from "../../art/pages";

const c = classes(styles);

const TITLE = msg("About Practice Lab");
const DESCRIPTION = msg(
  "Practice Lab Music turns lessons and ideas into custom music practice tools. Try a free ear trainer and learn how your data is handled.",
);

/** A short public About page: what Practice Lab is, how data is handled, and a contact form. */
export function AboutPage() {
  usePageMeta(t("About {site}", { site: SITE_NAME }), t(DESCRIPTION), {
    image: shareImage(PAGE_ART.about),
  });
  const { progress } = useServices();
  const { theme } = useTheme();
  // The demo is a real tool, live: it shows what Practice Lab makes better than a video, and never goes stale.
  const demo = useTemplateTool("interval-ear");
  const aiOff = useAiOff();

  return (
    <main className={`${c("page narrow about")} about-wide`}>
      <PageHeader
        glow="marigold"
        art={aboutScene}
        title={t(TITLE)}
        lede={
          <>
            {IS_NATIVE
              ? t(
                  "Practice Lab Music is a set of free music practice tools: metronomes, ear trainers, tuners and rhythm drills, with no account needed.",
                )
              : t(
                  "Practice Lab Music is a set of free music practice tools that run in your browser: metronomes, ear trainers, tuners and rhythm drills, with no account needed.",
                )}{" "}
            {aiOff
              ? t(
                  "Keep the ones you like, put them in a routine, and plan it on your calendar.",
                )
              : t(
                  "When you need something more specific, describe it and AI builds a practice tool made for you.",
                )}
          </>
        }
        actions={
          <div className={c("about-actions")}>
            <ButtonLink
              to="/practice/online-metronome"
              variant="primary"
              size="lg"
              icon={<Icon name="play" size={18} />}
              data-testid="about-start-drill"
            >
              {t("Try a two-minute drill")}
            </ButtonLink>
            <ButtonLink to="/templates" size="lg" data-testid="about-browse">
              {t("Browse {count} free tools", {
                count: LISTED_PRACTICE_PAGES.length,
              })}
            </ButtonLink>
            {!aiOff && (
              <ButtonLink
                to="/"
                variant="ghost"
                icon={<Icon name="build" size={18} />}
                data-testid="about-build"
              >
                {t("Build your own tool")}
              </ButtonLink>
            )}
          </div>
        }
      />

      <Section
        id="start"
        title={t("Start practicing")}
        headingId="start-title"
        sub={
          IS_NATIVE
            ? t(
                "Each tool opens straight away, free and without signing in. Your progress is saved on this device.",
              )
            : t(
                "Each tool opens straight away, free and without signing in. Your progress is saved in this browser.",
              )
        }
      >
        <PopularTools testId="about-popular" />
        <p className={c("muted small")}>
          <Sentence
            text={t(
              "Wondering how far to trust the tuner and the timing tools? See {accuracy}, with the measured figures and what they leave out.",
            )}
            accuracy={
              <Link to="/accuracy" data-testid="about-accuracy">
                {t("how accurate Practice Lab is")}
              </Link>
            }
          />
        </p>
      </Section>

      {demo && (
        <Section
          id="demo"
          title={t("Try one right here")}
          headingId="demo-title"
        >
          <p>
            {t(
              "This is a real Practice Lab tool, running on this page: the Ear Trainer, on intervals. Press Start, listen, and pick the interval. No account needed.",
            )}
          </p>
          <div className={c("about-demo")} data-testid="about-demo">
            <ToolFrame tool={demo} theme={theme} progress={progress} />
          </div>
          <p className={c("muted small")}>
            <Text>
              {t(
                "Every tool works like this. Keep the ones you like, put them in a routine with a few minutes each, and plan the routine on your calendar. [How it all fits together](/guides) · [Open it full size](/practice/interval-ear-training)",
              )}
            </Text>
          </p>
        </Section>
      )}

      {/* The app has no builder, lessons AI or pricing (docs/plans/phone-apps/capacitor-app.md), so it says what it does have. */}
      {IS_NATIVE ? (
        <Section title={t("What you can do")}>
          <ul>
            <li>
              <Text>
                {t(
                  "**Practice with ready-made tools** from the [templates](/templates).",
                )}
              </Text>
            </li>
            <li>
              <Text>
                {t(
                  "**Find tools other musicians made** in the [community library](/community).",
                )}
              </Text>
            </li>
            <li>
              <Text>
                {t(
                  "**Make your own** on practicelabmusic.com: sign in with the same account and it shows up in your library here.",
                )}
              </Text>
            </li>
          </ul>
          <p>
            <Text>
              {t(
                "New here? The [guides](/guides) walk through [practicing with routines](/guides/practice-routines) and [saving and sharing](/guides/save-and-share).",
              )}
            </Text>
          </p>
        </Section>
      ) : (
        <>
          <Section title={t("What you can do")}>
            <ul>
              <li>
                <Text>
                  {t(
                    "**Build a tool** from a sentence, or start from one of the [ready-made templates](/templates).",
                  )}
                </Text>
              </li>
              <li>
                <Text>
                  {t(
                    "**Turn a lesson into a plan.** [Paste your notes or a transcript](/lessons/new) to get clean notes and drills.",
                  )}
                </Text>
              </li>
              <li>
                <Text>
                  {t(
                    "**Practice on a schedule** with routines and the [practice calendar](/calendar).",
                  )}
                </Text>
              </li>
              <li>
                <Text>
                  {t(
                    "**Share and find tools** in the [community library](/community).",
                  )}
                </Text>
              </li>
            </ul>
            <p>
              <Text>
                {t(
                  "New here? The [guides](/guides) walk through [building a tool](/guides/build-a-tool), [practicing with routines](/guides/practice-routines), [turning a lesson into a routine](/guides/lessons-to-routines) and [saving and sharing](/guides/save-and-share). Developers: see the [developer guide](/guides/developers).",
                )}
              </Text>
            </p>
          </Section>

          <Section title={t(ABOUT_FAQ.cost.question)}>
            <p>{t(ABOUT_FAQ.cost.answer)}</p>
            <p>
              <Link to="/pricing" data-testid="about-pricing">
                {t("See pricing")}
              </Link>{" "}
              ·{" "}
              <Link to="/templates">{t("Browse the free practice tools")}</Link>
            </p>
          </Section>
        </>
      )}

      <Section title={t("Your data")}>
        <h3>{t(ABOUT_FAQ.data.question)}</h3>
        <p>{t(ABOUT_FAQ.data.answer)}</p>
        <ul>
          {!IS_NATIVE && (
            <li>
              {t(
                "If you use your own OpenRouter key, it is encrypted in your browser.",
              )}
            </li>
          )}
          <li>
            {t(
              "Every tool runs in a locked-down sandbox on a separate site. It can't read your key, your account or your other tools. If a tool uses the microphone, it gets pitch and timing from the app, never the raw audio.",
            )}
          </li>
          <li>
            <Text>
              {t(
                "You can export or delete everything from [Settings](/settings). [Where your data goes](/guides/your-data) explains each place it's kept, and the [privacy policy](/privacy) has the details.",
              )}
            </Text>
          </li>
        </ul>
      </Section>

      {/* Credits stay in English, as written by their authors and licences; only the headings are translated. */}
      <details id="sound-credits" className="fold">
        <summary>
          <h2>{t("Sound credits")}</h2>
        </summary>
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
            by Karoryfer Samples (and their{" "}
            <a
              href="https://github.com/sfzinstruments/karoryfer.growlybass"
              target="_blank"
              rel="noreferrer"
            >
              Growlybass
            </a>
            , to choose under Settings). Upright bass: the{" "}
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
            by Karoryfer Samples. Violin, viola, cello, string ensemble, bowed
            double bass, flute, piccolo, oboe, clarinet, bassoon, French horn,
            trombone and tuba: the{" "}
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
          <li data-testid="credit-jrhodes3d">
            Rhodes electric piano, to choose under Settings: Samples from
            jRhodes3d by Jeff Learman,{" "}
            <a
              href="https://github.com/sfzinstruments/jlearman.jRhodes3d"
              target="_blank"
              rel="noreferrer"
            >
              https://github.com/sfzinstruments/jlearman.jRhodes3d
            </a>{" "}
            (
            <a
              href="https://creativecommons.org/licenses/by/4.0/"
              target="_blank"
              rel="noreferrer"
            >
              CC BY 4.0
            </a>
            )
          </li>
          <li data-testid="credit-wurlitzer">
            Wurlitzer electric piano, to choose under Settings:{" "}
            <a
              href="https://github.com/sfzinstruments/GregSullivan.E-Pianos"
              target="_blank"
              rel="noreferrer"
            >
              Wurlitzer EP200, CP80 and Pianet T samples
            </a>{" "}
            by Greg Sullivan (sullivang.net),{" "}
            <a
              href="https://creativecommons.org/licenses/by/3.0/"
              target="_blank"
              rel="noreferrer"
            >
              CC BY 3.0
            </a>
          </li>
          <li>
            More sounds to choose under Settings: alto sax from{" "}
            <a
              href="https://github.com/sfzinstruments/karoryfer.weresax"
              target="_blank"
              rel="noreferrer"
            >
              Weresax
            </a>
            , baritone sax from{" "}
            <a
              href="https://github.com/sfzinstruments/karoryfer.bear-sax"
              target="_blank"
              rel="noreferrer"
            >
              Bear Sax
            </a>
            , clean guitar from{" "}
            <a
              href="https://github.com/sfzinstruments/karoryfer.emilyguitar"
              target="_blank"
              rel="noreferrer"
            >
              Emilyguitar
            </a>{" "}
            and jazz guitar from{" "}
            <a
              href="https://github.com/sfzinstruments/karoryfer.shinyguitar"
              target="_blank"
              rel="noreferrer"
            >
              Shinyguitar
            </a>
            , all by Karoryfer Samples; tenor sax, saxello, pipe organ (Simon
            Dalzell), vibraphone and marimba from the{" "}
            <a
              href="https://github.com/sgossner/VCSL"
              target="_blank"
              rel="noreferrer"
            >
              Versilian Community Sample Library
            </a>{" "}
            by Versilian Studios; a jazz-tone clean guitar (
            <a
              href="https://freepats.zenvoid.org/ElectricGuitar/clean-electric-guitar.html"
              target="_blank"
              rel="noreferrer"
            >
              FSBS Clean #2
            </a>
            ) and drawbar, percussive and rock organs (
            <a
              href="https://freepats.zenvoid.org/Organ/electric-organ.html"
              target="_blank"
              rel="noreferrer"
            >
              organ emulations
            </a>
            ) from FreePats; a guitar-banjo from{" "}
            <a
              href="https://github.com/sfzinstruments/ganjo"
              target="_blank"
              rel="noreferrer"
            >
              ganjo
            </a>{" "}
            by itsclipping. All are public domain (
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
            Other instruments and percussion, and the MuseScore Basic sounds to
            choose under Settings: MuseScore's MS Basic SoundFont, from FluidR3
            by Frank Wen (MIT).
          </li>
          <NotesCredits />
        </ul>
        <p className={c("muted small")}>
          {t(
            "All are recorded samples, trimmed and re-encoded to load quickly.",
          )}
        </p>
      </details>

      <details id="score-credits" className="fold">
        <summary>
          <h2>{t("Score credits")}</h2>
        </summary>
        <p>
          {t(
            "The scores and tabs in the library (Library… beside a tool's music, and in tools that open scores) are public domain or free to share with credit:",
          )}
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
          <li>
            Guitar and ukulele chord shapes:{" "}
            <a
              href="https://github.com/tombatossals/chords-db"
              target="_blank"
              rel="noreferrer"
            >
              chords-db
            </a>
            , copyright 2016 David Rubert (
            <a
              href="https://github.com/tombatossals/chords-db/blob/master/LICENSE"
              target="_blank"
              rel="noreferrer"
            >
              MIT
            </a>
            ); checked and put in order by Practice Lab.
          </li>
        </ul>
        <p className={c("muted small")}>
          <Text>
            {t(
              "Every file, with its source and licence: [the full list]({url}).",
              { url: `${SANDBOX_ORIGIN}/scores/CREDITS.md` },
            )}
          </Text>
        </p>
      </details>

      <Section id="contact" title={t("Get in touch")}>
        <ContactForm
          subject="Practice Lab: message from the About page"
          page="/about"
          intro={
            <>
              <p className={c("muted")}>
                {t(
                  "Questions, ideas, bugs, or a tool you wish existed: it goes straight to the person who builds Practice Lab.",
                )}
              </p>
              <p className={c("muted")}>
                {t(
                  "This form is also the private place to report a security problem. It is emailed and is not posted on GitHub. Don't include a live key or password.",
                )}
              </p>
            </>
          }
          sent={
            <p data-testid="feedback-sent">
              {t("Thanks! Your message was sent. You can send another below.")}
            </p>
          }
        />
      </Section>
    </main>
  );
}
