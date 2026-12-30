import { useState } from "react";
import { useUserSettings } from "../../app/settings/settings";
import { t } from "../../i18n";
import { Button, Notice } from "../../ui";
import { canPickFolder } from "../flags";
import type { FilesState } from "./location";
import { folderToOffer, folderToPick } from "./remembered";
import { usePick } from "./usePick";

/** The folder this account saved to before, when this browser has none now. Null until the account is read. */
export function useOfferedFolder(state: FilesState) {
  const { settings, loaded } = useUserSettings();
  return loaded ? folderToOffer(state, settings.filesFolder) : null;
}

/** Google Drive with a folder on this computer: the one used before by name, else any. Only where a page can keep one. */
export function useFolderButton(state: FilesState, size: "sm" | "lg") {
  const offer = useOfferedFolder(state);
  const { pick, problem } = usePick();
  const [able] = useState(() => canPickFolder());
  if (!able) return { button: null, problem: null };
  return {
    button: (
      <Button
        variant="ghost"
        size={size}
        data-testid="choose-folder"
        onClick={pick}
      >
        {offer
          ? t("Choose {folder} again", { folder: folderToPick(offer) })
          : t("Use a folder on this computer")}
      </Button>
    ),
    problem: problem && (
      <Notice tone="bad" role="alert">
        {problem}
      </Notice>
    ),
  };
}
