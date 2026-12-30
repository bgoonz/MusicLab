import {
  collection,
  getCountFromServer,
  getDocs,
  limit,
  orderBy,
  query,
  startAfter,
  type Firestore,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { AccountsGrid } from "../AdminGrids";
import type { Profile } from "../../services/account/profiles";
import { classes } from "../../app/interaction/classes";
import { Card } from "../../ui";
import styles from "../AdminPage.module.css";

const c = classes(styles);

// ---------- users ----------

const PAGE = 20;

export function Users({ db }: { db: Firestore }) {
  const [rows, setRows] = useState<Profile[]>([]);
  const [cursor, setCursor] = useState<QueryDocumentSnapshot | null>(null);
  const [more, setMore] = useState(true);
  const [open, setOpen] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function load(after: QueryDocumentSnapshot | null) {
    try {
      const base = query(
        collection(db, "users"),
        orderBy("lastActiveAt", "desc"),
        limit(PAGE),
      );
      const snapshot = await getDocs(
        after ? query(base, startAfter(after)) : base,
      );
      setRows((current) => [
        ...(after ? current : []),
        ...snapshot.docs.map((d) => d.data() as Profile),
      ]);
      setCursor(snapshot.docs.at(-1) ?? null);
      setMore(snapshot.docs.length === PAGE);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  useEffect(() => {
    void load(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load is rebuilt each render; fetch the first page only when db changes
  }, [db]);
  const toggle = useCallback(
    (uid: string) => setOpen((current) => (current === uid ? null : uid)),
    [],
  );
  const openProfile = rows.find((p) => p.uid === open);

  return (
    <Card
      as="section"
      pad="lg"
      id="users"
      className={c("admin-card")}
      aria-labelledby="users-title"
    >
      <h2 id="users-title">Accounts</h2>
      {error && <p className={c("error")}>{error}</p>}
      <AccountsGrid profiles={rows} open={open} onToggle={toggle} />
      {openProfile && (
        <UserDetail key={openProfile.uid} db={db} profile={openProfile} />
      )}
      {rows.length === 0 && !error && (
        <p className={c("muted small")}>
          No accounts have signed in since profiles were added.
        </p>
      )}
      {more && rows.length > 0 && (
        <button type="button" onClick={() => void load(cursor)}>
          Load more
        </button>
      )}
    </Card>
  );
}

/** The open account's counts and recent tools, under the grid (Community AG Grid has no detail rows). */
function UserDetail({ db, profile }: { db: Firestore; profile: Profile }) {
  const [detail, setDetail] = useState<{
    counts: Record<string, number>;
    tools: string[];
  } | null>(null);
  useEffect(() => {
    const sub = (name: string) => collection(db, "users", profile.uid, name);
    void Promise.all([
      ...["tools", "lessons", "routines", "sessions"].map((name) =>
        getCountFromServer(sub(name)).then(
          (s) => [name, s.data().count] as const,
        ),
      ),
      getDocs(query(sub("tools"), orderBy("updatedAt", "desc"), limit(10))),
    ])
      .then((results) => {
        const tools = results.pop() as Awaited<ReturnType<typeof getDocs>>;
        setDetail({
          counts: Object.fromEntries(results as (readonly [string, number])[]),
          tools: tools.docs.map((d) =>
            String((d.data() as { title?: string }).title ?? d.id),
          ),
        });
      })
      .catch(() => setDetail({ counts: {}, tools: [] }));
  }, [db, profile.uid]);

  return (
    <div
      className={c("grid-detail")}
      data-testid="user-detail"
      role="region"
      aria-label={`${profile.name}'s details`}
    >
      <strong>
        {profile.name} <code className={c("muted")}>{profile.uid}</code>{" "}
        <Link to={`/admin/people/${profile.uid}`}>Account page</Link>
      </strong>
      {!detail ? (
        <span className={c("muted")}>Loading…</span>
      ) : (
        <>
          <span>
            {Object.entries(detail.counts)
              .map(
                ([name, n]) =>
                  `${n} ${name === "sessions" ? "sessions (routines and free play)" : name}`,
              )
              .join(" · ") || "No data"}
          </span>
          {detail.tools.length > 0 && (
            <span className={c("muted small")}>
              Recent tools: {detail.tools.join(", ")}
            </span>
          )}
        </>
      )}
    </div>
  );
}
