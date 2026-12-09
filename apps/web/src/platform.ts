/**
 * Which build this is: the website, or the iOS and Android apps (docs/plans/capacitor-app.md).
 *
 * `IS_NATIVE` is fixed when the bundle is built (`node scripts/build-prod.mjs native` sets
 * `VITE_TARGET=native`), so Vite drops whichever branch can't run: the app's bundle never contains
 * the AI builder, and the website's never contains native-only code.
 */
export const IS_NATIVE: boolean = import.meta.env.VITE_TARGET === "native";

/**
 * The app's build, for Settings → About: the commit it was built from and when (scripts/build-prod.mjs
 * native). Empty on the website and in development.
 */
export const APP_BUILD: string = String(import.meta.env.VITE_APP_BUILD ?? "");
export const APP_BUILT_AT: string = String(
  import.meta.env.VITE_APP_BUILT_AT ?? "",
);

/** The live site's address without a trailing slash, from deploy.json (empty in local development). */
const SITE_URL: string = String(import.meta.env.VITE_SITE_URL ?? "").replace(
  /\/+$/,
  "",
);

/**
 * An absolute link to a page of the website, for people to share or copy. On the website it's this
 * page's own origin, as before. In the app the page's origin is `capacitor://localhost` or
 * `https://localhost`, which opens nowhere else, so links use the live site's address instead (and
 * universal links bring them back into the app).
 */
export function siteUrl(
  path: string,
  native = IS_NATIVE,
  origin = globalThis.location?.origin ?? "",
): string {
  const base = native && SITE_URL ? SITE_URL : origin;
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}
