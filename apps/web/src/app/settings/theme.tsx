import type { Theme, ThemeMode } from "@practice-lab/protocol";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { rememberTheme } from "../../services/account/user-settings";
import { useUserSettings } from "./settings";

interface ThemeContextValue {
  /** What the app shows right now. */
  theme: Theme;
  /** What the musician chose: light, dark, or follow the system. */
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
  /** Light → dark → system → light, for the header shortcut. */
  cycle: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);
const systemTheme = (): Theme =>
  window.matchMedia?.("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";

/** Light/dark for the app and every tool it runs (tools get it through the sandbox). */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const { settings, update } = useUserSettings();
  const mode = settings.theme;
  const [system, setSystem] = useState<Theme>(systemTheme);

  // Follow the system setting as it changes (e.g. at sunset).
  useEffect(() => {
    const query = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!query) return;
    const onChange = () => setSystem(systemTheme());
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  const theme: Theme = mode === "system" ? system : mode;
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    // index.html paints this before the app loads next time.
    rememberTheme(theme, mode);
  }, [theme, mode]);

  const setMode = (next: ThemeMode) => update({ theme: next });
  const cycle = () =>
    setMode(mode === "light" ? "dark" : mode === "dark" ? "system" : "light");
  return (
    <ThemeContext.Provider value={{ theme, mode, setMode, cycle }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error("useTheme must be used inside <ThemeProvider>.");
  return value;
}
