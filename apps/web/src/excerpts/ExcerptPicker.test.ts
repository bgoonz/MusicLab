import { beforeEach, expect, it, vi } from "vitest";
import { find, mount } from "../testing/mini-react";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../testing/mini-react")).hooks,
}));
const excerpts = vi.hoisted(() => ({
  list: vi.fn(),
  get: vi.fn(),
  save: vi.fn(),
}));
const services = vi.hoisted(() => ({ excerpts }));
vi.mock("../app/services", () => ({ useServices: () => services }));
vi.mock("../app/interaction/dialogs/ConfirmDialog", () => ({
  useConfirm: () => ({ confirm: async () => true, dialog: null }),
}));
vi.mock("../files/opening/pick", () => ({ FromMyFiles: () => null }));

const loadLibrary = vi.hoisted(() => vi.fn());
vi.mock("./score-library", async (original) => ({
  ...(await original<typeof import("./score-library")>()),
  loadLibrary,
}));

import { TryAgain } from "../ui";
import { newExcerptRecord } from "../services/lessons/excerpts";
import { parseTextTab } from "./text-tab";
import { ExcerptPicker } from "./ExcerptPicker";

beforeEach(() => {
  excerpts.list.mockReset();
  vi.stubGlobal("localStorage", {
    getItem: () => null,
    setItem: () => {
      throw new Error("QuotaExceededError");
    },
    removeItem: () => {},
  });
});

const open = async () => {
  const onChange = vi.fn();
  const page = mount(() => ExcerptPicker({ toolKey: "template:x", onChange }));
  await page.settle();
  return { onChange, page };
};

it("starts the tool on its own music when the saved passages can't be read, and says so", async () => {
  excerpts.list.mockRejectedValue(new Error("no storage"));
  const { onChange, page } = await open();
  expect(onChange).toHaveBeenCalledWith(null);
  expect(
    find(page.result, (e) => e.props.role === "alert")?.props.children,
  ).toBeTruthy();
});

it("reads the passages again on Try again", async () => {
  excerpts.list.mockRejectedValueOnce(new Error("no storage"));
  const { page } = await open();
  excerpts.list.mockResolvedValue([]);
  (
    find(page.result, (e) => e.type === TryAgain)!.props.onRetry as () => void
  )();
  await page.settle();
  expect(excerpts.list).toHaveBeenCalledTimes(2);
  expect(find(page.result, (e) => e.props.role === "alert")).toBeNull();
});

it("asks for the library again after it couldn't be read", async () => {
  excerpts.list.mockResolvedValue([]);
  loadLibrary.mockResolvedValue([]);
  const { page } = await open();
  const press = async (testId: string) => {
    const button = find(page.result, (e) => e.props["data-testid"] === testId)!;
    (button.props.onClick as () => void)();
    await page.settle();
  };
  await press("excerpt-library");
  expect(loadLibrary).toHaveBeenCalledTimes(1);
  (
    find(page.result, (e) => e.type === TryAgain)!.props.onRetry as () => void
  )();
  await page.settle();
  expect(loadLibrary).toHaveBeenCalledTimes(2);
  // Closed and opened: once more.
  await press("excerpt-library");
  await press("excerpt-library");
  expect(loadLibrary).toHaveBeenCalledTimes(3);
});

it("chooses a passage even when the choice can't be remembered", async () => {
  excerpts.list.mockResolvedValue([]);
  const { page } = await open();
  const menu = find(page.result, (e) => e.type === "select")!;
  const choose = menu.props.onChange as (event: unknown) => void;
  expect(() => choose({ target: { value: "a" } })).not.toThrow();
});

it("changing the bars of a passage deleted elsewhere doesn't bring it back", async () => {
  const strings = ["e", "B", "G", "D", "A", "E"];
  const tab = strings.map((name) => `${name}|--0-2-3-|--0-2-3-|`).join("\n");
  const part = parseTextTab(tab).parts[0]!;
  const record = {
    ...newExcerptRecord("me", {
      title: "Bridge",
      pieceTitle: "Tune",
      fileName: "tune.xml",
      part,
      from: 0,
      to: 1,
    }),
    id: "e1",
  };
  excerpts.list.mockResolvedValue([record]);
  excerpts.get.mockResolvedValue(null);
  const { page } = await open();
  const press = async (is: (props: Record<string, unknown>) => boolean) => {
    const button = find(page.result, (e) => is(e.props))!;
    (button.props.onClick as () => void)();
    await page.settle();
  };
  const menu = find(page.result, (e) => e.type === "select")!;
  (menu.props.onChange as (event: unknown) => void)({
    target: { value: "e1" },
  });
  await page.settle();
  await press((props) => props.children === "Change bars");
  await press((props) => props["data-testid"] === "excerpt-save");
  expect(excerpts.get).toHaveBeenCalledWith("e1");
  expect(excerpts.save).not.toHaveBeenCalled();
  expect(
    find(page.result, (e) => e.props.role === "alert")?.props.children,
  ).toMatch(/was deleted/);
});
