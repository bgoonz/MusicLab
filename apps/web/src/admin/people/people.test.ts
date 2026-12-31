import { beforeEach, expect, it, vi } from "vitest";
import { find, mount } from "../../testing/mini-react";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../../testing/mini-react")).hooks,
}));
const db = vi.hoisted(() => ({
  admins: [] as string[],
  setDoc: vi.fn(),
  signIn: vi.fn(async () => {}),
  promotion: null as null | {
    read: (saved: unknown) => void;
    failed: () => void;
  },
}));
vi.mock("firebase/firestore", async (original) => ({
  ...(await original<typeof import("firebase/firestore")>()),
  doc: () => ({}),
  getDoc: async () => ({ data: () => ({ adminEmails: [...db.admins] }) }),
  setDoc: db.setDoc,
  arrayUnion: (email: string) => ({ add: email }),
  arrayRemove: (email: string) => ({ remove: email }),
}));
vi.mock("../../app/services", () => ({
  useServices: () => ({ user: { id: "u", email: "me@example.test" } }),
}));
vi.mock("../../app/interaction/dialogs/ConfirmDialog", () => ({
  useConfirm: () => ({ confirm: async () => true, dialog: null }),
}));
vi.mock("../AdminHome", () => ({ useOverview: () => null }));
vi.mock("../AdminGrids", () => ({
  AdminsGrid: () => null,
  RewardsGrid: () => null,
}));
vi.mock("../audit-log", () => ({ logAdminAction: async () => {} }));
vi.mock("../fresh-sign-in", () => ({ useFreshSignIn: () => db.signIn }));
vi.mock("../../services/community/moderation", () => ({
  setPromotion: async () => {},
  watchPromotion: (
    _db: unknown,
    read: (saved: unknown) => void,
    failed: () => void,
  ) => {
    db.promotion = { read, failed };
    return () => {};
  },
}));

import { AdminsGrid } from "../AdminGrids";
import { Admins } from "./Admins";
import { PromotionEditor } from "./FeedbackRewards";

const DB = {} as never;

beforeEach(() => {
  db.admins = ["gone@example.test", "stays@example.test"];
  db.setDoc.mockReset();
  db.setDoc.mockImplementation(
    async (_ref, fields: { adminEmails: { add: string } }) =>
      void db.admins.push(fields.adminEmails.add),
  );
});

const openAdmins = async () => {
  const page = mount(() => Admins({ db: DB }));
  await page.settle();
  const input = () => find(page.result, (e) => e.type === "input")!.props;
  const add = async (email: string) => {
    (input().onChange as (event: unknown) => void)({
      target: { value: email },
    });
    await page.settle();
    const form = find(page.result, (e) => e.type === "form")!;
    (form.props.onSubmit as (event: unknown) => void)({
      preventDefault: () => {},
    });
    await page.settle();
    await page.settle();
  };
  const listed = () =>
    (
      find(page.result, (e) => e.type === AdminsGrid)!.props.rows as {
        email: string;
      }[]
    ).map((row) => row.email);
  return { add, input, listed };
};

it("adding an admin doesn't bring back one another admin removed meanwhile", async () => {
  const { add, listed } = await openAdmins();
  db.admins = ["stays@example.test"];
  await add("new@example.test");
  expect(db.setDoc.mock.calls[0]!.slice(1)).toEqual([
    { adminEmails: { add: "new@example.test" } },
    { merge: true },
  ]);
  expect(listed()).not.toContain("gone@example.test");
  expect(listed()).toContain("new@example.test");
});

it("keeps the address typed when it couldn't be saved", async () => {
  const { add, input } = await openAdmins();
  db.setDoc.mockRejectedValueOnce(new Error("permission-denied"));
  await add("new@example.test");
  expect(input().value).toBe("new@example.test");
});

it("the feedback banner can't be saved over until the saved one is read", async () => {
  const editor = mount(() => PromotionEditor({ db: DB }));
  await editor.settle();
  const button = (id: string) =>
    find(editor.result, (e) => e.props["data-testid"] === id)?.props;
  expect(button("promotion-publish")!.disabled).toBe(true);
  db.promotion!.failed();
  await editor.settle();
  expect(button("promotion-publish")!.disabled).toBe(true);
  db.promotion!.read({ text: "Hi", linkText: "Go", active: true });
  await editor.settle();
  expect(button("promotion-publish")!.disabled).toBe(false);
  expect(button("promotion-hide")).toBeTruthy();
});
