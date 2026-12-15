import { Fragment, useEffect, type ReactNode } from "react";
import {
  currentLanguage,
  rememberChoice,
  resolveChoice,
  setLanguage,
  useLanguage,
} from "../i18n";
import { useUserSettings } from "./settings";

/**
 * The app in the musician's language (docs/plans/i18n.md). main.tsx starts in this device's saved choice
 * or the browser's language; once the settings load, Settings › Language decides, and the choice is
 * remembered on the device for the next visit. A new language draws everything again.
 */
export function LanguageProvider({ children }: { children: ReactNode }) {
  const { settings, loaded } = useUserSettings();
  const language = useLanguage();
  const choice = settings.language;
  useEffect(() => {
    if (!loaded) return;
    rememberChoice(choice);
    const wanted = resolveChoice(choice);
    if (wanted !== currentLanguage()) void setLanguage(wanted);
  }, [choice, loaded]);
  // Every page reads its words as it draws, so a new language starts the tree again.
  return <Fragment key={language}>{children}</Fragment>;
}
