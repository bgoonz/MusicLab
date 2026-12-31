import { isEnter } from "@practice-lab/protocol";
import { intlLocale, t } from "../i18n";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router";
import type { Firestore } from "firebase/firestore";
import { useServices } from "../app/services";
import { usePageMeta } from "../app/page-meta";
import { classes } from "../app/interaction/classes";
import { explainSignInError } from "../app/account/sign-in-error";
import { LoadFailed, useLoad } from "../app/load";
import { explainActionError } from "../app/load-state";
import { sendNow } from "../services/firestore/queued-write";
import type { AppUser } from "../services/sign-in/auth";
import {
  createRoom,
  endRoom,
  listMyRooms,
  liveExpiry,
  LIVE_KEEP_DAYS,
  LIVE_LIMITS,
  savedTitle,
  type LiveRoom,
} from "../services/lessons/live";
import { Button, Card, EmptyState, Notice, PageHeader, Section } from "../ui";
import { SIGN_IN_LABEL } from "../services/sign-in/sign-in-method";
import styles from "./Live.module.css";
import { useConfirm } from "../app/interaction/dialogs/ConfirmDialog";
import { liveScene } from "../art/pages";
import { LoadingStatus } from "../ui/LoadingStatus";
import { loadPageAgain, needsPageLoad, pageLoadSettled } from "./mic-and-camera/camera-page";

const c = classes(styles);

/** Live lessons need an account on both ends: the room, handshake and transcript live in Firestore. */
export function LiveGate({
  children,
}: {
  children: (db: Firestore, user: AppUser) => ReactNode;
}) {
  const { db, user, auth } = useServices();
  const [error, setError] = useState("");
  const [loadAgain] = useState(needsPageLoad);
  useEffect(() => {
    if (loadAgain) loadPageAgain();
    else pageLoadSettled();
  }, [loadAgain]);
  if (loadAgain)
    return (
      <main className={c("page narrow")}>
        <LoadingStatus>Opening live lessons…</LoadingStatus>
      </main>
    );
  if (!auth.canSignIn || !db) {
    return (
      <main className={c("page narrow")}>
        <PageHeader
          glow="violet"
          art={liveScene}
          title="Live lessons"
          lede={
            <>
              Live lessons need accounts, which aren't set up on this copy of
              the app. Add the Firebase settings to apps/web/.env.local (see
              docs/setup.md) and reload.
            </>
          }
        />
      </main>
    );
  }
  if (user.isGuest) {
    return (
      <main className={c("page narrow")}>
        <PageHeader
          glow="violet"
          art={liveScene}
          title="Live lessons"
          lede="Sign in to start a video lesson or join one from a link. Both people need to be signed in."
        />
        <p>
          <Button
            variant="primary"
            data-testid="live-sign-in"
            onClick={() =>
              auth
                .signIn()
                .catch((e: unknown) => setError(explainSignInError(e) ?? ""))
            }
          >
            {SIGN_IN_LABEL}
          </Button>
        </p>
        {error && (
          <Notice tone="bad" role="alert">
            {error}
          </Notice>
        )}
      </main>
    );
  }
  return <>{children(db, user)}</>;
}

/** Pull a room id out of a pasted link (…/live/abc123) or a bare id. */
export function roomIdFrom(text: string): string | null {
  const trimmed = text.trim();
  const fromLink = /\/live\/([A-Za-z0-9]{6,40})/.exec(trimmed)?.[1];
  if (fromLink) return fromLink;
  return /^[A-Za-z0-9]{6,40}$/.test(trimmed) ? trimmed : null;
}

export function LivePage() {
  usePageMeta(
    "Live lessons | Practice Lab",
    "Video lessons with music-quality sound and a transcript.",
    { index: false },
  );
  return <LiveGate>{(db, user) => <LiveHome db={db} user={user} />}</LiveGate>;
}

