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
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { useServices } from "../app/services";
import { SANDBOX_ORIGIN } from "../config";
import { usePageMeta } from "../app/page-meta";
import { timeAgo } from "../library/files";
import { COUNTERS, dayKey, type Counter } from "../services/analytics";
import type { PublishedTool } from "../services/community";
import { firebaseConfig } from "../services/firebase";
import type { Profile } from "../services/profiles";
import { budgetLevel, FLAG_NAME, setFlags, watchFlags, type Flags } from "../services/moderation";
import { FREE_API } from "../services/generation";
import { workerFetch } from "../services/worker-request";
import { ANNOUNCEMENT_LINK, announcementLive, type Announcement } from "../services/announcement";

const ANNOUNCEMENT_DEFAULT_BUTTON = { linkText: "Give feedback", link: "/feedback?reward" };
import { liftModeration, listModeration, MODERATION_LIMITS, setAnnouncement, setModeration, watchAnnouncement, type ModerationRecord, type ModerationStatus } from "../services/moderation";
import { FEATURE_FLAGS, UNFINISHED } from "../app/features";
import { useIsAdmin } from "./access";
import { ModelLab } from "./ModelLab";
import { AdminChat } from "./AdminChat";
import { Advertising } from "./AdvertisingPanel";
import { Changelog } from "./Changelog";
import { FeedbackRewards } from "./FeedbackRewards";
import { SERVICE_GROUPS, servicesFor, type Service } from "./services";
import { FEEDBACK_FORM } from "../app/ContactForm";
import { classes } from "../app/classes";
import { Card, PageHeader } from "../ui";
import { useConfirm } from "../app/ConfirmDialog";
import styles from "./AdminPage.module.css";

const c = classes(styles);

const DAY = 86_400_000;
const since = (days: number) => Date.now() - days * DAY;

/** Owner-only dashboard: usage, product analytics, accounts, moderation and deployment health. */
const SECTIONS = [
  ["changes", "Change log"], ["admins", "Admins"], ["chat", "Ask AI"], ["usage", "Usage"], ["analytics", "Analytics"], ["users", "Accounts"], ["models", "Model comparison"],
  ["moderation", "Moderation"], ["announcements", "Announcement"], ["rewards", "Feedback rewards"], ["flags", "Flags"], ["health", "Deployments"], ["advertising", "Advertising"], ["services", "Services"],
] as const;

export function AdminPage() {
  const { db } = useServices();
  const isAdmin = useIsAdmin();
  usePageMeta("Admin | Practice Lab", "", { index: false });

  if (isAdmin === null) return <main className={c("page")}><p className={c("muted")}>Checking access…</p></main>;
  if (!isAdmin || !db) {
    return (
      <main className={c("page narrow")}>
        <PageHeader size="small" title="Admins only" lede={<>This page is for the people who run Practice Lab. <Link to="/">Back to the library</Link>.</>} />
      </main>
    );
  }
  return (
    <main className={c("page admin-page")} data-help-private>
      <PageHeader size="small" title="Admin" lede="Read straight from Firestore. Counts cost one read per 1,000 documents." />
      <nav className={c("admin-nav")} aria-label="Admin sections">
        {SECTIONS.map(([id, label]) => <a key={id} href={`#${id}`}>{label}</a>)}
      </nav>
      <Changelog />
      <Admins db={db} />
      <AdminChat />
      <Usage db={db} />
      <Analytics db={db} />
      <Users db={db} />
      <ModelLab db={db} />
      <Moderation db={db} />
      <Announcements db={db} />
      <FeedbackRewards db={db} />
      <FlagsSection db={db} />
      <Health />
      <Advertising />
      <Services />
    </main>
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
      .then((snapshot) => setEmails(((snapshot.data()?.adminEmails as string[] | undefined) ?? []).filter((e) => typeof e === "string")))
      .catch((e: unknown) => setMessage((e as Error).message));
  }, [db]); // eslint-disable-line react-hooks/exhaustive-deps

  async function save(next: string[], done: string) {
    try {
      await setDoc(config, { adminEmails: next }, { merge: true });
      setEmails(next);
      setMessage(done);
    } catch (e) {
      setMessage(`Couldn't save: ${(e as Error).message}`);
    }
  }

  async function add() {
    const email = draft.trim().toLowerCase();
    if (!EMAIL.test(email)) return setMessage("That doesn't look like an email address.");
    if (email === OWNER_EMAIL || emails?.includes(email)) return setMessage(`${email} is already an admin.`);
    await save([...(emails ?? []), email], `${email} is now an admin. They see the Admin link after signing in with that Google account.`);
    setDraft("");
  }

  return (
    <Card as="section" pad="lg" id="admins" className={c("admin-card")} aria-labelledby="admins-title">
      {dialog}
      <h2 id="admins-title">Admins</h2>
      <p className={c("muted small")}>People who can open this page, by the email of the Google account they sign in with.</p>
      <ul className={c("admin-list")} data-testid="admin-emails">
        <li><span>{OWNER_EMAIL} <span className={c("muted small")}>(owner, always an admin)</span></span></li>
        {(emails ?? []).map((email) => (
          <li key={email}>
            <span>{email}{email === user.email?.toLowerCase() && <span className={c("muted small")}> (you)</span>}</span>
            <button type="button" className={c("danger")} onClick={() => {
              void confirm({ title: `Remove ${email} as an admin?`, body: <p>They won't be able to open this page.</p>, action: "Remove admin" })
                .then((ok) => { if (ok) void save((emails ?? []).filter((e) => e !== email), `${email} is no longer an admin.`); });
            }}>Remove</button>
          </li>
        ))}
      </ul>
      <form className={c("row")} onSubmit={(event) => { event.preventDefault(); void add(); }}>
        <input type="email" aria-label="Email to add as admin" placeholder="name@example.com" value={draft} data-testid="admin-email-input" onChange={(event) => setDraft(event.target.value)} />
        <button type="submit" disabled={!draft.trim() || emails === null}>Add admin</button>
      </form>
      {message && <p className={c("small")} role="status">{message}</p>}
    </Card>
  );
}

// ---------- usage ----------

function Stat({ label, load }: { label: string; load: () => Promise<number> }) {
  const [value, setValue] = useState<number | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    load().then((n) => live && setValue(n)).catch((e: unknown) => live && setError((e as Error).message));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className={c("ui-card tone-muted pad-sm stat")} title={error || undefined}>
      <span className={c("stat-value")}>{error ? "!" : value === null ? "…" : value.toLocaleString()}</span>
      <span className={c("stat-label")}>{label}</span>
      {error && <span className={c("error small")}>{error.slice(0, 120)}</span>}
    </div>
  );
}

