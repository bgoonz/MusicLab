import { DEFAULT_MODEL } from "@practice-lab/generator";
import { EFFORTS, type Effort, type ModelInfo, type ServerStatus } from "@practice-lab/protocol";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { browserGenerator, fetchModels, fetchServerStatus, serverGenerator, type ToolGenerator } from "../services/generation";
import { KeySettings } from "./KeySettings";
import { useServices } from "./services";

export type KeySource = "browser" | "server" | "none";

interface AiContextValue {
  /** True once the saved key and server status have been checked. */
  ready: boolean;
  keySource: KeySource;
  model: string;
  effort: Effort;
  models: ModelInfo[];
  setModel: (model: string) => void;
  setEffort: (effort: Effort) => void;
  openKeySettings: () => void;
  /** The generator to use right now, or null when there's no key anywhere. */
  generator: () => ToolGenerator | null;
}

const SETTINGS = "practice-lab:ai-settings";
const KEY_NAME = "openrouter";
const AiContext = createContext<AiContextValue | null>(null);

function savedSettings(): { model?: string; effort?: Effort } {
  try {
    return JSON.parse(localStorage.getItem(SETTINGS) ?? "{}") as { model?: string; effort?: Effort };
  } catch {
    return {};
  }
}

/** AI settings shared by every page: the key (yours or the server's), model and effort. */
export function AiProvider({ children }: { children: ReactNode }) {
  const { secrets } = useServices();
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [server, setServer] = useState<ServerStatus | null>(null);
  const [ready, setReady] = useState(false);
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [model, setModel] = useState(() => savedSettings().model ?? DEFAULT_MODEL);
  // New tools start at medium effort (ideation/custom-tool-ideas.md); a saved choice is kept.
  const [effort, setEffort] = useState<Effort>(() => savedSettings().effort ?? "medium");
  const [keyOpen, setKeyOpen] = useState(false);

  useEffect(() => {
    void Promise.all([
      secrets.get(KEY_NAME).then(setApiKey),
      fetchServerStatus().then((status) => {
        setServer(status);
        if (status && !savedSettings().model) setModel(status.defaultModel);
        if (status && !savedSettings().effort) setEffort(status.defaultEffort);
      }),
    ]).finally(() => setReady(true));
    fetchModels().then(setModels).catch(() => setModels([]));
  }, [secrets]);

  useEffect(() => {
    localStorage.setItem(SETTINGS, JSON.stringify({ model, effort }));
  }, [model, effort]);

  const keySource: KeySource = apiKey ? "browser" : server?.configured ? "server" : "none";

  const value = useMemo<AiContextValue>(() => ({
    ready,
    keySource,
    model,
    effort,
    models,
    setModel,
    setEffort: (next) => EFFORTS.includes(next) && setEffort(next),
    openKeySettings: () => setKeyOpen(true),
    generator: () => (apiKey ? browserGenerator(apiKey) : server?.configured ? serverGenerator() : null),
  }), [ready, keySource, model, effort, models, apiKey, server]);

  return (
    <AiContext.Provider value={value}>
      {children}
      {keyOpen && (
        <KeySettings
          savedKey={apiKey}
          server={server}
          onClose={() => setKeyOpen(false)}
          onSave={async (key) => {
            await secrets.set(KEY_NAME, key);
            setApiKey(key);
          }}
          onRemove={async () => {
            await secrets.remove(KEY_NAME);
            setApiKey(null);
          }}
        />
      )}
    </AiContext.Provider>
  );
}

export function useAi(): AiContextValue {
  const value = useContext(AiContext);
  if (!value) throw new Error("useAi must be used inside <AiProvider>.");
  return value;
}
