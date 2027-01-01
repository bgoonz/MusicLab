import { serverError } from "../../credits/paid-limit";
import { appCheckHeaders } from "../../sign-in/app-check";
import { ConnectionLost, NotSent, isNetworkError } from "./run-recovery";
import {
  listModels as listModelsDirect,
  type GenerateResult,
} from "@practice-lab/generator";
import { apiFetch, isTemporaryError } from "@practice-lab/protocol";
import type {
  DigestLessonEvent,
  DigestLessonRequest,
  GenerateEvent,
  GenerateRequest,
  GenerateUsage,
  LessonDigest,
  PlannerEvent,
  PlannerReply,
  PlannerRequest,
  RunStatus,
  FreeOffer,
  FreeStatus,
  ModelInfo,
  ServerStatus,
  WaitingBuild,
} from "@practice-lab/protocol";

/** `replace` stops this account's free run that's already going, and runs this request instead. */
export interface GenerateOptions {
  replace?: boolean;
  /** The app's id for this request: the Worker keeps its result, so a broken stream can be recovered. */
  runId?: string;
  /** Say what the AI is thinking (the Worker's switch, FreeOffer.thinking). A request to the Worker needn't ask. */
  thinking?: boolean;
  /** Free AI couldn't pay, so the musician's own key does: the Worker never has this request (free-then-key.ts). */
  onOwnKey?: () => void;
}

/**
 * Generates tools either in the browser with the user's own OpenRouter key (the key goes only to
 * openrouter.ai) or through the app's server with the deployment's key. The app only sees this
 * interface; a hosted backend (e.g. a Cloud Function) is another implementation.
 */
export interface ToolGenerator {
  readonly kind: "browser" | "server" | "free";
  generate(
    request: GenerateRequest,
    onEvent: (event: GenerateEvent) => void,
    signal: AbortSignal,
    options?: GenerateOptions,
  ): Promise<GenerateResult>;
  /** Clean up a lesson transcript into notes and a practice plan. */
  digestLesson(
    request: DigestLessonRequest,
    onEvent: (event: DigestLessonEvent) => void,
    signal: AbortSignal,
    options?: GenerateOptions,
  ): Promise<{ digest: LessonDigest; usage?: GenerateUsage }>;
  /** One turn of the practice planner chat. */
  plan(
    request: PlannerRequest,
    onEvent: (event: PlannerEvent) => void,
    signal: AbortSignal,
    options?: GenerateOptions,
  ): Promise<{ plan: PlannerReply; usage?: GenerateUsage }>;
  /** What became of a request sent with `runId` (Worker requests only). */
  runStatus?: (runId: string) => Promise<RunStatus>;
  /** Stop a request sent with `runId` whose stream already broke. */
  /** True when it was still going, false when it had already ended, null when nobody could be told. */
  cancelRun?: (runId: string) => Promise<boolean | null>;
  /** This account's builds that outlived their page and wait for an app (the Worker only). */
  waitingBuilds?: () => Promise<WaitingBuild[]>;
  /** Tell the Worker an app has this build now, so no other one is offered it. */
  buildSeen?: (runId: string) => Promise<void>;
}

/**
 * Generates in the browser with the person's own OpenRouter key. The prompt's sources (the SDK
 * reference and every template's HTML, a few hundred KiB) load with the first request, not with the app.
 */
export function browserGenerator(apiKey: string): ToolGenerator {
  const load = () =>
    import("./browser-generation").then((m) =>
      m.createBrowserGenerator(apiKey),
    );
  let generator: ReturnType<typeof load> | null = null;
  const get = () =>
    (generator ??= load().catch((error: unknown) => {
      generator = null;
      throw error;
    }));
  return {
    kind: "browser",
    generate: async (request, onEvent, signal, options) =>
      (await get()).generate(request, onEvent, signal, options),
    digestLesson: async (request, onEvent, signal) =>
      (await get()).digestLesson(request, onEvent, signal),
    plan: async (request, onEvent, signal) =>
      (await get()).plan(request, onEvent, signal),
  };
}

