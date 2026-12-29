import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  RefundUnknownError,
  createCheckoutSession,
  createRefund,
} from "./credits/stripe";
import { submitIndexNow } from "./admin/indexnow";
import { drawPicture } from "./pictures/picture";
import { sendWithResend } from "./accounts/welcome-email";

/** What the Worker asks again, and what it never does (docs/retries.md). */

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});
afterEach(() => {
  vi.useRealTimers();
});

type Answer = Response | Error;
function service(...answers: Answer[]) {
  const keys: (string | null)[] = [];
  const send = vi.fn<typeof fetch>(async (_url, init) => {
    keys.push(new Headers(init?.headers).get("Idempotency-Key"));
    const next = answers.length > 1 ? answers.shift()! : answers[0]!;
    if (next instanceof Error) throw next;
    return next.clone();
  });
  return { send, keys };
}
/** Lets every pause run out, and gives the result or the error. */
async function settle<T>(work: Promise<T>): Promise<T | Error> {
  const caught = work.catch((error: Error) => error);
  await vi.runAllTimersAsync();
  return caught;
}
const lost = new TypeError("fetch failed");

describe("createCheckoutSession", () => {
  const checkout = (send: typeof fetch) =>
    createCheckoutSession({
      fetch: send,
      secretKey: "sk",
      uid: "u1",
      pack: { id: "small", priceCents: 500, creditMicro: 2_500_000 },
      successUrl: "https://a/s",
      cancelUrl: "https://a/c",
      idempotencyKey: "checkout:order-1",
    });
  const session = { id: "cs_1", url: "https://checkout.stripe.com/x" };

  it("asks once more with the same key when no answer came", async () => {
    const { send, keys } = service(lost, Response.json(session));
    expect(await settle(checkout(send))).toEqual(session);
    expect(keys).toEqual(["checkout:order-1", "checkout:order-1"]);
  });

  it("doesn't repeat a refusal", async () => {
    const { send } = service(
      Response.json({ error: { message: "No such price" } }, { status: 400 }),
    );
    expect(await settle(checkout(send))).toMatchObject({
      message: "No such price",
    });
    expect(send).toHaveBeenCalledTimes(1);
  });
});

describe("createRefund", () => {
  const refund = (send: typeof fetch) =>
    createRefund({
      fetch: send,
      secretKey: "sk",
      paymentIntent: "pi_1",
      amountCents: 100,
      idempotencyKey: "refund-1",
      metadata: {},
    });
  const status = (code: number) =>
    Response.json({ error: { message: `said ${code}` } }, { status: code });

  it("is one refund, asked for twice with the same key", async () => {
    const { send, keys } = service(lost, Response.json({ id: "re_1" }));
    expect(await settle(refund(send))).toEqual({ id: "re_1" });
    expect(keys).toEqual(["refund-1", "refund-1"]);
  });

  it("asks again while the first try is still being worked on (409)", async () => {
    const { send } = service(status(409), Response.json({ id: "re_1" }));
    expect(await settle(refund(send))).toEqual({ id: "re_1" });
  });

  it("says it doesn't know when Stripe may have made it", async () => {
    for (const answers of [[lost], [status(500)], [status(500), status(429)]]) {
      const { send } = service(...answers);
      expect(await settle(refund(send))).toBeInstanceOf(RefundUnknownError);
      expect(send).toHaveBeenCalledTimes(2);
    }
  });

  it("says it wasn't made when Stripe never looked at it, or refused", async () => {
    for (const [code, calls] of [
      [429, 2],
      [400, 1],
    ] as const) {
      const { send } = service(status(code));
      const error = await settle(refund(send));
      expect(error).toMatchObject({ message: `said ${code}` });
      expect(error).not.toBeInstanceOf(RefundUnknownError);
      expect(send).toHaveBeenCalledTimes(calls);
    }
  });
});

describe("the welcome email", () => {
  it("is sent again only with the key that makes it one email", async () => {
    const { send, keys } = service(lost, Response.json({ id: "e1" }));
    await settle(
      sendWithResend(
        {
          apiKey: "k",
          from: "a@example.com",
          replyTo: "b@example.com",
          site: "https://a.example",
          dailyMax: 1,
          fetch: send,
        },
        "c@example.com",
        { subject: "s", text: "t", html: "h" },
        "welcome-u1",
      ),
    );
    expect(keys).toEqual(["welcome-u1", "welcome-u1"]);
  });
});

it("asks IndexNow once more after a server error", async () => {
  const { send } = service(
    new Response("", { status: 503 }),
    new Response("", { status: 200 }),
  );
  const result = await settle(
    submitIndexNow({
      key: "k",
      site: "https://a.example",
      urls: ["https://a.example/"],
      fetch: send,
    }),
  );
  expect(result).toMatchObject({ ok: true });
  expect(send).toHaveBeenCalledTimes(2);
});

it("never asks for a drawing twice: it may have been billed", async () => {
  const { send } = service(new Response("", { status: 503 }));
  await settle(drawPicture("a harp", { apiKey: "k", model: "m", fetch: send }));
  expect(send).toHaveBeenCalledTimes(1);
});
