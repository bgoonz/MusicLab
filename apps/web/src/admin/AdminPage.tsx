import { BuildUsage } from "./BuildUsage";
import { LoadingStatus } from "../ui/LoadingStatus";
import {
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  documentId,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  setDoc,
  orderBy,
  query,
  startAfter,
  updateDoc,
  where,
  type Firestore,
  type Query,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Link, Navigate, useLocation, useParams } from "react-router";
import { useServices } from "../app/services";
import { SANDBOX_ORIGIN } from "../config";
import { usePageMeta } from "../app/page-meta";
import { timeAgo } from "../library/files";
import { COUNTERS, dayKey, type Counter } from "../services/analytics";
import {
  AccountsGrid,
  AdminsGrid,
  DaysGrid,
  HealthGrid,
  HelpGrid,
  PublishedGrid,
  RecordsGrid,
  ReportsGrid,
  ServicesGrid,
  TotalsGrid,
  type HelpPeriod,
  type ReportRow,
} from "./AdminGrids";
import {
  analyticsTotals,
  dayRows,
  sumDays,
  type DayCounts,
} from "./admin-grids";
import { forModeration, type PublishedTool } from "../services/community";
import { firebaseConfig } from "../services/firebase";
import type { Profile } from "../services/profiles";
import {
  FLAG_NAME,
  setFlags,
  watchFlags,
  type Flags,
} from "../services/moderation";
import { FREE_API } from "../services/generation";
import { workerFetch } from "../services/worker-request";
import {
  ANNOUNCEMENT_LINK,
  announcementLive,
  type Announcement,
} from "../services/announcement";

const ANNOUNCEMENT_DEFAULT_BUTTON = {
  linkText: "Give feedback",
  link: "/feedback?reward",
};
import {
  liftModeration,
  listModeration,
  MODERATION_LIMITS,
  setAnnouncement,
  setModeration,
  watchAnnouncement,
  type ModerationRecord,
  type ModerationStatus,
} from "../services/moderation";
import { FEATURE_FLAGS, UNFINISHED } from "../app/features";
import { useIsAdmin } from "./access";
import { ModelLab } from "./ModelLab";
import { PromptComparison } from "./PromptComparison";
import { AdminChat } from "./AdminChat";
import { Advertising } from "./AdvertisingPanel";
import { FeedbackRewards } from "./FeedbackRewards";
import { servicesFor, type Service } from "./services";
import { FEEDBACK_FORM } from "../app/ContactForm";
import { classes } from "../app/classes";
import { Card, PageHeader } from "../ui";
import { useConfirm } from "../app/ConfirmDialog";
import { AdminHome, AdminLogList, LimitsCard, useOverview } from "./AdminHome";
import { AdminMoneySection } from "./AdminMoney";
import { SetupStatus } from "./SetupStatus";
import { TemplatesAdmin } from "./TemplatesAdmin";
import { AccountPage, AccountSearch } from "./AdminAccount";
import { SearchEngines } from "./SearchEngines";
import {
  logAdminAction,
  recentAdminLog,
  type AdminLogEntry,
} from "./audit-log";
import { GROUPS, groupOf, type GroupId } from "./home";
import { AdminDocsSection } from "./AdminDocs";
import styles from "./AdminPage.module.css";

const c = classes(styles);

const DAY = 86_400_000;
const since = (days: number) => Date.now() - days * DAY;

/**
 * Owner-only dashboard in seven groups (Docs added 8 December) (docs/proposals/admin-panel.md), each at its own address
 * (/admin, /admin/people, …). Only the open group's sections mount, so only they read Firestore.
 */
const SECTION_GROUP: Record<string, GroupId> = {
  attention: "home",
  numbers: "home",
  recent: "home",
  changes: "home",
  users: "people",
  moderation: "people",
  admins: "people",
  limits: "money",
  payments: "money",
  rewards: "money",
  announcements: "messages",
  flags: "messages",
  usage: "growth",
  analytics: "growth",
  advertising: "growth",
  setup: "system",
  health: "system",
  services: "system",
  models: "system",
  chat: "system",
  log: "system",
};

