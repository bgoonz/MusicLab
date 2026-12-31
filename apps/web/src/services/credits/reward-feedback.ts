import { FREE_API } from "../ai/builds/generation";
import { workerFetch } from "../worker-request";

/**
 * Feedback that can earn credits: the promotion banner's feedback and the paid-limit report. Kept by
 * the Worker (POST/GET /free/reward-feedback); staff read it on the admin page and award credits
 * (/free/admin/reward-feedback…). Awarded credits are spent on paid AI.
 */

export type RewardTopic = "promotion" | "paid-limit";
export type RewardStatus = "new" | "awarded" | "declined";

export interface RewardFeedback {
  id: string;
  topic: RewardTopic;
  message: string;
  page: string | null;
  createdAt: number;
  status: RewardStatus;
  awardedCredits: number | null;
  decidedAt: number | null;
}

/** The admin list also says whose it is. */
export interface AdminRewardFeedback extends RewardFeedback {
  uid: string;
}

/** The Worker's own answer to a refused request, already plain; any other failure isn't one of these. */
export class RewardFeedbackError extends Error {}

async function readJson<T>(response: Response): Promise<T> {
  const json = (await response.json().catch(() => null)) as
    | (T & { error?: string })
    | null;
  if (!response.ok && json?.error) throw new RewardFeedbackError(json.error);
  if (!response.ok || !json)
    throw new Error(`The Worker answered ${response.status}.`);
  return json;
}

export async function sendRewardFeedback(
  idToken: string,
  feedback: { topic: RewardTopic; message: string; page?: string },
): Promise<RewardFeedback> {
  if (!FREE_API)
    throw new Error(
      "Feedback rewards aren't set up on this copy of Practice Lab.",
    );
  const response = await workerFetch("/free/reward-feedback", {
    idToken,
    appCheck: false,
    body: feedback,
  });
  return (await readJson<{ feedback: RewardFeedback }>(response)).feedback;
}

export async function myRewardFeedback(
  idToken: string,
): Promise<RewardFeedback[]> {
  if (!FREE_API) return [];
  const response = await workerFetch("/free/reward-feedback", {
    idToken,
    appCheck: false,
  });
  return (await readJson<{ items: RewardFeedback[] }>(response)).items;
}

export type AdminRewardList =
  | {
      enabled: true;
      items: AdminRewardFeedback[];
      defaultCredits: number;
      maxCredits: number;
    }
  | { enabled: false; reason: "no_worker" | "staff_only" | "not_configured" };

export async function adminRewardFeedback(
  idToken: string,
): Promise<AdminRewardList> {
  if (!FREE_API) return { enabled: false, reason: "no_worker" };
  const response = await workerFetch("/free/admin/reward-feedback", {
    idToken,
    appCheck: false,
  });
  if (response.status === 403) return { enabled: false, reason: "staff_only" };
  const json = await readJson<AdminRewardList>(response);
  return json.enabled ? json : { enabled: false, reason: "not_configured" };
}

export async function awardRewardFeedback(
  idToken: string,
  id: string,
  credits: number,
): Promise<AdminRewardFeedback> {
  const response = await workerFetch("/free/admin/reward-feedback/award", {
    idToken,
    appCheck: false,
    body: { id, credits },
  });
  return (await readJson<{ feedback: AdminRewardFeedback }>(response)).feedback;
}

export async function decideRewardFeedback(
  idToken: string,
  id: string,
  status: "declined" | "new",
): Promise<AdminRewardFeedback> {
  const response = await workerFetch("/free/admin/reward-feedback/decide", {
    idToken,
    appCheck: false,
    body: { id, status },
  });
  return (await readJson<{ feedback: AdminRewardFeedback }>(response)).feedback;
}