function LiveHome({ db, user }: { db: Firestore; user: AppUser }) {
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const list = useLoad(() => listMyRooms(db, user.id), [db, user.id]);
  const rooms = list.value;
  const { confirm, dialog } = useConfirm();
  const [endProblem, setEndProblem] = useState<string | null>(null);

  /** Close an open lesson you host, from the list (one made by mistake, or finished but left open). */
  async function endFromList(room: LiveRoom) {
    if (
      !(await confirm({
        title: "End the lesson?",
        body: <p>This ends the lesson for both of you.</p>,
        action: "End lesson",
        tone: "danger",
      }))
    )
      return;
    setEndProblem(null);
    try {
      await sendNow(() => endRoom(db, room.id));
      list.set((now) =>
        (now ?? []).map((r) =>
          r.id === room.id ? { ...r, status: "ended", endedAt: Date.now() } : r,
        ),
      );
    } catch (e) {
      setEndProblem(explainActionError(t("Couldn't end the lesson."), e));
    }
  }

  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);

  async function start() {
    setBusy(true);
    setError("");
    try {
      const room = await createRoom(db, user, title);
      // Gone to another page meanwhile: it's in the list here, and nobody is pulled back.
      if (here.current) navigate(`/live/${room.id}`);
    } catch (e) {
      setError(explainActionError(t("Couldn't start the lesson."), e));
      setBusy(false);
    }
  }

  const joinId = roomIdFrom(link);

  return (
    <main className={c("page live-home")}>
      <PageHeader
        glow="violet"
        art={liveScene}
        crumbs={[{ label: "Lessons", to: "/lessons" }]}
        title="Live lessons"
        lede="A video call made for music. Its transcript becomes your notes and a practice plan."
      />

      <Card as="section" aria-labelledby="start-heading">
        <h2 id="start-heading">Start a lesson</h2>
        <div className={c("row start-row")}>
          <input
            type="text"
            className={c("grow")}
            maxLength={LIVE_LIMITS.title}
            value={title}
            placeholder="Guitar with Sam: barre chords"
            aria-label="Lesson title (optional)"
            data-testid="live-title"
            onChange={(event) => setTitle(event.target.value)}
            onKeyDown={(event) => {
              if (isEnter(event) && !busy) void start();
            }}
          />
          <Button
            variant="primary"
            disabled={busy}
            data-testid="live-start"
            onClick={() => void start()}
          >
            {busy ? "Starting…" : "Start a live lesson"}
          </Button>
        </div>
        <p className={c("muted small")}>
          You'll get a link to send to the other person.
        </p>
      </Card>

      <Card as="section" aria-labelledby="join-heading">
        <h2 id="join-heading">Join with a link</h2>
        <div className={c("row")}>
          <input
            type="text"
            className={c("grow")}
            value={link}
            placeholder="Paste the lesson link"
            aria-label="Lesson link"
            onChange={(event) => setLink(event.target.value)}
            onKeyDown={(event) => {
              if (isEnter(event) && joinId) navigate(`/live/${joinId}`);
            }}
          />
          <Button
            disabled={!joinId}
            onClick={() => joinId && navigate(`/live/${joinId}`)}
          >
            Join
          </Button>
        </div>
      </Card>

      {error && (
        <Notice tone="bad" role="alert">
          {error}
        </Notice>
      )}

      <Section
        title="Your live lessons"
        headingId="past-heading"
        sub={`Lessons and their transcripts are kept here for ${LIVE_KEEP_DAYS} days. Open one and save it to Lessons to keep it.`}
      >
        {dialog}
        {endProblem && <Notice tone="bad">{endProblem}</Notice>}
        {list.status === "failed" && (
          <LoadFailed
            error={list.error}
            onRetry={list.retry}
            what={t("Your live lessons didn't load.")}
          />
        )}
        {!rooms ? null : rooms.length === 0 ? (
          <EmptyState>None yet.</EmptyState>
        ) : (
          <ul className={c("live-list")} data-testid="live-list">
            {rooms.map((room) => {
              const other =
                room.hostId === user.id ? room.guestName : room.hostName;
              return (
                <li key={room.id}>
                  <Link to={`/live/${room.id}`}>
                    <span data-help-private>{savedTitle(room, user.id)}</span>
                  </Link>
                  <span className={c("muted small")}>
                    {new Date(room.createdAt).toLocaleString(intlLocale(), {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                    {other ? (
                      <>
                        {" "}
                        · with <span data-help-private>{other}</span>
                      </>
                    ) : (
                      ""
                    )}
                    {room.status === "open" ? " · open" : ""}
                    {` · will be deleted ${new Date(
                      liveExpiry(room.createdAt),
                    ).toLocaleDateString(intlLocale(), {
                      month: "short",
                      day: "numeric",
                    })}`}
                  </span>
                  {room.status === "open" && room.hostId === user.id && (
                    <Button
                      variant="ghost"
                      size="sm"
                      data-testid="live-list-end"
                      onClick={() => void endFromList(room)}
                    >
                      End
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Section>
    </main>
  );
}