export function AdminPage() {
  const { db } = useServices();
  const isAdmin = useIsAdmin();
  const { group: param, uid } = useParams();
  const { hash } = useLocation();
  usePageMeta("Admin | Practice Lab", "", { index: false });
  const group = groupOf(param);

  if (isAdmin === null)
    return (
      <main className={c("page")}>
        <p className={c("muted")}>Checking access…</p>
      </main>
    );
  if (!isAdmin || !db) {
    return (
      <main className={c("page narrow")}>
        <PageHeader
          size="small"
          title="Admins only"
          lede={
            <>
              This page is for the people who run Practice Lab.{" "}
              <Link to="/">Back to the library</Link>.
            </>
          }
        />
      </main>
    );
  }
  // Old links (/admin#flags) go to the section's group.
  const old = hash.slice(1);
  if (!param && old && SECTION_GROUP[old] && SECTION_GROUP[old] !== "home")
    return <Navigate replace to={`/admin/${SECTION_GROUP[old]}${hash}`} />;
  if (!group || (uid && group !== "people"))
    return <Navigate replace to="/admin" />;
  return (
    <main className={c("page admin-page")} data-help-private>
      <PageHeader size="small" title="Admin" />
      <GroupBar group={group} />
      {group === "home" && <AdminHome db={db} />}
      {group === "people" && uid && <AccountPage key={uid} db={db} uid={uid} />}
      {group === "people" && !uid && (
        <>
          <AccountSearch db={db} />
          <Users db={db} />
          <Moderation db={db} />
          <Admins db={db} />
        </>
      )}
      {group === "money" && (
        <>
          <MoneyLimits />
          <AdminMoneySection />
          <FeedbackRewards db={db} />
        </>
      )}
      {group === "messages" && (
        <>
          <Announcements db={db} />
          <FlagsSection db={db} />
          <TemplatesAdmin />
        </>
      )}
      {group === "growth" && (
        <>
          <Usage db={db} />
          <Analytics db={db} />
          <SearchEngines db={db} />
          <Advertising />
        </>
      )}
      {group === "system" && (
        <>
          <SetupStatus db={db} />
          <Health />
          <AdminLog db={db} />
          <Services />
          <ModelLab db={db} />
          <PromptComparison db={db} />
          <BuildUsage />
          <AdminChat />
        </>
      )}
      {group === "docs" && <AdminDocsSection />}
    </main>
  );
}

/** The groups: a sticky segmented bar (it scrolls sideways on a narrow phone). */
function GroupBar({ group }: { group: GroupId }) {
  return (
    <nav className={c("admin-groups")} aria-label="Admin sections">
      {GROUPS.map((g) => (
        <Link
          key={g.id}
          to={g.id === "home" ? "/admin" : `/admin/${g.id}`}
          aria-current={g.id === group ? "page" : undefined}
        >
          {g.label}
        </Link>
      ))}
    </nav>
  );
}

function MoneyLimits() {
  const overview = useOverview();
  if (overview === null)
    return (
      <Card as="section" pad="lg" className={c("admin-card")}>
        <LoadingStatus>Loading…</LoadingStatus>
      </Card>
    );
  if (typeof overview !== "object") return null;
  return <LimitsCard overview={overview} now={Date.now()} />;
}

/** The whole audit log (the newest 50). */
function AdminLog({ db }: { db: Firestore }) {
  const [log, setLog] = useState<AdminLogEntry[] | null>(null);
  useEffect(() => {
    recentAdminLog(db, 50)
      .then(setLog)
      .catch(() => setLog([]));
  }, [db]);
  return (
    <Card
      as="section"
      pad="lg"
      id="log"
      className={c("admin-card")}
      aria-labelledby="log-title"
    >
      <h2 id="log-title">Admin actions</h2>
      <p className={c("muted small")}>
        Who changed what on this page, newest first. Nobody can edit or delete
        an entry.
      </p>
      <AdminLogList log={log} />
    </Card>
  );
}

// ---------- admins ----------

