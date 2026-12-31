import { expect, it, vi } from "vitest";
import { mount } from "../../testing/mini-react";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../../testing/mini-react")).hooks,
}));
const auth = vi.hoisted(() => ({
  idToken: () => Promise.reject(new Error("No connection.")),
}));
vi.mock("../../app/services", () => ({ useServices: () => ({ auth }) }));

import { AdminChat } from "./AdminChat";

it("says why when signing in for the chat fails, instead of loading for good", async () => {
  const store = { getItem: () => null, setItem: () => {} };
  vi.stubGlobal("sessionStorage", store);
  vi.stubGlobal("localStorage", store);
  const chat = mount(AdminChat);
  await chat.settle();
  await chat.settle();
  expect(JSON.stringify(chat.result)).toContain("No connection.");
});
