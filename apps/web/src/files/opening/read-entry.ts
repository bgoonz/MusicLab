import { t } from "../../i18n";
import { cloudName } from "../connect/cloud-name";
import { filesState } from "../storage/location";
import type { FileEntry, FileStore } from "../store";
import { CloudError } from "../sync/clouds/cloud-service";

/** A file in My files as a File the opener reads like one from the browser's chooser. */
export async function readEntry(
  store: FileStore,
  entry: FileEntry,
): Promise<File> {
  const blob = await store.read(entry);
  return new File([blob], entry.name, {
    type: blob.type,
    lastModified: entry.modified,
  });
}

/** Why a file that is only in the musician's cloud couldn't be opened, in words; null when it was something else. */
export function cloudProblem(error: unknown, name: string): string | null {
  if (!(error instanceof CloudError)) return null;
  switch (error.reason) {
    case "offline":
      return t("You're offline. Connect to the internet, then try again.");
    case "signed-out": {
      const { sync, connect } = filesState();
      const service = sync?.service ?? connect?.[0]?.service;
      return t(
        "{cloud} isn't connected any more. Connect it again in My files.",
        { cloud: service ? cloudName(service) : t("Cloud storage") },
      );
    }
    case "missing":
      return t("“{name}” couldn't be opened. It may have been moved.", {
        name,
      });
    default:
      return t("That didn't work. Try again.");
  }
}
