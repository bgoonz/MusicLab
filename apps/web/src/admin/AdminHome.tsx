import { apiFetch } from "@practice-lab/protocol";
import { LoadingStatus } from "../ui/LoadingStatus";
import {
  collection,
  documentId,
  getCountFromServer,
  getDocs,
  query,
  where,
  type Firestore,
} from "firebase/firestore";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useServices } from "../app/services";
import { classes } from "../app/interaction/classes";
import { SANDBOX_ORIGIN } from "../config";
import { timeAgo } from "../library/export/files";
import { RetryNotice } from "../app/interaction/undo-and-retry/RetryNotice";
import type { Counter } from "../services/analytics/analytics";
import { FREE_API } from "../services/ai/builds/generation";
import { workerFetch } from "../services/worker-request";
import { Badge, Button, Card, Notice } from "../ui";
import { logAdminAction } from "./audit-log";
import { ADS_REVIEW } from "./money/advertising";
import { recentAdminLog, type AdminLogEntry } from "./audit-log";
import {
  attentionItems,
  daysUntil,
  cardUsd,
  DROPBOX_PEOPLE,
  unreadText,
  usd,
  type AdminOverview,
  type AttentionItem,
  type WelcomeEmailStats,
} from "./home";
import { firstDay } from "./since";
import { Changelog } from "./system/Changelog";
import styles from "./AdminPage.module.css";

const c = classes(styles);
const DAY = 86_400_000;

/**
 * GET /free/admin/overview: the overview, "staff" when this account isn't in STAFF_UIDS, "none" without a
 * Worker, "failed" when it didn't answer. A new `attempt` reads it again.
 */
export type OverviewRead = AdminOverview | null | "staff" | "none" | "failed";
export function useOverview(attempt = 0): OverviewRead {
  const { auth } = useServices();
  const [overview, setOverview] = useState<OverviewRead>(null);
  useEffect(() => {
    setOverview(null);
    if (!FREE_API) {
      setOverview("none");
      return;
    }
    const leaving = new AbortController();
    const { signal } = leaving;
    void auth
      .idToken()
      .then(async (token) => {
        const response = await workerFetch("/free/admin/overview", {
          idToken: token,
          appCheck: false,
          signal,
        });
        if (signal.aborted) return;
        if (response.status === 403) return setOverview("staff");
        setOverview(
          response.ok ? ((await response.json()) as AdminOverview) : "failed",
        );
      })
      .catch(() => !signal.aborted && setOverview("failed"));
    return () => {
      leaving.abort();
    };
  }, [auth, attempt]);
  return overview;
}

/** A count: null while it loads, "failed" when it couldn't be read. */
type Count = number | null | "failed";

export interface HomeNumbers {
  active7: Count;
  practiced7: Count;
  new7: Count;
  builds7: Count;
  failed7: Count;
}

