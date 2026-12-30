import { DEFAULT_EFFORT } from "@practice-lab/generator";
import { effectivePayer, type Payer } from "./ai-payer";
import { useBuildPool } from "./build-pool";
import { AUTO_MODEL, isAuto } from "./ai-progress";
import {
  EFFORTS,
  ModelIdSchema,
  aboutTheMusician,
  type Effort,
  type FreeOffer,
  type FreeStatus,
  type ModelInfo,
  type PayWith,
  type ServerStatus,
  type BuildChoices,
} from "@practice-lab/protocol";
import {
  Suspense,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { afterStartup } from "../services/after-startup";
import { useWhenBackOnline } from "../ui/TryAgain";
import {
  FREE_API,
  browserGenerator,
  fetchFreeOffer,
  fetchFreeStatus,
  fetchModels,
  fetchServerStatus,
  freeGenerator,
  serverGenerator,
  type PoolStatus,
  type ToolGenerator,
} from "../services/generation";
import { lazyChunk } from "./chunk-recovery";
import { ChunkBoundary } from "./PageErrorBoundary";

// The key dialog and the sign-in card load when they're opened.
const KeySettings = lazyChunk(
  () => import("./KeySettings"),
  (m) => m.KeySettings,
);
const SignInCard = lazyChunk(
  () => import("./SignInCard"),
  (m) => m.SignInCard,
);
import { useServices } from "./services";
import { readBuildChoices, saveBuildChoices } from "../services/build-choices";
import { useUserSettings } from "./settings";
import { intlLocale, t } from "../i18n";
import { explainError } from "./load-state";

export type KeySource = "browser" | "server" | "none";
/** How an AI request is paid for: the musician's key, the one-time free allowance, or paid credits. */
export type AiPayer = Payer;
/** How a request runs right now, or "none" when the chosen way to pay can't. */
export type ToolSource = KeySource | "free" | "credits";

interface PayAvailability {
  key: boolean;
  free: boolean;
  credits: boolean;
}

interface AiContextValue {
  /** True once the saved key and server status have been checked. */
  ready: boolean;
  keySource: KeySource;
  /** The chosen model id, or "auto" (AUTO_MODEL) to let a short call pick one per request. */
  model: string;
  effort: Effort;
  /** The model list; empty until a model picker asks for it (useModels). */
  models: ModelInfo[];
  /** Fetch the model list, once (the pickers call this through useModels). */
  needModels: () => void;
  setModel: (model: string) => void;
  setEffort: (effort: Effort) => void;
  /** The gear's choices for building tools; {} is the usual way (build-choices.ts). */
  choices: BuildChoices;
  setChoices: (change: BuildChoices) => void;
  /** Who pays for the next request: the saved choice, or the default (see effectivePayer). */
  payer: AiPayer;
  setPayer: (payer: AiPayer) => void;
  /** Which ways of paying can run a tool build, and a lesson or planner request. */
  canPay: { build: PayAvailability; assist: PayAvailability };
  /** The Options panel asked to open (Build was pressed with nothing that can run). */
  optionsOpen: boolean;
  openOptions: () => void;
  closeOptions: () => void;
  openKeySettings: () => void;
  /**
   * Something needs AI and nothing can run it. Signed out, this opens the sign-in card.
   * Signed in, it opens Options so they can pick a key, free AI or credits.
   */
  askForAi: () => void;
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
  /** The monthly pool of free builds, for this person; null until needPool's answer is in. */
  pool: PoolStatus | null;
  /** Ask whether the pool would pay for a build (useBuildPoolStatus calls this). */
  needPool: () => void;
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
  key: {
    saved: string | null;
    server: ServerStatus | null;
    save: (key: string) => Promise<void>;
    remove: () => Promise<void>;
  };
}

const KEY_NAME = "openrouter";
const AiContext = createContext<AiContextValue | null>(null);

/** Send free or paid requests through the Worker, and tell it which purse to use. */
function paying(base: ToolGenerator, payWith: PayWith): ToolGenerator {
  return {
    kind: "free",
    generate: (request, onEvent, signal, options) =>
      base.generate({ ...request, payWith }, onEvent, signal, options),
    digestLesson: (request, onEvent, signal, options) =>
      base.digestLesson({ ...request, payWith }, onEvent, signal, options),
    plan: (request, onEvent, signal, options) =>
      base.plan({ ...request, payWith }, onEvent, signal, options),
    ...(base.runStatus ? { runStatus: base.runStatus } : {}),
    ...(base.cancelRun ? { cancelRun: base.cancelRun } : {}),
  };
}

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
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [free, setFree] = useState<FreeStatus | null>(null);
  // Until a signed-in user's free builds are known, the app doesn't decide they need a key.
  const [freeLoaded, setFreeLoaded] = useState(user.isGuest || !FREE_API);
  const [freeChecks, setFreeChecks] = useState(0);
  // The free-builds status couldn't be read: why, said in place of "used up", until it can (pass 3, E-8).
  const [freeFailed, setFreeFailed] = useState<unknown>(null);
  // undefined until it has been asked for and answered.
  const [offer, setFreeOffer] = useState<FreeOffer | null>();
  const freeOffer = offer ?? null;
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
    fetchModels()
      .then(setModels)
      .catch(() => {
        modelsAsked.current = false;
        setModels([]);
      });
  }, []);
  const refreshFree = useCallback(() => setFreeChecks((n) => n + 1), []);

  const { pool, needPool } = useBuildPool({
    auth,
    userId: user.id,
    offer,
    needOffer: needFreeOffer,
    checks: freeChecks,
  });

  // Free builds belong to the signed-in account; ask again whenever that changes.
  useEffect(() => {
    let live = true;
    if (user.isGuest || !FREE_API) {
      setFree(null);
      setFreeFailed(null);
      setFreeLoaded(true);
      return;
    }
    void auth
      .idToken()
      .then((token) => (token ? fetchFreeStatus(token) : null))
      .then(
        (status) => {
          if (!live) return;
          setFree(status);
          setFreeFailed(null);
          setFreeLoaded(true);
        },
        (error: unknown) => {
          if (!live) return;
          setFreeFailed(error ?? new Error("No answer"));
          setFreeLoaded(true);
        },
      );
    return () => {
      live = false;
    };
  }, [auth, user.id, user.isGuest, freeChecks]);
  // Ask again once the connection is back.
  useWhenBackOnline(Boolean(freeFailed), refreshFree);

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

  // Everyone starts on Auto (a short call picks the model for each request; Bryan, 9 December) at
  // medium effort; a saved choice is kept. Auto is stored as no saved model. The server's
  // OPENROUTER_MODEL / OPENROUTER_EFFORT only apply to API requests that name no model or effort.
  const model = modelDraft ?? settings.preferredModel ?? AUTO_MODEL;
  const effort: Effort = settings.effort ?? DEFAULT_EFFORT;
  const setModel = (next: string) => {
    setModelDraft(next);
    if (isAuto(next)) update({ preferredModel: null });
    else if (ModelIdSchema.safeParse(next).success)
      update({ preferredModel: next });
  };
  const [choices, setSavedChoices] = useState(() => readBuildChoices(user.id));
  useEffect(() => setSavedChoices(readBuildChoices(user.id)), [user.id]);
  const setChoices = (change: BuildChoices) =>
    setSavedChoices(saveBuildChoices(user.id, { ...choices, ...change }));
  const saveKey = async (key: string) => {
    await secrets.set(KEY_NAME, key);
    setApiKey(key);
  };
  const removeKey = async () => {
    await secrets.remove(KEY_NAME);
    setApiKey(null);
  };

  const keySource: KeySource = apiKey
    ? "browser"
    : server?.configured
      ? "server"
      : "none";
  // The free allowance is once per account. Credits are a separate choice, not an automatic fallback
  // once the musician has picked which purse to use.
  const allowanceOpen = Boolean(free && free.budgetOpen && !free.paused);
  const credits = Boolean(
    !user.isGuest && free?.credits?.ready && !free.paused,
  );
  const canPay = {
    build: {
      key: keySource !== "none",
      // Free builds, or free fixes for tools the free AI made. The lesson/planner requests don't cover building.
      // Accounts only (Bryan, 8 December), except while the monthly pool has room for this person (30 December).
      // Somebody with credits stays on them: the Worker tries the pool first and charges nothing when it pays.
      free: Boolean(
        (allowanceOpen &&
          free &&
          (free.remaining > 0 || (free.repairsRemaining ?? 0) > 0)) ||
        (!credits && (pool?.open || pool?.fixes)),
      ),
      credits,
    },
    assist: {
      key: keySource !== "none",
      free: Boolean(allowanceOpen && free && free.assists.remaining > 0),
      credits,
    },
  };
  const payer: AiPayer = effectivePayer(
    settings.aiPayer ?? null,
    canPay,
    ready && loaded && freeLoaded,
  );
  const sourceFor = (kind: "build" | "assist"): ToolSource => {
    const can = canPay[kind];
    if (payer === "key" && can.key) return keySource;
    if (payer === "free" && can.free) return "free";
    if (payer === "credits" && can.credits) return "credits";
    return "none";
  };
  const toolSource = sourceFor("build");
  const assistSource = sourceFor("assist");
  // With credits on the account, buying more is the other way on; without, only a key is.
  const canBuy = Boolean(free?.credits);
  const budgetBack = free
    ? new Date(free.resetsAt).toLocaleDateString(intlLocale(), {
        month: "long",
        day: "numeric",
        timeZone: "UTC",
      })
    : "";
  const builds = freeOffer
    ? freeOffer.tiers.reduce((total, tier) => total + tier.builds, 0)
    : 0;
  const blocked = (
    kind: "build" | "assist",
    usedUp: string,
    signedOut: string,
  ) => {
    if (sourceFor(kind) !== "none") return null;
    if (payer === "key")
      return user.isGuest && auth.canSignIn && freeOffer
        ? signedOut
        : t("Add your OpenRouter key in Options.");
    if (payer === "credits")
      return canBuy
        ? t(
            "Paid credits can't cover a request right now. Buy credits in Settings › Plan & billing, or add your own OpenRouter key.",
          )
        : t(
            "Paid credits can't cover a request right now. Add your own OpenRouter key.",
          );
    if (!FREE_API) return null;
    if (user.isGuest) return auth.canSignIn && freeOffer ? signedOut : null;
    if (freeFailed)
      return t("Your free AI allowance couldn't be checked. {reason}", {
        reason: explainError(freeFailed),
      });
    if (!free) return null;
    if (free.paused)
      return t(
        "Free AI is paused for your account because several of your free requests ended without a result. Add your own OpenRouter key to keep going, or send feedback if something's wrong.",
      );
    if (!free.budgetOpen)
      return t(
        "Other people have used up this month's shared free-AI budget. It comes back on {date}. Your own free allowance does not reset. Until then, use your key or paid credits.",
        { date: budgetBack },
      );
    return usedUp;
  };
  const freeMessage = blocked(
    "build",
    canBuy
      ? t(
          "You've used your {count} free tool builds and their fixes. They're once per account and don't come back. Buy credits in Settings › Plan & billing, or add your own OpenRouter key to keep building.",
          { count: free?.limit ?? builds },
        )
      : t(
          "You've used your {count} free tool builds and their fixes. They're once per account and don't come back. Add your own OpenRouter key to keep building.",
          { count: free?.limit ?? builds },
        ),
    freeOffer?.pool
      ? t(
          "Sign in to get {count} free AI tool builds, or add your own OpenRouter key (no sign-in needed).",
          { count: builds },
        )
      : t(
          "Free AI needs an account. Sign in to get {count} free AI tool builds, or add your own OpenRouter key (no sign-in needed).",
          { count: builds },
        ),
  );
  const assistMessage = blocked(
    "assist",
    canBuy
      ? t(
          "You've used your {count} free AI requests for lesson notes and the planner. They're once per account and don't come back. Buy credits in Settings › Plan & billing, or add your own OpenRouter key to keep using them.",
          { count: free?.assists.limit ?? 0 },
        )
      : t(
          "You've used your {count} free AI requests for lesson notes and the planner. They're once per account and don't come back. Add your own OpenRouter key to keep using them.",
          { count: free?.assists.limit ?? 0 },
        ),
    t(
      "Free AI needs an account. Sign in to get {count} free AI requests for lesson notes and the planner, or add your own OpenRouter key (no sign-in needed).",
      { count: freeOffer?.assists.builds ?? 0 },
    ),
  );

  const service = () =>
    paying(
      freeGenerator(() => auth.idToken(), user.isGuest),
      payer === "credits" ? "credits" : "free",
    );
  const forKind = (kind: "build" | "assist") => {
    const can = canPay[kind];
    if (payer === "key" && can.key)
      return apiKey ? browserGenerator(apiKey) : serverGenerator();
    if ((payer === "free" && can.free) || (payer === "credits" && can.credits))
      return service();
    return null;
  };

  const value = useMemo<AiContextValue>(
    () => ({
      ready: ready && loaded && freeLoaded,
      keySource,
      model,
      effort,
      models,
      needModels,
      setModel,
      setEffort: (next) => {
        if (EFFORTS.includes(next)) update({ effort: next });
      },
      choices,
      setChoices,
      payer,
      setPayer: (next) => update({ aiPayer: next }),
      canPay,
      optionsOpen,
      openOptions: () => setOptionsOpen(true),
      closeOptions: () => setOptionsOpen(false),
      openKeySettings: () => setKeyOpen("key"),
      askForAi: () => {
        // Signed out with nothing that can build: sign in for the free builds, or use your own key.
        if (
          user.isGuest &&
          auth.canSignIn &&
          FREE_API &&
          (payer !== "key" || keySource === "none")
        )
          setKeyOpen("sign-in");
        else if (!user.isGuest) setOptionsOpen(true);
        else setKeyOpen("key");
      },
      generator: () =>
        apiKey
          ? browserGenerator(apiKey)
          : server?.configured
            ? serverGenerator()
            : null,
      toolSource,
      toolGenerator: () => forKind("build"),
      free,
      freeOffer,
      needFreeOffer,
      freeMessage,
      refreshFree,
      pool,
      needPool,
      assistSource,
      assistGenerator: () => forKind("assist"),
      assistMessage,
      about: aboutTheMusician(settings),
      key: { saved: apiKey, server, save: saveKey, remove: removeKey },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the functions left out only read values that are listed
    [
      user.id,
      user.isGuest,
      auth,
      choices,
      ready,
      loaded,
      freeLoaded,
      keySource,
      toolSource,
      assistSource,
      free,
      freeOffer,
      pool,
      needPool,
      freeMessage,
      assistMessage,
      model,
      effort,
      models,
      apiKey,
      server,
      settings,
      payer,
      optionsOpen,
      canPay,
    ],
  );

  return (
    <AiContext.Provider value={value}>
      {children}
      <ChunkBoundary key={keyOpen || "closed"}>
        <Suspense fallback={null}>
          {keyOpen === "sign-in" && (
            <SignInCard
              builds={builds}
              pool={Boolean(freeOffer?.pool)}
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
      </ChunkBoundary>
    </AiContext.Provider>
  );
}

export function useAi(): AiContextValue {
  const value = useContext(AiContext);
  if (!value) throw new Error("useAi must be used inside <AiProvider>.");
  return value;
}

/**
 * Whether the monthly pool would pay for a build now, for something that builds: `needed` when nothing else can run one.
 * Null until it's known.
 */
export function useBuildPoolStatus(needed: boolean): PoolStatus | null {
  const { pool, needPool } = useAi();
  useEffect(() => {
    if (needed) needPool();
  }, [needed, needPool]);
  return pool;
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
export function useFreeOffer(
  when: "now" | "idle" | "never" = "now",
): FreeOffer | null {
  const { freeOffer, needFreeOffer } = useAi();
  useEffect(() => {
    if (when === "now") needFreeOffer();
    else if (when === "idle") return afterStartup(needFreeOffer);
  }, [when, needFreeOffer]);
  return freeOffer;
}
