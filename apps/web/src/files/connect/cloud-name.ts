import { t } from "../../i18n";

/** The musician's own storage that My files can sync with, by the Worker's names (apps/worker/src/files/cloud.ts). */
export const SERVICES = ["google-drive", "dropbox"] as const;
export type ServiceId = (typeof SERVICES)[number];

export const isService = (value: unknown): value is ServiceId =>
  SERVICES.includes(value as ServiceId);

/** Its name on the page. */
export function cloudName(service: ServiceId): string {
  return service === "dropbox" ? "Dropbox" : t("Google Drive");
}
