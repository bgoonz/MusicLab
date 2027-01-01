import type { HelpEvent, HelpRequest } from "@practice-lab/protocol";
import { expect, it, vi } from "vitest";

let last: HelpEvent;
vi.mock("./builds/generation", () => ({
  FREE_API: "https://worker.test",
  postStream: async (
    _url: string,
    _body: unknown,
    _signal: AbortSignal,
    _onEvent: unknown,
    done: (event: HelpEvent) => unknown,
  ) => done(last),
}));
vi.mock("../sign-in/app-check", () => ({ appCheckHeaders: async () => ({}) }));

import { askHelp } from "./help";

const ask = () =>
  askHelp({} as HelpRequest, "token", new AbortController().signal, () => {});

it("says the credits the Worker charged, at least one, and nothing when it couldn't tell", async () => {
  const cost = { paid: true, credits: 3, chargedMicro: 21_000 } as const;
  last = { type: "answer", text: "Here.", cost };
  expect(await ask()).toEqual({ text: "Here.", credits: 3 });
  last = { ...last, cost: { ...cost, credits: 0, chargedMicro: 900 } };
  expect((await ask()).credits).toBe(1);
  last = { type: "answer", text: "Here." };
  expect(await ask()).toEqual({ text: "Here." });
});
