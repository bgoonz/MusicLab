import { beforeEach, expect, it, vi } from "vitest";
import { find, mount } from "../../testing/mini-react";

// After "Move to my account", every list on the page is read again (R10-2-1, R10-2-3).
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../../testing/mini-react")).hooks,
}));
const services = vi.hoisted(() => {
  const list = vi.fn(async (): Promise<unknown[]> => []);
  return {
    list,
    all: {
      lessons: { list },
      videos: { list },
      playlists: { list },
      user: { id: "u1", isGuest: false },
    },
  };
});
vi.mock("../../app/services", () => ({ useServices: () => services.all }));
vi.mock("../../app/page-meta", () => ({ usePageMeta: () => {} }));
vi.mock("../../app/interaction/dialogs/ConfirmDialog", () => ({
  useConfirm: () => ({ confirm: async () => true, dialog: null }),
}));

import { MoveBanner } from "../../app/account/move-to-account";
import { LessonsPage } from "../../lessons/LessonsPage";
import { PlaylistLibrary } from "../../videos/PlaylistLibrary";
import { YouTubeLibraryPage } from "../your-tools/YouTubeLibraryPage";
import { AppHome } from "./AppHome";

beforeEach(() => void services.list.mockClear());

const pressMove = (page: unknown) =>
  (find(page, (e) => e.type === MoveBanner)!.props.onMoved as () => void)();

it("the app's home starts afresh, and only then", () => {
  const key = (attempt: number) => AppHome({ attempt }).key;
  expect(key(0)).toBe(key(0));
  expect(key(1)).not.toBe(key(0));
});

it("Lessons offers the move, and lists the lessons after it", async () => {
  const page = mount(() => LessonsPage());
  await page.settle();
  expect(services.list).toHaveBeenCalledTimes(1);
  pressMove(page.result);
  await page.settle();
  expect(services.list).toHaveBeenCalledTimes(2);
});

it("the YouTube library offers it too, and reads its videos and playlists again", async () => {
  const Library = YouTubeLibraryPage().type as () => unknown;
  const page = mount(() => Library());
  await page.settle();
  const playlists = () =>
    find(page.result, (e) => e.type === PlaylistLibrary)!.props as Parameters<
      typeof PlaylistLibrary
    >[0];
  expect(services.list).toHaveBeenCalledTimes(1);
  const before = playlists();
  pressMove(page.result);
  await page.settle();
  expect(services.list).toHaveBeenCalledTimes(2);
  const after = playlists();

  services.list.mockClear();
  let props = before;
  const lists = mount(() => PlaylistLibrary(props));
  await lists.settle();
  props = after;
  lists.render();
  await lists.settle();
  expect(services.list).toHaveBeenCalledTimes(2);
});
