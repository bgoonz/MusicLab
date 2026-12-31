import { stemsDevice } from "../device-id";
import { workerFetch } from "../worker-request";

/** The monthly pool's own requests: a chunk of its own, loaded once something needs them (app/ai/build-pool.ts). */
export { stemsDevice };

/** Whether the monthly pool would pay for this person's next build, and for fixing one it made them. */
export interface PoolStatus {
  open: boolean;
  fixes: boolean;
}

export async function fetchPool(token: string | null): Promise<PoolStatus> {
  const response = await workerFetch("/free/pool", {
    idToken: token,
    appCheck: true,
    body: token ? {} : { device: stemsDevice() },
    retry: "read",
  });
  const answer = response.ok
    ? ((await response.json()) as Partial<PoolStatus>)
    : {};
  return { open: answer.open === true, fixes: answer.fixes === true };
}
