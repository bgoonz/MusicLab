import type { ReactNode } from "react";
import { Link } from "react-router";
import { shareImage, usePageMeta } from "../app/page-meta";
import { PAGE_ART, SITE_NAME } from "../library/practice-pages/site-meta";
import { templatePath } from "../library/practice-pages/practice-routes";
import { classes } from "../app/interaction/classes";
import { PageHeader, Section } from "../ui";
import data from "./accuracy-data.json";
import { ACCURACY_TOOLS } from "./accuracy-tools";
import {
  andList,
  capital,
  figure,
  longDate,
  meetsTargets,
  octaveRange,
  signed,
} from "./accuracy-format";
import styles from "./AccuracyPage.module.css";
import { accuracyScene } from "../art/pages";

const c = classes(styles);

const TITLE = "How accurate Practice Lab is";
const DESCRIPTION =
  "Measured accuracy of the Practice Lab tuner and timing tools: the figures, how they were measured, and what they do not tell you.";

const { tuner, timing, environment, limits } = data;
const tolerance = timing.tolerance;

/** A table that scrolls sideways inside its own box on a narrow screen. */
function Table({
  caption,
  children,
  testId,
}: {
  caption: string;
  children: ReactNode;
  testId: string;
}) {
  return (
    <div
      className={c("table-scroll")}
      role="region"
      aria-label={caption}
      tabIndex={0}
    >
      <table className={c("table")} data-testid={testId}>
        <caption>{caption}</caption>
        {children}
      </table>
    </div>
  );
}

/** What each column means, one plain sentence each. */
function Meanings({ items }: { items: [string, string][] }) {
  return (
    <dl className={c("meanings")}>
      {items.map(([term, meaning]) => (
        <div key={term}>
          <dt>{term}</dt>
          <dd>{meaning}</dd>
        </div>
      ))}
    </dl>
  );
}

const targetText = (met: boolean | null) =>
  met === null ? "no readings" : met ? "yes" : "no";

