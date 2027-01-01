import { useEffect, useState } from "react";
import { RetryNotice } from "../../app/interaction/undo-and-retry/RetryNotice";
import { useServices } from "../../app/services";
import { classes } from "../../app/interaction/classes";
import { FREE_API } from "../../services/ai/builds/generation";
import { workerFetch } from "../../services/worker-request";
import { Card } from "../../ui";
import { usd } from "../home";
import styles from "../AdminPage.module.css";

const c = classes(styles);

/** What GET /free/admin/build-calls answers (apps/worker/src/ai/build-calls.ts). */
export interface BuildUsageSummary {
  days: number;
  builds: number;
  calls: number;
  costMicro: number;
  byVariant: {
    variant: string;
    builds: number;
    calls: number;
    costMicro: number;
    unknownCost: number;
    promptTokens: number;
    cacheReadTokens: number;
    cacheWriteTokens: number;
    completionTokens: number;
    writes: number;
  }[];
  /** Absent from a Worker older than 11 December. */
  problemKinds?: Record<string, number>;
  errorKinds?: Record<string, number>;
  medianGapMinutes: number | null;
  within5m: number | null;
  within1h: number | null;
  cacheCostRatio: number | null;
}

const pct = (share: number | null) =>
  share === null ? "–" : `${Math.round(share * 100)}%`;
const tokens = (n: number) =>
  n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : `${Math.round(n / 1000)}k`;

/** "unknown-sdk-name 3, lint 1", most first; null when there's nothing to count. */
export function labelCounts(counts: Record<string, number> | undefined) {
  const entries = Object.entries(counts ?? {}).sort(
    ([a, x], [b, y]) => y - x || a.localeCompare(b),
  );
  return entries.length
    ? entries.map(([label, n]) => `${label} ${n}`).join(", ")
    : null;
}

/** One line on what the cache numbers mean, for Bryan. */
export function cacheVerdict(summary: BuildUsageSummary): string {
  if (summary.cacheCostRatio === null)
    return "No cache activity yet: builds will show here as they happen.";
  if (summary.cacheCostRatio > 1)
    return `Caching cost more than it saved (${summary.cacheCostRatio.toFixed(2)}× the uncached price): builds are too far apart for the cache to pay.`;
  return `Caching paid ${Math.round(summary.cacheCostRatio * 100)}% of the uncached price for the prompt.`;
}

/**
 * Hosted builds' real usage by prompt variant (Investigation 07, stage 1): the cache hit rate, how far
 * apart builds are and cost per build, which the benchmark can't show. Staff only, no user data.
 */
export function BuildUsage() {
  const { auth } = useServices();
  const [days, setDays] = useState(7);
  const [data, setData] = useState<
    BuildUsageSummary | "loading" | "staff" | "none" | "failed"
  >("loading");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!FREE_API) {
      setData("none");
      return;
    }
    // Not the last period's numbers under the new one's name.
    setData("loading");
    const leaving = new AbortController();
    const { signal } = leaving;
    void auth
      .idToken()
      .then(async (token) => {
        const response = await workerFetch(
          `/free/admin/build-calls?days=${days}`,
          { idToken: token, appCheck: false, signal },
        );
        if (signal.aborted) return;
        if (response.status === 403) return setData("staff");
        if (!response.ok) return setData("failed");
        const json = (await response.json()) as BuildUsageSummary & {
          enabled: boolean;
        };
        setData(json.enabled ? json : "none");
      })
      .catch(() => !signal.aborted && setData("failed"));
    return () => {
      leaving.abort();
    };
  }, [auth, days, attempt]);

  return (
    <Card
      as="section"
      pad="lg"
      className={c("admin-card")}
      id="build-usage"
      data-testid="build-usage"
    >
      <h2>Build usage</h2>
      <p className={c("muted small")}>
        Every hosted build's AI calls: tokens, cache and cost by builder prompt.
        No user ids or request text are kept.{" "}
        <label>
          Last{" "}
          <select
            value={days}
            onChange={(event) => setDays(Number(event.target.value))}
          >
            {[1, 7, 30, 90].map((n) => (
              <option key={n} value={n}>
                {n === 1 ? "day" : `${n} days`}
              </option>
            ))}
          </select>
        </label>
      </p>
      {data === "loading" && <p className={c("muted small")}>Loading…</p>}
      {data === "staff" && (
        <p className={c("muted small")}>Only staff accounts can see this.</p>
      )}
      {data === "failed" && (
        <>
          <p className={c("muted small")}>Build usage couldn't be read.</p>
          <RetryNotice
            message="Couldn't read the build usage."
            onRetry={() => setAttempt((n) => n + 1)}
          />
        </>
      )}
      {data === "none" && (
        <p className={c("muted small")}>
          Not available here (no Worker, or it isn't recording yet).
        </p>
      )}
      {typeof data === "object" && (
        <>
          <p>
            {data.builds} requests (fixes and changes too), {data.calls} calls,{" "}
            {usd(data.costMicro)}. {cacheVerdict(data)}
          </p>
          <p className={c("muted small")}>
            Median gap between requests on the same model:{" "}
            {data.medianGapMinutes === null
              ? "–"
              : `${Math.round(data.medianGapMinutes)} min`}
            ; within 5 min: {pct(data.within5m)}; within 1 hour:{" "}
            {pct(data.within1h)}.
          </p>
          <p className={c("muted small")} data-testid="build-usage-problems">
            Answers sent back for a correction, by problem:{" "}
            {labelCounts(data.problemKinds) ?? "none"}. Fixes, by the error the
            tool reported: {labelCounts(data.errorKinds) ?? "none"}.
          </p>
          {data.byVariant.length > 0 && (
            <table className={c("small")}>
              <thead>
                <tr>
                  <th>Prompt</th>
                  <th>Requests</th>
                  <th>Calls</th>
                  <th>Cost per request</th>
                  <th>Cache read</th>
                  <th>Cache written</th>
                  <th>Uncached in</th>
                  <th>Out</th>
                </tr>
              </thead>
              <tbody>
                {data.byVariant.map((v) => (
                  <tr key={v.variant}>
                    <td>{v.variant}</td>
                    <td>{v.builds}</td>
                    <td>{v.calls}</td>
                    <td>
                      {usd(v.builds ? v.costMicro / v.builds : 0)}
                      {v.unknownCost ? ` (+${v.unknownCost} unpriced)` : ""}
                    </td>
                    <td>{tokens(v.cacheReadTokens)}</td>
                    <td>
                      {tokens(v.cacheWriteTokens)} ({v.writes} writes)
                    </td>
                    <td>
                      {tokens(
                        Math.max(
                          0,
                          v.promptTokens -
                            v.cacheReadTokens -
                            v.cacheWriteTokens,
                        ),
                      )}
                    </td>
                    <td>{tokens(v.completionTokens)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </Card>
  );
}