/** Home: what needs attention, the numbers that matter, the AI limits, and the last admin actions. */
export function AdminHome({ db }: { db: Firestore }) {
  const [attempt, setAttempt] = useState(0);
  const overview = useOverview(attempt);
  const { auth, user } = useServices();
  const [welcomeEnabled, setWelcomeEnabled] = useState<boolean | null>(null);
  const [welcomeMessage, setWelcomeMessage] = useState<string | null>(null);
  async function toggleWelcome(enabled: boolean) {
    setWelcomeMessage(null);
    try {
      const response = await workerFetch("/free/admin/welcome-email", {
        idToken: await auth.idToken(),
        appCheck: false,
        body: { enabled },
      });
      if (!response.ok) throw new Error();
      setWelcomeEnabled(enabled);
      void logAdminAction(db, user.email, {
        action: enabled
          ? "Turned the welcome email on"
          : "Turned the welcome email off",
        target: "welcome email",
      });
    } catch {
      setWelcomeMessage("Couldn't change it. Try again.");
    }
  }
  const [openReports, setOpenReports] = useState<Count>(null);
  const [numbers, setNumbers] = useState<HomeNumbers>({
    active7: null,
    practiced7: null,
    new7: null,
    builds7: null,
    failed7: null,
  });
  const [sandboxOk, setSandboxOk] = useState<boolean | null>(null);
  const [log, setLog] = useState<AdminLogEntry[] | null | "failed">(null);

  useEffect(() => {
    const users = collection(db, "users");
    const since = Date.now() - 7 * DAY;
    const count = (q: ReturnType<typeof query>) =>
      getCountFromServer(q)
        .then((s): Count => s.data().count)
        .catch((): Count => "failed");
    setOpenReports(null);
    void count(
      query(collection(db, "reports"), where("status", "==", "open")),
    ).then(setOpenReports);
    void Promise.all([
      count(query(users, where("lastActiveAt", ">=", since))),
      count(query(users, where("lastPracticedAt", ">=", since))),
      count(query(users, where("createdAt", ">=", since))),
      getDocs(
        query(
          collection(db, "analytics"),
          where(documentId(), ">=", firstDay(7)),
        ),
      ).catch(() => null),
    ]).then(([active7, practiced7, new7, days]) => {
      const sum = (key: Counter): Count =>
        days
          ? days.docs.reduce(
              (n, d) =>
                n + ((d.data() as Partial<Record<Counter, number>>)[key] ?? 0),
              0,
            )
          : "failed";
      setNumbers({
        active7,
        practiced7,
        new7,
        builds7: sum("gen_started"),
        failed7: sum("gen_failed"),
      });
    });
    apiFetch("never", `${SANDBOX_ORIGIN}/sounds/ms-basic/manifest.json`, {
      cache: "no-store",
    })
      .then((r) => setSandboxOk(r.ok))
      .catch(() => setSandboxOk(false));
    recentAdminLog(db, 10)
      .then(setLog)
      .catch(() => setLog("failed"));
  }, [db, attempt]);

  const now = Date.now();
  const items = attentionItems({
    overview: typeof overview === "object" ? overview : null,
    openReports: openReports === "failed" ? null : openReports,
    sandboxOk,
    adsCheckedAt: Date.parse(ADS_REVIEW.checked) || null,
    now,
  });
  const loading =
    overview === null || openReports === null || sandboxOk === null;
  return (
    <HomeView
      items={items}
      loading={loading}
      unread={unreadText({
        overview: overview === "failed",
        reports: openReports === "failed",
      })}
      onRetry={() => setAttempt((n) => n + 1)}
      overview={overview}
      numbers={numbers}
      log={log}
      now={now}
      welcome={{
        enabled: welcomeEnabled,
        message: welcomeMessage,
        onToggle: (enabled) => void toggleWelcome(enabled),
      }}
    />
  );
}

/** The Home screen without data loading, so /dev/admin can show it with made-up numbers. */
export function HomeView({
  items,
  loading,
  unread = null,
  onRetry,
  overview,
  numbers,
  log,
  now,
  welcome,
}: {
  welcome?: {
    /** Set after a toggle on this page, until the overview is read again. */
    enabled: boolean | null;
    message: string | null;
    onToggle: (enabled: boolean) => void;
  };
  items: AttentionItem[];
  loading: boolean;
  /** What couldn't be read (unreadText), and the way to read it again. */
  unread?: string | null;
  onRetry?: () => void;
  overview: OverviewRead;
  numbers: HomeNumbers;
  log: AdminLogEntry[] | null | "failed";
  now: number;
}) {
  const reports = typeof overview === "object" ? overview?.reports : null;
  const creditsPerUsd =
    typeof overview === "object" ? overview?.creditsPerUsd : undefined;
  const tone = { danger: "bad", warning: "warn", info: "accent" } as const;
  return (
    <>
      <Card
        as="section"
        pad="lg"
        id="attention"
        className={c("admin-card")}
        aria-labelledby="attention-title"
        data-testid="admin-attention"
      >
        <h2 id="attention-title">Needs attention</h2>
        {items.length === 0 ? (
          <p className={c("muted")}>
            {loading ? "Checking…" : (unread ?? "Nothing waiting. All clear.")}
          </p>
        ) : (
          <ul className={c("attention-list")}>
            {items.map((item) => (
              <li key={item.id}>
                <Badge tone={tone[item.tone]}>
                  {item.tone === "danger"
                    ? "Now"
                    : item.tone === "warning"
                      ? "Soon"
                      : "To do"}
                </Badge>
                <Link to={item.href}>{item.text}</Link>
              </li>
            ))}
          </ul>
        )}
        {!loading && unread && onRetry && (
          <RetryNotice
            message={unread}
            detail="Something may be waiting there."
            onRetry={onRetry}
          />
        )}
        {overview === "staff" && (
          <p className={c("muted small")}>
            Money and Worker items need this account in <code>STAFF_UIDS</code>{" "}
            on the Worker.
          </p>
        )}
      </Card>

      <Card
        as="section"
        pad="lg"
        id="numbers"
        className={c("admin-card")}
        aria-labelledby="numbers-title"
      >
        <h2 id="numbers-title">Last 7 days</h2>
        <div className={c("stats")} data-testid="admin-numbers">
          <Tile label="Active accounts" value={numbers.active7} />
          <Tile label="Practiced" value={numbers.practiced7} />
          <Tile label="New accounts" value={numbers.new7} />
          <Tile
            label="AI builds"
            value={numbers.builds7}
            note={
              typeof numbers.failed7 === "number" && numbers.failed7
                ? `${numbers.failed7} failed`
                : undefined
            }
          />
          {reports && (
            <Tile
              label="Sales before refunds, 30 days"
              value={`$${(reports.purchases30d.cents / 100).toFixed(2)}`}
              note={`${reports.purchases30d.count} ${reports.purchases30d.count === 1 ? "purchase" : "purchases"}`}
            />
          )}
          {reports && (
            <Tile
              label="Credit people hold"
              value={
                creditsPerUsd
                  ? cardUsd(reports.outstandingMicro, creditsPerUsd)
                  : usd(reports.outstandingMicro)
              }
              note={
                creditsPerUsd
                  ? "At pack prices, given credit included"
                  : "As AI spend"
              }
            />
          )}
          {reports?.dropbox && (
            <Tile
              label="Dropbox connected now"
              value={reports.dropbox.connected}
              note={`Approval needed at ${DROPBOX_PEOPLE.limit}`}
            />
          )}
        </div>
      </Card>

      {typeof overview === "object" && overview && (
        <LimitsCard overview={overview} now={now} />
      )}

      {typeof overview === "object" && overview?.welcomeEmail && (
        <WelcomeEmailCard
          stats={overview.welcomeEmail}
          enabled={welcome?.enabled ?? overview.welcomeEmail.enabled}
          message={welcome?.message ?? null}
          onToggle={welcome?.onToggle}
        />
      )}

      <Card
        as="section"
        pad="lg"
        id="recent"
        className={c("admin-card")}
        aria-labelledby="recent-title"
      >
        <h2 id="recent-title">Recent admin actions</h2>
        <AdminLogList log={log} />
      </Card>

      <Changelog open />
    </>
  );
}

