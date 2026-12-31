import { apiFetch } from "@practice-lab/protocol";
import { t } from "../../i18n";
import { useEffect, useState } from "react";
import { buttonClass } from "../../ui";
import { platformVersions } from "./app-versions";
import {
  GET_APP_DISMISSED_KEY,
  iosDeviceName,
  wantsGetAppBanner,
} from "./get-app";
import { SiteBanner, useDismissed } from "./SiteBanner";

/**
 * "Practice Lab for iPhone" (or iPad), with Get the app opening the App Store listing, on the website
 * only (never in the phone app: App.tsx leaves it out there). Only for iPhone and iPad browsers other
 * than Safari, which shows Apple's own banner (get-app.ts). The store link is `ios.url` in
 * /app-versions.json, the file the phone app's version check reads; no link, no banner. Closing it
 * hides it on this browser for good.
 */
export function GetAppBanner() {
  const [dismissed, dismiss] = useDismissed(GET_APP_DISMISSED_KEY, "closed");
  const [url, setUrl] = useState<string | null>(null);
  const [device, setDevice] = useState<"iPhone" | "iPad">("iPhone");

  useEffect(() => {
    if (dismissed || typeof navigator === "undefined") return;
    if (!wantsGetAppBanner(navigator.userAgent, navigator.maxTouchPoints))
      return;
    setDevice(iosDeviceName(navigator.userAgent, navigator.maxTouchPoints));
    let active = true;
    apiFetch("quiet", "/app-versions.json")
      .then((response) => (response.ok ? response.json() : null))
      .then((file: unknown) => {
        const store = platformVersions(file, "ios")?.url;
        if (active && store) setUrl(store);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [dismissed]);

  if (dismissed || !url) return null;
  return (
    <SiteBanner
      tone="info"
      icon="download"
      text={t("Practice Lab for {device}", { device })}
      action={
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className={buttonClass({ variant: "primary", size: "sm" }, "button")}
          data-testid="get-app-link"
        >
          {t("Get the app")}
        </a>
      }
      onDismiss={dismiss}
      dismissLabel={t("Close the app banner")}
      testId="get-app"
    />
  );
}
