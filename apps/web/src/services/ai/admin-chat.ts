import { appCheckHeaders } from "../sign-in/app-check";
import { FREE_API, postStream } from "./builds/generation";
import { workerFetch } from "../worker-request";

/** The admin chat's side of the Worker (GET and POST /free/admin/chat): staff accounts only. */

export interface AdminChatMessage {
  role: "user" | "assistant";
  text: string;
}

export interface AdminChatUsage {
  promptTokens: number;
  completionTokens: number;
  cachedTokens: number;
  cost?: number;
}

export type AdminChatEvent =
  | { type: "progress"; chars: number }
  | {
      type: "answer";
      text: string;
      model: string;
      usage?: AdminChatUsage;
      monthSpentUsd: number;
    }
  | { type: "error"; message: string; code?: string };

export type AdminChatAnswer = Extract<AdminChatEvent, { type: "answer" }>;

export type AdminChatInfo =
  | {
      enabled: false;
      reason: "no_worker" | "staff_only" | "not_configured" | "error";
      message?: string;
    }
  | {
      enabled: true;
      models: string[];
      effort: string;
      monthSpentUsd: number;
      monthlyCapUsd: number;
      context: {
        chars: number;
        approxTokens: number;
        included: string[];
        skipped: string[];
      };
    };

export async function adminChatInfo(idToken: string): Promise<AdminChatInfo> {
  if (!FREE_API) return { enabled: false, reason: "no_worker" };
  try {
    const response = await workerFetch("/free/admin/chat", {
      idToken,
      appCheck: false,
    });
    if (response.status === 403)
      return { enabled: false, reason: "staff_only" };
    const json = (await response.json().catch(() => null)) as
      (AdminChatInfo & { error?: string }) | null;
    if (!response.ok || !json)
      return {
        enabled: false,
        reason: "error",
        message: json?.error ?? `The Worker answered ${response.status}.`,
      };
    return json.enabled ? json : { enabled: false, reason: "not_configured" };
  } catch (error) {
    return {
      enabled: false,
      reason: "error",
      message: (error as Error).message,
    };
  }
}

export async function askAdminChat(
  request: { messages: AdminChatMessage[]; model?: string },
  idToken: string,
  signal: AbortSignal,
  onEvent: (event: AdminChatEvent) => void,
): Promise<AdminChatAnswer> {
  const headers = {
    Authorization: `Bearer ${idToken}`,
    ...(await appCheckHeaders()),
  };
  return postStream<AdminChatEvent, AdminChatAnswer>(
    `${FREE_API}/free/admin/chat`,
    request,
    signal,
    onEvent,
    (event) => (event.type === "answer" ? event : undefined),
    headers,
  );
}
