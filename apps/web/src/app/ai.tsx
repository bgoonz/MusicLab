import { DEFAULT_EFFORT, DEFAULT_MODEL } from "@practice-lab/generator";
import { EFFORTS, ModelIdSchema, aboutTheMusician, type Effort, type ModelInfo, type ServerStatus } from "@practice-lab/protocol";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { browserGenerator, fetchModels, fetchServerStatus, serverGenerator, type ToolGenerator } from "../services/generation";
import { KeySettings } from "./KeySettings";
import { useServices } from "./services";
import { useUserSettings } from "./settings";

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
  /** What the musician told us about themselves in settings, for AI requests. */
  about: string | undefined;
  /** Key management for the settings page. */
  key: { saved: string | null; server: ServerStatus | null; save: (key: string) => Promise<void>; remove: () => Promise<void> };
}

const KEY_NAME = "openrouter";
const AiContext = createContext<AiContextValue | null>(null);


/** AI settings shared by every page: the key (yours or the server's), model and effort. */
export function AiProvider({ children }: { children: ReactNode }) {
  const { secrets } = useServices();
  const { settings, loaded, update } = useUserSettings();
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [server, setServer] = useState<ServerStatus | null>(null);
  const [ready, setReady] = useState(false);
  const [models, setModels] = useState<ModelInfo[]>([]);
  // The model box can hold a half-typed id; only valid ids are saved to settings.
  const [modelDraft, setModelDraft] = useState<string | null>(null);
  const [keyOpen, setKeyOpen] = useState(false);

  useEffect(() => {
    void Promise.all([
      secrets.get(KEY_NAME).then(setApiKey),
      fetchServerStatus().then(setServer),
    ]).finally(() => setReady(true));
    fetchModels().then(setModels).catch(() => setModels([]));
  }, [secrets]);

  useEffect(() => setModelDraft(null), [settings.preferredModel]);

  // Everyone starts on Claude Opus 5.5 at medium effort; a saved choice is kept. The server's
  // OPENROUTER_MODEL / OPENROUTER_EFFORT only apply to API requests that name no model or effort.
  const model = modelDraft ?? settings.preferredModel ?? DEFAULT_MODEL;
  const effort: Effort = settings.effort ?? DEFAULT_EFFORT;
  const setModel = (next: string) => {
    setModelDraft(next);
    if (ModelIdSchema.safeParse(next).success) update({ preferredModel: next });
  };
  const saveKey = async (key: string) => {
    await secrets.set(KEY_NAME, key);
    setApiKey(key);
  };
  const removeKey = async () => {
    await secrets.remove(KEY_NAME);
    setApiKey(null);
  };

  const keySource: KeySource = apiKey ? "browser" : server?.configured ? "server" : "none";

  const value = useMemo<AiContextValue>(() => ({
    ready: ready && loaded,
    keySource,
    model,
    effort,
    models,
    setModel,
    setEffort: (next) => { if (EFFORTS.includes(next)) update({ effort: next }); },
    openKeySettings: () => setKeyOpen(true),
    generator: () => (apiKey ? browserGenerator(apiKey) : server?.configured ? serverGenerator() : null),
    about: aboutTheMusician(settings),
    key: { saved: apiKey, server, save: saveKey, remove: removeKey },
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [ready, loaded, keySource, model, effort, models, apiKey, server, settings]);

  return (
    <AiContext.Provider value={value}>
      {children}
      {keyOpen && (
        <KeySettings
          savedKey={apiKey}
          server={server}
          onClose={() => setKeyOpen(false)}
          onSave={saveKey}
          onRemove={removeKey}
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
