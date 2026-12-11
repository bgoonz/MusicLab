import { useEffect, useState } from "react";
import { SANDBOX_ORIGIN } from "../config";
import { HealthGrid } from "./AdminGrids";
import { firebaseConfig } from "../services/firebase";
import { classes } from "../app/classes";
import { Card } from "../ui";
import styles from "./AdminPage.module.css";

const c = classes(styles);

// ---------- deployment health ----------

export function Health() {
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
