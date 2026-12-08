import { workerFetch } from "./worker-request";

/**
 * Completion codes (decision 8): a signed time report for a teacher—a student's reported time with
 * a shared routine open, capped at the real elapsed time between start and finish. The Worker signs
 * a start token when play begins and a code at the end. Recaps may carry the code; the teacher's page
 * checks the signature. This is not proof the student practiced or how they played. Everything here
 * quietly returns null when the Worker isn't set up.
 */

export interface VerifiedCode {
  valid: boolean;
  shareId?: string;
  uid?: string;
  title?: string;
  seconds?: number;
  at?: number;
}

async function post<T>(
  api: string,
  path: string,
  idToken: string | null,
  body: unknown,
): Promise<T | null> {
  if (!api || !idToken) return null;
  try {
    const response = await workerFetch(path, {
      api,
      idToken,
      body,
      appCheck: true,
    });
    return response.ok ? ((await response.json()) as T) : null;
  } catch {
    return null;
  }
}

export async function startPractice(
  api: string,
  idToken: string | null,
  shareId: string,
): Promise<string | null> {
  return (
    (
      await post<{ token?: string }>(api, "/free/practice/start", idToken, {
        shareId,
      })
    )?.token ?? null
  );
}

export async function finishPractice(
  api: string,
  idToken: string | null,
  token: string,
  seconds: number,
  title: string,
): Promise<{ code: string; seconds: number } | null> {
  const result = await post<{ code?: string; seconds?: number }>(
    api,
    "/free/practice/finish",
    idToken,
    { token, seconds, title },
  );
  return result?.code
    ? { code: result.code, seconds: result.seconds ?? 0 }
    : null;
}

export async function verifyCode(
  api: string,
  idToken: string | null,
  code: string,
): Promise<VerifiedCode | null> {
  return post<VerifiedCode>(api, "/free/practice/verify", idToken, {
    code: code.trim(),
  });
}

/** What a teacher reads about a checked code for one of their routines. */
export function describeCode(
  result: VerifiedCode | null,
  shareId: string,
  expectedUid?: string,
): { ok: boolean; text: string } {
  if (!result) return { ok: false, text: "Couldn't check the code right now." };
  if (!result.valid)
    return {
      ok: false,
      text: "This code doesn't check out: it was changed or isn't a Practice Lab code.",
    };
  if (result.shareId !== shareId)
    return { ok: false, text: "This code is for a different routine." };
  if (expectedUid && result.uid !== expectedUid)
    return { ok: false, text: "This code belongs to a different student." };
  const minutes = Math.floor((result.seconds ?? 0) / 60);
  const when = result.at
    ? new Date(result.at).toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "";
  return {
    ok: true,
    text: `Signed time report: at least ${minutes} min with “${result.title ?? "this routine"}” open${when ? `, finished ${when}` : ""}. Practice Lab signed this; it reports elapsed time only, not whether anyone practiced.`,
  };
}