const countOf = (q: Query) => () => getCountFromServer(q).then((s) => s.data().count);

function Usage({ db }: { db: Firestore }) {
  const users = collection(db, "users");
  return (
    <Card as="section" pad="lg" id="usage" className={c("admin-card")} aria-labelledby="usage-title">
      <h2 id="usage-title">Usage</h2>
      <div className={c("stats")}>
        <Stat label="Accounts" load={countOf(users)} />
        <Stat label="New accounts, 7 days" load={countOf(query(users, where("createdAt", ">=", since(7))))} />
        <Stat label="New accounts, 30 days" load={countOf(query(users, where("createdAt", ">=", since(30))))} />
        <Stat label="Practiced, 7 days" load={countOf(query(users, where("lastPracticedAt", ">=", since(7))))} />
        <Stat label="Active, 7 days" load={countOf(query(users, where("lastActiveAt", ">=", since(7))))} />
        <Stat label="Tools in accounts" load={countOf(collectionGroup(db, "tools"))} />
        <Stat label="New tools, 7 days" load={countOf(query(collectionGroup(db, "tools"), where("createdAt", ">=", since(7))))} />
        <Stat label="Tool versions" load={countOf(collectionGroup(db, "versions"))} />
        <Stat label="Lessons" load={countOf(collectionGroup(db, "lessons"))} />
        <Stat label="Routines" load={countOf(collectionGroup(db, "routines"))} />
        <Stat label="Practice sessions" load={countOf(collectionGroup(db, "sessions"))} />
        <Stat label="Published tools" load={countOf(collection(db, "community"))} />
        <Stat label="Reviews" load={countOf(collection(db, "reviews"))} />
        <Stat label="Open reports" load={countOf(query(collection(db, "reports"), where("status", "==", "open")))} />
      </div>
      <PageHelpUsage />
      <p className={c("muted small")}>Guests (no account) aren't counted here; their data stays in their browser. Visits from everyone are under Analytics.</p>
    </Card>
  );
}

interface HelpPeriod { period: "day" | "week" | "month"; days: number; questions: number; answered: number; people: number; credits: number }