function Tile({
  label,
  value,
  note,
}: {
  label: string;
  /** A number that couldn't be read is "failed" (Count). */
  value: number | string | null;
  note?: string | undefined;
}) {
  const failed = value === "failed";
  return (
    <div className={c("ui-card tone-muted pad-sm stat")}>
      <span className={c("stat-value")}>
        {value === null
          ? "…"
          : typeof value === "number"
            ? value.toLocaleString()
            : failed
              ? "!"
              : value}
      </span>
      <span className={c("stat-label")}>{label}</span>
      {(failed || note) && (
        <span className={c("muted small")}>
          {failed ? "Couldn't count" : note}
        </span>
      )}
    </div>
  );
}

export function AdminLogList({
  log,
}: {
  log: AdminLogEntry[] | null | "failed";
}) {
  if (log === "failed")
    return (
      <p className={c("error small")}>
        Couldn't read the actions. Reload the page to try again.
      </p>
    );
  if (log === null) return <LoadingStatus>Loading…</LoadingStatus>;
  if (log.length === 0)
    return (
      <p className={c("muted small")}>
        No actions logged yet. Flags, banners, admins and moderation are logged
        from this release on.
      </p>
    );
  return (
    <ul className={c("admin-list")} data-testid="admin-log">
      {log.map((entry) => (
        <li key={entry.id ?? `${entry.at}-${entry.action}`}>
          <div className={c("issue-copy")}>
            <span>
              <strong>{entry.action}</strong>: {entry.target}
            </span>
            {entry.detail && <p className={c("small")}>{entry.detail}</p>}
            <p className={c("small")}>
              {timeAgo(entry.at)} by {entry.by}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** The welcome email to new accounts: how many went out, and a switch to turn it off. */
export function WelcomeEmailCard({
  stats,
  enabled,
  message,
  onToggle,
}: {
  stats: WelcomeEmailStats;
  enabled: boolean;
  message: string | null;
  onToggle?: ((enabled: boolean) => void) | undefined;
}) {
  return (
    <Card
      as="section"
      pad="lg"
      id="welcome-email"
      className={c("admin-card")}
      aria-labelledby="welcome-email-title"
      data-testid="admin-welcome-email"
    >
      <h2 id="welcome-email-title">Welcome email</h2>
      <p className={c("muted small")}>
        {!stats.configured
          ? "Not set up yet: needs the RESEND_API_KEY and WELCOME_REPLY_TO secrets on the Worker (docs/features/app/welcome-email.md). Nothing is sent until then."
          : enabled
            ? `On. Each new account gets one email; at most ${stats.dailyMax} a day.`
            : "Off. New accounts get no welcome email."}
      </p>
      <div className={c("stats")}>
        <Tile
          label="Sent"
          value={stats.sent}
          note={`${stats.sentToday} today`}
        />
        <Tile label="Failed" value={stats.failed} />
        <Tile
          label="Skipped"
          value={stats.skipped}
          note="Over the daily limit"
        />
        <Tile
          label="Last sent"
          value={stats.lastSentAt ? timeAgo(stats.lastSentAt) : "Never"}
        />
      </div>
      {onToggle && (
        <p>
          <Button size="sm" onClick={() => onToggle(!enabled)}>
            {enabled ? "Turn off" : "Turn on"}
          </Button>
        </p>
      )}
      {message && <Notice tone="warn">{message}</Notice>}
    </Card>
  );
}

/** The two AI spending limits Bryan has to watch, plus OpenRouter's balance and the admin chat. */
export function LimitsCard({
  overview,
  now,
}: {
  overview: AdminOverview;
  now: number;
}) {
  const { freeBudget, paidKey, upstream, adminChat } = overview;
  const freeUsed = freeBudget.spentMicro + freeBudget.reservedMicro;
  const days = daysUntil(paidKey.expiresOn, now);
  const usdN = (n: number) => `$${n.toFixed(2)}`;
  return (
    <Card
      as="section"
      pad="lg"
      id="limits"
      className={c("admin-card")}
      aria-labelledby="limits-title"
      data-testid="admin-limits"
    >
      <h2 id="limits-title">AI keys and limits</h2>
      <div className={c("limits")}>
        <Meter
          label="Free AI this month"
          value={freeUsed}
          max={freeBudget.capMicro}
          text={`${usd(freeUsed)} of ${usd(freeBudget.capMicro)}`}
          note={`Resets ${new Date(freeBudget.resetsAt).toLocaleDateString(undefined, { timeZone: "UTC" })}. ${overview.buildPool?.open ? "When it's gone, free builds go on from the Anthropic credit." : "New people are refused when it's gone."}`}
        />
        <Meter
          label="Admin chat this month"
          value={adminChat.spentMicro}
          max={adminChat.capUsd * 1e6}
          text={`${usd(adminChat.spentMicro)} of ${usdN(adminChat.capUsd)}`}
          note="Spends the paid key."
        />
        <div className={c("limit")}>
          <span className={c("stat-label")}>Paid OpenRouter key</span>
          <strong
            className={c(days <= 14 ? "error" : days <= 60 ? "warn" : "")}
          >
            {upstream.keyUsd == null
              ? ""
              : `${usdN(upstream.keyUsd)} of ${usdN(paidKey.limitUsd)} left · `}
            {days > 1
              ? `expires in ${days} days`
              : days === 1
                ? "expires tomorrow"
                : days === 0
                  ? "expires today"
                  : "expired"}
          </strong>
          <span className={c("muted small")} data-testid="paid-key-note">
            {usdN(paidKey.limitUsd)} total limit, expires {paidKey.expiresOn}.
            {upstream.keyUsd == null
              ? " What's left couldn't be read just now."
              : " The Worker checks this before paid AI runs."}
          </span>
        </div>
        <div className={c("limit")}>
          <span className={c("stat-label")}>OpenRouter credit</span>
          <strong
            className={c(
              upstream.level === "out"
                ? "error"
                : upstream.level === "low"
                  ? "warn"
                  : "",
            )}
          >
            {upstream.accountUsd != null
              ? `${usdN(upstream.accountUsd)} left`
              : upstream.remainingUsd === null
                ? "Unknown"
                : `${usdN(upstream.remainingUsd)} left`}
          </strong>
          <span className={c("muted small")}>
            {upstream.accountUsd == null
              ? upstream.accountProblem === "read_failed"
                ? "OpenRouter didn't answer about the account's balance just now."
                : "The account's balance needs the OPENROUTER_MANAGEMENT_KEY secret."
              : `Warns under ${usdN(upstream.lowUsd)}; paid AI pauses at ${usdN(upstream.stopUsd)}.`}
          </span>
        </div>
      </div>
      {!overview.billingLive && (
        <Notice tone="warn">
          Selling credit is off for everyone except staff (BILLING_LIVE).
        </Notice>
      )}
    </Card>
  );
}

export function Meter({
  label,
  value,
  max,
  text,
  note,
}: {
  label: string;
  value: number;
  max: number;
  text: string;
  note: string;
}) {
  const share = max ? Math.min(1, value / max) : 0;
  return (
    <div className={c("limit")}>
      <span className={c("stat-label")}>{label}</span>
      <strong>{text}</strong>
      <span
        className={c("meter")}
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value}
      >
        <span
          className={c(
            share >= 1
              ? "meter-fill bad"
              : share >= 0.8
                ? "meter-fill warn"
                : "meter-fill",
          )}
          style={{ width: `${Math.round(share * 100)}%` }}
        />
      </span>
      <span className={c("muted small")}>{note}</span>
    </div>
  );
}