function TunerSection() {
  const { targets } = tuner;
  return (
    <Section
      id="tuner"
      title="Tuner"
      headingId="tuner-title"
      sub={`Each note was read for ${tuner.secondsPerNote} seconds. ${tuner.notes}`}
    >
      <p>
        The conditions: {andList(tuner.conditions.map((x) => x.name))}.{" "}
        {tuner.conditions.map((x) => (
          <span key={x.name}>
            <strong>{capital(x.name)}:</strong> {x.description}{" "}
          </span>
        ))}
      </p>
      <p>
        The targets we set for the tuner: the right note in at least{" "}
        {targets.rightNotePct} in 100 readings, an octave slip in fewer than{" "}
        {targets.octaveSlipsBelowPct} in 100, and a median error of{" "}
        {targets.medianCents} cents or less.
      </p>

      <Meanings
        items={[
          [
            "Heard",
            "How much of the time the note was sounding the tuner gave a reading. The other columns count only the readings it gave.",
          ],
          [
            "Median cents",
            "Half the steady readings were this close to the note's true pitch, or closer. A steady reading names the right note, on the steady part of a note that holds its pitch. 100 cents is one semitone.",
          ],
          [
            "95th cents",
            "95 in 100 steady readings were this close to the true pitch, or closer.",
          ],
          [
            "Worst cents",
            "The largest error in a steady reading. Readings that named the wrong note count as octave slips or other wrong, not here.",
          ],
          [
            "Right note",
            "The share of readings that named the correct note, in the correct octave.",
          ],
          [
            "Octave slips",
            "The share of readings that named the right note one or more octaves too high or too low.",
          ],
          ["Other wrong", "The share of readings that named a different note."],
        ]}
      />

      <Table
        caption="Tuner error on recorded instruments, by condition"
        testId="accuracy-tuner-table"
      >
        <thead>
          <tr>
            <th scope="col">Condition</th>
            <th scope="col">Notes</th>
            <th scope="col">Heard %</th>
            <th scope="col">Median cents</th>
            <th scope="col">95th cents</th>
            <th scope="col">Worst cents</th>
            <th scope="col">Right note %</th>
            <th scope="col">Octave slips %</th>
            <th scope="col">Other wrong %</th>
            <th scope="col">Meets the targets</th>
          </tr>
        </thead>
        <tbody>
          {tuner.recorded.byCondition.map((row) => (
            <tr key={row.condition}>
              <th scope="row">{capital(row.condition)}</th>
              <td>{row.notes}</td>
              <td>{figure(row.heardPct)}</td>
              <td>{figure(row.medianCents)}</td>
              <td>{figure(row.p95Cents)}</td>
              <td>{figure(row.worstCents)}</td>
              <td>{figure(row.rightPct)}</td>
              <td>{figure(row.octaveSlipsPct)}</td>
              <td>{figure(row.otherWrongPct)}</td>
              <td>{targetText(meetsTargets(row, targets))}</td>
            </tr>
          ))}
        </tbody>
      </Table>

      <details className="fold">
        <summary>
          <h3>Tuner figures by octave</h3>
        </summary>
        <Table
          caption="Tuner error on recorded instruments, by octave and condition"
          testId="accuracy-tuner-octave-table"
        >
          <thead>
            <tr>
              <th scope="col">Octave</th>
              <th scope="col">Condition</th>
              <th scope="col">Notes</th>
              <th scope="col">Median cents</th>
              <th scope="col">95th cents</th>
              <th scope="col">Worst cents</th>
              <th scope="col">Right note %</th>
              <th scope="col">Octave slips %</th>
              <th scope="col">Other wrong %</th>
            </tr>
          </thead>
          <tbody>
            {tuner.recorded.byConditionAndOctave.map((row) => (
              <tr key={`${row.octave}-${row.condition}`}>
                <th scope="row">
                  {row.octave} ({octaveRange(row.octave)})
                </th>
                <td>{capital(row.condition)}</td>
                <td>{row.notes}</td>
                <td>{figure(row.medianCents)}</td>
                <td>{figure(row.p95Cents)}</td>
                <td>{figure(row.worstCents)}</td>
                <td>{figure(row.rightPct)}</td>
                <td>{figure(row.octaveSlipsPct)}</td>
                <td>{figure(row.otherWrongPct)}</td>
              </tr>
            ))}
          </tbody>
        </Table>

        <Table
          caption="Tuner error on made-up tones (every semitone, five timbres), by octave"
          testId="accuracy-tuner-synthetic-table"
        >
          <thead>
            <tr>
              <th scope="col">Octave</th>
              <th scope="col">Notes</th>
              <th scope="col">Median cents</th>
              <th scope="col">95th cents</th>
              <th scope="col">Worst cents</th>
              <th scope="col">Right note %</th>
              <th scope="col">Octave slips %</th>
              <th scope="col">Other wrong %</th>
            </tr>
          </thead>
          <tbody>
            {tuner.synthetic.byOctave.map((row) => (
              <tr key={row.octave}>
                <th scope="row">
                  {row.octave} ({octaveRange(row.octave)})
                </th>
                <td>{row.notes}</td>
                <td>{figure(row.medianCents)}</td>
                <td>{figure(row.p95Cents)}</td>
                <td>{figure(row.worstCents)}</td>
                <td>{figure(row.rightPct)}</td>
                <td>{figure(row.octaveSlipsPct)}</td>
                <td>{figure(row.otherWrongPct)}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </details>

      <p>
        What the tuner figures leave out:{" "}
        {tuner.cantSee.map((line) => `${line} `)}
      </p>
    </Section>
  );
}

function TimingSection() {
  const outputs = timing.outputs;
  const label = (o: (typeof outputs)[number]) =>
    `${capital(o.kind)}, heard ${o.simulatedLatencyMs} ms late`;
  return (
    <Section
      id="timing"
      title="Timing"
      headingId="timing-title"
      sub={`Measured with the ${timing.tool}.`}
    >
      <p>
        Speakers and headphones play a sound late, and Bluetooth headphones play
        it very late. Practice Lab measures that delay for the output you are
        using, so the beat lights, the tap scoring and the microphone times line
        up with what you hear. The tables show the error with no measurement and
        with one.
      </p>
      <p>
        <strong>How the measuring works.</strong> The first time a rhythm tool
        listens to you on these speakers or headphones, the app plays a few
        chirps, finds them in what the microphone hears, and keeps the delay for
        that output on that device. You don&apos;t tap along. The bench that
        made these tables used the earlier way: tapping along to the clicks (
        {environment.latencyMeasurementClicks}), with the middle tap-minus-click
        time as the delay.
      </p>
      <p>
        The bench checks these limits, and fails if any is passed. Taps score
        within {tolerance.tapMedianAbsErrorMs} ms (median) and{" "}
        {tolerance.tapP95AbsErrorMs} ms (95th). A measurement from exact taps is
        within {tolerance.measuredOffsetExactTapsMs} ms of the true delay, and
        from taps scattered by up to {tolerance.steadyPersonJitterMs} ms, within{" "}
        {tolerance.measuredOffsetSteadyPersonMs} ms. Beat lights land within{" "}
        {tolerance.visualMedianAbsErrorMs} ms (median) and{" "}
        {tolerance.visualP95AbsErrorMs} ms (95th) of the click you hear, and do
        not drift by more than {tolerance.visualDriftMsPerMinute} ms a minute
        plus {tolerance.visualDriftStandardErrors} standard errors. These are
        limits, not typical results: the tables show what was measured.
      </p>

      <Meanings
        items={[
          [
            "Simulated delay",
            "How late the pretend listener hears each click, and so taps.",
          ],
          [
            "Tap error",
            "How far a tap landed from the beat the tool scored it against. Plus means late, minus means early.",
          ],
          [
            "Beat light error",
            "How far the light came from the moment the click is heard. Plus means late, minus means early.",
          ],
          [
            "Measured delay error",
            "How far the measured delay was from the simulated one, in ms. Exact taps are perfect taps. Uneven taps are scattered by the figure shown, as a person's are.",
          ],
          [
            "Spread",
            "How much the taps in one measurement differed from each other, in ms.",
          ],
          [
            "Drift",
            "How much the beat lights slid away from the click, in ms a minute, with its standard error.",
          ],
        ]}
      />

      <Table
        caption="Timing-score error by output, before and after measuring (ms)"
        testId="accuracy-timing-table"
      >
        <thead>
          <tr>
            <th scope="col">Output</th>
            <th scope="col">Before measuring: tap error, median</th>
            <th scope="col">After measuring: tap error, median</th>
            <th scope="col">After measuring: tap error, 95th</th>
            <th scope="col">Taps scored (after)</th>
          </tr>
        </thead>
        <tbody>
          {outputs.map((o) => (
            <tr key={o.output}>
              <th scope="row">{label(o)}</th>
              <td>{signed(o.beforeMeasuring.tapMedianErrorMs)}</td>
              <td>{figure(o.afterMeasuring.tapMedianAbsErrorMs)}</td>
              <td>{figure(o.afterMeasuring.tapP95AbsErrorMs)}</td>
              <td>
                {o.afterMeasuring.tapBeatsMatched} of{" "}
                {o.afterMeasuring.tapBeats}
              </td>
            </tr>
          ))}
        </tbody>
      </Table>

      <Table
        caption="How close the measured delay came to the simulated delay (ms)"
        testId="accuracy-measure-table"
      >
        <thead>
          <tr>
            <th scope="col">Output</th>
            <th scope="col">Exact taps: measured</th>
            <th scope="col">Exact taps: error</th>
            <th scope="col">Exact taps: spread</th>
            <th scope="col">Uneven taps: measured</th>
            <th scope="col">Uneven taps: error</th>
            <th scope="col">Uneven taps: spread</th>
          </tr>
        </thead>
        <tbody>
          {outputs.map((o) => (
            <tr key={o.output}>
              <th scope="row">{label(o)}</th>
              <td>{figure(o.measured.exactTaps.offsetMs)}</td>
              <td>{signed(o.measured.exactTaps.errorMs)}</td>
              <td>{figure(o.measured.exactTaps.spreadMs)}</td>
              <td>{figure(o.measured.steadyPerson.offsetMs)}</td>
              <td>{signed(o.measured.steadyPerson.errorMs)}</td>
              <td>{figure(o.measured.steadyPerson.spreadMs)}</td>
            </tr>
          ))}
        </tbody>
      </Table>

      <Table
        caption="Beat light error by output, before and after measuring (ms)"
        testId="accuracy-lights-table"
      >
        <thead>
          <tr>
            <th scope="col">Output</th>
            <th scope="col">Before measuring: light error, median</th>
            <th scope="col">After measuring: light error, median</th>
            <th scope="col">After measuring: light error, 95th</th>
            <th scope="col">After measuring: drift, ms a minute</th>
          </tr>
        </thead>
        <tbody>
          {outputs.map((o) => (
            <tr key={o.output}>
              <th scope="row">{label(o)}</th>
              <td>{signed(o.beforeMeasuring.visualMedianErrorMs)}</td>
              <td>{figure(o.afterMeasuring.visualMedianAbsErrorMs)}</td>
              <td>{figure(o.afterMeasuring.visualP95AbsErrorMs)}</td>
              <td>
                {signed(o.afterMeasuring.visualDriftMsPerMinute)} (standard
                error{" "}
                {figure(o.afterMeasuring.visualDriftStandardErrorMsPerMinute)})
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
    </Section>
  );
}

/** The accuracy page: the tuner's and the timing tools' measured accuracy, from accuracy-data.json only. */
export function AccuracyPage() {
  usePageMeta(`${TITLE} · ${SITE_NAME}`, DESCRIPTION, {
    image: shareImage(PAGE_ART.accuracy),
  });

  return (
    <main className={c("page accuracy")}>
      <PageHeader
        art={accuracyScene}
        title={TITLE}
        lede={
          <>
            Bench measurements from {longDate(data.measuredOn)}: a program fed
            the app sounds and taps, with no real speaker, microphone or
            headphones. They show what the code does, not what your device will
            do.
          </>
        }
      />

      <TunerSection />
      <TimingSection />

      <details id="method" className="fold">
        <summary>
          <h2>How we measure</h2>
        </summary>
        <ul>
          <li>
            <strong>Where it ran.</strong> {capital(environment.description)} (
            {environment.browser}).
          </li>
          <li>
            <strong>Tuner.</strong> {tuner.notes} Run: {environment.tunerRun}.
          </li>
          <li>
            <strong>Timing.</strong> The test used the {timing.tool}, on a
            computer with no speakers. A listener is assumed to hear each click
            late by a fixed time:{" "}
            {andList(
              timing.outputs.map(
                (o) => `${o.simulatedLatencyMs} ms (${o.kind})`,
              ),
            )}
            . A program taps for them, then the tool is run for{" "}
            {environment.latencyPlaySeconds} seconds with the measurement on.
          </li>
          <li>
            <strong>What was compared.</strong> Each tap and each beat light is
            compared with the moment the click is heard. The audio clock moves
            in steps of {environment.audioClockStepMs} ms and the screen draws
            every {environment.screenFrameMs} ms, so no figure here is finer
            than that.
          </li>
          <li>
            <strong>Before measuring.</strong> The tools use the delay the
            browser reports for its output. In the test browser that was{" "}
            {andList(
              Array.from(
                new Set(
                  timing.outputs.map((o) =>
                    figure(o.browserReported.sdkUsedBeforeMeasuringMs, " ms"),
                  ),
                ),
              ),
            )}
            , whatever the simulated delay.
          </li>
          <li>
            <strong>Where the numbers come from.</strong> Every figure on this
            page is copied from the test run's data file, as the run wrote it.
            The run was made from commit {data.commit}.
          </li>
        </ul>
      </details>

      <Section
        id="limits"
        title="What these numbers don't tell you"
        headingId="limits-title"
      >
        <ul data-testid="accuracy-limits">
          {limits.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </Section>

      <Section
        id="tools"
        title="Try the tools"
        headingId="tools-title"
        sub="The tools these figures are about."
      >
        <ul data-testid="accuracy-tools">
          {ACCURACY_TOOLS.map((tool) => (
            <li key={tool.file}>
              <Link to={templatePath(tool.file)}>{tool.name}</Link> (
              {tool.measures === "pitch" ? "tuner" : "timing"})
            </li>
          ))}
        </ul>
      </Section>
    </main>
  );
}
