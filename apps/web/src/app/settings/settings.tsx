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
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { legacySettings } from "../../services/account/user-settings";
import { useServices } from "../services";
import { IS_NATIVE } from "../../platform";
import { WEB_ONLY_BETA } from "../features";
import { LanguageProvider } from "./language";
import { SettingsSync } from "./settings-sync";
import { setInstrumentSounds } from "../../services/sound/instrument-sounds";

/** This device's settings from before the settings page, or the defaults (never throws in private mode). */
function startingSettings(): UserSettings {
  try {
    return parseUserSettings(legacySettings());
  } catch {
    return DEFAULT_USER_SETTINGS;
  }
}

interface SettingsContextValue {
  settings: UserSettings;
  /** True once the stored settings have been read. */
  loaded: boolean;
  /** The changed fields; a function gets the settings as they are by then (an Undo pressed later). */
  update: (
    change:
      | Partial<UserSettings>
      | ((now: UserSettings) => Partial<UserSettings>),
  ) => void;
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
 * an account has none, it starts from this device's settings. A failed read never leads to a write
 * (SettingsSync, D-2).
 */
export function SettingsProvider({ children }: { children: ReactNode }) {
  const { settings: repository, device, user } = useServices();
  const [settings, setSettings] = useState<UserSettings>(startingSettings);
  const [loaded, setLoaded] = useState(false);
  const pending = useRef<number | null>(null);
  const latest = useRef(settings);
  // One per account (repository): a change made just before a switch is saved where it was made.
  const sync = useMemo(
    () =>
      new SettingsSync({
        repository,
        fallback: async () =>
          (user.isGuest ? null : await device.settings.load()) ?? null,
        defaults: startingSettings,
        initial: latest.current,
        onChange: (next) => {
          latest.current = next;
          setSettings(next);
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the guest flag changes with the repository
    [repository, device],
  );

  const flush = useCallback(() => {
    if (pending.current) window.clearTimeout(pending.current);
    pending.current = null;
    void sync.save();
  }, [sync]);

  const update = useCallback(
    (asked: Parameters<SettingsContextValue["update"]>[0]) => {
      const change = typeof asked === "function" ? asked(sync.settings) : asked;
      sync.update(change);
      // Typing in a text field shouldn't write on every key; every other choice saves right away.
      const typing = Object.keys(change).every((key) => TEXT_FIELDS.has(key));
      if (!typing) return flush();
      if (pending.current) window.clearTimeout(pending.current);
      pending.current = window.setTimeout(flush, 400);
    },
    [sync, flush],
  );

  // Read this account's settings. Don't lose a half-typed change when the page is closed, the app
  // navigates away or the account changes (the old account's sync saves it, then stops).
  useEffect(() => {
    sync.open();
    setLoaded(false);
    let live = true;
    void sync.load().finally(() => live && setLoaded(true));
    const onHide = () => {
      if (pending.current) flush();
      sync.hurry();
    };
    // Back online after a failed read: read again, so the changes made meanwhile reach the account.
    const online = () => void (sync.writable ? null : sync.load());
    window.addEventListener("pagehide", onHide);
    window.addEventListener("online", online);
    return () => {
      live = false;
      window.removeEventListener("pagehide", onHide);
      window.removeEventListener("online", online);
      onHide();
      sync.dispose();
    };
  }, [flush, sync]);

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
    void import("../../native/ios-settings")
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

  // Settings › Instrument sounds reaches every tool on the page (sandbox/controller.ts).
  useEffect(() => {
    setInstrumentSounds(settings.instrumentSounds);
  }, [settings.instrumentSounds]);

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
 * iOS or Android app, which leaves AI out altogether (Bryan, 6 December 2026; docs/plans/phone-apps/capacitor-app.md).
 */
export function useAiOff(): boolean {
  const off = useUserSettings().settings.aiOff;
  return IS_NATIVE || off;
}