/** POST to the API server and read its newline-delimited JSON events until `done` returns a result. */
export async function postStream<E extends { type: string }, R>(
  path: string,
  body: unknown,
  signal: AbortSignal,
  onEvent: (event: E) => void,
  done: (event: E) => R | undefined,
  headers: Record<string, string> = {},
): Promise<R> {
  // A network failure (iOS drops the connection while Safari is in the background: "Load failed")
  // becomes ConnectionLost, never the browser's own text.
  const lost = (error: unknown) =>
    !signal.aborted && isNetworkError(error) ? new ConnectionLost() : error;
  let response: Response;
  try {
    // Never sent again by itself: it can cost money. The run id finds its result (run-recovery.ts).
    response = await apiFetch("never", path, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal,
    });
  } catch (error) {
    throw lost(error);
  }
  if (!response.ok || !response.body) {
    const error = (await response.json().catch(() => null)) as {
      error?: string;
      code?: string;
      replaceable?: boolean;
      resetsAt?: string;
    } | null;
    throw serverError(
      error?.error ?? `The server couldn't do that (${response.status}).`,
      error?.code,
      error?.replaceable === true,
      error?.resetsAt,
    );
  }
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  for (;;) {
    let chunk: ReadableStreamReadResult<string>;
    try {
      chunk = await reader.read();
    } catch (error) {
      throw lost(error);
    }
    const { done: ended, value } = chunk;
    buffer += value ?? "";
    const lines = buffer.split("\n");
    buffer = ended ? "" : (lines.pop() ?? "");
    for (const [index, line] of lines.entries()) {
      if (!line.trim()) continue;
      let event: E;
      try {
        event = JSON.parse(line) as E;
      } catch (error) {
        // The stream closed in the middle of its last line: the connection dropped.
        if (ended && index === lines.length - 1) throw new ConnectionLost();
        throw error;
      }
      const result = done(event);
      if (result !== undefined) return result;
      if (event.type === "error") {
        const failed = event as unknown as {
          message: string;
          code?: string;
          resumable?: boolean;
        };
        throw serverError(
          failed.message,
          failed.code,
          false,
          undefined,
          failed.resumable !== false,
        );
      }
      onEvent(event);
    }
    // The stream stopped without a result: most often the connection dropped.
    if (ended) throw new ConnectionLost();
  }
}

/** A build's result from its final stream event, with what it cost when the Worker said. */
function toolDone(event: GenerateEvent): GenerateResult | undefined {
  return event.type === "tool"
    ? {
        tool: event.tool,
        summary: event.summary,
        usage: event.usage,
        ...(event.cost ? { cost: event.cost } : {}),
      }
    : undefined;
}

/** What the Worker said to a Cancel (`{ cancelled }`); null when it couldn't be asked. */
async function cancelAnswer(sent: Promise<Response>): Promise<boolean | null> {
  try {
    const response = await sent;
    if (!response.ok) return null;
    const { cancelled } = (await response.json()) as { cancelled?: boolean };
    return cancelled !== false;
  } catch {
    return null;
  }
}

