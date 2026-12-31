import { doc, onSnapshot, setDoc, type Firestore } from "firebase/firestore";
import { useEffect, useState } from "react";
import { useServices } from "../../app/services";
import { classes } from "../../app/interaction/classes";
import { Badge, Card } from "../../ui";
import { logAdminAction } from "../audit-log";
import { MANUAL_CHECKS, SETUP_ITEMS } from "../home";
import { useOverview, type OverviewRead } from "../AdminHome";
import styles from "../AdminPage.module.css";

const c = classes(styles);

type Checks = Record<string, { at: number; by: string }>;

/**
 * Setup: which Worker secrets are in place (yes or no from the Worker, never a value), and the
 * settings the panel can't read, which an admin ticks with the date (admin/setup in Firestore).
 * Adding or changing a secret stays outside the panel (wrangler secret put).
 */
export function SetupStatus({ db }: { db: Firestore }) {
  const overview = useOverview();
  const { user } = useServices();
  const [checks, setChecks] = useState<Checks | null>(null);
  const [error, setError] = useState("");
  const ref = doc(db, "admin", "setup");
  useEffect(
    () =>
      onSnapshot(
        ref,
        (snapshot) =>
          setChecks((snapshot.data()?.checks as Checks | undefined) ?? {}),
        () =>
          setError(
            "Couldn't read what was checked. Reload the page to try again.",
          ),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- ref is rebuilt each render but names the same document
    [db],
  );

  async function tick(id: string, label: string) {
    const by = user.email ?? user.id;
    setError("");
    try {
      await setDoc(
        ref,
        { checks: { [id]: { at: Date.now(), by } } },
        { merge: true },
      );
    } catch (e) {
      return setError(`Couldn't save: ${(e as Error).message}`);
    }
    await logAdminAction(db, user.email, {
      action: "Checked a setting",
      target: label,
    });
  }
  return (
    <SetupView
      overview={overview}
      checks={checks}
      error={error}
      onTick={(id, label) => void tick(id, label)}
    />
  );
}

export function SetupView({
  overview,
  checks,
  error,
  onTick,
}: {
  overview: OverviewRead;
  checks: Checks | null;
  error?: string;
  onTick: (id: string, label: string) => void;
}) {
  const setup =
    typeof overview === "object" && overview ? overview.setup : null;
  return (
    <Card
      as="section"
      pad="lg"
      id="setup"
      className={c("admin-card")}
      aria-labelledby="setup-title"
      data-testid="admin-setup"
    >
      <h2 id="setup-title">Setup</h2>
      <h3>Worker secrets and settings</h3>
      {overview === null ? (
        <p className={c("muted")}>Checking…</p>
      ) : !setup ? (
        <p className={c("muted small")}>
          {overview === "staff"
            ? "Only staff accounts (STAFF_UIDS) can see this."
            : overview === "failed"
              ? "Couldn't read these from the Worker. Reload the page to try again."
              : "Not available (no Worker configured here)."}
        </p>
      ) : (
        <ul className={c("admin-list")}>
          {SETUP_ITEMS.map((item) => (
            <li key={item.key}>
              <div className={c("issue-copy")}>
                <strong>{item.label}</strong>
                <p className={c("small")}>{item.why}</p>
              </div>
              {setup[item.key] === undefined ? (
                <Badge>Unknown</Badge>
              ) : setup[item.key] ? (
                <Badge tone="good">Set up</Badge>
              ) : (
                <Badge tone="warn">Not set</Badge>
              )}
            </li>
          ))}
        </ul>
      )}
      <h3>Checked by hand</h3>
      <p className={c("muted small")}>
        The panel can't read these. Tick one after checking it in its own
        console; the date shows here.
      </p>
      {error && (
        <p className={c("error small")} role="alert">
          {error}
        </p>
      )}
      <ul className={c("admin-list")}>
        {MANUAL_CHECKS.map((item) => {
          const done = checks?.[item.id];
          return (
            <li key={item.id}>
              <div className={c("issue-copy")}>
                <strong>{item.label}</strong>
                <p className={c("small")}>
                  {item.how}
                  {done &&
                    ` · checked ${new Date(done.at).toLocaleDateString()} by ${done.by}`}
                </p>
              </div>
              <button
                type="button"
                className={c("small-button")}
                disabled={checks === null}
                onClick={() => onTick(item.id, item.label)}
              >
                {done ? "Checked again" : "Mark checked"}
              </button>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
