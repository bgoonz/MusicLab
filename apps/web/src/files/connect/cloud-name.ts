import { t } from "../../i18n";

/** The musician's own storage that My files can sync with, by the Worker's names (apps/worker/src/files/cloud.ts). */
export const SERVICES = ["google-drive", "dropbox"] as const;
export type ServiceId = (typeof SERVICES)[number];

export const isService = (value: unknown): value is ServiceId =>
  SERVICES.includes(value as ServiceId);

/**
 * What an account can connect on the website, for a visitor, whom the Worker can't tell: only what is on for everyone
 * (the ..._EVERYONE settings in apps/worker/wrangler.toml; cloud-name.test.ts compares them).
 */
export const FOR_EVERY_ACCOUNT: readonly ServiceId[] = [
  "google-drive",
  "dropbox",
];

/** Its name on the page. */
export function cloudName(service: ServiceId): string {
  return service === "dropbox" ? "Dropbox" : t("Google Drive");
}
