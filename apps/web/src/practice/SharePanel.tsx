import { createPortal } from "react-dom";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { useServices } from "../app/services";
import type { RoutineRecord } from "../services/practice/routines/routines";
import {
  sharedName,
  shareKey,
  olderPublished,
  shareRoutine,
  sharesOfRoutine,
  stopSharing,
  SHARE_LIMITS,
  type OlderPublished,
  type SharedRoutine,
  UnpublishedToolsError,
} from "../services/practice/routines/shared-routines";
import { LoadFailed } from "../app/load";
import { explainActionError } from "../app/load-state";
import { t } from "../i18n";
import { focusIfLost } from "../app/interaction/motion";
import { useConfirm } from "../app/interaction/dialogs/ConfirmDialog";
import { classes } from "../app/interaction/classes";
import { hasVideoResources } from "../services/tools/youtube-library";
import { readInTime } from "../services/firestore/queued-write";
import { siteUrl } from "../platform";
import { ActionError, useSignIn } from "../app/interaction/action";
import { CopyButton } from "../app/interaction/CopyButton";
import { Text } from "../app/text/RichText";
import { Button, Card, Field, Notice } from "../ui";

const c = classes();

/** "Share with a student": a link to this routine with each drill's exact settings and goal. */
export function SharePanel({
  routine,
  flush,
  buttonPlace,
}: {
  routine: RoutineRecord;
  flush: () => Promise<void>;
  /** Where the button that opens the panel stands: beside the routine's other buttons. */
  buttonPlace: HTMLElement | null;
}) {
  const { db, user, auth, community, tools } = useServices();
  const [open, setOpen] = useState(false);
  // The button and the panel take each other's place: the keyboard goes along.
  const opener = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const show = (on: boolean) => {
    setOpen(on);
    focusIfLost(() => (on ? panel : opener).current);
  };
  /** Every link made from this routine: each shared thing keeps its own. */
  const [shares, setShares] = useState<SharedRoutine[]>([]);
  /** The note as typed; null shows the note of the link on screen. */
  const [typed, setTyped] = useState<string | null>(null);
  /** "" for the whole routine, or one drill's id to share just that drill. */
  const [only, setOnly] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  /** Tools whose student gets an older version than the one used here, as of the last share. */
  const [older, setOlder] = useState<OlderPublished[]>([]);
  const { signIn, error: signInError } = useSignIn();
  const { confirm, dialog } = useConfirm();
  const [unread, setUnread] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);
  const drill = routine.drills.find((d) => d.id === only);
  const sharesUnder = (drillId?: string) =>
    shares.filter((s) => s.routineId === shareKey(routine.id, drillId));
  /** Links to one drill that was since taken out of the routine: they still open, so they can be stopped here. */
  const ofGoneDrills = shares.filter(
    (s) =>
      s.routineId !== routine.id &&
      !routine.drills.some((d) => s.routineId === shareKey(routine.id, d.id)),
  );
  const ofGone = ofGoneDrills.find((s) => s.id === only);
  /** The link to what is chosen now, if there is one. */
  const shared = ofGone ?? sharesUnder(drill?.id)[0];
  const note = typed ?? shared?.note ?? "";

  useEffect(() => {
    if (!db || user.isGuest) return;
    let live = true;
    setUnread(null);
    void sharesOfRoutine(db, user.id, routine)
      .then((found) => {
        // One shared while this was still loading is already here, and newer.
        if (live)
          setShares((now) => [
            ...now,
            ...found.filter((s) => !now.some((n) => n.id === s.id)),
          ]);
      })
      .catch((e: unknown) => live && setUnread(e ?? new Error("No answer")));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- each edit makes a new routine; its links are read once
  }, [db, user, routine.id, attempt]);

  if (!auth.canSignIn) return null;
  if (user.isGuest) {
    return (
      <>
        <p className={c("muted small")}>
          <Button variant="link" onClick={() => void signIn()}>
            Sign in
          </Button>{" "}
          to share this routine with a student.
        </p>
        <ActionError error={signInError} />
      </>
    );
  }

  const link = shared ? siteUrl(`/shared/${shared.id}`) : "";

  async function share() {
    if (!db) return;
    setBusy(true);
    setError("");
    try {
      await flush();
      const made = await shareRoutine(
        db,
        { community, tools },
        user,
        routine,
        typed ?? shared?.note,
        drill?.id,
      );
      setShares((now) => [made, ...now.filter((s) => s.id !== made.id)]);
      // Shared either way: this only says what the student gets.
      const drills = drill ? [drill] : routine.drills;
      const found = olderPublished(drills, user.id, community, tools);
      setOlder((await readInTime(found).answer) ?? []);
      // Typed on while it was shared: kept, for the next press.
      setTyped((now) => (now === typed ? null : now));
    } catch (e) {
      // Which tools to publish first is already plain advice; anything else says why it failed.
      setError(
        e instanceof UnpublishedToolsError
          ? e.message
          : explainActionError(t("Couldn't share the routine."), e),
      );
    } finally {
      setBusy(false);
    }
  }

  async function stop() {
    if (!db || !shared) return;
    const ok = await confirm({
      title: "Stop sharing this routine?",
      body: (
        <p>
          The link stops working, and the recaps students sent you through it
          are deleted. Copies students already added stay theirs.
        </p>
      ),
      action: "Stop sharing",
    });
    if (!ok) return;
    setBusy(true);
    setError("");
    try {
      await stopSharing(db, shared.id);
      setShares((now) => now.filter((s) => s.id !== shared.id));
      setTyped(null);
    } catch (e) {
      setError(explainActionError(t("Couldn't stop sharing."), e));
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      buttonPlace &&
      createPortal(
        <Button
          ref={opener}
          data-testid="share-routine"
          onClick={() => show(true)}
        >
          {shares.length ? "Shared with a link" : "Share with a student…"}
        </Button>,
        buttonPlace,
      )
    );
  }

  return (
    <Card
      as="section"
      ref={panel}
      tabIndex={-1}
      tone="accent"
      pad="sm"
      data-testid="share-panel"
      aria-label="Share this routine"
    >
      {dialog}
      {unread ? (
        <LoadFailed
          error={unread}
          onRetry={() => setAttempt((n) => n + 1)}
          what={t("The links to this routine didn't load.")}
        />
      ) : null}
      <p className={c("small")}>
        Anyone with the link can add a copy of this routine, with each drill's
        settings, minutes and goal. Drills on your own tools need the tool
        published to the community. Students choose whether to send you their
        recap; when they finish, they can include a completion code—a signed
        time report of time with the routine open, not proof they practiced.{" "}
        {t("The page shows your name, {name}.", {
          name: sharedName(user),
        })}
      </p>
      {hasVideoResources(routine) && (
        <p className={c("small muted")}>
          Your video links and playlists stay private when you share this
          routine.
        </p>
      )}
      {(routine.drills.length > 1 ||
        shares.some((s) => s.routineId !== routine.id)) && (
        <Field label="Share">
          <select
            value={ofGone?.id ?? drill?.id ?? ""}
            disabled={busy}
            data-testid="share-only"
            onChange={(event) => {
              setOnly(event.target.value);
              setOlder([]);
            }}
          >
            <option value="">The whole routine</option>
            {routine.drills.map((d) => (
              <option key={d.id} value={d.id}>
                {sharesUnder(d.id).length
                  ? t("Just “{title}” (has its own link)", { title: d.title })
                  : `Just “${d.title}”`}
              </option>
            ))}
            {ofGoneDrills.map((s) => (
              <option key={s.id} value={s.id}>
                {t("Just “{title}” (no longer in the routine)", {
                  title: s.title,
                })}
              </option>
            ))}
          </select>
        </Field>
      )}
      <Field label="Note for your student (optional)">
        <textarea
          rows={2}
          maxLength={SHARE_LIMITS.note}
          value={note}
          disabled={ofGone !== undefined}
          placeholder="Twice before Thursday. Start slow."
          onChange={(event) => setTyped(event.target.value)}
        />
      </Field>
      <div className={c("row")}>
        <Button
          variant="primary"
          disabled={busy || !routine.drills.length || ofGone !== undefined}
          data-testid="create-share"
          onClick={() => void share()}
        >
          {busy
            ? "Sharing…"
            : shared
              ? "Update the shared copy"
              : "Create a link"}
        </Button>
        <Button onClick={() => show(false)}>Close</Button>
      </div>
      {/* Kept in place, unseen, for a choice with no link yet, so choosing moves nothing. */}
      {shares.length > 0 && (
        <div
          className={c("row")}
          style={shared ? undefined : { visibility: "hidden" }}
        >
          <input
            readOnly
            value={link}
            aria-label="Share link"
            className={c("grow")}
            data-testid="share-link"
            onFocus={(event) => event.currentTarget.select()}
          />
          <CopyButton text={link} />
          <Link to={shared ? `/shared/${shared.id}` : "/"}>
            Recaps from students
          </Link>
          <Button
            variant="danger"
            size="sm"
            disabled={busy}
            data-testid="stop-sharing"
            onClick={() => void stop()}
          >
            Stop sharing
          </Button>
        </div>
      )}
      {older.map((tool) => (
        <Notice key={tool.toolId} role="status">
          <Text>
            {t(
              "Your student gets version {published} of {title}; yours is version {current}. [Publish it again](/t/{id}) to send yours.",
              {
                published: tool.published,
                title: tool.title,
                current: tool.current,
                id: tool.toolId,
              },
            )}
          </Text>
        </Notice>
      ))}
      {error && (
        <p className={c("error small")} role="alert">
          {error}
        </p>
      )}
    </Card>
  );
}
