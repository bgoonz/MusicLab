import type { Context, Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import {
  MAX_SESSION_MS,
  cleanScores,
  creditedSeconds,
  open,
  openCode,
  sign,
  signCode,
  type StartToken,
} from "../teaching/codes";
import { type Env, type AppContext, SMALL_BODY_BYTES } from "../app-context";

/** Completion codes for shared routines. */

export function codeRoutes(app: Hono<Env>, ctx: AppContext) {
  const { deps, now } = ctx;

  // Completion codes for shared routines (decision 8): see codes.ts.
  const codesReady = (c: Context<Env>) =>
    deps.codeSecret
      ? null
      : c.json(
          { error: "Completion codes aren't set up.", code: "not_configured" },
          503,
        );

  app.post(
    "/free/practice/start",
    bodyLimit({ maxSize: SMALL_BODY_BYTES }),
    async (c) => {
      const off = codesReady(c);
      if (off) return off;
      const input = (await c.req.json().catch(() => null)) as {
        shareId?: unknown;
      } | null;
      const shareId =
        typeof input?.shareId === "string" ? input.shareId.slice(0, 100) : "";
      if (!shareId) return c.json({ error: "Which shared routine?" }, 400);
      const token: StartToken = {
        v: 1,
        kind: "start",
        uid: c.get("uid"),
        shareId,
        at: now().getTime(),
      };
      return c.json({ token: await sign(deps.codeSecret!, token) });
    },
  );

  app.post(
    "/free/practice/finish",
    bodyLimit({ maxSize: SMALL_BODY_BYTES }),
    async (c) => {
      const off = codesReady(c);
      if (off) return off;
      const input = (await c.req.json().catch(() => null)) as {
        token?: unknown;
        seconds?: unknown;
        title?: unknown;
        results?: unknown;
      } | null;
      const start =
        typeof input?.token === "string"
          ? await open<StartToken>(deps.codeSecret!, input.token, "start")
          : null;
      const at = now().getTime();
      if (
        !start ||
        start.uid !== c.get("uid") ||
        at - start.at > MAX_SESSION_MS
      )
        return c.json(
          {
            error:
              "This practice session can't be certified. Start the routine again.",
          },
          400,
        );
      // Scores are what each tool reported on the student's device: signed so they can't be edited later, not checked.
      const results = cleanScores(input?.results);
      const code = {
        uid: start.uid,
        shareId: start.shareId,
        title: String(input?.title ?? "").slice(0, 80),
        seconds: creditedSeconds(Number(input?.seconds) || 0, start.at, at),
        at,
        ...(results.length ? { results } : {}),
      };
      return c.json({
        code: await signCode(deps.codeSecret!, code),
        seconds: code.seconds,
      });
    },
  );

  app.post(
    "/free/practice/verify",
    bodyLimit({ maxSize: SMALL_BODY_BYTES }),
    async (c) => {
      const off = codesReady(c);
      if (off) return off;
      const input = (await c.req.json().catch(() => null)) as {
        code?: unknown;
      } | null;
      const code =
        typeof input?.code === "string"
          ? await openCode(deps.codeSecret!, input.code)
          : null;
      if (!code) return c.json({ valid: false });
      return c.json({
        valid: true,
        shareId: code.shareId,
        uid: code.uid,
        title: code.title,
        seconds: code.seconds,
        at: code.at,
        ...(code.results ? { results: code.results } : {}),
      });
    },
  );
}
