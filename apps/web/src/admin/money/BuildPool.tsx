import { useEffect, useState } from "react";
import { classes } from "../../app/interaction/classes";
import { useServices } from "../../app/services";
import { FREE_API } from "../../services/ai/builds/generation";
import { workerFetch } from "../../services/worker-request";
import { Card, Notice } from "../../ui";
import { Meter } from "../AdminHome";
import { usd } from "../home";
import styles from "../AdminPage.module.css";

const c = classes(styles);

/** What GET /free/admin/pool answers when the pool is switched on (apps/worker/src/routes/build-pool.ts). */
export interface PoolFigures {
  since: string;
  resetsAt: string;
  capMicro: number;
  dailyMicro: number;
  spentMicro: number;
  heldMicro: number;
  todayMicro: number;
  builds: number;
  visitorBuilds: number;
  fixes: number;
  failed: number;
  stop: { reason: string; until: number } | null;
}

const WHY: Record<string, string> = {
  no_credit: "Anthropic says the credit is used up",
  limit: "the Anthropic spending limit is reached",
  key: "Anthropic refused the key",
};
/** Days start at midnight UTC in the Worker, whatever this computer's time zone. */
const day = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, {
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });

/** The monthly pool of free builds, paid with Anthropic credit: nothing here is OpenRouter money. */
export function BuildPoolSection() {
  const { auth } = useServices();
  const [pool, setPool] = useState<
    PoolFigures | null | "off" | "staff" | "failed"
  >(null);
  useEffect(() => {
    if (!FREE_API) return setPool("off");
    const leaving = new AbortController();
    const { signal } = leaving;
    void auth
      .idToken()
      .then(async (idToken) => {
        const response = await workerFetch("/free/admin/pool", {
          idToken,
          appCheck: false,
          signal,
        });
        if (signal.aborted) return;
        if (response.status === 403) return setPool("staff");
        if (!response.ok) return setPool("failed");
        const json = (await response.json()) as PoolFigures & {
          enabled: boolean;
        };
        setPool(json.enabled ? json : "off");
      })
      .catch(() => !signal.aborted && setPool("failed"));
    return () => leaving.abort();
  }, [auth]);
  return <BuildPoolView pool={pool} />;
}

/** The card without its loading, so /dev/admin can show it with made-up numbers. */
export function BuildPoolView({
  pool,
}: {
  pool: PoolFigures | null | "off" | "staff" | "failed";
}) {
  const used = pool && typeof pool === "object" ? pool : null;
  const spent = used ? used.spentMicro + used.heldMicro : 0;
  return (
    <Card
      as="section"
      pad="lg"
      id="pool"
      className={c("admin-card")}
      aria-labelledby="pool-title"
      data-testid="admin-pool"
    >
      <h2 id="pool-title">Free builds for anyone</h2>
      <p className={c("muted small")}>
        Paid with the monthly Anthropic credit, apart from the OpenRouter
        budgets above.
      </p>
      {!used && (
        <p className={c("muted")}>
          {pool === null
            ? "Loading…"
            : pool === "off"
              ? "Switched off."
              : pool === "staff"
                ? "Only Worker staff can see this."
                : "Couldn't be read just now."}
        </p>
      )}
      {used && (
        <>
          {used.stop && (
            <Notice tone="warn">
              Closed until {new Date(used.stop.until).toLocaleString()}:{" "}
              {WHY[used.stop.reason] ?? used.stop.reason}. Builds follow the
              usual rules meanwhile.
            </Notice>
          )}
          <div className={c("limits")}>
            <Meter
              label={`Spent since ${day(used.since)}`}
              value={spent}
              max={used.capMicro}
              text={`${usd(spent)} of ${usd(used.capMicro)}`}
              note={`${usd(Math.max(0, used.capMicro - spent))} left. Renews ${day(used.resetsAt)}.${
                used.heldMicro
                  ? ` Includes ${usd(used.heldMicro)} set aside for builds that haven't reported their cost.`
                  : ""
              }`}
            />
            <Meter
              label="Today"
              value={used.todayMicro}
              max={used.dailyMicro}
              text={`${usd(used.todayMicro)} of ${usd(used.dailyMicro)}`}
              note="Starts again at midnight UTC."
            />
            <div className={c("limit")}>
              <span className={c("stat-label")}>Builds</span>
              <strong>{used.builds}</strong>
              <span className={c("muted small")}>
                {used.visitorBuilds} without an account · {used.fixes} fixes ·{" "}
                {used.failed} didn't finish (cancelled ones too)
              </span>
            </div>
          </div>
        </>
      )}
    </Card>
  );
}