export function serverGenerator(): ToolGenerator {
  return {
    kind: "server",
    // Like the Worker's run lookup (apps/server keeps results in memory), for local development.
    runStatus: async (runId) => {
      const response = await apiFetch(
        "never",
        `/api/run/${encodeURIComponent(runId)}`,
        {
          cache: "no-store",
        },
      );
      if (!response.ok)
        throw new Error(`Run lookup failed (${response.status}).`);
      return (await response.json()) as RunStatus;
    },
    cancelRun: async (runId) => {
      return cancelAnswer(
        apiFetch("quiet", `/api/run/${encodeURIComponent(runId)}/cancel`, {
          method: "POST",
        }),
      );
    },
    generate: (request, onEvent, signal, options) =>
      postStream<GenerateEvent, GenerateResult>(
        "/api/generate",
        options?.runId ? { ...request, runId: options.runId } : request,
        signal,
        onEvent,
        toolDone,
      ),
    plan: (request, onEvent, signal, options) =>
      postStream<PlannerEvent, { plan: PlannerReply; usage?: GenerateUsage }>(
        "/api/plan",
        options?.runId ? { ...request, runId: options.runId } : request,
        signal,
        onEvent,
        (event) =>
          event.type === "plan"
            ? { plan: event.plan, usage: event.usage }
            : undefined,
      ),
    digestLesson: (request, onEvent, signal, options) =>
      postStream<
        DigestLessonEvent,
        { digest: LessonDigest; usage?: GenerateUsage }
      >(
        "/api/lesson",
        options?.runId ? { ...request, runId: options.runId } : request,
        signal,
        onEvent,
        (event) =>
          event.type === "lesson"
            ? { digest: event.digest, usage: event.usage }
            : undefined,
      ),
  };
}

/** False on the live site, which has no API server (set by scripts/build-prod.mjs). */
const HAS_API = import.meta.env.VITE_API !== "off";

/** The server's status, or null when no API server is running. */
export async function fetchServerStatus(): Promise<ServerStatus | null> {
  if (!HAS_API) return null;
  try {
    const response = await apiFetch("never", "/api/status");
    return response.ok ? ((await response.json()) as ServerStatus) : null;
  } catch {
    return null;
  }
}

/** Models for the picker: through the server when it's up, otherwise straight from OpenRouter. */
export async function fetchModels(): Promise<ModelInfo[]> {
  if (!HAS_API) return listModelsDirect();
  try {
    const response = await apiFetch("never", "/api/models");
    if (response.ok) return (await response.json()) as ModelInfo[];
  } catch {
    // fall through
  }
  return listModelsDirect();
}

/**
 * The free-builds API (apps/worker): a few tool builds per signed-in user on the app's own key.
 * Set at build time from deploy.json ("freeApi"); empty when the deployment doesn't offer them.
 */
export const FREE_API: string = (import.meta.env.VITE_FREE_API ?? "").replace(
  /\/$/,
  "",
);

/**
 * This user's free builds, or null when free builds aren't offered. A status that can't be read throws:
 * it is never "no free builds left" (pass 3, E-8).
 */
export async function fetchFreeStatus(
  token: string,
): Promise<FreeStatus | null> {
  if (!FREE_API) return null;
  const response = await apiFetch("read", `${FREE_API}/free/status`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok)
    throw Object.assign(new Error(`Free status: HTTP ${response.status}`), {
      code: response.status === 429 ? "resource-exhausted" : "",
    });
  return (await response.json()) as FreeStatus;
}

/** What every account gets, shown before signing in; null when free AI isn't offered. */
export async function fetchFreeOffer(): Promise<FreeOffer | null> {
  if (!FREE_API) return null;
  try {
    const response = await apiFetch("read", `${FREE_API}/free/offer`);
    return response.ok ? ((await response.json()) as FreeOffer) : null;
  } catch {
    return null;
  }
}

