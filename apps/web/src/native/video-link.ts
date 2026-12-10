/**
 * Open a YouTube, TikTok or Instagram link from the phone apps. The system gets the https address, so
 * a universal link (iOS) or app link (Android) opens that site's app when it's installed, and the
 * phone's browser when it isn't. The in-app browser sheet would stay on the web page; it's only the
 * fallback for when the system can't open the link.
 *
 * Call it only for a press, with an address the app rebuilt (openableLink) or checked (isVideoSite).
 */
import { AppLauncher } from "@capacitor/app-launcher";
import { Browser } from "@capacitor/browser";

export async function openVideoLink(url: string): Promise<void> {
  try {
    if ((await AppLauncher.openUrl({ url })).completed) return;
  } catch {
    // Fall back to the browser sheet.
  }
  await Browser.open({ url, presentationStyle: "popover" });
}
