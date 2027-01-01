import { Fragment, useEffect, type ReactNode } from "react";
import {
  rememberChoice,
  resolveChoice,
  setLanguage,
  useLanguage,
} from "../../i18n";
import { toolBusy } from "../../services/tools/tool-busy";
import { useUserSettings } from "./settings";

/**
 * The app in the musician's language (docs/plans/product/i18n.md). main.tsx starts in this device's saved choice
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
    // A new language starts the page again (InLanguage). The account's can come late: never while someone
    // plays or records in a tool.
    if (!toolBusy()) return void setLanguage(wanted);
    const timer = setInterval(() => {
      if (toolBusy()) return;
      clearInterval(timer);
      void setLanguage(wanted);
    }, 1_000);
    return () => clearInterval(timer);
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
