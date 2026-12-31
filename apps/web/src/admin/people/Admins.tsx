import { LoadingStatus } from "../../ui/LoadingStatus";
import {
  arrayRemove,
  arrayUnion,
  doc,
  getDoc,
  setDoc,
  type Firestore,
} from "firebase/firestore";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { useServices } from "../../app/services";
import { AdminsGrid } from "../AdminGrids";
import { classes } from "../../app/classes";
import { Card } from "../../ui";
import { useConfirm } from "../../app/ConfirmDialog";
import { useOverview } from "../AdminHome";
import { logAdminAction } from "../audit-log";
import { useFreshSignIn } from "../fresh-sign-in";
import styles from "../AdminPage.module.css";

const c = classes(styles);

// ---------- admins ----------

/** Always an admin (firestore.rules says the same); others are listed in admin/config. */
export const OWNER_EMAIL = "bryan.guner@gmail.com";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function Admins({ db }: { db: Firestore }) {
  const { confirm, dialog } = useConfirm();
  const { user } = useServices();
  const freshSignIn = useFreshSignIn();
  const [emails, setEmails] = useState<string[] | null>(null);
  const [draft, setDraft] = useState("");
  const [message, setMessage] = useState("");
  const config = doc(db, "admin", "config");

  const read = async () => {
    const snapshot = await getDoc(config);
    setEmails(
      ((snapshot.data()?.adminEmails as string[] | undefined) ?? []).filter(
        (e) => typeof e === "string",
      ),
    );
  };
  useEffect(() => {
    read().catch((e: unknown) => setMessage((e as Error).message));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- config is rebuilt each render but names the same document; reload only when db changes
  }, [db]);

  /** Adds or removes this one address, whatever another admin changed since the list was read. True once saved. */
  async function save(email: string, admin: boolean, done: string) {
    try {
      await freshSignIn();
      await setDoc(
        config,
        { adminEmails: admin ? arrayUnion(email) : arrayRemove(email) },
        { merge: true },
      );
    } catch (e) {
      setMessage(`Couldn't save: ${(e as Error).message}`);
      return false;
    }
    setEmails((list) => [
      ...(list ?? []).filter((e) => e !== email),
      ...(admin ? [email] : []),
    ]);
    setMessage(done);
    void logAdminAction(db, user.email, {
      action: admin ? "Added an admin" : "Removed an admin",
      target: email,
    });
    // As it is now, with what another admin changed. Saved, even if it can't be read again.
    await read().catch(() => {});
    return true;
  }

  const you = user.email?.toLowerCase();
  const rows = useMemo(
    () => [
      { email: OWNER_EMAIL, role: "Owner" as const, you: you === OWNER_EMAIL },
      ...(emails ?? []).map((email) => ({
        email,
        role: "Admin" as const,
        you: email === you,
      })),
    ],
    [emails, you],
  );
  const remove = (email: string) => {
    void confirm({
      title: `Remove ${email} as an admin?`,
      body: <p>They won't be able to open this page.</p>,
      action: "Remove admin",
    }).then((ok) => {
      if (ok) void save(email, false, `${email} is no longer an admin.`);
    });
  };

  async function add() {
    const email = draft.trim().toLowerCase();
    if (!EMAIL.test(email))
      return setMessage("That doesn't look like an email address.");
    if (email === OWNER_EMAIL || emails?.includes(email))
      return setMessage(`${email} is already an admin.`);
    const saved = await save(
      email,
      true,
      `${email} is now an admin. They see the Admin link after signing in with that Google account.`,
    );
    if (saved) setDraft("");
  }

  return (
    <Card
      as="section"
      pad="lg"
      id="admins"
      className={c("admin-card")}
      aria-labelledby="admins-title"
    >
      {dialog}
      <h2 id="admins-title">Admins</h2>
      <p className={c("muted small")}>
        People who can open this page, by the email of the Google account they
        sign in with.
      </p>
      <AdminsGrid rows={rows} onRemove={remove} />
      <form
        className={c("row")}
        onSubmit={(event) => {
          event.preventDefault();
          void add();
        }}
      >
        <input
          type="email"
          aria-label="Email to add as admin"
          placeholder="name@example.com"
          value={draft}
          data-testid="admin-email-input"
          onChange={(event) => setDraft(event.target.value)}
        />
        <button type="submit" disabled={!draft.trim() || emails === null}>
          Add admin
        </button>
      </form>
      {message && (
        <p className={c("small")} role="status">
          {message}
        </p>
      )}
      <StaffList db={db} />
    </Card>
  );
}

/**
 * The Worker's staff list (STAFF_UIDS), read only (Bryan, 7 December: keep both lists, show this one
 * here). Staff see payments, Worker numbers and Award buttons; admins without it see "staff only".
 */
function StaffList({ db }: { db: Firestore }) {
  const overview = useOverview();
  const staff =
    typeof overview === "object" && overview ? (overview.staff ?? []) : null;
  const [names, setNames] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!staff?.length) return;
    let live = true;
    void Promise.all(
      staff.map((id) =>
        getDoc(doc(db, "users", id))
          .then(
            (s) =>
              [
                id,
                String((s.data() as { name?: string } | undefined)?.name ?? ""),
              ] as const,
          )
          .catch(() => [id, ""] as const),
      ),
    ).then((pairs) => live && setNames(Object.fromEntries(pairs)));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the joined ids: staff is a new array on every render
  }, [db, staff?.join(",")]);
  return (
    <div data-testid="staff-list">
      <h3>Staff accounts (Worker)</h3>
      <p className={c("muted small")}>
        These accounts also see payments, Worker numbers and the Award buttons.
        The list is the Worker's STAFF_UIDS secret; change it with{" "}
        <code>wrangler secret put STAFF_UIDS</code> (account ids,
        comma-separated).
      </p>
      {overview === "staff" ? (
        <p className={c("muted small")}>Only staff can see this list.</p>
      ) : overview === "none" ? (
        <p className={c("muted small")}>No Worker configured here.</p>
      ) : overview === "failed" ? (
        <p className={c("muted small")}>
          Couldn't read the list. Reload the page to try again.
        </p>
      ) : staff === null ? (
        <LoadingStatus>Loading…</LoadingStatus>
      ) : staff.length === 0 ? (
        <p className={c("muted small")}>Nobody: STAFF_UIDS isn't set.</p>
      ) : (
        <ul className={c("admin-list")}>
          {staff.map((id) => (
            <li key={id}>
              <Link to={`/admin/people/${id}`}>
                {names[id] || "(no profile)"}
              </Link>
              <code className={c("muted small")}>{id.slice(0, 8)}</code>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