/** Page help (the ? chat): questions asked and credits used, from the Worker's ledger. Staff accounts only. */
function PageHelpUsage() {
  const { auth } = useServices();
  const [stats, setStats] = useState<HelpPeriod[] | null | "none" | "staff">(null);
  useEffect(() => {
    if (!FREE_API) { setStats("none"); return; }
    void auth.idToken().then(async (token) => {
      const response = await workerFetch("/free/help/stats", { idToken: token, appCheck: false });
      if (response.status === 403) return setStats("staff");
      const json = response.ok ? ((await response.json()) as { enabled: boolean; periods: HelpPeriod[] }) : null;
      setStats(json?.enabled ? json.periods : "none");
    }).catch(() => setStats("none"));
  }, [auth]);
  const label = { day: "Last day", week: "7 days", month: "30 days" } as const;
  return (
    <div data-testid="help-stats">
      <h3>Page help</h3>
      {stats === null ? <p className={c("muted")}>…</p>
        : stats === "none" ? <p className={c("muted small")}>Not available (no Worker or no credits ledger configured).</p>
        : stats === "staff" ? <p className={c("muted small")}>Only staff accounts (STAFF_UIDS on the Worker) can see page help counts.</p>
        : (
          <table className={c("admin-table")}>
            <thead><tr><th /><th>Questions</th><th>Answered</th><th>People</th><th>Credits used</th></tr></thead>
            <tbody>
              {stats.map((p) => (
                <tr key={p.period}>
                  <th>{label[p.period]}</th>
                  <td>{p.questions.toLocaleString()}</td>
                  <td>{p.answered.toLocaleString()}</td>
                  <td>{p.people.toLocaleString()}</td>
                  <td>{p.credits.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
    </div>
  );
}

// ---------- analytics ----------

type DayCounts = Partial<Record<Counter, number>> & { day: string };

function Analytics({ db }: { db: Firestore }) {
  const [days, setDays] = useState<DayCounts[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    getDocs(query(collection(db, "analytics"), where(documentId(), ">=", dayKey(new Date(since(30))))))
      .then((snapshot) => setDays(snapshot.docs.map((d) => ({ day: d.id, ...(d.data() as Partial<Record<Counter, number>>) })).sort((a, b) => b.day.localeCompare(a.day))))
      .catch((e: unknown) => setError((e as Error).message));
  }, [db]);

  const total = useMemo(() => {
    const sum = {} as Record<Counter, number>;
    for (const key of Object.keys(COUNTERS) as Counter[]) sum[key] = (days ?? []).reduce((n, d) => n + (d[key] ?? 0), 0);
    return sum;
  }, [days]);
  const pct = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : "–");

  return (
    <Card as="section" pad="lg" id="analytics" className={c("admin-card")} aria-labelledby="analytics-title">
      <h2 id="analytics-title">Analytics, last 30 days</h2>
      {error && <p className={c("error")}>{error}</p>}
      {days === null && !error ? <p className={c("muted")}>Loading…</p> : days && (
        <>
          <div className={c("analytics-grid")}>
            <div>
              <h3>Where visits come from</h3>
              <table className={c("admin-table")}>
                <tbody>
                  <tr><th>Visits</th><td>{total.visits}</td></tr>
                  <tr><th>Search</th><td>{total.visits_search} <span className={c("muted")}>{pct(total.visits_search, total.visits)}</span></td></tr>
                  <tr><th>Social</th><td>{total.visits_social} <span className={c("muted")}>{pct(total.visits_social, total.visits)}</span></td></tr>
                  <tr><th>Direct</th><td>{total.visits_direct} <span className={c("muted")}>{pct(total.visits_direct, total.visits)}</span></td></tr>
                  <tr><th>Other sites</th><td>{total.visits_other} <span className={c("muted")}>{pct(total.visits_other, total.visits)}</span></td></tr>
                </tbody>
              </table>
            </div>
            <div>
              <h3>Landing pages</h3>
              <table className={c("admin-table")}>
                <tbody>
                  <tr><th>Home</th><td>{total.land_home}</td></tr>
                  <tr><th>Practice pages</th><td>{total.land_practice}</td></tr>
                  <tr><th>Community</th><td>{total.land_community}</td></tr>
                  <tr><th>Other</th><td>{total.land_other}</td></tr>
                </tbody>
              </table>
            </div>
            <div>
              <h3>Practice funnel</h3>
              <table className={c("admin-table")}>
                <tbody>
                  <tr><th>Visits</th><td>{total.visits}</td></tr>
                  <tr><th>Tools opened</th><td>{total.tool_opened}</td></tr>
                  <tr><th>Routines started</th><td>{total.routine_started}</td></tr>
                  <tr><th>Sessions finished</th><td>{total.session_completed} <span className={c("muted")}>{pct(total.session_completed, total.routine_started)} of started</span></td></tr>
                </tbody>
              </table>
            </div>
            <div>
              <h3>AI generation</h3>
              <table className={c("admin-table")}>
                <tbody>
                  <tr><th>Builds started</th><td>{total.gen_started}</td></tr>
                  <tr><th>Finished</th><td>{total.gen_completed} <span className={c("muted")}>{pct(total.gen_completed, total.gen_started)}</span></td></tr>
                  <tr><th>Failed</th><td>{total.gen_failed}</td></tr>
                  <tr><th>Average time</th><td>{total.gen_completed ? `${Math.round(total.gen_ms / total.gen_completed / 1000)} s` : "–"}</td></tr>
                  <tr><th>Reported cost</th><td>${(total.gen_cost_micro_usd / 1e6).toFixed(2)}</td></tr>
                  <tr><th>Lessons cleaned up</th><td>{total.lesson_cleaned}</td></tr>
                </tbody>
              </table>
            </div>
          </div>
          {days.length > 0 ? (
            <table className={c("admin-table by-day")}>
              <thead><tr><th>Day</th><th>Visits</th><th>Search</th><th>Tools opened</th><th>Sessions</th><th>Builds</th><th>Failed</th></tr></thead>
              <tbody>
                {days.slice(0, 14).map((d) => (
                  <tr key={d.day}><td>{d.day}</td><td>{d.visits ?? 0}</td><td>{d.visits_search ?? 0}</td><td>{d.tool_opened ?? 0}</td><td>{d.session_completed ?? 0}</td><td>{d.gen_started ?? 0}</td><td>{d.gen_failed ?? 0}</td></tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className={c("muted small")}>No visits counted yet. Only the live site counts (not localhost), and only from this release on.</p>
          )}
        </>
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
      const base = query(collection(db, "users"), orderBy("lastActiveAt", "desc"), limit(PAGE));
      const snapshot = await getDocs(after ? query(base, startAfter(after)) : base);
      setRows((current) => [...(after ? current : []), ...snapshot.docs.map((d) => d.data() as Profile)]);
      setCursor(snapshot.docs.at(-1) ?? null);
      setMore(snapshot.docs.length === PAGE);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  useEffect(() => { void load(null); }, [db]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Card as="section" pad="lg" id="users" className={c("admin-card")} aria-labelledby="users-title">
      <h2 id="users-title">Accounts</h2>
      {error && <p className={c("error")}>{error}</p>}
      <table className={c("admin-table users")}>
        <thead><tr><th>Name</th><th>Id</th><th>First seen</th><th>Last active</th><th>Last practiced</th><th /></tr></thead>
        <tbody>
          {rows.map((profile) => (
            <UserRow key={profile.uid} db={db} profile={profile} open={open === profile.uid} onToggle={() => setOpen(open === profile.uid ? null : profile.uid)} />
          ))}
        </tbody>
      </table>
      {rows.length === 0 && !error && <p className={c("muted small")}>No accounts have signed in since profiles were added.</p>}
      {more && rows.length > 0 && <button type="button" onClick={() => void load(cursor)}>Load more</button>}
    </Card>
  );
}

function UserRow({ db, profile, open, onToggle }: { db: Firestore; profile: Profile; open: boolean; onToggle: () => void }) {
  const [detail, setDetail] = useState<{ counts: Record<string, number>; tools: string[] } | null>(null);
  useEffect(() => {
    if (!open || detail) return;
    const sub = (name: string) => collection(db, "users", profile.uid, name);
    void Promise.all([
      ...["tools", "lessons", "routines", "sessions"].map((name) => getCountFromServer(sub(name)).then((s) => [name, s.data().count] as const)),
      getDocs(query(sub("tools"), orderBy("updatedAt", "desc"), limit(10))),
    ]).then((results) => {
      const tools = results.pop() as Awaited<ReturnType<typeof getDocs>>;
      setDetail({
        counts: Object.fromEntries(results as (readonly [string, number])[]),
        tools: tools.docs.map((d) => String((d.data() as { title?: string }).title ?? d.id)),
      });
    }).catch(() => setDetail({ counts: {}, tools: [] }));
  }, [open, detail, db, profile.uid]);

  return (
    <>
      <tr>
        <td>{profile.name}</td>
        <td><code>{profile.uid.slice(0, 8)}</code></td>
        <td>{new Date(profile.createdAt).toLocaleDateString()}</td>
        <td>{timeAgo(profile.lastActiveAt)}</td>
        <td>{profile.lastPracticedAt ? timeAgo(profile.lastPracticedAt) : "–"}</td>
        <td><button type="button" className={c("link")} aria-expanded={open} onClick={onToggle}>{open ? "Hide" : "Details"}</button></td>
      </tr>
      {open && (
        <tr className={c("user-detail")}>
          <td colSpan={6}>
            {!detail ? "Loading…" : (
              <>
                {Object.entries(detail.counts).map(([name, n]) => `${n} ${name}`).join(" · ") || "No data"}
                {detail.tools.length > 0 && <div className={c("muted small")}>Recent tools: {detail.tools.join(", ")}</div>}
              </>
            )}
          </td>
        </tr>
      )}
    </>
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
  const { confirm, dialog } = useConfirm();
  const [reports, setReports] = useState<Report[] | null>(null);
  const [published, setPublished] = useState<PublishedTool[]>([]);
  const [titles, setTitles] = useState<Record<string, PublishedTool | null>>({});
  const [message, setMessage] = useState("");
  const [records, setRecords] = useState<ModerationRecord[]>([]);
  const { user } = useServices();

  async function refresh() {
    setRecords(await listModeration(db).catch(() => []));
    const [open, all] = await Promise.all([
      getDocs(query(collection(db, "reports"), where("status", "==", "open"), orderBy("createdAt", "desc"), limit(50))),
      getDocs(query(collection(db, "community"), orderBy("updatedAt", "desc"), limit(200))),
    ]);
    const list = open.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Report, "id">) }));
    setReports(list);
    setPublished(all.docs.map((d) => d.data() as PublishedTool));
    const entries = await Promise.all(list.map(async (r) => [r.publishedId, ((await getDoc(doc(db, "community", r.publishedId))).data() as PublishedTool | undefined) ?? null] as const));
    setTitles(Object.fromEntries(entries));
  }
  useEffect(() => { void refresh().catch((e: unknown) => setMessage((e as Error).message)); }, [db]); // eslint-disable-line react-hooks/exhaustive-deps

  async function unpublish(publishedId: string, title: string, reportId?: string) {
    if (!(await confirm({ title: `Unpublish "${title}"?`, body: <p>It disappears from the community; the publisher keeps their own copy.</p>, action: "Unpublish" }))) return;
    try {
      await deleteDoc(doc(db, "community", publishedId));
      if (reportId) await updateDoc(doc(db, "reports", reportId), { status: "removed", resolvedAt: Date.now() });
      setMessage(`Unpublished "${title}".`);
      await refresh();
    } catch (e) {
      setMessage(`Couldn't unpublish: ${(e as Error).message}`);
    }
  }

  /** Warn or ban a publisher. A ban also stops new publishing and reviews (firestore.rules). */
  async function moderate(entry: PublishedTool, status: ModerationStatus) {
    const note = window.prompt(
      status === "banned"
        ? `Ban ${entry.ownerName} from publishing and reviewing? Their published tools stay until you unpublish them.\n\nNote shown to them:`
        : `Warn ${entry.ownerName}? They see this note when they next publish.\n\nNote shown to them:`,
      status === "banned" ? "Your account can no longer publish to the community." : "",
    );
    if (note === null) return;
    try {
      await setModeration(db, { uid: entry.ownerId, status, note: note.trim().slice(0, MODERATION_LIMITS.note), name: entry.ownerName, at: Date.now(), by: user.email ?? user.id });
      setMessage(status === "banned" ? `Banned ${entry.ownerName}.` : `Warned ${entry.ownerName}.`);
      await refresh();
    } catch (e) {
      setMessage(`Couldn't save: ${(e as Error).message}`);
    }
  }

  async function lift(record: ModerationRecord) {
    if (!(await confirm({ title: `Lift the ${record.status === "banned" ? "ban on" : "warning for"} ${record.name}?`, body: <p>{record.status === "banned" ? "They can publish again straight away." : "They stop seeing the warning."}</p>, action: "Lift it", tone: "primary" }))) return;
    await liftModeration(db, record.uid);
    setMessage(`Lifted for ${record.name}.`);
    await refresh();
  }

  async function dismiss(report: Report) {
    await updateDoc(doc(db, "reports", report.id), { status: "dismissed", resolvedAt: Date.now() });
    await refresh();
  }

  return (
    <Card as="section" pad="lg" id="moderation" className={c("admin-card")} aria-labelledby="moderation-title">
      {dialog}
      <h2 id="moderation-title">Moderation</h2>
      {message && <p className={c("small")} role="status">{message}</p>}
      <h3>Open reports</h3>
      {reports === null ? <p className={c("muted")}>Loading…</p> : reports.length === 0 ? <p className={c("muted small")}>No open reports.</p> : (
        <ul className={c("admin-list")}>
          {reports.map((report) => {
            const entry = titles[report.publishedId];
            return (
              <li key={report.id}>
                <div>
                  <strong>{entry ? <Link to={`/community/${entry.id}`}>{entry.title}</Link> : "(already unpublished)"}</strong>
                  {entry && <span className={c("muted small")}> by {entry.ownerName}</span>}
                  <div>{report.reason}</div>
                  <div className={c("muted small")}>Reported {timeAgo(report.createdAt)} by <code>{report.reporterId.slice(0, 8)}</code></div>
                </div>
                <div className={c("row")}>
                  <button type="button" onClick={() => void dismiss(report)}>Dismiss</button>
                  {entry && <button type="button" className={c("danger")} onClick={() => void unpublish(entry.id, entry.title, report.id)}>Unpublish</button>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <h3>Published tools ({published.length})</h3>
      {published.length === 0 ? <p className={c("muted small")}>Nothing published yet.</p> : (
        <ul className={c("admin-list")}>
          {published.map((entry) => (
            <li key={entry.id}>
              <div>
                <Link to={`/community/${entry.id}`}>{entry.title}</Link> <span className={c("muted small")}>by {entry.ownerName} · v{entry.version} · {timeAgo(entry.updatedAt)}</span>
              </div>
              <div className={c("row")}>
                <button type="button" className={c("danger button-sm")} onClick={() => void moderate(entry, "warned")}>Warn publisher…</button>
                <button type="button" className={c("danger button-sm")} onClick={() => void moderate(entry, "banned")}>Ban publisher…</button>
                <button type="button" className={c("danger button-sm")} onClick={() => void unpublish(entry.id, entry.title)}>Unpublish</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <h3>Warned and banned publishers ({records.length})</h3>
      {records.length === 0 ? <p className={c("muted small")}>None.</p> : (
        <ul className={c("admin-list")} data-testid="moderation-records">
          {records.map((record) => (
            <li key={record.uid}>
              <div>
                <strong>{record.name}</strong> <span className={c("muted small")}>{record.status} {timeAgo(record.at)} by {record.by}</span>
                {record.note && <div className={c("small")}>{record.note}</div>}
              </div>
              <button type="button" className={c("small-button")} onClick={() => void lift(record)}>Lift</button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

// ---------- announcement ----------

function toLocalInput(ms: number | null) {
  if (!ms) return "";
  return new Date(ms - new Date(ms).getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function Announcements({ db }: { db: Firestore }) {
  const [current, setCurrent] = useState<Announcement | null>(null);
  const [text, setText] = useState("");
  const [tone, setTone] = useState<Announcement["tone"]>("info");
  const [until, setUntil] = useState("");
  // The button defaults to the feedback form, the usual reason for an announcement right now.
  const [linkText, setLinkText] = useState(ANNOUNCEMENT_DEFAULT_BUTTON.linkText);
  const [link, setLink] = useState(ANNOUNCEMENT_DEFAULT_BUTTON.link);
  const [message, setMessage] = useState("");

  useEffect(() => watchAnnouncement(db, (next) => {
    setCurrent(next);
    setText(next?.text ?? "");
    setTone(next?.tone ?? "info");
    setUntil(toLocalInput(next?.until ?? null));
    if (next?.link && next.linkText) {
      setLinkText(next.linkText);
      setLink(next.link);
    }
  }), [db]);

  const linkOk = !link.trim() || ANNOUNCEMENT_LINK.test(link.trim());

  async function save(clear: boolean) {
    try {
      await setAnnouncement(db, clear ? null : { text, tone, until: until ? new Date(until).getTime() : null, updatedAt: Date.now(), linkText, link });
      setMessage(clear ? "Removed the announcement." : "Saved. Everyone sees it on their next page load.");
    } catch (e) {
      setMessage(`Couldn't save: ${(e as Error).message}`);
    }
  }

  return (
    <Card as="section" pad="lg" id="announcements" className={c("admin-card")} aria-labelledby="announcements-title">
      <h2 id="announcements-title">Announcement</h2>
      <p className={c("muted small")}>
        One banner at the top of every page, for maintenance or news. {announcementLive(current) ? "Showing now." : "Nothing showing."}
      </p>
      <label className={c("field")}>
        <span className={c("field-label")}>Text</span>
        <textarea rows={2} maxLength={MODERATION_LIMITS.announcement} value={text} data-testid="announcement-text" onChange={(event) => setText(event.target.value)} />
      </label>
      <div className={c("row")}>
        <label className={c("field")}>
          <span className={c("field-label")}>Style</span>
          <select value={tone} onChange={(event) => setTone(event.target.value as Announcement["tone"])}>
            <option value="info">Information</option>
            <option value="warning">Warning</option>
          </select>
        </label>
        <label className={c("field")}>
          <span className={c("field-label")}>Hide after (optional)</span>
          <input type="datetime-local" value={until} onChange={(event) => setUntil(event.target.value)} />
        </label>
      </div>
      <div className={c("row")}>
        <label className={c("field")}>
          <span className={c("field-label")}>Button text (optional)</span>
          <input type="text" maxLength={40} value={linkText} placeholder="Give feedback" data-testid="announcement-link-text" onChange={(event) => setLinkText(event.target.value)} />
        </label>
        <label className={c("field")}>
          <span className={c("field-label")}>Button opens (a page on this site)</span>
          <input type="text" maxLength={200} value={link} placeholder="/feedback?reward" data-testid="announcement-link" onChange={(event) => setLink(event.target.value)} />
        </label>
      </div>
      <p className={c("muted small")}>
        <code>/feedback?reward</code> is the feedback form that can earn credits; <code>/feedback</code> is plain feedback. Clear both boxes for no button.
        {!linkOk && <span className={c("error")}> The button has to open a page on this site, starting with /.</span>}
      </p>
      <div className={c("row")}>
        <button type="button" className={c("primary")} disabled={!text.trim() || !linkOk} onClick={() => void save(false)}>Publish announcement</button>
        {current && <button type="button" className={c("danger")} onClick={() => void save(true)}>Remove</button>}
      </div>
      {message && <p className={c("small")} role="status">{message}</p>}
    </Card>
  );
}

// ---------- feature flags ----------

function FlagsSection({ db }: { db: Firestore }) {
  const [flags, setLocal] = useState<Flags>({});
  const [ready, setReady] = useState(false);
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => watchFlags(db, (next) => { setLocal(next); setReady(true); }), [db]);

  async function save(next: Flags, done: string) {
    try {
      await setFlags(db, next);
      setMessage(done);
    } catch (e) {
      setMessage(`Couldn't save: ${(e as Error).message}`);
    }
  }

  const extra = Object.keys(flags).filter((flag) => !(flag in UNFINISHED)).sort((a, b) => a.localeCompare(b));
  const known = (flag: string) => flag in UNFINISHED;

  return (
    <Card as="section" pad="lg" id="flags" className={c("admin-card")} aria-labelledby="flags-title">
      <h2 id="flags-title">Feature flags</h2>
      <p className={c("muted small")}>
        These are the switches the app already reads. Check a box to turn that feature on for everyone, and uncheck it to hide it again. Everyone sees the change within seconds, with no deploy. A feature stays hidden until its box is checked.
      </p>
      <ul className={c("admin-list flag-list")} data-testid="flags" aria-busy={!ready}>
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
                  onChange={(event) => void save({ ...flags, [flag.name]: event.target.checked }, `${flag.name} is ${event.target.checked ? "on" : "off"} for everyone.`)}
                />
                <span className={c("flag-copy")}>
                  <span><code>{flag.name}</code> <span className={c("muted")}>{ready ? (on ? "On for everyone" : "Off") : "…"}</span></span>
                  <span className={c("muted small")}>{flag.summary}{paths.length > 0 ? ` (${paths.join(", ")})` : ""}</span>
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
                onChange={(event) => void save({ ...flags, [flag]: event.target.checked }, `${flag} is ${event.target.checked ? "on" : "off"} for everyone.`)}
              />
              <span className={c("flag-copy")}>
                <span><code>{flag}</code> <span className={c("muted")}>{flags[flag] ? "On for everyone" : "Off"}</span></span>
                <span className={c("muted small")}>Added by name. The app only notices it when some code reads this exact name.</span>
              </span>
            </label>
            <button type="button" className={c("danger button-sm")} onClick={() => { const { [flag]: _gone, ...rest } = flags; void save(rest, `Removed ${flag}.`); }}>Remove</button>
          </li>
        ))}
      </ul>
      <p className={c("muted small")}>
        To try a flag on this browser only, without turning it on for everyone, open the browser console, run <code>localStorage.setItem("practice-lab:features", "audio")</code>, and reload. Put a comma between names (<code>audio,profiles,help</code>). Clear that preview with <code>localStorage.removeItem("practice-lab:features")</code>.
      </p>
      <form className={c("row")} onSubmit={(event) => { event.preventDefault(); if (ready && FLAG_NAME.test(name) && !known(name)) { void save({ ...flags, [name]: false }, `Added ${name} (off).`); setName(""); } }}>
        <input type="text" value={name} placeholder="other-flag-name" aria-label="Flag name the app already reads" onChange={(event) => setName(event.target.value.toLowerCase())} />
        <button type="submit" disabled={!ready || !FLAG_NAME.test(name) || name in flags || known(name)}>Add flag</button>
      </form>
      <p className={c("muted small")}>Add a name only when the app already reads it. A name that isn't in the list above does nothing until the code looks for it.</p>
      {message && <p className={c("small")} role="status">{message}</p>}
    </Card>
  );
}

/** The shared free-AI budget for this period, from the Worker, with an alert as it runs low. */
function FreeBudget() {
  const { auth } = useServices();
  const [budget, setBudget] = useState<{ period: string; spentMicro: number; reservedMicro: number; capMicro: number; resetsAt: string } | null | "none">(null);
  useEffect(() => {
    if (!FREE_API) { setBudget("none"); return; }
    void auth.idToken().then(async (token) => {
      const response = await workerFetch("/free/budget", { idToken: token, appCheck: false });
      setBudget(response.ok ? await response.json() : "none");
    }).catch(() => setBudget("none"));
  }, [auth]);
  if (budget === null) return <td>…</td>;
  if (budget === "none") return <td className={c("muted")}>Not available (no free-AI Worker configured)</td>;
  const level = budgetLevel(budget.spentMicro, budget.reservedMicro, budget.capMicro);
  const dollars = (micro: number) => `$${(micro / 1e6).toFixed(2)}`;
  return (
    <td data-testid="free-budget" className={c(level === "ok" ? "" : level === "warning" ? "warn" : "error")}>
      {dollars(budget.spentMicro + budget.reservedMicro)} of {dollars(budget.capMicro)} used ({budget.period})
      {level !== "ok" && ` · ${level === "urgent" ? "Nearly used up" : "Running low"}: new users will be refused when it's gone. It resets ${new Date(budget.resetsAt).toLocaleDateString()}; raise MONTHLY_CAP_USD to add more.`}
    </td>
  );
}

/**
 * The platform's OpenRouter credit, from the Worker. Paid AI pauses at the stop level; OpenRouter's
 * auto top-up (in its credit settings) should refill it before that.
 */
function UpstreamCredit() {
  const { auth } = useServices();
  const [credit, setCredit] = useState<{ level: "ok" | "low" | "out" | "unknown"; remainingUsd: number | null; lowUsd: number; stopUsd: number } | null | "none">(null);
  useEffect(() => {
    if (!FREE_API) { setCredit("none"); return; }
    void auth.idToken().then(async (token) => {
      const response = await workerFetch("/free/upstream", { idToken: token, appCheck: false });
      setCredit(response.ok ? await response.json() : "none");
    }).catch(() => setCredit("none"));
  }, [auth]);
  if (credit === null) return <td>…</td>;
  if (credit === "none") return <td className={c("muted")}>Not available (no Worker configured)</td>;
  if (credit.level === "unknown" || credit.remainingUsd === null) {
    return <td className={c("muted")} data-testid="upstream-credit">Unknown: add an OPENROUTER_MANAGEMENT_KEY secret, or a credit limit on the API key, so the Worker can see it.</td>;
  }
  const usd = (n: number) => `$${n.toFixed(2)}`;
  return (
    <td data-testid="upstream-credit" className={c(credit.level === "ok" ? "" : credit.level === "low" ? "warn" : "error")}>
      {usd(credit.remainingUsd)} left
      {credit.level === "low" && ` · Running low (under ${usd(credit.lowUsd)}). Check OpenRouter's auto top-up is on.`}
      {credit.level === "out" && ` · Paid AI is paused (under ${usd(credit.stopUsd)}). Add credit on OpenRouter.`}
    </td>
  );
}

// ---------- deployment health ----------

function Health() {
  const [deploy, setDeploy] = useState<{ deployedAt?: string; commit?: string } | null | "none">(null);
  const [sandbox, setSandbox] = useState<{ ok: boolean; ms: number } | null>(null);
  const project = firebaseConfig()?.projectId ?? "";

  useEffect(() => {
    fetch("/deploy-meta.json", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((meta: { deployedAt?: string; commit?: string }) => setDeploy(meta))
      .catch(() => setDeploy("none"));
    const started = performance.now();
    fetch(`${SANDBOX_ORIGIN}/sounds/ms-basic/manifest.json`, { cache: "no-store" })
      .then((r) => setSandbox({ ok: r.ok, ms: Math.round(performance.now() - started) }))
      .catch(() => setSandbox({ ok: false, ms: Math.round(performance.now() - started) }));
  }, []);

  return (
    <Card as="section" pad="lg" id="health" className={c("admin-card")} aria-labelledby="health-title">
      <h2 id="health-title">Deployment health</h2>
      <table className={c("admin-table")}>
        <tbody>
          <tr>
            <th>Last app deploy</th>
            <td>{deploy === null ? "…" : deploy === "none" ? "Not recorded (local development)" : `${deploy.deployedAt ? new Date(deploy.deployedAt).toLocaleString() : "?"}${deploy.commit ? ` · ${deploy.commit}` : ""}`}</td>
          </tr>
          <tr>
            <th>Free AI budget</th>
            <FreeBudget />
          </tr>
          <tr>
            <th>OpenRouter credit</th>
            <UpstreamCredit />
          </tr>
          <tr>
            <th>Sandbox ({SANDBOX_ORIGIN.replace(/^https?:\/\//, "")})</th>
            <td>{sandbox === null ? "…" : sandbox.ok ? <span className={c("good")}>Responding ({sandbox.ms} ms)</span> : <span className={c("error")}>Not responding</span>}</td>
          </tr>
        </tbody>
      </table>
      <ul className={c("admin-links")}>
        {project && <li><a href={`https://console.firebase.google.com/project/${project}/overview`} target="_blank" rel="noreferrer">Firebase console</a></li>}
        {project && <li><a href={`https://console.firebase.google.com/project/${project}/firestore/databases/-default-/usage`} target="_blank" rel="noreferrer">Firestore usage (free plan limits)</a></li>}
        <li><a href="https://dash.cloudflare.com/?to=/:account/pages" target="_blank" rel="noreferrer">Cloudflare Pages (sandbox)</a></li>
        <li><a href="https://search.google.com/search-console" target="_blank" rel="noreferrer">Google Search Console</a></li>
        <li><a href="https://ads.reddit.com/account/k4qec00ld4x1/dashboard?context_business_id=7c8a9d42-e4a4-4dbe-9a4f-db95a4361544" target="_blank" rel="noreferrer">Reddit Ads</a></li>
      </ul>
    </Card>
  );
}

// ---------- services ----------

/** Every outside service and tool Practice Lab uses, with its dashboards and whether it's set up here. */
function Services() {
  const config = firebaseConfig();
  const services = servicesFor({
    firebaseProject: config?.projectId ?? "",
    measurementId: config?.measurementId ?? "",
    siteUrl: import.meta.env.VITE_SITE_URL || location.origin,
    sandboxOrigin: SANDBOX_ORIGIN,
    freeApi: FREE_API,
    formspreeForm: FEEDBACK_FORM,
    cloudflareAnalytics: Boolean(import.meta.env.VITE_CF_ANALYTICS_TOKEN),
    repo: "bgoonz/MusicLab",
  });
  const [filter, setFilter] = useState("");
  const [reach, setReach] = useState<Record<string, boolean | null>>({});

  // Check that the services with a public address answer (sandbox, Worker).
  useEffect(() => {
    for (const service of services) {
      if (!service.ping) continue;
      setReach((r) => ({ ...r, [service.name]: null }));
      fetch(service.ping, { cache: "no-store" })
        .then((response) => setReach((r) => ({ ...r, [service.name]: response.ok })))
        .catch(() => setReach((r) => ({ ...r, [service.name]: false })));
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const words = filter.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = services.filter((s) => words.every((w) => `${s.name} ${s.usedFor} ${s.group}`.toLowerCase().includes(w)));
  const status = (s: Service) => {
    if (s.branch) return <span className={c("muted")}>On branch <code>{s.branch}</code></span>;
    if (s.name in reach) {
      const ok = reach[s.name];
      return ok === null ? <span className={c("muted")}>Checking…</span> : ok ? <span className={c("good")}>Responding</span> : <span className={c("error")}>Not responding</span>;
    }
    if (s.configured === true) return <span className={c("good")}>Set up</span>;
    if (s.configured === false) return <span className={c("muted")}>Not set up in this build</span>;
    return null;
  };

  return (
    <Card as="section" pad="lg" id="services" className={c("admin-card")} aria-labelledby="services-title">
      <h2 id="services-title">Services and tools</h2>
      <p className={c("muted small")}>
        Everything Practice Lab is built and run with, and where to manage it. Links open each service's own dashboard (sign in there with the
        account that owns it). Keep <code>apps/web/src/admin/services.ts</code> in step when a service is added or dropped.
      </p>
      <input type="search" value={filter} placeholder="Filter: firebase, analytics, payments…" aria-label="Filter services" onChange={(event) => setFilter(event.target.value)} />
      {SERVICE_GROUPS.map((group) => {
        const items = shown.filter((s) => s.group === group);
        if (!items.length) return null;
        return (
          <div key={group}>
            <h3>{group}</h3>
            <ul className={c("admin-list")} data-testid={`services-${group}`}>
              {items.map((service) => (
                <li key={service.name} className={c("service")}>
                  <div className={c("service-copy")}>
                    <strong>{service.name}</strong>
                    <span className={c("small")}>{service.usedFor}</span>
                    {service.details && <span className={c("muted small")}>{service.details.join(" · ")}</span>}
                    <span className={c("row small service-links")}>
                      {service.links.map((link) => <a key={link.url} href={link.url} target="_blank" rel="noreferrer">{link.label}</a>)}
                    </span>
                  </div>
                  <span className={c("small")}>{status(service)}</span>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </Card>
  );
}