/** Uses the free AI API: tool builds, lesson notes and the planner, each on the model the API picks. */
export function freeGenerator(
  idToken: () => Promise<string | null>,
  /** Signed out: only the monthly pool's builds, which need no account (docs/plans/ai-and-money/monthly-build-pool.md). */
  visitor = false,
): ToolGenerator {
  // Everything else is for signed-in accounts only (Bryan, 8 December: no signed-out trial build).
  const auth = async (builds = false): Promise<Record<string, string>> => {
    // An hour-old sign-in is renewed first: with no connection the request itself isn't sent.
    const token = await idToken().catch((error: unknown) => {
      throw isTemporaryError(error) ? new NotSent() : error;
    });
    if (!token && visitor && builds) return appCheckHeaders();
    if (!token)
      throw new Error(
        "Free AI needs an account. Sign in to get your free builds, or use your own OpenRouter key.",
      );
    return {
      Authorization: `Bearer ${token}`,
      ...(await appCheckHeaders()),
    };
  };
  const headers = async (replace?: boolean, builds = false) => ({
    ...(await auth(builds)),
    ...(replace ? { "X-Replace-Running": "1" } : {}),
  });
  // Free AI always lets Auto choose (Bryan, 9 December: "Everything should use the auto picker"):
  // nobody picks a model for it, so a model saved for a key or credits mustn't turn Auto off. Paid
  // credits keep the person's own choice, as does a fix that names no purse (ai-payer.ts payWithFor).
  const body = <R extends { payWith?: "free" | "credits" }>(
    request: R,
    runId?: string,
  ) => ({
    ...request,
    ...(request.payWith === "free" ? { autoModel: true } : {}),
    ...(runId ? { runId } : {}),
  });
  return {
    kind: "free",
    generate: async (request, onEvent, signal, options) =>
      postStream<GenerateEvent, GenerateResult>(
        `${FREE_API}/free/generate`,
        {
          ...body(request, options?.runId),
          // Signed out, the pool's builds are counted by it and by the network.
          ...(visitor
            ? { device: (await import("./build-pool")).stemsDevice() }
            : {}),
        },
        signal,
        onEvent,
        toolDone,
        await headers(options?.replace, true),
      ),
    digestLesson: async (request, onEvent, signal, options) =>
      postStream<
        DigestLessonEvent,
        { digest: LessonDigest; usage?: GenerateUsage }
      >(
        `${FREE_API}/free/lesson`,
        body(request, options?.runId),
        signal,
        onEvent,
        (event) =>
          event.type === "lesson"
            ? { digest: event.digest, usage: event.usage }
            : undefined,
        await headers(options?.replace),
      ),
    plan: async (request, onEvent, signal, options) =>
      postStream<PlannerEvent, { plan: PlannerReply; usage?: GenerateUsage }>(
        `${FREE_API}/free/plan`,
        body(request, options?.runId),
        signal,
        onEvent,
        (event) =>
          event.type === "plan"
            ? { plan: event.plan, usage: event.usage }
            : undefined,
        await headers(options?.replace),
      ),
    runStatus: async (runId) => {
      // waitForRun asks every few seconds, so each ask is sent once.
      const response = await apiFetch(
        "never",
        `${FREE_API}/free/run/${encodeURIComponent(runId)}`,
        { headers: await auth(true), cache: "no-store" },
      );
      if (!response.ok)
        throw new Error(`Run lookup failed (${response.status}).`);
      return (await response.json()) as RunStatus;
    },
    cancelRun: async (runId) => {
      return cancelAnswer(
        auth(true).then((headers) =>
          apiFetch(
            "quiet",
            `${FREE_API}/free/run/${encodeURIComponent(runId)}/cancel`,
            {
              method: "POST",
              headers: { ...headers, "Content-Type": "application/json" },
              body: "{}",
            },
          ),
        ),
      );
    },
    waitingBuilds: async () => {
      const response = await apiFetch("read", `${FREE_API}/free/builds`, {
        headers: await auth(),
        cache: "no-store",
      });
      if (!response.ok)
        throw new Error(`Waiting builds: HTTP ${response.status}`);
      return ((await response.json()) as { builds: WaitingBuild[] }).builds;
    },
    buildSeen: async (runId) => {
      // Lost: the next app to open finds it saved already, and says so again.
      try {
        await apiFetch(
          "quiet",
          `${FREE_API}/free/run/${encodeURIComponent(runId)}/seen`,
          {
            method: "POST",
            headers: { ...(await auth()), "Content-Type": "application/json" },
            body: "{}",
          },
        );
      } catch {
        // No connection, or a sign-in that couldn't be renewed without one.
      }
    },
  };
}
