import { freeThenKey } from "../../services/ai/free-then-key";
import { DEFAULT_EFFORT } from "@practice-lab/generator";
import {
  availability,
  blockedBy,
  canRun,
  lookupAt,
  payWithFor,
  payerFor,
  type Payer,
  type RequestKind,
} from "./ai-payer";
import { uncheckedBrowser, useBuildPool } from "./build-pool";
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
import { afterStartup } from "../../services/after-startup";
import { useWhenBackOnline } from "../../ui/TryAgain";
import {
  FREE_API,
  browserGenerator,
  fetchFreeOffer,
  fetchFreeStatus,
  fetchModels,
  fetchServerStatus,
  freeGenerator,
  serverGenerator,
  type ToolGenerator,
} from "../../services/ai/builds/generation";
import type { PoolStatus } from "../../services/ai/builds/build-pool";
import { lazyChunk } from "../chunk-recovery";
import { ChunkBoundary } from "../PageErrorBoundary";

// The key dialog and the sign-in card load when they're opened.
const KeySettings = lazyChunk(
  () => import("./KeySettings"),
  (m) => m.KeySettings,
);
const SignInCard = lazyChunk(
  () => import("../account/SignInCard"),
  (m) => m.SignInCard,
);
import { useServices } from "../services";
import {
  readBuildChoices,
  saveBuildChoices,
} from "../../services/ai/builds/build-choices";
import { useUserSettings } from "../settings/settings";
import { intlLocale, t, useLanguage } from "../../i18n";
import { explainError } from "../load-state";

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
  /** Who pays for making or changing a tool: the saved choice, or the default (see payerFor). */
  payer: AiPayer;
  /** Who pays for each kind of request: with no saved choice, each kind has its own default. */
  payers: Record<RequestKind, AiPayer>;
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
  /** How a fix for a tool's errors runs: free fixes can be left when the free builds are gone. */
  fixSource: ToolSource;
  /** The generator for building tools, or fixing one, which can use the free allowance; null when nothing can. */
  /** `free`: a fix our free budget owes, whoever pays for the rest; the Worker decides whether there is room. */
  toolGenerator: (
    kind?: "build" | "fix",
    free?: boolean,
  ) => ToolGenerator | null;
  /**
   * Where a request sent earlier is looked up, whoever pays now and whatever the balance (its own hold
   * can take the balance below what a new request needs); null when it can't be from here.
   */
  runLookup: (sentTo?: ToolGenerator["kind"]) => ToolGenerator | null;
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

/** Send free or paid requests through the Worker, and tell it which purse to use (undefined: see payWithFor). */
function paying(
  base: ToolGenerator,
  payWith: PayWith | undefined,
): ToolGenerator {
  return {
    kind: "free",
    generate: (request, onEvent, signal, options) =>
      base.generate(
        {
          ...request,
          // Carrying on from a build that ran short of credits: that was a credits build. A key of the
          // musician's own still comes first (services/ai/free-then-key.ts).
          // A request that names its purse keeps it: the automatic fix of a tool our free budget finished.
          payWith:
            request.resume && !request.ownKey
              ? "credits"
              : (request.payWith ?? payWith),
        },
        onEvent,
        signal,
        options,
      ),
    digestLesson: (request, onEvent, signal, options) =>
      base.digestLesson({ ...request, payWith }, onEvent, signal, options),
    plan: (request, onEvent, signal, options) =>
      base.plan({ ...request, payWith }, onEvent, signal, options),
    ...(base.runStatus ? { runStatus: base.runStatus } : {}),
    ...(base.cancelRun ? { cancelRun: base.cancelRun } : {}),
    ...(base.waitingBuilds ? { waitingBuilds: base.waitingBuilds } : {}),
    ...(base.buildSeen ? { buildSeen: base.buildSeen } : {}),
  };
}

