import { useCallback, useEffect, useMemo, useState } from "react";
import { SANDBOX_ORIGIN } from "../config";
import { ServicesGrid } from "./AdminGrids";
import { firebaseConfig } from "../services/firebase";
import { FREE_API } from "../services/generation";
import { servicesFor, type Service } from "./services";
import { FEEDBACK_FORM } from "../app/ContactForm";
import { classes } from "../app/classes";
import { Card } from "../ui";
import styles from "./AdminPage.module.css";

const c = classes(styles);

// ---------- services ----------

/** Every outside service and tool Practice Lab uses, with its dashboards and whether it's set up here. */
export function Services() {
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
    // eslint-disable-next-line react-hooks/exhaustive-deps -- ping once on opening; the service list never changes
  }, []);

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
