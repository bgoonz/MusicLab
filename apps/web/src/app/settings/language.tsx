import { Fragment, useEffect, type ReactNode } from "react";
import {
  rememberChoice,
  resolveChoice,
  setLanguage,
  useLanguage,
} from "../../i18n";
import { useUserSettings } from "./settings";

/**
 * The app in the musician's language (docs/plans/i18n.md). main.tsx starts in this device's saved choice
 * or the browser's language; once the settings load, Settings › Language decides, and the choice is
 * remembered on the device for the next visit. What is inside InLanguage is drawn again for a new one.
 */
export function LanguageProvider({ children }: { children: ReactNode }) {
  const { settings, loaded } = useUserSettings();
  const choice = settings.language;
  useEffect(() => {
    if (!loaded) return;
    rememberChoice(choice);
    const wanted = resolveChoice(choice);
    void setLanguage(wanted);
  }, [choice, loaded]);
  return children;
}

/**
 * Every page reads its words as it draws, so a new language starts what is in here again. Not round a live
 * lesson: starting that again hangs up (App.tsx).
 */
export function InLanguage({ children }: { children: ReactNode }) {
  return <Fragment key={useLanguage()}>{children}</Fragment>;
}
