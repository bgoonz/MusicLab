import { expect, it, vi } from "vitest";
import { find, mount } from "../testing/mini-react";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../testing/mini-react")).hooks,
}));
vi.mock("react-router", async (original) => ({
  ...(await original<typeof import("react-router")>()),
  useNavigate: () => () => {},
  useParams: () => ({ postId: "p1" }),
}));
const confirm = vi.hoisted(() => vi.fn(async () => false));
vi.mock("../app/interaction/dialogs/ConfirmDialog", () => ({
  useConfirm: () => ({ confirm, dialog: null }),
}));
vi.mock("../app/page-meta", () => ({ usePageMeta: () => {} }));
vi.mock("../community/blocking", () => ({
  canBlock: () => false,
  useBlocking: () => ({ isBlocked: () => false, unblock: () => {} }),
  useBlockPerson: () => ({ dialog: null, askToBlock: async () => true }),
}));
const services = vi.hoisted(() => ({
  db: {},
  user: { id: "me", isGuest: false },
  auth: { canSignIn: true },
  community: {},
}));
vi.mock("../app/services", () => ({ useServices: () => services }));
const deleteComment = vi.hoisted(() => vi.fn(async () => {}));
vi.mock("../services/community/public-profiles", async (original) => ({
  ...(await original<typeof import("../services/community/public-profiles")>()),
  getPost: async () => ({
    id: "p1",
    uid: "me",
    username: "me",
    displayName: "Me",
    title: "A post",
    body: "",
    toolIds: [],
    youtube: "",
    status: "published",
    createdAt: 1,
    updatedAt: 1,
  }),
  getProfileByUid: async () => ({ uid: "me" }),
  listComments: async () =>
    [
      ["mine", "me", null],
      ["answered", "me", null],
      ["theirs", "ana", "answered"],
    ].map(([id, uid, parentId]) => ({
      id,
      uid,
      parentId,
      name: uid,
      text: id,
      createdAt: 1,
    })),
  deleteComment,
}));

vi.stubGlobal("window", globalThis);
import { PostPage } from "./PostPages";

it("asks before deleting someone else's comment or one with replies: it can't be brought back", async () => {
  const page = mount(() => PostPage());
  await page.settle();
  const press = async (id: string) => {
    const line = find(
      page.result,
      (e) => (e.props.comment as { id?: string } | undefined)?.id === id,
    )!;
    (line.props.onRemove as () => void)();
    await page.settle();
  };
  await press("answered");
  await press("theirs");
  expect(confirm).toHaveBeenCalledTimes(2);
  expect(deleteComment).not.toHaveBeenCalled();
  await press("mine");
  expect(confirm).toHaveBeenCalledTimes(2);
  expect(deleteComment).toHaveBeenCalledWith(services.db, "p1", "mine");
  confirm.mockResolvedValueOnce(true);
  await press("theirs");
  expect(deleteComment).toHaveBeenLastCalledWith(services.db, "p1", "theirs");
});