/** Always an admin (firestore.rules says the same); others are listed in admin/config. */
export const OWNER_EMAIL = "bryan.guner@gmail.com";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function Admins({ db }: { db: Firestore }) {
  const { confirm, dialog } = useConfirm();
  const { user } = useServices();
  const [emails, setEmails] = useState<string[] | null>(null);
  const [draft, setDraft] = useState("");
  const [message, setMessage] = useState("");
  const config = doc(db, "admin", "config");

  useEffect(() => {
    getDoc(config)
      .then((snapshot) =>
        setEmails(
          ((snapshot.data()?.adminEmails as string[] | undefined) ?? []).filter(
            (e) => typeof e === "string",
          ),
        ),
      )
      .catch((e: unknown) => setMessage((e as Error).message));
  }, [db]); // eslint-disable-line react-hooks/exhaustive-deps

  async function save(next: string[], done: string) {
    try {
      const before = emails ?? [];
      await setDoc(config, { adminEmails: next }, { merge: true });
      setEmails(next);
      setMessage(done);
      const added = next.filter((e) => !before.includes(e));
      const removed = before.filter((e) => !next.includes(e));
      for (const email of added)
        void logAdminAction(db, user.email, {
          action: "Added an admin",
          target: email,
        });
      for (const email of removed)
        void logAdminAction(db, user.email, {
          action: "Removed an admin",
          target: email,
        });
    } catch (e) {
      setMessage(`Couldn't save: ${(e as Error).message}`);
    }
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
      if (ok)
        void save(
          (emails ?? []).filter((e) => e !== email),
          `${email} is no longer an admin.`,
        );
    });
  };

  async function add() {
    const email = draft.trim().toLowerCase();
    if (!EMAIL.test(email))
      return setMessage("That doesn't look like an email address.");
    if (email === OWNER_EMAIL || emails?.includes(email))
      return setMessage(`${email} is already an admin.`);
    await save(
      [...(emails ?? []), email],
      `${email} is now an admin. They see the Admin link after signing in with that Google account.`,
    );
    setDraft("");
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
  }, [db, staff?.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

function Usage({ db }: { db: Firestore }) {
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
          label="Practice sessions"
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
  const [stats, setStats] = useState<HelpPeriod[] | null | "none" | "staff">(
    null,
  );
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
        const json = response.ok
          ? ((await response.json()) as {
              enabled: boolean;
              periods: HelpPeriod[];
            })
          : null;
        setStats(json?.enabled ? json.periods : "none");
      })
      .catch(() => setStats("none"));
  }, [auth]);
  return (
    <div data-testid="help-stats">
      <h3>Page help</h3>
      {stats === null ? (
        <p className={c("muted")}>…</p>
      ) : stats === "none" ? (
        <p className={c("muted small")}>
          Not available (no Worker or no credits ledger configured).
        </p>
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

// ---------- analytics ----------

const ALL_COUNTERS = Object.keys(COUNTERS) as Counter[];

function Analytics({ db }: { db: Firestore }) {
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

// ---------- users ----------

const PAGE = 20;

function Users({ db }: { db: Firestore }) {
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
  }, [db]); // eslint-disable-line react-hooks/exhaustive-deps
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
              .map(([name, n]) => `${n} ${name}`)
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

// ---------- moderation ----------

interface Report {
  id: string;
  publishedId: string;
  reporterId: string;
  reason: string;
  createdAt: number;
  status: string;
}

function Moderation({ db }: { db: Firestore }) {
  const { confirm, ask, dialog } = useConfirm();
  const [reports, setReports] = useState<Report[] | null>(null);
  const [published, setPublished] = useState<PublishedTool[]>([]);
  const [titles, setTitles] = useState<Record<string, PublishedTool | null>>(
    {},
  );
  const [message, setMessage] = useState("");
  const [records, setRecords] = useState<ModerationRecord[]>([]);
  const { user } = useServices();

  async function refresh() {
    setRecords(await listModeration(db).catch(() => []));
    const [open, all] = await Promise.all([
      getDocs(
        query(
          collection(db, "reports"),
          where("status", "==", "open"),
          orderBy("createdAt", "desc"),
          limit(50),
        ),
      ),
      getDocs(
        query(
          collection(db, "community"),
          orderBy("updatedAt", "desc"),
          limit(200),
        ),
      ),
    ]);
    const list = open.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<Report, "id">),
    }));
    setReports(list);
    setPublished(all.docs.map((d) => forModeration(d.id, d.data())));
    const entries = await Promise.all(
      list.map(async (r) => {
        const snapshot = await getDoc(doc(db, "community", r.publishedId));
        return [
          r.publishedId,
          snapshot.exists()
            ? forModeration(r.publishedId, snapshot.data())
            : null,
        ] as const;
      }),
    );
    setTitles(Object.fromEntries(entries));
    // Reports sent before the under-review mark existed: mark their tools now, so they leave search too.
    await Promise.all(
      entries
        .filter(([, entry]) => entry)
        .map(([id]) =>
          getDoc(doc(db, "underReview", id))
            .then((mark) =>
              mark.exists()
                ? undefined
                : setDoc(doc(db, "underReview", id), {
                    publishedId: id,
                    since: Date.now(),
                  }),
            )
            .catch(() => {}),
        ),
    );
  }
  useEffect(() => {
    void refresh().catch((e: unknown) => setMessage((e as Error).message));
  }, [db]); // eslint-disable-line react-hooks/exhaustive-deps

  async function unpublish(
    publishedId: string,
    title: string,
    reportId?: string,
  ) {
    if (
      !(await confirm({
        title: `Unpublish "${title}"?`,
        body: (
          <p>
            It disappears from the community; the publisher keeps their own
            copy.
          </p>
        ),
        action: "Unpublish",
      }))
    )
      return;
    try {
      await deleteDoc(doc(db, "community", publishedId));
      await deleteDoc(doc(db, "underReview", publishedId)).catch(() => {});
      if (reportId)
        await updateDoc(doc(db, "reports", reportId), {
          status: "removed",
          resolvedAt: Date.now(),
        });
      setMessage(`Unpublished "${title}".`);
      void logAdminAction(db, user.email, {
        action: "Unpublished a tool",
        target: title,
      });
      await refresh();
    } catch (e) {
      setMessage(`Couldn't unpublish: ${(e as Error).message}`);
    }
  }

  /** Warn or ban a publisher. A ban also stops new publishing and reviews (firestore.rules). */
  async function moderate(entry: PublishedTool, status: ModerationStatus) {
    const note = await ask({
      title:
        status === "banned"
          ? `Ban ${entry.ownerName}?`
          : `Warn ${entry.ownerName}?`,
      body: (
        <p>
          {status === "banned"
            ? "They can't publish or review any more. Their published tools stay until you unpublish them."
            : "They see this note when they next publish."}
        </p>
      ),
      action: status === "banned" ? "Ban publisher" : "Warn publisher",
      note: {
        label: "Note shown to them",
        initial:
          status === "banned"
            ? "Your account can no longer publish to the community."
            : "",
        max: MODERATION_LIMITS.note,
      },
    });
    if (note === null) return;
    try {
      await setModeration(db, {
        uid: entry.ownerId,
        status,
        note: note.trim().slice(0, MODERATION_LIMITS.note),
        name: entry.ownerName,
        at: Date.now(),
        by: user.email ?? user.id,
      });
      setMessage(
        status === "banned"
          ? `Banned ${entry.ownerName}.`
          : `Warned ${entry.ownerName}.`,
      );
      void logAdminAction(db, user.email, {
        action:
          status === "banned" ? "Banned a publisher" : "Warned a publisher",
        target: entry.ownerName,
        detail: note.trim(),
      });
      await refresh();
    } catch (e) {
      setMessage(`Couldn't save: ${(e as Error).message}`);
    }
  }

  async function lift(record: ModerationRecord) {
    if (
      !(await confirm({
        title: `Lift the ${record.status === "banned" ? "ban on" : "warning for"} ${record.name}?`,
        body: (
          <p>
            {record.status === "banned"
              ? "They can publish again straight away."
              : "They stop seeing the warning."}
          </p>
        ),
        action: "Lift it",
        tone: "primary",
      }))
    )
      return;
    await liftModeration(db, record.uid);
    setMessage(`Lifted for ${record.name}.`);
    void logAdminAction(db, user.email, {
      action: record.status === "banned" ? "Lifted a ban" : "Lifted a warning",
      target: record.name,
    });
    await refresh();
  }

  async function dismiss(report: Pick<Report, "id" | "publishedId">) {
    await updateDoc(doc(db, "reports", report.id), {
      status: "dismissed",
      resolvedAt: Date.now(),
    });
    // Back into search once no report on the tool is still open.
    const others = await getDocs(
      query(
        collection(db, "reports"),
        where("publishedId", "==", report.publishedId),
        where("status", "==", "open"),
        limit(1),
      ),
    );
    if (others.empty)
      await deleteDoc(doc(db, "underReview", report.publishedId)).catch(
        () => {},
      );
    void logAdminAction(db, user.email, {
      action: "Dismissed a report",
      target: report.id,
    });
    await refresh();
  }

  // Stable callbacks, so the grids keep their sort while the page re-renders.
  const act = useRef({ dismiss, unpublish, moderate, lift });
  act.current = { dismiss, unpublish, moderate, lift };
  const onDismiss = useCallback(
    (row: ReportRow) => void act.current.dismiss(row),
    [],
  );
  const onUnpublishReport = useCallback((row: ReportRow) => {
    if (row.entry)
      void act.current.unpublish(row.entry.id, row.entry.title, row.id);
  }, []);
  const onWarn = useCallback(
    (entry: PublishedTool) => void act.current.moderate(entry, "warned"),
    [],
  );
  const onBan = useCallback(
    (entry: PublishedTool) => void act.current.moderate(entry, "banned"),
    [],
  );
  const onUnpublishTool = useCallback(
    (entry: PublishedTool) => void act.current.unpublish(entry.id, entry.title),
    [],
  );
  const onLift = useCallback(
    (record: ModerationRecord) => void act.current.lift(record),
    [],
  );
  const reportRows = useMemo<ReportRow[] | null>(
    () =>
      reports &&
      reports.map((r) => ({ ...r, entry: titles[r.publishedId] ?? null })),
    [reports, titles],
  );

  return (
    <Card
      as="section"
      pad="lg"
      id="moderation"
      className={c("admin-card")}
      aria-labelledby="moderation-title"
    >
      {dialog}
      <h2 id="moderation-title">Moderation</h2>
      {message && (
        <p className={c("small")} role="status">
          {message}
        </p>
      )}
      <h3>Open reports</h3>
      <ReportsGrid
        rows={reportRows}
        onDismiss={onDismiss}
        onUnpublish={onUnpublishReport}
      />
      <h3>Published tools ({published.length})</h3>
      <PublishedGrid
        rows={published}
        onWarn={onWarn}
        onBan={onBan}
        onUnpublish={onUnpublishTool}
      />
      <h3>Warned and banned publishers ({records.length})</h3>
      <RecordsGrid rows={records} onLift={onLift} />
    </Card>
  );
}

