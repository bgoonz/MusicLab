import { DEFAULT_EFFORT, DEFAULT_MODEL } from "@practice-lab/generator";
import { EFFORTS, ModelIdSchema, aboutTheMusician, type Effort, type FreeOffer, type FreeStatus, type ModelInfo, type ServerStatus } from "@practice-lab/protocol";
import { Suspense, createContext, lazy, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { afterStartup } from "../services/after-startup";
import { FREE_API, browserGenerator, fetchFreeOffer, fetchFreeStatus, fetchModels, fetchServerStatus, freeGenerator, serverGenerator, type ToolGenerator } from "../services/generation";
import { modelName } from "./free-ai";

// The key dialog and the sign-in card load when they're opened.
const KeySettings = lazy(() => import("./KeySettings").then((m) => ({ default: m.KeySettings })));
const SignInCard = lazy(() => import("./SignInCard").then((m) => ({ default: m.SignInCard })));
import { useServices } from "./services";
import { useUserSettings } from "./settings";

export type KeySource = "browser" | "server" | "none";
/** How tools get built right now: a key, the free builds on the app's key, or not at all. */
export type ToolSource = KeySource | "free";

interface AiContextValue {
  /** True once the saved key and server status have been checked. */
  ready: boolean;
  keySource: KeySource;
  model: string;
  effort: Effort;
  /** The model list; empty until a model picker asks for it (useModels). */
  models: ModelInfo[];
  /** Fetch the model list, once (the pickers call this through useModels). */
  needModels: () => void;
  setModel: (model: string) => void;
  setEffort: (effort: Effort) => void;
  openKeySettings: () => void;
  /**
   * Something needs AI and nothing can run it. Signed out, with free builds on offer, this opens the
   * short "Build your first tool" sign-in card; otherwise the key dialog.
   */
  askForAi: () => void;
  /**
   * For people building on their credits: a Standard / Best choice in place of model names (null
   * when it doesn't apply: free builds use fixed models, and your own key shows the full model list).
   */
  quality: { value: "standard" | "best" | null; onChange: (quality: "standard" | "best") => void } | null;
  /** The generator to use right now, or null when there's no key anywhere. */
  generator: () => ToolGenerator | null;
  /** How tool builds run: like keySource, plus "free" when a signed-in user has free builds left. */
  toolSource: ToolSource;
  /** The generator for building tools, which can use free builds; null when nothing can build. */
  toolGenerator: () => ToolGenerator | null;
  /** This user's free builds and requests (null when signed out or not offered). */
  free: FreeStatus | null;
  /**
   * What every account gets (null when free AI isn't offered, or until something that shows it asks
   * for it with useFreeOffer), for people not signed in yet.
   */
  freeOffer: FreeOffer | null;
  /** Fetch what every account gets, once (useFreeOffer calls this). */
  needFreeOffer: () => void;
  /** How lesson notes and the planner run: like keySource, plus "free" while free requests are left. */
  assistSource: ToolSource;
  /** The generator for lesson notes and the planner, which can use free requests; null when nothing can. */
  assistGenerator: () => ToolGenerator | null;
  /** Why free requests can't be used for lesson notes and the planner, when that's why nothing can. */
  assistMessage: string | null;
  /** Why free builds can't be used right now, when that's the reason nothing can build. */
  freeMessage: string | null;
  /** Check the free builds again (after one is used). */
  refreshFree: () => void;
  /** What the musician told us about themselves in settings, for AI requests. */
  about: string | undefined;
  /** Key management for the settings page. */
  key: { saved: string | null; server: ServerStatus | null; save: (key: string) => Promise<void>; remove: () => Promise<void> };
}

const KEY_NAME = "openrouter";
/** The models behind Quality for credits users: the free builds' second model, and the best one. */
export const QUALITY_MODELS = { standard: "openai/gpt-6.2-sol", best: "anthropic/claude-opus-5.5" } as const;
const AiContext = createContext<AiContextValue | null>(null);


/** AI settings shared by every page: the key (yours or the server's), model and effort. */
export function AiProvider({ children }: { children: ReactNode }) {
  const { secrets, auth, user } = useServices();
  const { settings, loaded, update } = useUserSettings();
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [server, setServer] = useState<ServerStatus | null>(null);
  const [ready, setReady] = useState(false);
  const [models, setModels] = useState<ModelInfo[]>([]);
  // The model box can hold a half-typed id; only valid ids are saved to settings.
  const [modelDraft, setModelDraft] = useState<string | null>(null);
  const [keyOpen, setKeyOpen] = useState<false | "key" | "sign-in">(false);
  const [free, setFree] = useState<FreeStatus | null>(null);
  // Until a signed-in user's free builds are known, the app doesn't decide they need a key.
  const [freeLoaded, setFreeLoaded] = useState(user.isGuest || !FREE_API);
  const [freeChecks, setFreeChecks] = useState(0);
  const [freeOffer, setFreeOffer] = useState<FreeOffer | null>(null);
  // Fetched when something that shows the offer appears, not on every visit.
  const offerAsked = useRef(false);
  const needFreeOffer = useCallback(() => {
    if (offerAsked.current) return;
    offerAsked.current = true;
    void fetchFreeOffer().then((offer) => {
      if (!offer) offerAsked.current = false;
      setFreeOffer(offer);
    });
  }, []);
  // The model list (about 80 KiB from OpenRouter) is fetched when a model picker first needs it.
  const modelsAsked = useRef(false);
  const needModels = useCallback(() => {
    if (modelsAsked.current) return;
    modelsAsked.current = true;
    fetchModels().then(setModels).catch(() => {
      modelsAsked.current = false;
      setModels([]);
    });
  }, []);
  const refreshFree = useCallback(() => setFreeChecks((n) => n + 1), []);

  // Free builds belong to the signed-in account; ask again whenever that changes.
  useEffect(() => {
    let live = true;
    if (user.isGuest || !FREE_API) {
      setFree(null);
      setFreeLoaded(true);
      return;
    }
    void auth.idToken().then((token) => (token ? fetchFreeStatus(token) : null)).then((status) => {
      if (!live) return;
      setFree(status);
      setFreeLoaded(true);
    });
    return () => { live = false; };
  }, [auth, user.id, user.isGuest, freeChecks]);

  useEffect(() => {
    void Promise.all([
      secrets.get(KEY_NAME).then(setApiKey),
      fetchServerStatus().then(setServer),
    ]).finally(() => setReady(true));
  }, [secrets]);
  useEffect(() => {
    if (keyOpen) needFreeOffer();
  }, [keyOpen, needFreeOffer]);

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
  // Tool builds carry on with the DeepSeek requests once the builds are used up (the service decides).
  // Once the free allowance is used up, the same service runs requests on the account's credits.
  const paidReady = Boolean(free?.credits?.ready && !free.paused);
  const freeUsable = Boolean(FREE_API && user.isGuest && auth.canSignIn) || Boolean(free && free.budgetOpen && !free.paused && (free.remaining > 0 || free.assists.remaining > 0)) || paidReady;
  const buyOrKey = free?.credits ? "Buy credits in Settings › Plan & billing, or add your own OpenRouter key" : "Add your own OpenRouter key";
  const toolSource: ToolSource = keySource !== "none" ? keySource : freeUsable ? "free" : "none";
  const budgetBack = free ? new Date(free.resetsAt).toLocaleDateString(undefined, { month: "long", day: "numeric", timeZone: "UTC" }) : "";
  const builds = freeOffer ? freeOffer.tiers.reduce((total, tier) => total + tier.builds, 0) : 0;
  /** Why a kind of free AI can't be used, when that's why nothing can run it (null otherwise). */
  const whyNot = (usable: boolean, usedUp: string, signedOut: string) =>
    keySource !== "none" || !FREE_API || usable ? null
      : user.isGuest ? (auth.canSignIn && freeOffer ? signedOut : null)
      : !free ? null
      : free.paused ? "Free AI is paused for your account because several of your free requests ended without a result. Add your own OpenRouter key to keep going, or send feedback if something's wrong."
      : !free.budgetOpen ? `Other new users have used up this month's free AI budget. It comes back on ${budgetBack}; until then you can add your own OpenRouter key.`
      : usedUp;
  const freeMessage = whyNot(freeUsable,
    `You've used all your free AI: your ${free?.limit ?? builds} tool builds and their fixes, and your ${free?.assists.limit ?? 0} requests on ${free ? modelName(free.assists.model) : "the backup model"}. ${buyOrKey} to keep building.`,
    `Sign in to get ${builds} free AI tool builds, or add your own OpenRouter key.`);
  const assistUsable = Boolean(free && free.assists.remaining > 0 && free.budgetOpen && !free.paused) || paidReady;
  const assistSource: ToolSource = keySource !== "none" ? keySource : assistUsable ? "free" : "none";
  const assistMessage = whyNot(assistUsable,
    `You've used your ${free?.assists.limit ?? 0} free AI requests for lesson notes and the planner. ${buyOrKey} to keep using them.`,
    `Sign in to get ${freeOffer?.assists.builds ?? 0} free AI requests for lesson notes and the planner, or add your own OpenRouter key.`);

  const quality: AiContextValue["quality"] = keySource === "none" && paidReady && free && free.remaining === 0
    ? {
      value: model === QUALITY_MODELS.best ? "best" : model === QUALITY_MODELS.standard ? "standard" : null,
      onChange: (next) => setModel(QUALITY_MODELS[next]),
    }
    : null;

  const value = useMemo<AiContextValue>(() => ({
    quality,
    ready: ready && loaded && freeLoaded,
    keySource,
    model,
    effort,
    models,
    needModels,
    setModel,
    setEffort: (next) => { if (EFFORTS.includes(next)) update({ effort: next }); },
    openKeySettings: () => setKeyOpen("key"),
    askForAi: () => setKeyOpen(keySource === "none" && user.isGuest && auth.canSignIn && FREE_API ? "sign-in" : "key"),
    generator: () => (apiKey ? browserGenerator(apiKey) : server?.configured ? serverGenerator() : null),
    toolSource,
    toolGenerator: () => (apiKey ? browserGenerator(apiKey) : server?.configured ? serverGenerator() : freeUsable ? freeGenerator(() => auth.idToken()) : null),
    free,
    freeOffer,
    needFreeOffer,
    freeMessage,
    refreshFree,
    assistSource,
    assistGenerator: () => (apiKey ? browserGenerator(apiKey) : server?.configured ? serverGenerator() : assistUsable ? freeGenerator(() => auth.idToken()) : null),
    assistMessage,
    about: aboutTheMusician(settings),
    key: { saved: apiKey, server, save: saveKey, remove: removeKey },
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [user.isGuest, auth, ready, loaded, freeLoaded, keySource, toolSource, assistSource, free, freeOffer, freeMessage, assistMessage, model, effort, models, apiKey, server, settings]);

  return (
    <AiContext.Provider value={value}>
      {children}
      <Suspense fallback={null}>
        {keyOpen === "sign-in" && (
          <SignInCard
            builds={builds}
            onClose={() => setKeyOpen(false)}
            onUseKey={() => setKeyOpen("key")}
          />
        )}
        {keyOpen === "key" && (
          <KeySettings
            savedKey={apiKey}
            server={server}
            freeMessage={freeMessage ?? assistMessage}
            free={free}
            freeOffer={freeOffer}
            onClose={() => setKeyOpen(false)}
            onSave={saveKey}
            onRemove={removeKey}
          />
        )}
      </Suspense>
    </AiContext.Provider>
  );
}

export function useAi(): AiContextValue {
  const value = useContext(AiContext);
  if (!value) throw new Error("useAi must be used inside <AiProvider>.");
  return value;
}

/** The model list, for a model picker: asking for it here fetches it the first time. */
export function useModels(): ModelInfo[] {
  const { models, needModels } = useAi();
  useEffect(needModels, [needModels]);
  return models;
}

/**
 * What every account gets with free AI, for something that shows it: asking for it here fetches it the
 * first time. "idle" waits until the page is on screen (for a line that's part of the home page);
 * "never" is for when the caller won't show it (AI turned off).
 */
export function useFreeOffer(when: "now" | "idle" | "never" = "now"): FreeOffer | null {
  const { freeOffer, needFreeOffer } = useAi();
  useEffect(() => {
    if (when === "now") needFreeOffer();
    else if (when === "idle") return afterStartup(needFreeOffer);
  }, [when, needFreeOffer]);
  return freeOffer;
}
