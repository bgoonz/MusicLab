import { apiFetch } from "@practice-lab/protocol";
import { useEffect, useState } from "react";
import { SANDBOX_ORIGIN } from "../../config";
import { HealthGrid } from "../AdminGrids";
import { classes } from "../../app/interaction/classes";
import { Card } from "../../ui";
import styles from "../AdminPage.module.css";

const c = classes(styles);

// ---------- deployment health ----------

export function Health() {
  const [deploy, setDeploy] = useState<
    { deployedAt?: string; commit?: string } | null | "none"
  >(null);
  const [sandbox, setSandbox] = useState<{ ok: boolean; ms: number } | null>(
    null,
  );

  useEffect(() => {
    apiFetch("never", "/deploy-meta.json", { cache: "no-store" })
      .then((r) =>
        r.ok ? r.json() : Promise.reject(new Error(String(r.status))),
      )
      .then((meta: { deployedAt?: string; commit?: string }) => setDeploy(meta))
      .catch(() => setDeploy("none"));
    const started = performance.now();
    // Once each: this shows whether they answer right now.
    apiFetch("never", `${SANDBOX_ORIGIN}/sounds/ms-basic/manifest.json`, {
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
    </Card>
  );
}
