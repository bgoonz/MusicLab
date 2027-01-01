import {
  describeCode,
  verifyCode,
} from "../services/practice/routines/completion-codes";
import { FREE_API } from "../services/ai/builds/generation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { useServices } from "../app/services";
import { usePageMeta } from "../app/page-meta";
import { LoadFailed, NotFoundPage, loadScreen, useLoad } from "../app/load";
import { explainActionError } from "../app/load-state";
import { ActionError, useSignIn } from "../app/interaction/action";
import { showNotice } from "../app/interaction/undo-and-retry/undo";
import { t, intlLocale } from "../i18n";
import { readInTime } from "../services/firestore/queued-write";
import { TEMPLATES } from "../library/templates/templates";
import {
  copyOf,
  getShared,
  importShared,
  NothingToAddError,
  listRecaps,
  type SharedRecap,
  type SharedRoutine,
} from "../services/practice/routines/shared-routines";
import {
  formatSeconds,
  type RoutineRecord,
} from "../services/practice/routines/routines";
import { classes } from "../app/interaction/classes";
import {
  Button,
  ButtonLink,
  EmptyState,
  Field,
  Notice,
  PageHeader,
  Section,
} from "../ui";
import { routineScene } from "../art/pages";

const c = classes();

type CodeReport = ReturnType<typeof describeCode>;

