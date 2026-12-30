import { expect, it, vi } from "vitest";
import { find, mount } from "../../testing/mini-react";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../../testing/mini-react")).hooks,
}));
vi.mock("react-router", async (original) => ({
  ...(await original<typeof import("react-router")>()),
  useNavigate: () => () => {},
}));
// Any language but English.
vi.mock("../../i18n", async (original) => ({
  ...(await original<typeof import("../../i18n")>()),
  t: (english: string) => `«${english}»`,
  tn: (count: number) => `«${count}»`,
}));

const services = vi.hoisted(() => {
  const none = { list: async () => [] };
  return {
    user: { id: "u1", isGuest: false },
    tools: {},
    community: { canWrite: () => false },
    device: {
      tools: { list: async () => [{ id: "t1" }] },
      lessons: none,
      routines: none,
      sessions: none,
      calendar: none,
      excerpts: none,
      videos: none,
      playlists: none,
      scores: none,
      memory: none,
    },
  };
});
vi.mock("../../app/services", async (original) => ({
  ...(await original<typeof import("../../app/services")>()),
  useServices: () => services,
}));
vi.mock("../../app/ai/ai", async (original) => ({
  ...(await original<typeof import("../../app/ai/ai")>()),
  useAi: () => ({ canPay: { build: {} }, keySource: "none" }),
  useFreeOffer: () => null,
}));
vi.mock("../../app/settings/settings", async (original) => ({
  ...(await original<typeof import("../../app/settings/settings")>()),
  useAiOff: () => true,
  useBetaShown: () => false,
  useUserSettings: () => ({ settings: { betaFeatures: [] } }),
}));
vi.mock("../../app/page-meta", async (original) => ({
  ...(await original<typeof import("../../app/page-meta")>()),
  shareImage: () => "",
  usePageMeta: () => {},
}));
// It reads a list only the Vite build makes.
vi.mock("../templates/TemplatesPage", () => ({
  templatePath: () => "",
  matchesQuery: () => true,
}));
const moveDeviceTools = vi.hoisted(() => vi.fn());
vi.mock("../../services/account/move", async (original) => ({
  ...(await original<typeof import("../../services/account/move")>()),
  otherProgressCount: async () => 0,
  moveDeviceTools,
}));

import { LibraryPage } from "../LibraryPage";

it("offers Move to my account again after a move failed, in every language", async () => {
  vi.stubGlobal("localStorage", {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {},
  });
  let fail: (error: Error) => void = () => {};
  moveDeviceTools.mockImplementation(
    () => new Promise((_, reject) => (fail = reject)),
  );
  const page = mount(() => LibraryPage());
  await page.settle();
  const button = () =>
    find(page.result, (e) => e.props.children === "«Move to my account»")!
      .props;
  (button().onClick as () => void)();
  await page.settle();
  expect(button().disabled).toBe(true);
  fail(new Error("offline"));
  await page.settle();
  expect(button().disabled).toBe(false);
});
