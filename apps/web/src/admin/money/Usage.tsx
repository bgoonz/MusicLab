import {
  collection,
  collectionGroup,
  getCountFromServer,
  query,
  where,
  type Firestore,
  type Query,
} from "firebase/firestore";
import { useEffect, useState } from "react";
import { RetryNotice } from "../../app/interaction/undo-and-retry/RetryNotice";
import { useServices } from "../../app/services";
import { HelpGrid, type HelpPeriod } from "../AdminGrids";
import { FREE_API } from "../../services/ai/builds/generation";
import { workerFetch } from "../../services/worker-request";
import { classes } from "../../app/interaction/classes";
import { Card } from "../../ui";
import styles from "../AdminPage.module.css";
import { since } from "../since";

const c = classes(styles);

// ---------- usage ----------

function Stat({ label, load }: { label: string; load: () => Promise<number> }) {
  const [value, setValue] = useState<number | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    load()
      .then((n) => live && setValue(n))
      .catch((e: unknown) => live && setError((e as Error).message));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- count once; load is a new function on every render
  }, []);
  return (
    <div
      className={c("ui-card tone-muted pad-sm stat")}
      title={error || undefined}
    >
      <span className={c("stat-value")}>
        {error ? "!" : value === null ? "…" : value.toLocaleString()}
      </span>
      <span className={c("stat-label")}>{label}</span>
      {error && <span className={c("error small")}>{error.slice(0, 120)}</span>}
    </div>
  );
}

const countOf = (q: Query) => () =>
  getCountFromServer(q).then((s) => s.data().count);

export function Usage({ db }: { db: Firestore }) {
  const users = collection(db, "users");
  return (
    <Card
      as="section"
      pad="lg"
      id="usage"
      className={c("admin-card")}
      aria-labelledby="usage-title"
    >
      <h2 id="usage-title">Usage</h2>
      <div className={c("stats")}>
        <Stat label="Accounts" load={countOf(users)} />
        <Stat
          label="New accounts, 7 days"
          load={countOf(query(users, where("createdAt", ">=", since(7))))}
        />
        <Stat
          label="New accounts, 30 days"
          load={countOf(query(users, where("createdAt", ">=", since(30))))}
        />
        <Stat
          label="Practiced, 7 days"
          load={countOf(query(users, where("lastPracticedAt", ">=", since(7))))}
        />
        <Stat
          label="Active, 7 days"
          load={countOf(query(users, where("lastActiveAt", ">=", since(7))))}
        />
        <Stat
          label="Tools in accounts"
          load={countOf(collectionGroup(db, "tools"))}
        />
        <Stat
          label="New tools, 7 days"
          load={countOf(
            query(
              collectionGroup(db, "tools"),
              where("createdAt", ">=", since(7)),
            ),
          )}
        />
        <Stat
          label="Tool versions"
          load={countOf(collectionGroup(db, "versions"))}
        />
        <Stat label="Lessons" load={countOf(collectionGroup(db, "lessons"))} />
        <Stat
          label="Routines"
          load={countOf(collectionGroup(db, "routines"))}
        />
        <Stat
          label="Practice sessions (routines and free play)"
          load={countOf(collectionGroup(db, "sessions"))}
        />
        <Stat
          label="Published tools"
          load={countOf(collection(db, "community"))}
        />
        <Stat label="Reviews" load={countOf(collection(db, "reviews"))} />
        <Stat
          label="Open reports"
          load={countOf(
            query(collection(db, "reports"), where("status", "==", "open")),
          )}
        />
      </div>
      <PageHelpUsage />
      <p className={c("muted small")}>
        Guests (no account) aren't counted here; their data stays in their
        browser. Visits from everyone are under Analytics.
      </p>
    </Card>
  );
}

/** Page help (the ? chat): questions asked and credits used, from the Worker's ledger. Staff accounts only. */
function PageHelpUsage() {
  const { auth } = useServices();
  const [stats, setStats] = useState<
    HelpPeriod[] | null | "none" | "staff" | "failed"
  >(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!FREE_API) {
      setStats("none");
      return;
    }
    void auth
      .idToken()
      .then(async (token) => {
        const response = await workerFetch("/free/help/stats", {
          idToken: token,
          appCheck: false,
        });
        if (response.status === 403) return setStats("staff");
        if (!response.ok) return setStats("failed");
        const json = (await response.json()) as {
          enabled: boolean;
          periods: HelpPeriod[];
        };
        setStats(json.enabled ? json.periods : "none");
      })
      .catch(() => setStats("failed"));
  }, [auth, attempt]);
  return (
    <div data-testid="help-stats">
      <h3>Page help</h3>
      {stats === null ? (
        <p className={c("muted")}>…</p>
      ) : stats === "none" ? (
        <p className={c("muted small")}>
          Not available (no Worker or no credits ledger configured).
        </p>
      ) : stats === "failed" ? (
        <>
          <p className={c("muted small")}>Page help counts couldn't be read.</p>
          <RetryNotice
            message="Couldn't read the page help counts."
            onRetry={() => {
              setStats(null);
              setAttempt((n) => n + 1);
            }}
          />
        </>
      ) : stats === "staff" ? (
        <p className={c("muted small")}>
          Only staff accounts (STAFF_UIDS on the Worker) can see page help
          counts.
        </p>
      ) : (
        <HelpGrid periods={stats} />
      )}
    </div>
  );
}