/** A checked code: the sentence, then each drill's signed score on its own line. */
function CodeResult({
  report,
  testId,
}: {
  report: CodeReport;
  testId: string;
}) {
  return (
    <div
      className={c(report.ok ? "small" : "small error")}
      data-testid={testId}
    >
      <p>
        {report.ok ? "✓ " : ""}
        {report.text}
      </p>
      {report.lines?.length ? (
        <ul data-testid={`${testId}-scores`}>
          {report.lines.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/**
 * A routine a teacher shared by link. Students see the drills and add a copy to their routines;
 * the teacher sees the recaps students chose to send.
 */
export function SharedRoutinePage() {
  usePageMeta(
    "Shared routine | Practice Lab",
    "A practice routine shared by a teacher.",
    { index: false },
  );
  const { shareId = "" } = useParams();
  const { db, user, auth, tools, community, routines, device } = useServices();
  const navigate = useNavigate();
  // A failed read says why and offers Retry; it used to leave an empty page for ever (pass 3, B1).
  // The student's own copy comes with it, so the buttons don't change under a finger; not knowing it isn't a failure.
  const sharedLoad = useLoad<{
    shared: SharedRoutine | null;
    copy?: RoutineRecord;
  }>(async () => {
    if (!db) return { shared: null };
    const [found, own, here] = await Promise.all([
      getShared(db, shareId),
      readInTime(routines.list(), 2_000).answer,
      // Added before signing in and not moved yet: its page opens it from here, and offers to move it.
      user.isGuest ? null : device.routines.list().catch(() => null),
    ]);
    return {
      shared: found,
      copy: copyOf(shareId, own ?? []) ?? copyOf(shareId, here ?? []),
    };
  }, [db, shareId, routines, user.isGuest, device]);
  const shared = sharedLoad.value?.shared;
  const copy = sharedLoad.value?.copy;
  const { signIn, error: signInError } = useSignIn();
  const [recaps, setRecaps] = useState<SharedRecap[] | null>(null);
  const [recapsError, setRecapsError] = useState<unknown>(null);
  const [recapsRead, setRecapsRead] = useState(0);
  // Kept while the page is open: "Add to my routines" pressed again after a failure goes on with these copies.
  const copies = useMemo(
    () => new Map<string, string>(),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- another account's library, or another share, starts anew
    [tools, shareId],
  );
  // Completion codes (decision 8): each recap's code, checked by the Worker, and a box for codes sent another way.
  const [checked, setChecked] = useState<Record<string, CodeReport>>({});
  const [pasted, setPasted] = useState("");
  const [pastedResult, setPastedResult] = useState<CodeReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const pastedNow = useRef(pasted);
  pastedNow.current = pasted;

  async function checkPasted() {
    const result = await verifyCode(
      FREE_API,
      await auth.idToken().catch(() => null),
      pasted,
    );
    // Another code in the box by now: this answer isn't about it.
    if (pastedNow.current === pasted)
      setPastedResult(describeCode(result, shareId));
  }

  const mine = Boolean(shared && shared.ownerId === user.id);
  useEffect(() => {
    if (!db || !mine) return;
    setRecapsError(null);
    void listRecaps(db, shareId)
      .then(async (list) => {
        setRecaps(list);
        const token = await auth.idToken().catch(() => null);
        for (const recap of list.filter((r) => r.proof)) {
          void verifyCode(FREE_API, token, recap.proof!).then((result) =>
            setChecked((current) => ({
              ...current,
              [recap.id]: describeCode(result, shareId, recap.uid),
            })),
          );
        }
      })
      .catch((e: unknown) => setRecapsError(e ?? new Error("No answer")));
  }, [db, mine, shareId, auth, recapsRead]);

  const back = { to: "/calendar", label: t("Back to the calendar") };
  const screen = loadScreen(sharedLoad, { back });
  if (screen) return screen;
  if (!shared)
    return (
      <NotFoundPage
        detail={
          copy
            ? t(
                "This routine isn't shared any more. Your own copy stays in your routines.",
              )
            : t(
                "This link doesn't lead to a shared routine. Ask whoever sent it for a new one.",
              )
        }
        back={back}
      />
    );

  async function add() {
    if (!shared) return;
    setBusy(true);
    setError("");
    const leftOut: string[] = [];
    const whatIsLeftOut = () =>
      t("Left out, because its tool isn't published any more: {titles}", {
        titles: leftOut.join(", "),
      });
    try {
      const routine = await importShared(shared, {
        userId: user.id,
        tools,
        community,
        routines,
        leftOut: (title) => leftOut.push(title),
        copies,
      });
      if (leftOut.length) showNotice(whatIsLeftOut());
      navigate(`/routines/${routine.id}`);
    } catch (e) {
      setError(
        e instanceof NothingToAddError
          ? `${t("Couldn't add it.")} ${whatIsLeftOut()}`
          : explainActionError(t("Couldn't add it."), e),
      );
      setBusy(false);
    }
  }

  return (
    <main className={c("page narrow")}>
      <PageHeader
        art={routineScene}
        crumbs={[{ label: "Calendar", to: "/calendar" }]}
        title={shared.title}
      >
        <p className={c("muted small")}>
          Shared by {shared.ownerName} ·{" "}
          {shared.drills.reduce((sum, d) => sum + d.minutes, 0)} min
        </p>
      </PageHeader>
      {shared.note && <Notice>{shared.note}</Notice>}
      <ol data-testid="shared-drills">
        {shared.drills.map((drill, i) => (
          <li key={i}>
            <strong>{drill.title}</strong>{" "}
            <span className={c("muted small")}>
              · {drill.minutes} min
              {drill.source.kind === "community"
                ? " · community tool"
                : TEMPLATES.some(
                      (t) =>
                        drill.source.kind === "template" &&
                        t.file === drill.source.file,
                    )
                  ? " · template"
                  : ""}
            </span>
            {drill.goal && <div className={c("small")}>Goal: {drill.goal}</div>}
            {drill.settings && (
              <div className={c("muted small")}>
                Opens with {Object.keys(drill.settings).length} preset{" "}
                {Object.keys(drill.settings).length === 1
                  ? "setting"
                  : "settings"}
              </div>
            )}
          </li>
        ))}
      </ol>

      {mine ? (
        <Section
          title="Recaps from students"
          headingId="recaps-title"
          sub={
            <>
              Students send these when they finish this routine and choose to
              share. You see titles, time and each drill's result, never their
              saved progress. A completion code is a signed time report of time
              with the routine open—not proof they practiced. Newer codes also
              carry the scores each tool reported on the student's device,
              signed so they can't be edited afterwards; they aren't proof of
              how anyone played.
            </>
          }
        >
          {recapsError ? (
            <LoadFailed
              error={recapsError}
              onRetry={() => setRecapsRead((n) => n + 1)}
              what={t("Couldn't load the recaps.")}
            />
          ) : null}
          {recaps === null ? null : recaps.length === 0 ? (
            <EmptyState>None yet.</EmptyState>
          ) : (
            <ul data-testid="shared-recaps">
              {recaps.map((recap) => (
                <li key={recap.id}>
                  <strong>{recap.name}</strong>{" "}
                  <span className={c("muted small")}>
                    ·{" "}
                    {new Date(recap.endedAt).toLocaleString(intlLocale(), {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}{" "}
                    · {formatSeconds(recap.seconds)}
                  </span>
                  <ul>
                    {recap.drills.map((d, i) => (
                      <li key={i} className={c("small")}>
                        {d.title}:{" "}
                        {d.skipped
                          ? "skipped"
                          : `${formatSeconds(d.seconds)}${d.summary ? ` · ${d.summary}` : ""}`}
                      </li>
                    ))}
                  </ul>
                  {recap.pickUp && (
                    <p className={c("small")}>Next time: {recap.pickUp}</p>
                  )}
                  {recap.proof && checked[recap.id] && (
                    <CodeResult
                      report={checked[recap.id]!}
                      testId="recap-proof"
                    />
                  )}
                </li>
              ))}
            </ul>
          )}
          <form
            className={c("row wrap")}
            onSubmit={(event) => {
              event.preventDefault();
              void checkPasted();
            }}
          >
            <Field
              label="Check a completion code (signed time report) a student sent you"
              className={c("grow")}
            >
              <input
                value={pasted}
                onChange={(event) => {
                  setPasted(event.target.value);
                  setPastedResult(null);
                }}
                placeholder="Paste the code"
                data-testid="check-code-input"
              />
            </Field>
            <Button type="submit" disabled={!pasted.trim()}>
              Check
            </Button>
          </form>
          {pastedResult && (
            <CodeResult report={pastedResult} testId="check-code-result" />
          )}
        </Section>
      ) : (
        <div className={c("row")}>
          {copy && (
            <>
              <span>
                {t("You already have {title}", { title: copy.title })}
                {shared.updatedAt > copy.createdAt &&
                  ` · ${t("Changed on {date}", {
                    date: new Date(shared.updatedAt).toLocaleDateString(
                      intlLocale(),
                      { dateStyle: "medium" },
                    ),
                  })}`}
              </span>
              <ButtonLink variant="primary" to={`/routines/${copy.id}`}>
                {t("Open your copy")}
              </ButtonLink>
            </>
          )}
          <Button
            variant={copy ? undefined : "primary"}
            disabled={busy}
            data-testid="add-shared"
            onClick={() => void add()}
          >
            {busy
              ? "Adding…"
              : copy
                ? t("Add another copy")
                : "Add to my routines"}
          </Button>
          {user.isGuest && auth.canSignIn && (
            <span className={c("muted small")}>
              Saved on this device.{" "}
              <Button variant="link" onClick={() => void signIn()}>
                Sign in
              </Button>{" "}
              to send recaps to {shared.ownerName}.
            </span>
          )}
        </div>
      )}
      {error && (
        <Notice tone="bad" role="alert">
          {error}
        </Notice>
      )}
      <ActionError error={signInError} />
    </main>
  );
}
