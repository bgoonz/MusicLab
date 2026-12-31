import type { Firestore } from "firebase/firestore";
import { useState } from "react";
import { classes } from "../../app/interaction/classes";
import { useServices } from "../../app/services";
import { FREE_API } from "../../services/ai/builds/generation";
import { workerFetch } from "../../services/worker-request";
import { Card } from "../../ui";
import { logAdminAction } from "../audit-log";
import styles from "../AdminPage.module.css";

const c = classes(styles);

/**
 * "Tell search engines" (Bryan, 7 December): sends every page in the sitemap to IndexNow, which Bing,
 * Yandex and others share. Google doesn't use IndexNow; it reads the sitemap on its own. Press it after
 * a release that adds or changes public pages. Google Analytics stays a link out (his choice).
 */
export function SearchEngines({ db }: { db: Firestore }) {
  const { auth, user } = useServices();
  const [state, setState] = useState<{ busy: boolean; message: string }>({
    busy: false,
    message: "",
  });

  async function send() {
    setState({ busy: true, message: "" });
    try {
      const response = await workerFetch("/free/admin/indexnow", {
        idToken: await auth.idToken(),
        appCheck: false,
        body: {},
      });
      const json = (await response.json().catch(() => null)) as {
        ok?: boolean;
        urls?: number;
        error?: string;
      } | null;
      if (response.status === 403)
        return setState({
          busy: false,
          message:
            "Only staff accounts (STAFF_UIDS on the Worker) can do this.",
        });
      if (!response.ok || !json?.ok)
        return setState({
          busy: false,
          message: json?.error ?? "Couldn't reach IndexNow.",
        });
      setState({
        busy: false,
        message: `Sent ${json.urls ?? 0} pages. Bing usually picks them up within a day.`,
      });
      void logAdminAction(db, user.email, {
        action: "Told search engines",
        target: `${json.urls ?? 0} pages`,
      });
    } catch (e) {
      setState({ busy: false, message: (e as Error).message });
    }
  }

  return (
    <Card
      as="section"
      pad="lg"
      id="search-engines"
      className={c("admin-card")}
      aria-labelledby="search-engines-title"
    >
      <h2 id="search-engines-title">Search engines</h2>
      <p className={c("muted small")}>
        Tell Bing (and others that use IndexNow) to recheck every page in the
        sitemap. Use it after a release with new or changed public pages. Google
        reads the sitemap itself; see Search Console.
      </p>
      <div className={c("row")}>
        <button
          type="button"
          className="primary"
          disabled={!FREE_API || state.busy}
          onClick={() => void send()}
          data-testid="indexnow-button"
        >
          {state.busy ? "Sending…" : "Tell search engines"}
        </button>
        <a
          href="https://search.google.com/search-console"
          target="_blank"
          rel="noreferrer"
        >
          Search Console
        </a>
        <a
          href="https://www.bing.com/webmasters"
          target="_blank"
          rel="noreferrer"
        >
          Bing Webmaster Tools
        </a>
        <a
          href="https://analytics.google.com/"
          target="_blank"
          rel="noreferrer"
        >
          Google Analytics
        </a>
      </div>
      {state.message && (
        <p className={c("small")} role="status">
          {state.message}
        </p>
      )}
    </Card>
  );
}
