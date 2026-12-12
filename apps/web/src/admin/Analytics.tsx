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
              Coming back: rough rates. This period&apos;s returns are divided
              by this period&apos;s first practices, so some returns belong to
              people who started earlier, and recent starters haven&apos;t had
              time to come back. Safari (and every iPhone browser) deletes a
              site&apos;s stored dates after 7 days without a visit, so someone
              back after more than a week can count as a new first practice:
              days 8 to 28 read low and first practices read high. For the first
              few weeks after 12 December first practices are high too, as
              everyone who already practiced starts over.
            </p>
            <p className={c("muted small")}>
              Failures: each kind is counted at most once per run of a tool (or
              visit to the audio page). Sound didn&apos;t start counts only a
              start that gave up, not a first Play that stays silent; a tool
              that doesn&apos;t catch that failure shows a tool error as well. A
              refused microphone is the musician&apos;s choice, listed apart.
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