// ---------- announcement ----------

function toLocalInput(ms: number | null) {
  if (!ms) return "";
  return new Date(ms - new Date(ms).getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}

function Announcements({ db }: { db: Firestore }) {
  const { user } = useServices();
  const [current, setCurrent] = useState<Announcement | null>(null);
  const [text, setText] = useState("");
  const [tone, setTone] = useState<Announcement["tone"]>("info");
  const [until, setUntil] = useState("");
  // The button defaults to the feedback form, the usual reason for an announcement right now.
  const [linkText, setLinkText] = useState(
    ANNOUNCEMENT_DEFAULT_BUTTON.linkText,
  );
  const [link, setLink] = useState(ANNOUNCEMENT_DEFAULT_BUTTON.link);
  const [message, setMessage] = useState("");

  useEffect(
    () =>
      watchAnnouncement(db, (next) => {
        setCurrent(next);
        setText(next?.text ?? "");
        setTone(next?.tone ?? "info");
        setUntil(toLocalInput(next?.until ?? null));
        if (next?.link && next.linkText) {
          setLinkText(next.linkText);
          setLink(next.link);
        }
      }),
    [db],
  );

  const linkOk = !link.trim() || ANNOUNCEMENT_LINK.test(link.trim());

  async function save(clear: boolean) {
    try {
      await setAnnouncement(
        db,
        clear
          ? null
          : {
              text,
              tone,
              until: until ? new Date(until).getTime() : null,
              updatedAt: Date.now(),
              linkText,
              link,
            },
      );
      void logAdminAction(
        db,
        user.email,
        clear
          ? { action: "Removed the announcement", target: "Announcement" }
          : {
              action: "Published the announcement",
              target: "Announcement",
              detail: text,
            },
      );
      setMessage(
        clear
          ? "Removed the announcement."
          : "Saved. Everyone sees it on their next page load.",
      );
    } catch (e) {
      setMessage(`Couldn't save: ${(e as Error).message}`);
    }
  }

  return (
    <Card
      as="section"
      pad="lg"
      id="announcements"
      className={c("admin-card")}
      aria-labelledby="announcements-title"
    >
      <h2 id="announcements-title">Announcement</h2>
      <p className={c("muted small")}>
        One banner at the top of every page, for maintenance or news.{" "}
        {announcementLive(current) ? "Showing now." : "Nothing showing."}
      </p>
      <label className={c("field")}>
        <span className={c("field-label")}>Text</span>
        <textarea
          rows={2}
          maxLength={MODERATION_LIMITS.announcement}
          value={text}
          data-testid="announcement-text"
          onChange={(event) => setText(event.target.value)}
        />
      </label>
      <div className={c("row")}>
        <label className={c("field")}>
          <span className={c("field-label")}>Style</span>
          <select
            value={tone}
            onChange={(event) =>
              setTone(event.target.value as Announcement["tone"])
            }
          >
            <option value="info">Information</option>
            <option value="warning">Warning</option>
          </select>
        </label>
        <label className={c("field")}>
          <span className={c("field-label")}>Hide after (optional)</span>
          <input
            type="datetime-local"
            value={until}
            onChange={(event) => setUntil(event.target.value)}
          />
        </label>
      </div>
      <div className={c("row")}>
        <label className={c("field")}>
          <span className={c("field-label")}>Button text (optional)</span>
          <input
            type="text"
            maxLength={40}
            value={linkText}
            placeholder="Give feedback"
            data-testid="announcement-link-text"
            onChange={(event) => setLinkText(event.target.value)}
          />
        </label>
        <label className={c("field")}>
          <span className={c("field-label")}>
            Button opens (a page on this site)
          </span>
          <input
            type="text"
            maxLength={200}
            value={link}
            placeholder="/feedback?reward"
            data-testid="announcement-link"
            onChange={(event) => setLink(event.target.value)}
          />
        </label>
      </div>
      <p className={c("muted small")}>
        <code>/feedback?reward</code> is the feedback form that can earn
        credits; <code>/feedback</code> is plain feedback. Clear both boxes for
        no button.
        {!linkOk && (
          <span className={c("error")}>
            {" "}
            The button has to open a page on this site, starting with /.
          </span>
        )}
      </p>
      <div className={c("row")}>
        <button
          type="button"
          className={c("primary")}
          disabled={!text.trim() || !linkOk}
          onClick={() => void save(false)}
        >
          Publish announcement
        </button>
        {current && (
          <button
            type="button"
            className={c("danger")}
            onClick={() => void save(true)}
          >
            Remove
          </button>
        )}
      </div>
      {message && (
        <p className={c("small")} role="status">
          {message}
        </p>
      )}
    </Card>
  );
}

// ---------- feature flags ----------

function FlagsSection({ db }: { db: Firestore }) {
  const { user } = useServices();
  const [flags, setLocal] = useState<Flags>({});
  const [ready, setReady] = useState(false);
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  useEffect(
    () =>
      watchFlags(db, (next) => {
        setLocal(next);
        setReady(true);
      }),
    [db],
  );

  async function save(next: Flags, done: string) {
    try {
      await setFlags(db, next);
      setMessage(done);
      void logAdminAction(db, user.email, {
        action: "Changed a flag",
        target: done,
      });
    } catch (e) {
      setMessage(`Couldn't save: ${(e as Error).message}`);
    }
  }

  const extra = Object.keys(flags)
    .filter((flag) => !(flag in UNFINISHED))
    .sort((a, b) => a.localeCompare(b));
  const known = (flag: string) => flag in UNFINISHED;

  return (
    <Card
      as="section"
      pad="lg"
      id="flags"
      className={c("admin-card")}
      aria-labelledby="flags-title"
    >
      <h2 id="flags-title">Feature flags</h2>
      <p className={c("muted small")}>
        These are the switches the app already reads. Check a box to turn that
        feature on for everyone, and uncheck it to hide it again. Everyone sees
        the change within seconds, with no deploy. A feature stays hidden until
        its box is checked.
      </p>
      <ul
        className={c("admin-list flag-list")}
        data-testid="flags"
        aria-busy={!ready}
      >
        {FEATURE_FLAGS.map((flag) => {
          const on = flags[flag.name] === true;
          const paths = UNFINISHED[flag.name];
          return (
            <li key={flag.name}>
              <label className={c("flag-label")}>
                <input
                  type="checkbox"
                  checked={on}
                  disabled={!ready}
                  aria-label={`${flag.name}, ${on ? "on" : "off"}`}
                  onChange={(event) =>
                    void save(
                      { ...flags, [flag.name]: event.target.checked },
                      `${flag.name} is ${event.target.checked ? "on" : "off"} for everyone.`,
                    )
                  }
                />
                <span className={c("flag-copy")}>
                  <span>
                    <code>{flag.name}</code>{" "}
                    <span className={c("muted")}>
                      {ready ? (on ? "On for everyone" : "Off") : "…"}
                    </span>
                  </span>
                  <span className={c("muted small")}>
                    {flag.summary}
                    {paths.length > 0 ? ` (${paths.join(", ")})` : ""}
                  </span>
                </span>
              </label>
            </li>
          );
        })}
        {extra.map((flag) => (
          <li key={flag}>
            <label className={c("flag-label")}>
              <input
                type="checkbox"
                checked={flags[flag] === true}
                disabled={!ready}
                aria-label={`${flag}, ${flags[flag] ? "on" : "off"}`}
                onChange={(event) =>
                  void save(
                    { ...flags, [flag]: event.target.checked },
                    `${flag} is ${event.target.checked ? "on" : "off"} for everyone.`,
                  )
                }
              />
              <span className={c("flag-copy")}>
                <span>
                  <code>{flag}</code>{" "}
                  <span className={c("muted")}>
                    {flags[flag] ? "On for everyone" : "Off"}
                  </span>
                </span>
                <span className={c("muted small")}>
                  Added by name. The app only notices it when some code reads
                  this exact name.
                </span>
              </span>
            </label>
            <button
              type="button"
              className={c("danger button-sm")}
              onClick={() => {
                const { [flag]: _gone, ...rest } = flags;
                void save(rest, `Removed ${flag}.`);
              }}
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
      <p className={c("muted small")}>
        To try a flag on this browser only, without turning it on for everyone,
        open the browser console, run{" "}
        <code>localStorage.setItem("practice-lab:features", "audio")</code>, and
        reload. Put a comma between names (<code>audio,profiles,help</code>).
        Clear that preview with{" "}
        <code>localStorage.removeItem("practice-lab:features")</code>.
      </p>
      <form
        className={c("row")}
        onSubmit={(event) => {
          event.preventDefault();
          if (ready && FLAG_NAME.test(name) && !known(name)) {
            void save({ ...flags, [name]: false }, `Added ${name} (off).`);
            setName("");
          }
        }}
      >
        <input
          type="text"
          value={name}
          placeholder="other-flag-name"
          aria-label="Flag name the app already reads"
          onChange={(event) => setName(event.target.value.toLowerCase())}
        />
        <button
          type="submit"
          disabled={
            !ready || !FLAG_NAME.test(name) || name in flags || known(name)
          }
        >
          Add flag
        </button>
      </form>
      <p className={c("muted small")}>
        Add a name only when the app already reads it. A name that isn't in the
        list above does nothing until the code looks for it.
      </p>
      {message && (
        <p className={c("small")} role="status">
          {message}
        </p>
      )}
    </Card>
  );
}

// ---------- deployment health ----------

function Health() {
  const [deploy, setDeploy] = useState<
    { deployedAt?: string; commit?: string } | null | "none"
  >(null);
  const [sandbox, setSandbox] = useState<{ ok: boolean; ms: number } | null>(
    null,
  );
  const project = firebaseConfig()?.projectId ?? "";

  useEffect(() => {
    fetch("/deploy-meta.json", { cache: "no-store" })
      .then((r) =>
        r.ok ? r.json() : Promise.reject(new Error(String(r.status))),
      )
      .then((meta: { deployedAt?: string; commit?: string }) => setDeploy(meta))
      .catch(() => setDeploy("none"));
    const started = performance.now();
    fetch(`${SANDBOX_ORIGIN}/sounds/ms-basic/manifest.json`, {
      cache: "no-store",
    })
      .then((r) =>
        setSandbox({ ok: r.ok, ms: Math.round(performance.now() - started) }),
      )
      .catch(() =>
        setSandbox({ ok: false, ms: Math.round(performance.now() - started) }),
      );
  }, []);

  return (
    <Card
      as="section"
      pad="lg"
      id="health"
      className={c("admin-card")}
      aria-labelledby="health-title"
    >
      <h2 id="health-title">Deployment health</h2>
      <HealthGrid
        rows={[
          {
            check: "Last app deploy",
            status:
              deploy === null
                ? "…"
                : deploy === "none"
                  ? "Not recorded (local development)"
                  : `${deploy.deployedAt ? new Date(deploy.deployedAt).toLocaleString() : "?"}${deploy.commit ? ` · ${deploy.commit}` : ""}`,
          },
          {
            check: `Sandbox (${SANDBOX_ORIGIN.replace(/^https?:\/\//, "")})`,
            status:
              sandbox === null ? (
                "…"
              ) : sandbox.ok ? (
                <span className={c("good")}>Responding ({sandbox.ms} ms)</span>
              ) : (
                <span className={c("error")}>Not responding</span>
              ),
          },
        ]}
      />
      <ul className={c("admin-links")}>
        {project && (
          <li>
            <a
              href={`https://console.firebase.google.com/project/${project}/overview`}
              target="_blank"
              rel="noreferrer"
            >
              Firebase console
            </a>
          </li>
        )}
        {project && (
          <li>
            <a
              href={`https://console.firebase.google.com/project/${project}/firestore/databases/-default-/usage`}
              target="_blank"
              rel="noreferrer"
            >
              Firestore usage (free plan limits)
            </a>
          </li>
        )}
        <li>
          <a
            href="https://dash.cloudflare.com/?to=/:account/pages"
            target="_blank"
            rel="noreferrer"
          >
            Cloudflare Pages (sandbox)
          </a>
        </li>
        <li>
          <a
            href="https://search.google.com/search-console"
            target="_blank"
            rel="noreferrer"
          >
            Google Search Console
          </a>
        </li>
        <li>
          <a
            href="https://ads.reddit.com/account/k4qec00ld4x1/dashboard?context_business_id=7c8a9d42-e4a4-4dbe-9a4f-db95a4361544"
            target="_blank"
            rel="noreferrer"
          >
            Reddit Ads
          </a>
        </li>
      </ul>
    </Card>
  );
}

// ---------- services ----------

/** Every outside service and tool Practice Lab uses, with its dashboards and whether it's set up here. */
function Services() {
  const services = useMemo(() => {
    const config = firebaseConfig();
    return servicesFor({
      firebaseProject: config?.projectId ?? "",
      measurementId: config?.measurementId ?? "",
      siteUrl: import.meta.env.VITE_SITE_URL || location.origin,
      sandboxOrigin: SANDBOX_ORIGIN,
      freeApi: FREE_API,
      formspreeForm: FEEDBACK_FORM,
      cloudflareAnalytics: Boolean(import.meta.env.VITE_CF_ANALYTICS_TOKEN),
      repo: "bgoonz/MusicLab",
    });
  }, []);
  const [reach, setReach] = useState<Record<string, boolean | null>>({});

  // Check that the services with a public address answer (sandbox, Worker).
  useEffect(() => {
    for (const service of services) {
      if (!service.ping) continue;
      setReach((r) => ({ ...r, [service.name]: null }));
      fetch(service.ping, { cache: "no-store" })
        .then((response) =>
          setReach((r) => ({ ...r, [service.name]: response.ok })),
        )
        .catch(() => setReach((r) => ({ ...r, [service.name]: false })));
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const status = useCallback(
    (s: Service) => {
      if (s.branch)
        return (
          <span className={c("muted")}>
            On branch <code>{s.branch}</code>
          </span>
        );
      if (s.name in reach) {
        const ok = reach[s.name];
        return ok === null ? (
          <span className={c("muted")}>Checking…</span>
        ) : ok ? (
          <span className={c("good")}>Responding</span>
        ) : (
          <span className={c("error")}>Not responding</span>
        );
      }
      if (s.configured === true)
        return <span className={c("good")}>Set up</span>;
      if (s.configured === false)
        return <span className={c("muted")}>Not set up in this build</span>;
      return null;
    },
    [reach],
  );

  return (
    <Card
      as="section"
      pad="lg"
      id="services"
      className={c("admin-card")}
      aria-labelledby="services-title"
    >
      <h2 id="services-title">Services and tools</h2>
      <p className={c("muted small")}>
        Everything Practice Lab is built and run with, and where to manage it.
        Links open each service's own dashboard (sign in there with the account
        that owns it). Keep <code>apps/web/src/admin/services.ts</code> in step
        when a service is added or dropped.
      </p>
      <ServicesGrid services={services} status={status} />
    </Card>
  );
}
