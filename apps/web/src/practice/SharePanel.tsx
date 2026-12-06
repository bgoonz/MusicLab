import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useServices } from "../app/services";
import type { RoutineRecord } from "../services/routines";
import { shareOf, shareRoutine, SHARE_LIMITS, type SharedRoutine } from "../services/shared-routines";
import { classes } from "../app/classes";
import { hasVideoResources } from "../services/youtube-library";
import { siteUrl } from "../platform";

const c = classes();

/** "Share with a student": a link to this routine with each drill's exact settings and goal. */
export function SharePanel({ routine, flush }: { routine: RoutineRecord; flush: () => Promise<void> }) {
  const { db, user, auth, community } = useServices();
  const [open, setOpen] = useState(false);
  const [shared, setShared] = useState<SharedRoutine | null>(null);
  const [note, setNote] = useState("");
  /** "" for the whole routine, or one drill's id to share just that drill. */
  const [only, setOnly] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!db || user.isGuest) return;
    let live = true;
    void shareOf(db, user.id, routine.id).then((found) => {
      if (!live || !found) return;
      setShared(found);
      setNote(found.note);
    }).catch(() => {});
    return () => { live = false; };
  }, [db, user, routine.id]);

  if (!auth.canSignIn) return null;
  if (user.isGuest) {
    return (
      <p className={c("muted small")}>
        <button type="button" className={c("link")} onClick={() => void auth.signIn().catch(() => {})}>Sign in</button> to share this routine with a student.
      </p>
    );
  }

  const link = shared ? siteUrl(`/shared/${shared.id}`) : "";

  async function share() {
    if (!db) return;
    setBusy(true);
    setError("");
    try {
      await flush();
      const drill = routine.drills.find((d) => d.id === only);
      if (drill) {
        // One drill on its own: a separate link, so the routine's own link stays as it is.
        const single = { ...routine, id: `${routine.id}--${drill.id}`, title: drill.title, drills: [drill] };
        setShared(await shareRoutine(db, community, user, single, note));
      } else setShared(await shareRoutine(db, community, user, routine, note, shared?.id));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <p className={c("small")}>
        <button type="button" data-testid="share-routine" onClick={() => setOpen(true)}>{shared ? "Shared with a link" : "Share with a student…"}</button>
      </p>
    );
  }

  return (
    <section className={c("banner")} data-testid="share-panel" aria-label="Share this routine">
      <p className={c("small")}>
        Anyone with the link can add a copy of this routine, with each drill's settings, minutes and goal. Drills on your own tools
        need the tool published to the community. Students choose whether to send you their recap; when they finish, they can include a completion code—a signed time report of time with the routine open, not proof they practiced.
      </p>
      {hasVideoResources(routine) && <p className={c("small muted")}>Your video links and playlists stay private when you share this routine.</p>}
      {routine.drills.length > 1 && (
        <label>
          <span className={c("small")}>Share</span>{" "}
          <select value={only} data-testid="share-only" onChange={(event) => setOnly(event.target.value)}>
            <option value="">The whole routine</option>
            {routine.drills.map((d) => <option key={d.id} value={d.id}>Just “{d.title}”</option>)}
          </select>
        </label>
      )}
      <label className={c("grow")}>
        <span className={c("small")}>Note for your student (optional)</span>
        <textarea rows={2} maxLength={SHARE_LIMITS.note} value={note} placeholder="Twice before Thursday. Start slow." onChange={(event) => setNote(event.target.value)} />
      </label>
      <div className={c("row")}>
        <button type="button" className={c("primary")} disabled={busy || !routine.drills.length} data-testid="create-share" onClick={() => void share()}>
          {busy ? "Sharing…" : shared ? "Update the shared copy" : "Create a link"}
        </button>
        <button type="button" onClick={() => setOpen(false)}>Close</button>
      </div>
      {shared && (
        <div className={c("row")}>
          <input readOnly value={link} aria-label="Share link" className={c("grow")} data-testid="share-link" onFocus={(event) => event.currentTarget.select()} />
          <button type="button" onClick={() => void navigator.clipboard.writeText(link)}>Copy</button>
          <Link to={`/shared/${shared.id}`}>Recaps from students</Link>
        </div>
      )}
      {error && <p className={c("error small")} role="alert">{error}</p>}
    </section>
  );
}
