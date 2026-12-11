import { BuildUsage } from "./BuildUsage";
import { LoadingStatus } from "../ui/LoadingStatus";
import { type Firestore } from "firebase/firestore";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, Navigate, useLocation, useParams } from "react-router";
import { useServices } from "../app/services";
import { SANDBOX_ORIGIN } from "../config";
import { usePageMeta } from "../app/page-meta";
import { ServicesGrid } from "./AdminGrids";
import { firebaseConfig } from "../services/firebase";
import { FREE_API } from "../services/generation";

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
import { AdminHome, AdminLogList, LimitsCard, useOverview } from "./AdminHome";
import { AdminMoneySection } from "./AdminMoney";
import { SetupStatus } from "./SetupStatus";
import { TemplatesAdmin } from "./TemplatesAdmin";
import { AccountPage, AccountSearch } from "./AdminAccount";
import { SearchEngines } from "./SearchEngines";
import { recentAdminLog, type AdminLogEntry } from "./audit-log";
import { GROUPS, groupOf, type GroupId } from "./home";
import { AdminDocsSection } from "./AdminDocs";
import styles from "./AdminPage.module.css";
import { Admins } from "./Admins";
import { Usage } from "./Usage";
import { Analytics } from "./Analytics";
import { Users } from "./Users";
import { Moderation } from "./Moderation";
import { Announcements } from "./Announcements";
import { FlagsSection } from "./FlagsSection";
import { Health } from "./Health";

const c = classes(styles);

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
