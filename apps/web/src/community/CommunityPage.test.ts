import { expect, it, vi } from "vitest";
import { find, mount } from "../testing/mini-react";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../testing/mini-react")).hooks,
}));
const query = vi.hoisted(() => ({ now: new URLSearchParams() }));
vi.mock("react-router", async (original) => ({
  ...(await original<typeof import("react-router")>()),
  useNavigate: () => () => {},
  useSearchParams: () => [query.now, () => {}],
}));
vi.mock("../app/interaction/dialogs/ConfirmDialog", () => ({
  useConfirm: () => ({ confirm: async () => true, dialog: null }),
}));
vi.mock("../tool/useDeleteTool", () => ({
  useDeleteTool: () => ({ deleteTool: async () => true, dialog: null }),
}));
vi.mock("../app/page-meta", () => ({
  usePageMeta: () => {},
  shareImage: () => "",
}));
vi.mock("../art/Art", async (original) => ({
  ...(await original<typeof import("../art/Art")>()),
  useNoDrawings: () => true,
}));
vi.mock("./pages-shown", () => ({
  pagesShown: () => 1,
  keepPagesShown: () => {},
}));
const community = vi.hoisted(() => {
  const entry = (id: string, ownerId: string) => ({
    id,
    ownerId,
    toolId: id,
    ownerName: ownerId,
    title: id,
    description: "",
    category: "Rhythm",
    updatedAt: 1,
    version: 1,
  });
  const list = Array.from({ length: 200 }, (_, i) => entry(`new-${i}`, "ana"));
  return {
    scope: "account",
    canWrite: () => true,
    cards: async () => list,
    listBy: async () => [entry("old-one", "me")],
    summary: async () => ({ average: null, count: 0 }),
    unpublish: async () => {},
  };
});
vi.mock("../app/services", () => ({
  useServices: () => services,
}));
const services = vi.hoisted(() => ({
  community,
  user: { id: "me", isGuest: false },
  tools: { get: async () => ({}) },
}));
vi.mock("../services/community/community", async (original) => ({
  ...(await original<typeof import("../services/community/community")>()),
  sweepOrphansOnce: async () => [],
}));

import { CommunityPage } from "./CommunityPage";

const said = (root: unknown, words: string) =>
  find(root, (e) => JSON.stringify(e.props.children)?.includes(words) ?? false);

it("your own tool is among your published ones, however many newer tools there are", async () => {
  const page = mount(() => CommunityPage());
  await page.settle();
  const yours = () =>
    find(page.result, (e) => Array.isArray(e.props.mine))!.props;
  expect((yours().mine as { id: string }[]).map((t) => t.id)).toEqual([
    "old-one",
  ]);
  (yours().onUnpublish as (tool: unknown) => void)(
    (yours().mine as unknown[])[0],
  );
  await page.settle();
  expect(yours().mine).toEqual([]);
});

it("a search that finds nothing says how many tools it looked through", async () => {
  query.now = new URLSearchParams("q=zither");
  const page = mount(() => CommunityPage());
  await page.settle();
  expect(
    said(page.result, "No match among the 200 newest tools."),
  ).toBeTruthy();
});
