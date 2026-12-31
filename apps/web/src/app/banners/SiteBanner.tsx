import { useEffect, useState, type ReactNode } from "react";
import { afterStartup } from "../../services/after-startup";
import { BannerText } from "./BannerText";
import { classes } from "../interaction/classes";
import { Icon, type IconName } from "../frame/icons";
import { useServices } from "../services";
import { IconButton } from "../../ui";
import styles from "./SiteBanner.module.css";
import { t } from "../../i18n";

const c = classes(styles);

type Watch<T> = (
  db: import("firebase/firestore").Firestore,
  onChange: (value: T | null) => void,
) => () => void;

function readCache<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeCache(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage blocked: the banner just waits for the database on each load
  }
}

/**
 * A site banner's document (announcements/{id}), kept steady across page loads: it starts from the
 * copy this browser saw last, so a reload doesn't flash it away and back, then follows it live
 * (opened after startup, like the rest of the non-essential work).
 */
export function useBannerDoc<T>(
  cacheKey: string,
  path: string,
  pick: (moderation: typeof import("../../services/community/moderation")) => Watch<T>,
): T | null {
  const { loadDb, publicDocs } = useServices();
  const [value, setValue] = useState<T | null>(() => readCache<T>(cacheKey));
  useEffect(() => {
    if (!loadDb) return;
    let active = true;
    let stop: (() => void) | undefined;
    const follow = (next: T | null) => {
      writeCache(cacheKey, next);
      setValue(next);
    };
    const cancel = afterStartup(() => {
      if (publicDocs) {
        stop = publicDocs.watch(path, (data) => follow(data as T | null));
        return;
      }
      void Promise.all([loadDb(), import("../../services/community/moderation")])
        .then(([db, moderation]) => {
          if (!active) return;
          stop = pick(moderation)(db, follow);
        })
        .catch(() => {});
    });
    return () => {
      active = false;
      cancel();
      stop?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- pick is a new function on each render; cacheKey says which document it is
  }, [loadDb, publicDocs, cacheKey, path]);
  return value;
}

/** Whether a banner was dismissed on this device (by its version id), and a way to dismiss it. */
export function useDismissed(key: string, id: string): [boolean, () => void] {
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(key) ?? "";
    } catch {
      return "";
    }
  });
  return [
    dismissed === id,
    () => {
      try {
        localStorage.setItem(key, id);
      } catch {
        // storage blocked: hidden for this page view only
      }
      setDismissed(id);
    },
  ];
}

/**
 * One look for the site's banners (the announcement, the promotion): an icon, the message on one
 * line with More, an optional action and a close button, across the top of the page. Left out of
 * the pre-rendered pages (data-site-banner), because each visitor's banners depend on what they dismissed.
 */
export function SiteBanner({
  tone,
  icon,
  text,
  whole,
  action,
  onDismiss,
  dismissLabel,
  testId,
}: {
  tone: "info" | "warning" | "promotion";
  icon: IconName;
  text: string;
  /** Show the whole text, never clamped (warnings). */
  whole?: boolean;
  action?: ReactNode;
  onDismiss: () => void;
  dismissLabel: string;
  testId: string;
}) {
  return (
    <div
      className={c("site-banner", tone)}
      role={tone === "warning" ? "alert" : "status"}
      data-testid={testId}
      data-site-banner
    >
      <div className={c("inner")}>
        <span className={c("icon")}>
          <Icon name={icon} size={18} />
        </span>
        <div className={c("body")}>
          <BannerText text={text} whole={whole} />
        </div>
        {action && <div className={c("action")}>{action}</div>}
        <IconButton
          label={dismissLabel}
          title={t("Dismiss")}
          ghost
          className={c("close")}
          onClick={onDismiss}
        >
          <Icon name="close" size={16} />
        </IconButton>
      </div>
    </div>
  );
}
