import { useFeature } from "../app/features";
import { useUserSettings } from "../app/settings/settings";

/** Whether page help is offered at all: the feature is on and AI isn't switched off. */
export function useHelpOffered(): boolean {
  const { settings } = useUserSettings();
  return useFeature("help") && !settings.aiOff;
}
