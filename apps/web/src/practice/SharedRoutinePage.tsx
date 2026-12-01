import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useServices } from "../app/services";
import { usePageMeta } from "../app/page-meta";
import { TEMPLATES } from "../library/templates";
import { getShared, importShared, listRecaps, type SharedRecap, type SharedRoutine } from "../services/shared-routines";
import { classes } from "../app/classes";

const c = classes();

const minutesOf = (s: number) => `${Math.round(s / 60)} min`;

/**
 * A routine a teacher shared by link. Students see the drills and add a copy to their routines;
 * the teacher sees the recaps students chose to send.
 */
export function SharedRoutinePage() {
  usePageMeta("Shared routine | Practice Lab", "A practice routine shared by a teacher.", { index: false });
  const { shareId = "" } = useParams();
  const { db, user, auth, tools, community, routines } = useServices();
  const navigate = useNavigate();
  const [shared, setShared] = useState<SharedRoutine | null | undefined>(undefined);
  const [recaps, setRecaps] = useState<SharedRecap[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!db) {
      setShared(null);
      return;
    }
    let live = true;
    void getShared(db, shareId).then((found) => live && setShared(found)).catch((e: unknown) => live && setError((e as Error).message));
    return () => { live = false; };
  }, [db, shareId]);

  const mine = Boolean(shared && shared.ownerId === user.id);
  useEffect(() => {
    if (!db || !mine) return;
    void listRecaps(db, shareId).then(setRecaps).catch((e: unknown) => setError((e as Error).message));
  }, [db, mine, shareId]);

  if (shared === undefined) return <main className={c("page")} />;
  if (!shared) {
    return (
      <main className={c("page narrow")}>
        <h1>Routine not found</h1>
        <p className={c("muted")}>{error || "This link doesn't lead to a shared routine. Ask whoever sent it for a new one."}</p>
      </main>
    );
  }

  async function add() {
    if (!shared) return;
    setBusy(true);
    setError("");
    try {
      const routine = await importShared(shared, { userId: user.id, tools, community, routines });
      navigate(`/routines/${routine.id}`);
    } catch (e) {
      setError(`Couldn't add it: ${(e as Error).message}`);
      setBusy(false);
    }
  }

  return (
    <main className={c("page narrow")}>
      <div>
        <p className={c("crumbs")}><Link to="/calendar">Calendar</Link></p>
        <h1>{shared.title}</h1>
        <p className={c("muted small")}>Shared by {shared.ownerName} · {shared.drills.reduce((sum, d) => sum + d.minutes, 0)} min</p>
      </div>
      {shared.note && <p className={c("banner")}>{shared.note}</p>}
      <ol data-testid="shared-drills">
        {shared.drills.map((drill, i) => (
          <li key={i}>
            <strong>{drill.title}</strong> <span className={c("muted small")}>· {drill.minutes} min{drill.source.kind === "community" ? " · community tool" : TEMPLATES.some((t) => drill.source.kind === "template" && t.file === drill.source.file) ? " · template" : ""}</span>
            {drill.goal && <div className={c("small")}>Goal: {drill.goal}</div>}
            {drill.settings && <div className={c("muted small")}>Opens with {Object.keys(drill.settings).length} preset settings</div>}
          </li>
        ))}
      </ol>

      {mine ? (
        <section aria-labelledby="recaps-title">
          <h2 id="recaps-title">Recaps from students</h2>
          <p className={c("muted small")}>Students send these when they finish this routine and choose to share. You see titles, time and each drill's result, never their saved progress.</p>
          {recaps === null ? null : recaps.length === 0 ? <p className={c("muted")}>None yet.</p> : (
            <ul data-testid="shared-recaps">
              {recaps.map((recap) => (
                <li key={recap.id}>
                  <strong>{recap.name}</strong> <span className={c("muted small")}>· {new Date(recap.endedAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })} · {minutesOf(recap.seconds)}</span>
                  <ul>
                    {recap.drills.map((d, i) => (
                      <li key={i} className={c("small")}>{d.title}: {d.skipped ? "skipped" : `${minutesOf(d.seconds)}${d.summary ? ` · ${d.summary}` : ""}`}</li>
                    ))}
                  </ul>
                  {recap.pickUp && <p className={c("small")}>Next time: {recap.pickUp}</p>}
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : (
        <div className={c("row")}>
          <button type="button" className={c("primary")} disabled={busy} data-testid="add-shared" onClick={() => void add()}>
            {busy ? "Adding…" : "Add to my routines"}
          </button>
          {user.isGuest && auth.canSignIn && <span className={c("muted small")}>Saved on this device. <button type="button" className={c("link")} onClick={() => void auth.signIn().catch(() => {})}>Sign in</button> to send recaps to {shared.ownerName}.</span>}
        </div>
      )}
      {error && <p className={c("error")} role="alert">{error}</p>}
    </main>
  );
}
