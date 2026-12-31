/**
 * Who sees the website's "Get the app" banner (GetAppBanner.tsx): iPhone and iPad visitors in any
 * browser except Safari. Safari already shows Apple's own Smart App Banner (the `apple-itunes-app`
 * meta from prerender.ts), and only Safari does, so Chrome, Firefox, Edge and the in-app browsers of
 * other apps get ours instead. Computers see nothing. Plain logic, tested on its own (get-app.test.ts).
 */

/** Set when the banner is closed; it never comes back on this browser. */
export const GET_APP_DISMISSED_KEY = "practice-lab:get-app-dismissed";

/** An iPhone, iPod or iPad, including an iPad asking for desktop sites (a Mac user agent with touch). */
export function isIosDevice(userAgent: string, maxTouchPoints = 0): boolean {
  if (/\b(iPhone|iPod|iPad)\b/.test(userAgent)) return true;
  return /\bMacintosh\b/.test(userAgent) && maxTouchPoints > 1;
}

/**
 * Safari itself: "Version/… Mobile/… Safari/…" with no other browser's or app's token. Chrome (CriOS),
 * Firefox (FxiOS), Edge (EdgiOS), Opera, the Google app (GSA), DuckDuckGo and the like add their own,
 * and the in-app browsers of Facebook, Instagram and others leave out "Version/… Safari/".
 */
export function isSafari(userAgent: string): boolean {
  if (!/\bVersion\/[\d.]+.*\bSafari\/[\d.]+/.test(userAgent)) return false;
  return !/\b(CriOS|FxiOS|EdgiOS|OPiOS|OPT|GSA|DuckDuckGo|Ddg|YaBrowser|FBAN|FBAV|Instagram|Line|Snapchat|Twitter|LinkedInApp|Pinterest)\b/.test(
    userAgent,
  );
}

/**
 * Another app's own browser (a link opened inside Instagram, Facebook, TikTok…). Google refuses to sign anyone in
 * there, and most of them open no window at all.
 */
export function isInAppBrowser(userAgent: string): boolean {
  return /\b(FBAN|FBAV|FB_IAB|Instagram|Line\/|Snapchat|Twitter|LinkedInApp|Pinterest|musical_ly|BytedanceWebview|TikTok)/i.test(
    userAgent,
  );
}

/** Whether this browser gets the website's own "Get the app" banner. */
export function wantsGetAppBanner(
  userAgent: string,
  maxTouchPoints = 0,
): boolean {
  return isIosDevice(userAgent, maxTouchPoints) && !isSafari(userAgent);
}

/** "iPad" on an iPad (desktop-mode iPads too), "iPhone" otherwise: the banner names the device in hand. */
export function iosDeviceName(
  userAgent: string,
  maxTouchPoints = 0,
): "iPhone" | "iPad" {
  return /\biPad\b/.test(userAgent) ||
    (/\bMacintosh\b/.test(userAgent) && maxTouchPoints > 1)
    ? "iPad"
    : "iPhone";
}
