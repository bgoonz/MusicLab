import { useEffect, useRef, type ReactNode } from "react";
import { useLocation } from "react-router";
import { reopenOnceOnline } from "../chunk-recovery";
import { classes } from "../interaction/classes";
import { Icon } from "../frame/icons";
import {
  PAGE_NEEDS_CONNECTION,
  needsConnection,
  offlineNote,
  onlineOnlyFeature,
  pageToShow,
  useOnline,
} from "./offline";
import styles from "./OfflineNote.module.css";
import { t } from "../../i18n";

const c = classes(styles);

/** A calm line under the banners while there's no network (docs/plans/phone-apps/mobile-offline.md). */
export function OfflineNote() {
  const online = useOnline();
  if (online) return null;
  return (
    <div className={c("offline-note")} role="status" data-testid="offline-note">
      <span className={c("dot")} aria-hidden="true" />
      {offlineNote()}
    </div>
  );
}

/**
 * Offline, a page that needs the internet says so instead of failing; back online, it comes back. One that is
 * already open stays: a tool being played and a review being typed need no connection.
 */
export function OnlineOnlyGate({ children }: { children: ReactNode }) {
  const online = useOnline();
  const { pathname } = useLocation();
  const shown = useRef<string | null>(null);
  shown.current = pageToShow(pathname, online, shown.current);
  const what = onlineOnlyFeature(pathname);
  if (shown.current !== null || !what) return children;
  return <NeedsConnection>{needsConnection(what)}</NeedsConnection>;
}

/** A page whose code couldn't load with no network. It opens as soon as there is one. */
export function PageNeedsConnection() {
  useEffect(() => reopenOnceOnline(), []);
  return <NeedsConnection>{t(PAGE_NEEDS_CONNECTION)}</NeedsConnection>;
}

function NeedsConnection({ children }: { children: ReactNode }) {
  return (
    <main className="page narrow">
      <div className={c("needs-connection")} data-testid="needs-connection">
        <span className={c("icon")} aria-hidden="true">
          <Icon name="info" />
        </span>
        <p>{children}</p>
      </div>
    </main>
  );
}
