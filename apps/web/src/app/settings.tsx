import {
  DEFAULT_USER_SETTINGS,
  parseUserSettings,
  type BetaFeature,
  type UserSettings,
} from "@practice-lab/protocol";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { legacySettings } from "../services/user-settings";
import { useServices } from "./services";
import { IS_NATIVE } from "../platform";
import { WEB_ONLY_BETA } from "./features";
import { LanguageProvider } from "./language";

interface SettingsContextValue {
  settings: UserSettings;
  /** True once the stored settings have been read. */
  loaded: boolean;
  update: (change: Partial<UserSettings>) => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);
const TEXT_FIELDS = new Set<string>([
  "instrument",
  "generationInstructions",
  "defaultTempo",
  "preferredModel",
  "plannerModel",
]);

/**
 * The musician's preferences for every page. Signed in, they live in the account; the first time
 * an account has none, it starts from this device's settings.
 */
export function SettingsProvider({ children }: { children: ReactNode }) {
  const { settings: repository, device, user } = useServices();
  const [settings, setSettings] = useState<UserSettings>(() =>
    parseUserSettings(legacySettings()),
  );
  const [loaded, setLoaded] = useState(false);
  const pending = useRef<number | null>(null);
  const latest = useRef(settings);

  useEffect(() => {
    let live = true;
    setLoaded(false);
    void (async () => {
      let stored = await repository.load().catch(() => null);
      if (!stored && !user.isGuest) stored = await device.settings.load();
      const next = stored ?? parseUserSettings(legacySettings());
      if (!live) return;
      latest.current = next;
      setSettings(next);
      setLoaded(true);
    })();
    return () => {
      live = false;
    };
  }, [repository, device, user.isGuest]);

  const flush = useCallback(() => {
    if (pending.current) window.clearTimeout(pending.current);
    pending.current = null;
    void repository.save(latest.current).catch(() => {});
  }, [repository]);

  const update = useCallback(
    (change: Partial<UserSettings>) => {
      const next = parseUserSettings({ ...latest.current, ...change });
      latest.current = next;
      setSettings(next);
      // Typing in a text field shouldn't write on every key; every other choice saves right away.
      const typing = Object.keys(change).every((key) => TEXT_FIELDS.has(key));
      if (!typing) return flush();
      if (pending.current) window.clearTimeout(pending.current);
      pending.current = window.setTimeout(flush, 400);
    },
    [flush],
  );

  // Don't lose a half-typed change when the page is closed or the app navigates away.
  useEffect(() => {
    const onHide = () => {
      if (pending.current) flush();
    };
    window.addEventListener("pagehide", onHide);
    return () => {
      window.removeEventListener("pagehide", onHide);
      onHide();
    };
  }, [flush]);

  // The iPhone app: Settings › Practice Lab in the Settings app follows these settings and the other way
  // round (native/ios-settings.ts). The website never loads it.
  const nativeSync = useRef<{ sync(): Promise<void>; stop(): void } | null>(
    null,
  );
  const loadedRef = useRef(loaded);
  loadedRef.current = loaded;
  useEffect(() => {
    if (!IS_NATIVE) return;
    let live = true;
    void import("../native/ios-settings")
      .then(({ startNativeSettingsSync }) => {
        if (!live) return;
        nativeSync.current = startNativeSettingsSync({
          current: () => (loadedRef.current ? latest.current : null),
          update,
        });
        void nativeSync.current.sync();
      })
      .catch(() => {});
    return () => {
      live = false;
      nativeSync.current?.stop();
      nativeSync.current = null;
    };
  }, [update]);
  useEffect(() => {
    if (loaded) void nativeSync.current?.sync();
  }, [settings, loaded]);

  // Settings › Language decides the words of everything below it (language.tsx).
  return (
    <SettingsContext.Provider value={{ settings, loaded, update }}>
      <LanguageProvider>{children}</LanguageProvider>
    </SettingsContext.Provider>
  );
}

export function useUserSettings(): SettingsContextValue {
  return (
    useContext(SettingsContext) ?? {
      settings: DEFAULT_USER_SETTINGS,
      loaded: true,
      update: () => {},
    }
  );
}

/**
 * Whether to point people at a beta page from other pages. On the website, always (beta pages are only
 * left out of the sidebar). In the iOS and Android apps, only once it's turned on under Settings → Beta
 * features, so the app shows nothing of a feature someone hasn't chosen (Bryan, 6 December 2026).
 */
export function useBetaShown(name: BetaFeature): boolean {
  const on = useUserSettings().settings.betaFeatures.includes(name);
  if (IS_NATIVE && (WEB_ONLY_BETA as readonly string[]).includes(name))
    return false;
  return !IS_NATIVE || on;
}

/**
 * True when AI features are hidden everywhere: the musician turned AI off in Settings, or this is the
 * iOS or Android app, which leaves AI out altogether (Bryan, 6 December 2026; docs/plans/capacitor-app.md).
 */
export function useAiOff(): boolean {
  const off = useUserSettings().settings.aiOff;
  return IS_NATIVE || off;
}