/** AI settings shared by every page: the key (yours or the server's), model and effort. */
export function AiProvider({ children }: { children: ReactNode }) {
  const { secrets, auth, user } = useServices();
  const { settings, loaded, update } = useUserSettings();
  // The messages below are worded here, above the pages a new language draws again.
  const language = useLanguage();
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [server, setServer] = useState<ServerStatus | null>(null);
  const [ready, setReady] = useState(false);
  const [models, setModels] = useState<ModelInfo[]>([]);
  // The model box can hold a half-typed id; only valid ids are saved to settings.
  const [modelDraft, setModelDraft] = useState<string | null>(null);
  const [keyOpen, setKeyOpen] = useState<false | "key" | "sign-in">(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  // The last answer about free builds, and the account it is about: another account's is no answer.
  const [answered, setAnswered] = useState<{
    userId: string;
    free: FreeStatus | null;
    /** The status couldn't be read: why, said in place of "used up", until it can (pass 3, E-8). */
    failed?: unknown;
  } | null>(null);
  const hasAllowance = !user.isGuest && Boolean(FREE_API);
  const answer = hasAllowance && answered?.userId === user.id ? answered : null;
  const free = answer?.free ?? null;
  const freeFailed = answer?.failed ?? null;
  // Until a signed-in user's free builds are known, the app doesn't decide they need a key.
  const freeLoaded = !hasAllowance || answer !== null;
  const [freeChecks, setFreeChecks] = useState(0);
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
    if (!hasAllowance) {
      setAnswered(null);
      return;
    }
    const userId = user.id;
    void auth
      .idToken()
      .then((token) => (token ? fetchFreeStatus(token) : null))
      .then(
        (status) => {
          if (live) setAnswered({ userId, free: status });
        },
        (error: unknown) => {
          if (!live) return;
          // What was known of this account stays.
          setAnswered((last) => ({
            userId,
            free: last?.userId === userId ? last.free : null,
            failed: error ?? new Error("No answer"),
          }));
        },
      );
    return () => {
      live = false;
    };
  }, [auth, user.id, hasAllowance, freeChecks]);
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
  // The free allowance is once per account. Once it can't pay, credits do (ai-payer.ts payerFor).
  const can = availability({
    key: keySource !== "none",
    guest: user.isGuest,
    free,
    unread: settings.aiPayer === "free" && !free && Boolean(freeFailed),
    pool,
  });
  // The lesson/planner requests don't cover building, and free fixes don't pay for a build.
  const canPay = { build: can.build, assist: can.assist };
  const saved = settings.aiPayer ?? null;
  const known = ready && loaded && freeLoaded;
  const payers: Record<RequestKind, AiPayer> = {
    build: payerFor("build", saved, can, known),
    fix: payerFor("fix", saved, can, known),
    assist: payerFor("assist", saved, can, known),
  };
  const payer = payers.build;
  const sourceFor = (kind: RequestKind): ToolSource => {
    if (!canRun(kind, payers[kind], can)) return "none";
    const paying = payers[kind];
    return paying === "key" ? keySource : paying;
  };
  const toolSource = sourceFor("build");
  const fixSource = sourceFor("fix");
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
    const payer = payers[kind];
    if (user.isGuest && payer !== "credits" && auth.canSignIn && freeOffer)
      return signedOut;
    switch (
      blockedBy(kind, {
        saved,
        payer,
        free,
        failed: Boolean(freeFailed),
      })
    ) {
      case "unread":
        return t("Your free AI allowance couldn't be checked. {reason}", {
          reason: explainError(freeFailed),
        });
      case "paused":
        return canBuy
          ? t(
              "Free AI is paused for your account because several of your free requests ended without a result. Buy credits in Settings › Plan & billing, or add your own OpenRouter key to keep going. If something's wrong, send feedback.",
            )
          : t(
              "Free AI is paused for your account because several of your free requests ended without a result. Add your own OpenRouter key to keep going, or send feedback if something's wrong.",
            );
      case "budget":
        return t(
          "Other people have used up this month's shared free-AI budget. It comes back on {date}. Your own free allowance does not reset. Until then, use your key or paid credits.",
          { date: budgetBack },
        );
      case "key":
        return t("Add your OpenRouter key in Options.");
      case "credits":
        return canBuy
          ? t(
              "Paid credits can't cover a request right now. Buy credits in Settings › Plan & billing, or add your own OpenRouter key.",
            )
          : t(
              "Paid credits can't cover a request right now. Add your own OpenRouter key.",
            );
      case "used-up":
        return usedUp;
      default:
        return null;
    }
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
    pool?.unchecked
      ? uncheckedBrowser()
      : freeOffer?.pool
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

  const hosted = () => freeGenerator(() => auth.idToken(), user.isGuest);
  const forKind = (kind: RequestKind) => {
    const source = sourceFor(kind);
    if (source === "none") return null;
    if (source === "browser") return browserGenerator(apiKey!);
    if (source === "server") return serverGenerator();
    const worker = paying(hosted(), payWithFor(kind, payers[kind], can));
    if (payers[kind] !== "free" || !can[kind].key) return worker;
    const key = apiKey ? browserGenerator(apiKey) : serverGenerator();
    return freeThenKey(worker, key, refreshFree, user.isGuest);
  };
  const runLookup = (sentTo?: ToolGenerator["kind"]) => {
    const at = lookupAt({
      sentTo,
      guest: user.isGuest,
      hosted: Boolean(FREE_API),
      server: Boolean(server?.configured),
    });
    return at && (at === "hosted" ? hosted() : serverGenerator());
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
      payers,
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
      fixSource,
      toolGenerator: (kind = "build", owed = false) =>
        owed ? paying(hosted(), "free") : forKind(kind),
      runLookup,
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
      fixSource,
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
      language,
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
              unchecked={Boolean(pool?.unchecked)}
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
              payer={saved}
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
