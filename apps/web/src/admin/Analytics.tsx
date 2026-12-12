import { LoadingStatus } from "../ui/LoadingStatus";
import {
  collection,
  documentId,
  getDocs,
  query,
  where,
  type Firestore,
} from "firebase/firestore";
import { useEffect, useMemo, useState } from "react";
import { COUNTERS, dayKey, type Counter } from "../services/analytics";
import { DaysGrid, TotalsGrid } from "./AdminGrids";
import {
  analyticsTotals,
  dayRows,
  sumDays,
  type DayCounts,
} from "./admin-grids";
import { classes } from "../app/classes";
import { Card } from "../ui";
import styles from "./AdminPage.module.css";
import { since } from "./since";

const c = classes(styles);

// ---------- analytics ----------

const ALL_COUNTERS = Object.keys(COUNTERS) as Counter[];

export function Analytics({ db }: { db: Firestore }) {
  const [days, setDays] = useState<DayCounts[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    getDocs(
      query(
        collection(db, "analytics"),
        where(documentId(), ">=", dayKey(new Date(since(30)))),
      ),
    )
      .then((snapshot) =>
        setDays(
          snapshot.docs
            .map((d) => ({
              day: d.id,
              ...(d.data() as Partial<Record<Counter, number>>),
            }))
            .sort((a, b) => b.day.localeCompare(a.day)),
        ),
      )
      .catch((e: unknown) => setError((e as Error).message));
  }, [db]);

  const totals = useMemo(
    () => analyticsTotals(sumDays(days ?? [], ALL_COUNTERS)),
    [days],
  );
  const byDay = useMemo(() => dayRows(days ?? [], ALL_COUNTERS), [days]);

  return (
    <Card
      as="section"
      pad="lg"
      id="analytics"
      className={c("admin-card")}
      aria-labelledby="analytics-title"
    >
      <h2 id="analytics-title">Analytics, last 30 days</h2>
      {error && <p className={c("error")}>{error}</p>}
      {days === null && !error ? (
        <LoadingStatus>Loading…</LoadingStatus>
      ) : (
        days && (
          <>
            <TotalsGrid rows={totals} />
            <p className={c("muted small")}>
              "Coming back" rates are rough: they divide this period's returns
              by this period's first practices, so some returns belong to people
              who started earlier, and recent starters haven't had time to come
              back. Failures are counted once per run of a tool.
            </p>
            {days.length > 0 ? (
              <>
                <h3>By day</h3>
                <DaysGrid rows={byDay} />
              </>
            ) : (
              <p className={c("muted small")}>
                No visits counted yet. Only the live site counts (not
                localhost), and only from this release on.
              </p>
            )}
          </>
        )
      )}
    </Card>
  );
}
