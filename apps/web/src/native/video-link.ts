/**
 * Open a YouTube, TikTok or Instagram link from the phone apps: the one way the app leaves for a video
 * site, used by `lab.openLink` (a tool's Search button) and by ordinary links on the app's pages
 * (shell.ts). The website opens a new tab instead and never comes here.
 *
 * The system gets the https address straight from the app, so the site's app opens when it's installed
 * (the phone's browser when it isn't), and iOS shows "◀ Practice Lab" to come back:
 * 1. iOS: the app's own OpenLink plugin (apps/mobile/ios/App/App/OpenLinkPlugin.swift): a universal link
 *    first, then YouTube's youtube:// address, then Safari.
 * 2. Android, and an iOS build from before that plugin: App Launcher (the system opens the https link).
 * 3. The in-app browser sheet, only when the system can't open it: it stays on the web page.
 *
 * Call it only for a press, with an address the app rebuilt (openableLink) or checked (isVideoSite).
 */
import { AppLauncher } from "@capacitor/app-launcher";
import { Browser } from "@capacitor/browser";
import { Capacitor, registerPlugin } from "@capacitor/core";

export type Opened = "app" | "browser" | "sheet";

interface OpenLinkPlugin {
  open(options: { url: string }): Promise<{ opened: "app" | "browser" | "none" }>;
}

const OpenLink = registerPlugin<OpenLinkPlugin>("OpenLink");

export interface OpenLinkDeps {
  openLink: OpenLinkPlugin | null;
  appLauncher: Pick<typeof AppLauncher, "openUrl">;
  browser: Pick<typeof Browser, "open">;
}

function defaults(): OpenLinkDeps {
  return {
    openLink: Capacitor.isPluginAvailable("OpenLink") ? OpenLink : null,
    appLauncher: AppLauncher,
    browser: Browser,
  };
}

/** Resolves how it was opened: in the site's app or the phone's browser, or (last resort) the sheet. */
export async function openVideoLink(
  url: string,
  deps: OpenLinkDeps = defaults(),
): Promise<Opened> {
  if (deps.openLink) {
    try {
      const { opened } = await deps.openLink.open({ url });
      if (opened !== "none") return opened;
    } catch {
      // Fall through to App Launcher.
    }
  }
  try {
    if ((await deps.appLauncher.openUrl({ url })).completed) return "app";
  } catch {
    // Fall back to the browser sheet.
  }
  await deps.browser.open({ url, presentationStyle: "popover" });
  return "sheet";
}
