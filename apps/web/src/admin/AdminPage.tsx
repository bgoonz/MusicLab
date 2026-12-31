import { BuildUsage } from "./money/BuildUsage";
import { LoadingStatus } from "../ui/LoadingStatus";
import { type Firestore } from "firebase/firestore";
import { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useParams } from "react-router";
import { useServices } from "../app/services";
import { usePageMeta } from "../app/page-meta";
import { useIsAdmin } from "./access";
import { ModelLab } from "./models/ModelLab";
import { PromptComparison } from "./models/PromptComparison";
import { SoundReview } from "./sound-review/SoundReview";
import { AdminChat } from "./docs/AdminChat";
import { Advertising } from "./money/AdvertisingPanel";
import { FeedbackRewards } from "./people/FeedbackRewards";
import { classes } from "../app/interaction/classes";
import { Card, PageHeader } from "../ui";
import { AdminHome, AdminLogList, LimitsCard, useOverview } from "./AdminHome";
import { AdminMoneySection } from "./money/AdminMoney";
import { BuildPoolSection } from "./money/BuildPool";
import { SetupStatus } from "./system/SetupStatus";
import { TemplatesAdmin } from "./pictures/TemplatesAdmin";
import { AccountPage, AccountSearch } from "./people/AdminAccount";
import { SearchEngines } from "./system/SearchEngines";
import { recentAdminLog, type AdminLogEntry } from "./audit-log";
import { groupOf } from "./home";
import { AdminNav, AdminShortcuts, sectionGroup } from "./AdminNav";
import { AdminDocsSection } from "./docs/AdminDocs";
import styles from "./AdminPage.module.css";
import { Admins } from "./people/Admins";
import { Usage } from "./money/Usage";
import { Analytics } from "./money/Analytics";
import { Users } from "./people/Users";
import { Moderation } from "./people/Moderation";
import { Announcements } from "./people/Announcements";
import { FlagsSection } from "./system/FlagsSection";
import { Health } from "./system/Health";
import { Services } from "./system/ServicesSection";

const c = classes(styles);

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
  const old = sectionGroup(hash.slice(1));
  if (!param && old && old !== "home")
    return <Navigate replace to={`/admin/${old}${hash}`} />;
  if (!group || (uid && group !== "people"))
    return <Navigate replace to="/admin" />;
  return (
    <main className={c("page admin-page")} data-help-private>
      <PageHeader
        size="small"
        title="Admin"
        actions={group === "home" && <AdminShortcuts />}
      />
      <AdminNav group={group} account={Boolean(uid)} />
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
          <BuildPoolSection />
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
          <Services />
          <Health />
          <SetupStatus db={db} />
          <BuildUsage />
          <AdminLog db={db} />
          <AdminChat />
          <ModelLab db={db} />
          <PromptComparison db={db} />
          <SoundReview db={db} />
        </>
      )}
      {group === "docs" && <AdminDocsSection />}
    </main>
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
  if (typeof overview !== "object")
    return (
      <Card as="section" id="limits" pad="lg" className={c("admin-card")}>
        <h2>AI keys and limits</h2>
        <p className={c("muted")}>
          {overview === "staff"
            ? "Only Worker staff can see the limits."
            : overview === "failed"
              ? "Couldn't read the limits. Reload the page to try again."
              : "Limits unavailable."}
        </p>
      </Card>
    );
  return <LimitsCard overview={overview} now={Date.now()} />;
}

/** The whole audit log (the newest 50). */
function AdminLog({ db }: { db: Firestore }) {
  const [log, setLog] = useState<AdminLogEntry[] | null | "failed">(null);
  useEffect(() => {
    recentAdminLog(db, 50)
      .then(setLog)
      .catch(() => setLog("failed"));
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
