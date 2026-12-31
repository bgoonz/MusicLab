import { apiFetch } from "@practice-lab/protocol";
import type { FreeOffer } from "@practice-lab/protocol";
import { useCallback, useEffect, useMemo, useState } from "react";
import { SANDBOX_ORIGIN } from "../../config";
import { ServicesGrid } from "../AdminGrids";
import { firebaseConfig } from "../../services/firebase";
import { FREE_API } from "../../services/ai/builds/generation";
import { DASHBOARD_GROUPS, servicesFor, type Service } from "./services";
import { FEEDBACK_FORM } from "../../app/feedback/feedback-form";
import { classes } from "../../app/interaction/classes";
import { Button, Card } from "../../ui";
import styles from "../AdminPage.module.css";

const c = classes(styles);
type Offer = Pick<FreeOffer, "notes" | "stems">;

/** Reuse the Worker check. These flags describe the offer, not GPU health or remaining quota. */
function songTools(offer: Offer) {
  const limit = (tool?: { perDay: number }) =>
    tool ? `${tool.perDay}/day` : "off";
  return `Account limits · Stems ${limit(offer.stems)} · Notes ${limit(offer.notes)}`;
}

export function Services({ preview }: { preview?: Offer }) {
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
      appCheck: Boolean(import.meta.env.VITE_APP_CHECK_SITE_KEY),
      repo: "bgoonz/MusicLab",
    });
  }, []);
  const [reach, setReach] = useState<Record<string, boolean | null>>({});
  const [offer, setOffer] = useState<Offer | null>(preview ?? null);
  const [query, setQuery] = useState("");
  const [inventory, setInventory] = useState(false);

  useEffect(() => {
    if (preview) return;
    const controller = new AbortController();
    for (const service of services) {
      if (!service.ping) continue;
      const url = service.ping;
      apiFetch("never", url, { cache: "no-store", signal: controller.signal })
        .then(async (response) => {
          if (!response.ok) throw new Error();
          if (url === `${FREE_API}/free/offer`) {
            const data = (await response.json()) as FreeOffer;
            if (!Array.isArray(data.tiers)) throw new Error();
            setOffer(data);
          }
          setReach((r) => ({ ...r, [service.name]: true }));
        })
        .catch(() => {
          if (!controller.signal.aborted)
            setReach((r) => ({ ...r, [service.name]: false }));
        });
    }
    return () => controller.abort();
  }, [services, preview]);

  const status = useCallback(
    (s: Service) => {
      if (s.ping && !preview) {
        const ok = reach[s.name];
        return ok == null ? (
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
    [reach, preview],
  );

  const filter = query.trim().toLowerCase();
  const matches = services.filter((s) => {
    if (!s.dashboard) return false;
    const text = [
      s.name,
      s.dashboard,
      s.usedFor,
      ...(s.details ?? []),
      ...s.links.map((l) => l.label),
    ]
      .join(" ")
      .toLowerCase();
    return filter.split(/\s+/).every((word) => text.includes(word));
  });
  return (
    <Card
      as="section"
      pad="lg"
      id="services"
      className={c("admin-card")}
      aria-labelledby="services-title"
    >
      <div className={c("dashboard-head")}>
        <div>
          <h2 id="services-title">Dashboards</h2>
          <p className={c("muted small")}>
            Sign in with the account for each service. Links open in a new tab.
          </p>
        </div>
        <input
          type="search"
          aria-label="Find a dashboard"
          placeholder="Search by service or task…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      {matches.length === 0 && (
        <div className={c("row")}>
          <span role="status">No matching dashboards.</span>
          <Button size="sm" onClick={() => setQuery("")}>
            Clear search
          </Button>
        </div>
      )}
      <div className={c("directory")}>
        {DASHBOARD_GROUPS.map((group) => {
          const rows = matches.filter((s) => s.dashboard === group);
          if (!rows.length) return null;
          return (
            <div key={group}>
              <h3>{group}</h3>
              <ul>
                {rows.map((s) => (
                  <li key={s.name}>
                    <a
                      className={c("dashboard-link")}
                      href={s.links[0]!.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {s.name} <span aria-hidden="true">↗</span>
                    </a>
                    {filter && (
                      <p className={c("small muted")}>
                        {s.usedFor}{" "}
                        {s.name === "Modal" && s.details?.join(" · ")}
                      </p>
                    )}
                    {(filter || s.name === "Modal") && (
                      <div className={c("dashboard-details small")}>
                        {s.links.slice(1).map((link) => (
                          <a
                            key={link.label}
                            href={link.url}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {link.label}
                          </a>
                        ))}
                        {s.name === "Modal" && (
                          <span className={c("muted")}>
                            {offer
                              ? songTools(offer)
                              : "Stems and MuScriptor notes"}
                          </span>
                        )}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
      <details onToggle={(e) => setInventory(e.currentTarget.open)}>
        <summary>All services and tools · status, links and libraries</summary>
        {inventory && <ServicesGrid services={services} status={status} />}
      </details>
    </Card>
  );
}
