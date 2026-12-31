import { beforeEach, expect, it, vi } from "vitest";
import { find, mount } from "../testing/mini-react";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../testing/mini-react")).hooks,
  useReducer: (_reduce: unknown, first: unknown) => [first, () => {}],
  useSyncExternalStore: (_subscribe: unknown, read: () => unknown) => read(),
}));
const fake = vi.hoisted(() => ({
  user: { id: "u1", isGuest: false },
  auth: { idToken: (): Promise<string | null> => Promise.resolve("token") },
  askHelp: vi.fn(),
}));
vi.mock("../app/services", () => ({
  useServices: () => ({ auth: fake.auth, user: fake.user }),
}));
vi.mock("../app/settings/settings", () => ({
  useUserSettings: () => ({ settings: { aiOff: false } }),
}));
vi.mock("./offered", () => ({ useHelpOffered: () => true }));
vi.mock("../app/account/useWarmAppCheck", () => ({ useWarmAppCheck: () => {} }));
vi.mock("react-router", async (original) => ({
  ...(await original<typeof import("react-router")>()),
  useLocation: () => ({ pathname: "/" }),
}));
vi.mock("../services/ai/help", () => ({
  askHelp: fake.askHelp,
  fetchCredits: async () => null,
  helpAvailable: () => true,
}));
vi.mock("./snapshot", () => ({
  readPage: () => ({ text: "", refs: new Map() }),
}));

import { ConnectionLost } from "../services/ai/builds/run-recovery";
import { HelpPanel } from "./HelpPanel";
import { clearHelp, helpState, openHelp } from "./store";

beforeEach(() => {
  vi.stubGlobal("document", {
    title: "Practice Lab",
    documentElement: { dataset: {} },
  });
  clearHelp();
  fake.user = { id: "u1", isGuest: false };
  fake.auth = { idToken: async () => "token" };
  fake.askHelp.mockReset();
});

async function ask() {
  openHelp("How do I loop?");
  const panel = mount(() => HelpPanel());
  await panel.settle();
  await panel.settle();
  const box = find(
    panel.result,
    (e) => e.props["data-testid"] === "help-input",
  )!;
  return { card: helpState().messages.at(-1), typed: box.props.value };
}

it("doesn't ask a signed-in person to sign in when their sign-in couldn't be checked", async () => {
  fake.auth = {
    idToken: () =>
      Promise.reject(
        Object.assign(new Error("Firebase: Error."), {
          code: "auth/network-request-failed",
        }),
      ),
  };
  const { card, typed } = await ask();
  expect(card).toMatchObject({ card: "error" });
  expect(card?.text).toMatch(/^Practice Lab couldn't be reached/);
  expect(typed).toBe("How do I loop?");
});

it("still asks a guest to sign in", async () => {
  fake.user = { id: "guest", isGuest: true };
  expect((await ask()).card).toMatchObject({ card: "sign-in" });
});

it("gives the question back when its answer fails", async () => {
  fake.askHelp.mockRejectedValue(new ConnectionLost());
  const { card, typed } = await ask();
  expect(card).toMatchObject({ card: "error" });
  expect(typed).toBe("How do I loop?");
});

it("sends a question asked again after a failure only once", async () => {
  fake.askHelp.mockRejectedValue(new ConnectionLost());
  await ask();
  await ask();
  expect(fake.askHelp).toHaveBeenCalledTimes(2);
  expect(fake.askHelp.mock.calls[1]![0].messages).toEqual([
    { role: "user", text: "How do I loop?" },
  ]);
});
