/**
 * firestore.rules against the Firestore emulator. Run with `npm run test:rules` (needs Java), which starts
 * the emulator with the real rules; in the ordinary `vitest run` these tests are skipped.
 *
 * Each person is a Firebase client signed in with an emulator-only mock token, so this never reaches the
 * real project (the project id starts with "demo-").
 */
import { deleteApp, initializeApp, type FirebaseApp } from "firebase/app";
import {
  collection,
  collectionGroup,
  connectFirestoreEmulator,
  deleteDoc,
  deleteField,
  disableNetwork,
  doc,
  enableNetwork,
  getDoc,
  getDocs,
  increment,
  initializeFirestore,
  query,
  setDoc,
  terminate,
  updateDoc,
  waitForPendingWrites,
  where,
  writeBatch,
  type Firestore,
} from "firebase/firestore";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { parseToolFile } from "@practice-lab/protocol";
import { COUNTERS } from "./analytics/analytics";
import { addToCounters, readDocs } from "./firestore/public-docs";
import {
  firestoreSwapCard,
  swapPictures,
} from "../admin/pictures/picture-swap";
import { addAdmin, readAdmins, removeAdmin } from "../admin/people/admin-list";
import {
  loadRatings,
  saveRating,
} from "../admin/sound-review/sound-review-store";
import type { AppUser } from "./sign-in/auth";
import {
  FirestoreCommunity,
  communityKey,
  publishVersion,
  publishedId,
} from "./community/community";
import { emptyWeek } from "./practice/calendar/calendar";
import { deleteEverything } from "./data";
import { deleteAccountInOrder } from "./account/delete-account";
import { freePlayRecord } from "./practice/free-play";
import { RoutinesWithEdits } from "./practice/routines/routine-edits";
import { newDrill, newRoutine } from "./practice/routines/routines";
import {
  addComment,
  anonymizeComments,
  deleteComment,
  deletePost,
  deletePublicProfile,
  savePost,
  saveProfile,
  type Post,
} from "./community/public-profiles";
import { createAccountStorage } from "./firestore/firestore";
import {
  addSegment,
  addSignal,
  claimSession,
  createRoom,
  deleteMyRooms,
  endRoom,
  joinRoom,
  listMyRooms,
  newSessionId,
  releaseSession,
  setAnswer,
  setOffer,
  setRecordingBy,
} from "./lessons/live";
import { deleteSentRecaps } from "./practice/routines/shared-routines";

const HOST = process.env.FIRESTORE_EMULATOR_HOST;
const PROJECT = process.env.GCLOUD_PROJECT ?? "demo-practice-lab";

const apps: FirebaseApp[] = [];
const dbs: Firestore[] = [];

/** A Firestore client as `uid` (signed in), or as a guest (null). */
/** Signed in just now with Google, unless `minutesAgo` and `provider` say otherwise ("custom": from a sign-in link). */
function as(
  uid: string | null,
  email?: string,
  minutesAgo = 0,
  provider: "google.com" | "custom" = "google.com",
): Firestore {
  const app = initializeApp(
    { projectId: PROJECT, apiKey: "demo-key" },
    `rules-${uid ?? "guest"}-${apps.length}`,
  );
  apps.push(app);
  const db = initializeFirestore(app, {});
  const [host = "127.0.0.1", port] = HOST!.split(":");
  connectFirestoreEmulator(
    db,
    host,
    Number(port),
    uid
      ? {
          mockUserToken: {
            user_id: uid,
            auth_time: Math.floor(Date.now() / 1000) - minutesAgo * 60,
            firebase: { sign_in_provider: provider, identities: {} },
            ...(email ? { email, email_verified: true } : {}),
          },
        }
      : undefined,
  );
  dbs.push(db);
  return db;
}

/** An admin added on the admin page (admin/config.adminEmails), seeded past the rules. */
async function listedAdmin(
  minutesAgo = 0,
  provider: "google.com" | "custom" = "google.com",
) {
  const email = "admin@example.test";
  const response = await fetch(
    `http://${HOST}/v1/projects/${PROJECT}/databases/(default)/documents/admin/config`,
    {
      method: "PATCH",
      headers: {
        Authorization: "Bearer owner",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        fields: {
          adminEmails: { arrayValue: { values: [{ stringValue: email }] } },
        },
      }),
    },
  );
  expect(response.ok).toBe(true);
  return as("the-admin", email, minutesAgo, provider);
}

/** The least a published tool's manifest holds. */
const MANIFEST = {
  id: "drill-abc",
  version: 1,
  sdkVersion: "0",
  title: "Drill",
  category: "Rhythm",
};

/** Writes a document past the rules (the emulator's owner token), for set-up only. */
async function seed(path: string, fields: Record<string, string>) {
  const response = await fetch(
    `http://${HOST}/v1/projects/${PROJECT}/databases/(default)/documents/${path}`,
    {
      method: "PATCH",
      headers: {
        Authorization: "Bearer owner",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        fields: Object.fromEntries(
          Object.entries(fields).map(([k, v]) => [k, { stringValue: v }]),
        ),
      }),
    },
  );
  expect(response.ok).toBe(true);
}

/** A Firestore REST value for a plain JSON value (whole numbers as integers). */
function restValue(value: unknown): Record<string, unknown> {
  if (value === null) return { nullValue: null };
  if (typeof value === "boolean") return { booleanValue: value };
  if (typeof value === "number")
    return Number.isInteger(value)
      ? { integerValue: String(value) }
      : { doubleValue: value };
  if (typeof value === "string") return { stringValue: value };
  if (Array.isArray(value))
    return { arrayValue: { values: value.map(restValue) } };
  return {
    mapValue: {
      fields: Object.fromEntries(
        Object.entries(value as Record<string, unknown>).map(([k, v]) => [
          k,
          restValue(v),
        ]),
      ),
    },
  };
}

/** Like seed, for any JSON values (numbers, booleans, lists, maps). */
async function seedValues(path: string, fields: Record<string, unknown>) {
  const response = await fetch(
    `http://${HOST}/v1/projects/${PROJECT}/databases/(default)/documents/${path}`,
    {
      method: "PATCH",
      headers: {
        Authorization: "Bearer owner",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        fields: Object.fromEntries(
          Object.entries(fields).map(([k, v]) => [k, restValue(v)]),
        ),
      }),
    },
  );
  expect(response.ok).toBe(true);
}

/** How many documents a collection holds, read past the rules. */
async function pastRules(path: string): Promise<number> {
  const response = await fetch(
    `http://${HOST}/v1/projects/${PROJECT}/databases/(default)/documents/${path}`,
    { headers: { Authorization: "Bearer owner" } },
  );
  expect(response.ok).toBe(true);
  return (
    ((await response.json()) as { documents?: unknown[] }).documents?.length ??
    0
  );
}

async function denied(promise: Promise<unknown>) {
  await expect(promise).rejects.toMatchObject({ code: "permission-denied" });
}

const OWNER = "alice";
const OTHER = "bob";
const ID = "mem-0123456789abcdef0123456789abcdef";

/** An item as FirestoreMemoryRepository.save writes it. */
function item(overrides: Record<string, unknown> = {}) {
  return {
    id: ID,
    ownerId: OWNER,
    tool: "score-player",
    shelf: "scores",
    name: "Trio",
    json: JSON.stringify({ speed: 80 }),
    size: 13,
    file: { name: "trio.musicxml", type: "application/xml", size: 502 },
    createdAt: 1_765_000_000_000,
    updatedAt: 1_765_000_000_000,
    ...overrides,
  };
}

describe.skipIf(!HOST)("firestore.rules (emulator)", () => {
  let alice: Firestore;
  let bob: Firestore;
  let guest: Firestore;

  beforeEach(async () => {
    const response = await fetch(
      `http://${HOST}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`,
      { method: "DELETE" },
    );
    expect(response.ok).toBe(true);
    alice ??= as(OWNER);
    bob ??= as(OTHER);
    guest ??= as(null);
  });

  afterAll(async () => {
    await Promise.all(dbs.map((db) => terminate(db)));
    await Promise.all(apps.map((app) => deleteApp(app)));
  });

  const mine = (db: Firestore, id = ID, uid = OWNER) =>
    doc(db, "users", uid, "memory", id);

  describe("users/{uid}/memory", () => {
    it("the owner writes, reads, lists, queries by tool, updates and deletes their own items", async () => {
      await setDoc(mine(alice), item());
      expect((await getDoc(mine(alice))).data()).toEqual(item());
      await setDoc(
        mine(alice, "mem-second0000"),
        item({ id: "mem-second0000", file: null, tool: "community:abc-riffs" }),
      );
      expect(
        (await getDocs(collection(alice, "users", OWNER, "memory"))).size,
      ).toBe(2);
      const forTool = await getDocs(
        query(
          collection(alice, "users", OWNER, "memory"),
          where("tool", "==", "score-player"),
        ),
      );
      expect(forTool.docs.map((d) => d.id)).toEqual([ID]);
      await setDoc(
        mine(alice),
        item({ name: "Trio, slow", updatedAt: 1_765_000_000_500 }),
      );
      await updateDoc(mine(alice), { json: "{}", size: 2 });
      await deleteDoc(mine(alice));
      expect((await getDoc(mine(alice))).exists()).toBe(false);
    });

    it("another signed-in person can't read, list, write or delete them", async () => {
      await setDoc(mine(alice), item());
      await denied(getDoc(mine(bob)));
      await denied(getDocs(collection(bob, "users", OWNER, "memory")));
      await denied(setDoc(mine(bob), item({ name: "Mine now" })));
      await denied(
        setDoc(mine(bob, "mem-bobwasere1"), item({ id: "mem-bobwasere1" })),
      );
      // Writing into their own space with the owner's id in it fails too.
      await denied(setDoc(mine(bob, ID, OTHER), item({ ownerId: OWNER })));
      await denied(deleteDoc(mine(bob)));
      expect((await getDoc(mine(alice))).data()).toEqual(item());
    });

    it("a guest can't read, list, write or delete them", async () => {
      await setDoc(mine(alice), item());
      await denied(getDoc(mine(guest)));
      await denied(getDocs(collection(guest, "users", OWNER, "memory")));
      await denied(
        setDoc(mine(guest, "mem-guest0000"), item({ id: "mem-guest0000" })),
      );
      await denied(deleteDoc(mine(guest)));
    });

    it("nobody reads memory across accounts with a collection-group query, admins included", async () => {
      await setDoc(mine(alice), item());
      await denied(getDocs(collectionGroup(bob, "memory")));
      const admin = await listedAdmin();
      await denied(getDocs(collectionGroup(admin, "memory")));
      await denied(getDoc(mine(admin)));
    });

    it("item ids are the app's own (mem- and 8–40 lower-case letters or digits) and match the item", async () => {
      for (const id of [
        "mem-short",
        "MEM-0123456789",
        "mem-ABCDEF012345",
        "x-0123456789ab",
        `mem-${"a".repeat(41)}`,
      ]) {
        await denied(setDoc(mine(alice, id), item({ id })));
      }
      await setDoc(
        mine(alice, `mem-${"a".repeat(40)}`),
        item({ id: `mem-${"a".repeat(40)}` }),
      );
      await denied(
        setDoc(mine(alice, "mem-aaaaaaaa1"), item({ id: "mem-aaaaaaaa2" })),
      );
    });

    it("holds the size limits: name 120, data 100,000, file name 120, type 100, file 10 MB", async () => {
      await setDoc(
        mine(alice),
        item({
          name: "n".repeat(120),
          json: "x".repeat(100_000),
          size: 100_000,
        }),
      );
      await denied(setDoc(mine(alice), item({ name: "n".repeat(121) })));
      await denied(setDoc(mine(alice), item({ name: "" })));
      await denied(setDoc(mine(alice), item({ json: "x".repeat(100_001) })));
      await denied(setDoc(mine(alice), item({ size: 100_001 })));
      await denied(setDoc(mine(alice), item({ size: -1 })));
      await denied(setDoc(mine(alice), item({ tool: "" })));
      await denied(setDoc(mine(alice), item({ tool: "t".repeat(201) })));
      await setDoc(
        mine(alice),
        item({
          file: {
            name: "f".repeat(120),
            type: "t".repeat(100),
            size: 10_000_000,
          },
        }),
      );
      await denied(
        setDoc(
          mine(alice),
          item({ file: { name: "f".repeat(121), type: "", size: 1 } }),
        ),
      );
      await denied(
        setDoc(
          mine(alice),
          item({ file: { name: "f", type: "t".repeat(101), size: 1 } }),
        ),
      );
      await denied(
        setDoc(
          mine(alice),
          item({ file: { name: "f", type: "", size: 10_000_001 } }),
        ),
      );
      await denied(
        setDoc(mine(alice), item({ file: { name: "f", type: "", size: -1 } })),
      );
    });

    it("holds the shape: only the known fields, each of the right type, shelf names as lab.memory takes them", async () => {
      await denied(setDoc(mine(alice), { ...item(), extra: true }));
      await denied(
        setDoc(mine(alice), {
          ...item(),
          file: { name: "f", type: "", size: 1, bytes: "AAAA" },
        }),
      );
      const { createdAt: _c, ...noCreatedAt } = item();
      await denied(setDoc(mine(alice), noCreatedAt));
      const { file: _f, ...noFile } = item();
      await denied(setDoc(mine(alice), noFile));
      for (const shelf of [
        "",
        "Scores",
        "-scores",
        "my scores",
        "s".repeat(41),
        7,
      ]) {
        await denied(setDoc(mine(alice), item({ shelf })));
      }
      await setDoc(mine(alice), item({ shelf: "s".repeat(40) }));
      await denied(setDoc(mine(alice), item({ json: { speed: 80 } })));
      await denied(setDoc(mine(alice), item({ size: 1.5 })));
      await denied(setDoc(mine(alice), item({ createdAt: "today" })));
      await denied(setDoc(mine(alice), item({ updatedAt: null })));
      await denied(setDoc(mine(alice), item({ name: 5 })));
    });

    it("an item stays with the tool and shelf it was made on", async () => {
      await setDoc(mine(alice), item());
      await denied(setDoc(mine(alice), item({ tool: "tab-riff-trainer" })));
      await denied(updateDoc(mine(alice), { shelf: "riffs" }));
      // Deleting and making it again elsewhere is the owner's own choice and allowed.
      await deleteDoc(mine(alice));
      await setDoc(
        mine(alice),
        item({ tool: "tab-riff-trainer", shelf: "riffs" }),
      );
    });
  });

  describe("users/{uid}/calendar, a day at a time", () => {
    const day = (routineId: string) => ({
      slots: [{ routineId }],
      rest: false,
      note: "",
    });
    const plan = (weekday: "mon" | "thu", routineId: string) => {
      const week = emptyWeek("2026-W49", OWNER);
      week.days[weekday] = day(routineId);
      return week;
    };

    it("adds a day to a week that isn't there yet, and to one that is", async () => {
      const { calendar } = createAccountStorage(alice).repositories(OWNER);
      await calendar.add(plan("mon", "etude"), { days: { mon: day("etude") } });
      const made = (await calendar.get("2026-W49"))!;
      expect(Object.keys(made.days)).toHaveLength(7);
      expect(made.chat).toEqual([]);
      expect(made.days.tue.slots).toEqual([]);
      await calendar.add(plan("thu", "scales"), {
        days: { thu: day("scales") },
      });
      await calendar.patch("2026-W49", {}, { days: { tue: day("tone") } });
      const { days } = (await calendar.get("2026-W49"))!;
      expect([days.mon, days.tue, days.thu]).toEqual([
        day("etude"),
        day("tone"),
        day("scales"),
      ]);
    });
  });

  describe("users/{uid}/setups (named setups)", () => {
    const SETUP = `setup-${"0a".repeat(16)}`;
    const setup = (overrides: Record<string, unknown> = {}) => ({
      id: SETUP,
      ownerId: OWNER,
      name: "Étude 3 · 7/8 at 100",
      tool: { kind: "template", file: "standard-metronome" },
      toolTitle: "Metronome",
      settings: null,
      createdAt: 1_765_000_000_000,
      updatedAt: 1_765_000_000_000,
      ...overrides,
    });
    const ref = (db: Firestore, id = SETUP, uid = OWNER) =>
      doc(db, "users", uid, "setups", id);

    it("the owner saves, renames, clears a link's settings, lists and deletes their own", async () => {
      await setDoc(ref(alice), setup({ settings: { bpm: 100, beats: 7 } }));
      await updateDoc(ref(alice), {
        name: "Étude 3",
        updatedAt: 1_765_000_000_500,
      });
      await updateDoc(ref(alice), {
        settings: null,
        updatedAt: 1_765_000_000_600,
      });
      await setDoc(
        ref(alice, `setup-${"1b".repeat(16)}`),
        setup({
          id: `setup-${"1b".repeat(16)}`,
          tool: { kind: "saved", id: "tool-abc" },
        }),
      );
      expect(
        (await getDocs(collection(alice, "users", OWNER, "setups"))).size,
      ).toBe(2);
      await deleteDoc(ref(alice));
      expect((await getDoc(ref(alice))).exists()).toBe(false);
    });

    it("nobody else reads, lists, writes or deletes them, and a guest can't either", async () => {
      await setDoc(ref(alice), setup());
      for (const db of [bob, guest]) {
        await denied(getDoc(ref(db)));
        await denied(getDocs(collection(db, "users", OWNER, "setups")));
        await denied(setDoc(ref(db), setup({ name: "Mine now" })));
        await denied(deleteDoc(ref(db)));
      }
      await denied(setDoc(ref(bob, SETUP, OTHER), setup({ ownerId: OWNER })));
      expect((await getDoc(ref(alice))).data()).toEqual(setup());
    });

    it("refuses another shape: ids, extra fields, long names, bad tools, big settings", async () => {
      for (const id of [
        "setup-short",
        `setup-${"AB".repeat(16)}`,
        `x-${"0a".repeat(16)}`,
      ])
        await denied(setDoc(ref(alice, id), setup({ id })));
      await denied(
        setDoc(ref(alice), setup({ id: `setup-${"1b".repeat(16)}` })),
      );
      await denied(setDoc(ref(alice), setup({ extra: "x" })));
      await denied(setDoc(ref(alice), setup({ name: "" })));
      await denied(setDoc(ref(alice), setup({ name: "x".repeat(81) })));
      await denied(setDoc(ref(alice), setup({ toolTitle: "x".repeat(121) })));
      await denied(
        setDoc(ref(alice), setup({ tool: { kind: "community", id: "x" } })),
      );
      await denied(
        setDoc(
          ref(alice),
          setup({ tool: { kind: "template", file: "a", id: "b" } }),
        ),
      );
      await denied(setDoc(ref(alice), setup({ tool: "standard-metronome" })));
      await denied(setDoc(ref(alice), setup({ settings: "bpm=100" })));
      await denied(
        setDoc(
          ref(alice),
          setup({
            settings: Object.fromEntries(
              Array.from({ length: 41 }, (_, i) => [`k${i}`, i]),
            ),
          }),
        ),
      );
      await denied(setDoc(ref(alice), setup({ createdAt: "today" })));
    });

    it("a saved setup stays with its tool and its first date", async () => {
      await setDoc(ref(alice), setup());
      await denied(
        updateDoc(ref(alice), {
          tool: { kind: "template", file: "chromatic-tuner" },
        }),
      );
      await denied(updateDoc(ref(alice), { createdAt: 1 }));
      await denied(
        setDoc(ref(alice), setup({ tool: { kind: "saved", id: "tool-abc" } })),
      );
    });
  });

  it("an admin's sensitive writes need a sign-in from the last few minutes", async () => {
    const stale = await listedAdmin(11);
    const fresh = await listedAdmin(9);
    const config = (db: Firestore) => doc(db, "admin", "config");
    const standing = (db: Firestore) => doc(db, "moderation", OTHER);
    const entry = (db: Firestore) => doc(db, "community", "bob-drill");
    const banned = {
      uid: OTHER,
      status: "banned",
      note: "Spam",
      by: "admin@example.test",
      at: Date.now(),
    };
    await seed("community/bob-drill", { ownerId: OTHER, title: "Drill" });
    const admins = { adminEmails: ["admin@example.test", "b@example.test"] };

    await denied(setDoc(config(stale), admins, { merge: true }));
    await denied(deleteDoc(config(stale)));
    await denied(setDoc(standing(stale), banned));
    await denied(deleteDoc(entry(stale)));
    // Reading needs no fresh sign-in.
    expect((await getDoc(config(stale))).exists()).toBe(true);

    await setDoc(config(fresh), admins, { merge: true });
    await setDoc(standing(fresh), banned);
    await denied(deleteDoc(standing(stale)));
    await deleteDoc(standing(fresh));
    await deleteDoc(entry(fresh));
  });

  it("a session from a sign-in link is never a fresh one for an admin's sensitive writes", async () => {
    const linked = await listedAdmin(0, "custom");
    await seed("community/bob-drill", { ownerId: OTHER, title: "Drill" });
    const config = doc(linked, "admin", "config");
    await denied(
      setDoc(config, { adminEmails: ["b@example.test"] }, { merge: true }),
    );
    await denied(deleteDoc(config));
    await denied(
      setDoc(doc(linked, "moderation", OTHER), {
        uid: OTHER,
        status: "banned",
        note: "Spam",
        by: "admin@example.test",
        at: Date.now(),
      }),
    );
    await denied(deleteDoc(doc(linked, "community", "bob-drill")));
    // It is still an admin's session for everything else.
    expect((await getDoc(config)).exists()).toBe(true);
  });

  it("adding or removing an admin leaves what another admin did meanwhile alone", async () => {
    const mine = await listedAdmin();
    const theirs = await listedAdmin();
    await addAdmin(mine, "c@example.test");
    // Both have the list open, with C in it.
    expect(await readAdmins(mine)).toContain("c@example.test");
    expect(await readAdmins(theirs)).toContain("c@example.test");
    await removeAdmin(mine, "c@example.test");
    expect(await addAdmin(theirs, "d@example.test")).toEqual([
      "admin@example.test",
      "d@example.test",
    ]);
    await addAdmin(mine, "e@example.test");
    expect(await removeAdmin(theirs, "d@example.test")).toEqual([
      "admin@example.test",
      "e@example.test",
    ]);
  });

  describe("community entries after their publisher deletes the account", () => {
    const ENTRY = "alice-drill-abc";
    const entry = (overrides: Record<string, unknown> = {}) => ({
      id: ENTRY,
      ownerId: OWNER,
      ownerName: "Alice",
      toolId: "drill-abc",
      version: 1,
      title: "Drill",
      description: "A drill.",
      category: "Rhythm",
      instrument: "guitar",
      image: "data:image/jpeg;base64,AAAA",
      tool: { manifest: MANIFEST, html: "<p>x</p>" },
      publishedAt: Date.now() - 1000,
      updatedAt: Date.now() - 1000,
      ...overrides,
    });
    const former = { ownerId: "former-member", ownerName: "Former member" };

    it("only a valid tool file within the limits is published (E2)", async () => {
      const tool = (manifest: object, html = "<p>x</p>") =>
        entry({ tool: { manifest: { ...MANIFEST, ...manifest }, html } });
      await setDoc(at(alice), tool({}));
      await setDoc(
        at(alice),
        tool({
          description: "d".repeat(300),
          instructions: "i".repeat(1000),
          permissions: ["microphone", "midi"],
          settings: [{ key: "bpm", type: "number", label: "Tempo" }],
          review: true,
          excerpt: false,
        }),
      );
      await setDoc(at(alice), tool({}, "x".repeat(256_000)));
      for (const bad of [
        tool({}, "x".repeat(256_001)),
        tool({}, ""),
        tool({ id: "Bad ID" }),
        tool({ version: 0 }),
        tool({ sdkVersion: "9" }),
        tool({ title: "" }),
        tool({ title: "t".repeat(81) }),
        tool({ description: "d".repeat(301) }),
        tool({ category: "Polka" }),
        tool({ instructions: "i".repeat(1001) }),
        tool({ permissions: ["camera"] }),
        tool({ permissions: "microphone" }),
        tool({ settings: Array.from({ length: 25 }, (_, i) => i) }),
        tool({ review: "yes" }),
        tool({ padding: "x" }),
        entry({ tool: { manifest: MANIFEST, html: "<p>x</p>", more: 1 } }),
        entry({ tool: { html: "<p>x</p>" } }),
        entry({ tool: "<p>x</p>" }),
      ])
        await denied(setDoc(at(alice), bad));
    });
    const at = (db: Firestore) => doc(db, "community", ENTRY);

    it("the publisher can put a drawing on an entry, and an admin on anyone's, changing nothing else", async () => {
      const drawing = "data:image/jpeg;base64,BBBB";
      const admin = as("boss-uid", "bryan.guner@gmail.com");
      await setDoc(at(alice), entry({ drawing }));
      await updateDoc(at(alice), { drawing: `${drawing}CC` });
      await updateDoc(at(admin), { drawing });
      await denied(updateDoc(at(admin), { drawing, title: "Other" }));
      await denied(updateDoc(at(admin), { image: drawing }));
      await denied(updateDoc(at(bob), { drawing }));
      for (const bad of [7, "x".repeat(200_001)]) {
        await denied(updateDoc(at(admin), { drawing: bad }));
        await denied(updateDoc(at(alice), { drawing: bad }));
      }
    });

    describe("an admin swapping pictures (admin/picture-swap.ts)", () => {
      const OLD = "data:image/jpeg;base64,AAAA";
      const NEW = "engraving1;640 400;iM0 0L10 0L10 10Z";
      const OTHER = "data:image/jpeg;base64,BBBB";
      const pictures = [
        { id: ENTRY, title: "Drill", original: OLD, replacement: NEW },
      ];
      const deps = (db: Firestore, userId: string) => ({
        userId,
        tools: createAccountStorage(db).repositories(userId).tools,
        swapCard: firestoreSwapCard(db),
      });
      const shown = async () => (await getDoc(at(guest))).data()!.drawing;
      const adminId = "the-admin";

      it("replaces and puts back the picture alone; the owner's private copy in another account stays", async () => {
        const admin = await listedAdmin();
        const before = entry({ drawing: OLD });
        await setDoc(at(alice), before);
        const copy = doc(alice, "users", OWNER, "tools", "drill-abc");
        await seed(copy.path, { id: "drill-abc", drawing: OLD });
        expect(
          await swapPictures(deps(admin, adminId), pictures, "replace"),
        ).toEqual([{ title: "Drill", card: "done", copy: "theirs" }]);
        expect((await getDoc(at(guest))).data()).toEqual({
          ...before,
          drawing: NEW,
        });
        expect((await getDoc(copy)).data()!.drawing).toBe(OLD);
        // Pressed again, there is nothing left to do.
        expect(
          (await swapPictures(deps(admin, adminId), pictures, "replace"))[0]!
            .card,
        ).toBe("already");
        await swapPictures(deps(admin, adminId), pictures, "putBack");
        expect((await getDoc(at(guest))).data()).toEqual(before);
      });

      it("changes the private copy too when the entry is the signed-in account's own", async () => {
        await setDoc(at(alice), entry({ drawing: OLD }));
        const copy = doc(alice, "users", OWNER, "tools", "drill-abc");
        await setDoc(copy, {
          id: "drill-abc",
          ownerId: OWNER,
          title: "Drill",
          versionCount: 1,
          drawing: OLD,
        });
        expect(
          await swapPictures(deps(alice, OWNER), pictures, "replace"),
        ).toEqual([{ title: "Drill", card: "done", copy: "done" }]);
        expect((await getDoc(copy)).data()!.drawing).toBe(NEW);
      });

      it("is refused for anyone else", async () => {
        await setDoc(at(alice), entry({ drawing: OLD }));
        await denied(firestoreSwapCard(bob)(ENTRY, OLD, NEW));
        await denied(firestoreSwapCard(guest)(ENTRY, OLD, NEW));
        expect(await shown()).toBe(OLD);
      });

      it("never loses a picture changed before or during the swap", async () => {
        const admin = await listedAdmin();
        await setDoc(at(alice), entry({ drawing: OTHER }));
        expect(await firestoreSwapCard(admin)(ENTRY, OLD, NEW)).toMatchObject({
          card: "changed",
        });
        expect(await shown()).toBe(OTHER);
        // The emulator makes clashing writes wait for each other, for seconds at times.
        for (let i = 0; i < 3; i++) {
          await updateDoc(at(alice), { drawing: OLD });
          await Promise.all([
            firestoreSwapCard(admin)(ENTRY, OLD, NEW),
            updateDoc(at(alice), { drawing: OTHER }),
          ]);
          expect(await shown()).toBe(OTHER);
        }
      }, 60_000);
    });

    it("the publisher can hand an entry to Former member, changing nothing else", async () => {
      await setDoc(at(alice), entry());
      await denied(updateDoc(at(bob), former));
      await denied(updateDoc(at(alice), { ...former, title: "Other" }));
      await denied(updateDoc(at(alice), { ...former, updatedAt: Date.now() }));
      await denied(updateDoc(at(alice), { ownerId: "former-member" }));
      await denied(
        updateDoc(at(alice), { ...former, ownerName: "Alice (gone)" }),
      );
      await denied(updateDoc(at(alice), { ...former, ownerId: OTHER }));
      await updateDoc(at(alice), former);
      expect((await getDoc(at(guest))).data()).toEqual({
        ...entry(),
        ...former,
        publishedAt: expect.any(Number),
        updatedAt: expect.any(Number),
      });
    });

    it("a Former member's entry stays up; only an admin can take it down", async () => {
      await setDoc(at(alice), entry());
      await updateDoc(at(alice), former);
      // Its old publisher (or someone with the same id prefix) can't republish, rename or delete it.
      await denied(setDoc(at(alice), entry()));
      await denied(updateDoc(at(alice), { ownerName: "Alice" }));
      await denied(deleteDoc(at(alice)));
      await denied(deleteDoc(at(bob)));
      await denied(deleteDoc(at(guest)));
      // Not even an account whose uid is the placeholder.
      const placeholder = as("former-member");
      await denied(updateDoc(at(placeholder), { title: "Taken" }));
      await denied(deleteDoc(at(placeholder)));
      await denied(
        setDoc(doc(placeholder, "community", "formermemb-drill-abc"), {
          ...entry(),
          ...former,
          id: "formermemb-drill-abc",
        }),
      );
      const admin = await listedAdmin();
      await denied(updateDoc(at(admin), { title: "Edited" }));
      await deleteDoc(at(admin));
      expect((await getDoc(at(guest))).exists()).toBe(false);
    });

    it("ratings others gave it stay; the publisher deletes the ones they wrote", async () => {
      await setDoc(at(alice), entry());
      const review = (uid: string, toolKey: string) => ({
        toolKey,
        uid,
        name: uid,
        rating: 8,
        text: "",
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      const bobsKey = "community:bob-riffs";
      await setDoc(
        doc(bob, "reviews", `community:${ENTRY}__${OTHER}`),
        review(OTHER, `community:${ENTRY}`),
      );
      await setDoc(
        doc(alice, "reviews", `${bobsKey}__${OWNER}`),
        review(OWNER, bobsKey),
      );
      await updateDoc(at(alice), former);
      await denied(
        deleteDoc(doc(alice, "reviews", `community:${ENTRY}__${OTHER}`)),
      );
      await deleteDoc(doc(alice, "reviews", `${bobsKey}__${OWNER}`));
      expect(
        (
          await getDocs(
            query(
              collection(guest, "reviews"),
              where("toolKey", "==", `community:${ENTRY}`),
            ),
          )
        ).size,
      ).toBe(1);
    });
  });

  describe("deleting an account (the app's own code, as Settings runs it)", () => {
    it("removes the library and the reviews written, and leaves the Community copy up, anonymized", async () => {
      const stores = createAccountStorage(alice).repositories(OWNER);
      const community = new FirestoreCommunity(async () => alice);
      const user = {
        id: OWNER,
        name: "Alice Example",
        isGuest: false,
      } as AppUser;
      const tool = parseToolFile(
        `<script type="application/lab-manifest">{"id":"drill-abc","version":1,"sdkVersion":"0","title":"Drill","description":"A drill.","category":"Rhythm"}</script><p>x</p>`,
      );
      const { record, version } = await stores.tools.addVersion({
        tool,
        label: "Built",
        kind: "created",
      });
      const published = await publishVersion(
        community,
        user,
        record,
        version,
        "Alice",
        { instrument: "guitar", level: "beginner" },
      );
      const bobsCommunity = new FirestoreCommunity(async () => bob);
      await bobsCommunity.saveReview({
        toolKey: communityKey(published.id),
        uid: OTHER,
        name: "Bob",
        rating: 9,
        text: "great",
      });
      await community.saveReview({
        toolKey: "template:looper",
        uid: OWNER,
        name: "Alice",
        rating: 4,
        text: "meh",
      });

      await deleteEverything(stores, { repository: community, uid: OWNER });

      expect(await stores.tools.list()).toEqual([]);
      expect(await stores.tools.listDeleted()).toEqual([]);
      const seen = new FirestoreCommunity(async () => guest);
      const kept = await seen.get(publishedId(OWNER, record.id));
      expect(kept).toEqual({
        ...published,
        ownerId: "former-member",
        ownerName: "Former member",
      });
      expect(JSON.stringify(kept)).not.toContain("Alice");
      expect(await seen.summary(communityKey(published.id))).toEqual({
        average: 9,
        count: 1,
      });
      expect(await seen.summary("template:looper")).toEqual({
        average: null,
        count: 0,
      });
      expect(await seen.listBy(OWNER)).toEqual([]);
    });
  });

  it("anyone reads the site's public documents without the Firestore client", async () => {
    const admin = await listedAdmin();
    await setDoc(doc(admin, "flags", "public"), {
      flags: { profiles: true },
      updatedAt: 1,
    });
    const found = await readDocs(
      { projectId: PROJECT, emulatorHost: HOST!.split(":")[0]! },
      ["flags/public", "announcements/current"],
    );
    expect(found.get("flags/public")).toEqual({
      flags: { profiles: true },
      updatedAt: 1,
    });
    expect(found.get("announcements/current")).toBeNull();
  });

  describe("analytics/{day}, the anonymous daily counters", () => {
    const day = (db: Firestore) => doc(db, "analytics", "2026-12-12");
    const add = (db: Firestore, changes: Record<string, number>) =>
      setDoc(
        day(db),
        Object.fromEntries(
          Object.entries(changes).map(([k, v]) => [k, increment(v)]),
        ),
        { merge: true },
      );

    const all = Object.keys(COUNTERS) as (keyof typeof COUNTERS)[];
    const steps = (names: typeof all) =>
      Object.fromEntries(names.map((name) => [name, 1]));
    /** A day that already holds every counter, built up a few at a time as browsers do. */
    const fullDay = async () => {
      for (let i = 0; i < all.length; i += 4)
        await add(guest, steps(all.slice(i, i + 4)));
    };

    it("takes every counter the app writes, up to its cap", async () => {
      for (const name of all) await add(guest, { [name]: COUNTERS[name] });
      const admin = await listedAdmin();
      expect((await getDoc(day(admin))).data()).toEqual({ ...COUNTERS });
    });

    it("takes them as the site sends them, without the Firestore client", async () => {
      const rest = { projectId: PROJECT, emulatorHost: HOST!.split(":")[0]! };
      const send = (changes: Record<string, number>) =>
        addToCounters(
          rest,
          "analytics/2026-12-12",
          new Map(Object.entries(changes)),
        );
      await send({ visits: 1, land_home: 1 });
      await send({ visits: 1, tool_opened: 3 });
      const admin = await listedAdmin();
      expect((await getDoc(day(admin))).data()).toEqual({
        visits: 2,
        land_home: 1,
        tool_opened: 3,
      });
      await expect(send({ visits: 2 })).rejects.toThrow("403");
      await expect(send({ made_up: 1 })).rejects.toThrow("403");
    });

    it("still takes a large batch on a day that holds every counter", async () => {
      // The rules work out each changed counter, and Firestore stops at 1,000 expressions a request:
      // one browser's write holds far fewer than 20 counters.
      await fullDay();
      for (let from = 0; from < all.length; from += 6)
        await add(guest, steps([...all, ...all].slice(from, from + 20)));
    });

    it("refuses one step over a counter's cap, a negative step and an unknown counter", async () => {
      for (const counter of [
        "practice_first",
        "practice_return_d2_7",
        "practice_return_w2_4",
        "tool_error",
        "sound_not_started",
        "mic_failed",
        "mic_denied",
      ] as const) {
        await denied(add(guest, { [counter]: COUNTERS[counter] + 1 }));
        await denied(add(guest, { [counter]: -1 }));
      }
      await denied(add(guest, { practice_return_d99: 1 }));
      await denied(
        setDoc(day(guest), { tool_error: "words" }, { merge: true }),
      );
    });

    it("only an admin reads them", async () => {
      await add(guest, { mic_failed: 1 });
      await denied(getDoc(day(guest)));
      await denied(getDoc(day(alice)));
    });
  });

  describe("the rules around it still behave", () => {
    it("tools and progress stay owner-only", async () => {
      const tool = { id: "t1", ownerId: OWNER, title: "Mine", versionCount: 1 };
      await setDoc(doc(alice, "users", OWNER, "tools", "t1"), tool);
      await denied(getDoc(doc(bob, "users", OWNER, "tools", "t1")));
      await denied(getDoc(doc(guest, "users", OWNER, "tools", "t1")));
      await denied(
        setDoc(doc(bob, "users", OWNER, "tools", "t2"), { ...tool, id: "t2" }),
      );
      await setDoc(doc(alice, "users", OWNER, "progress", "t1"), {
        json: "{}",
      });
      await denied(getDoc(doc(bob, "users", OWNER, "progress", "t1")));
      await denied(
        setDoc(doc(alice, "users", OWNER, "progress", "t1"), {
          json: "x".repeat(100_001),
        }),
      );
    });

    it("free play is a session like any other: its owner writes it, nobody else reads or writes it", async () => {
      const record = freePlayRecord(
        OWNER,
        { id: "session-free1", startedAt: 1, endedAt: 61_000, seconds: 60 },
        { key: "template:standard-metronome", title: "Standard Metronome" },
      );
      const path = ["users", OWNER, "sessions", record.id] as const;
      await setDoc(doc(alice, ...path), record);
      expect((await getDoc(doc(alice, ...path))).data()?.freePlay).toEqual({
        tool: "template:standard-metronome",
        title: "Standard Metronome",
        seconds: 60,
      });
      await denied(getDoc(doc(bob, ...path)));
      await denied(setDoc(doc(bob, ...path), record));
      await denied(getDoc(doc(guest, ...path)));
    });

    it("settings keep their one document and size limit", async () => {
      await setDoc(doc(alice, "users", OWNER, "settings", "prefs"), {
        generationInstructions: "short",
      });
      await denied(setDoc(doc(alice, "users", OWNER, "settings", "other"), {}));
      await denied(getDoc(doc(bob, "users", OWNER, "settings", "prefs")));
    });

    it("admins read tools across accounts; others can't", async () => {
      await setDoc(doc(alice, "users", OWNER, "tools", "t1"), {
        id: "t1",
        ownerId: OWNER,
        title: "Mine",
        versionCount: 1,
      });
      await denied(getDocs(collectionGroup(bob, "tools")));
      const admin = await listedAdmin();
      expect((await getDocs(collectionGroup(admin, "tools"))).size).toBe(1);
    });

    it("bench runs: admins import, read, rate and delete them; others can't", async () => {
      const admin = await listedAdmin();
      const run = (db: Firestore) => doc(db, "bench", "run-1");
      const result = (db: Firestore, id = "r1") =>
        doc(db, "bench", "run-1", "results", id);
      await setDoc(run(admin), { suite: "prompt", startedAt: "2026-12-11" });
      await setDoc(result(admin), {
        fixtureId: "n-1",
        tool: { manifest: {}, html: "<p>hi</p>" },
      });
      // A result the run stopped before has no tool.
      await setDoc(result(admin, "r2"), { fixtureId: "n-2", ok: false });
      // Reading the results back is what the comparison page does after an import.
      expect(
        (await getDocs(collection(admin, "bench", "run-1", "results"))).size,
      ).toBe(2);
      expect((await getDoc(result(admin))).exists()).toBe(true);
      await updateDoc(result(admin), { score: 3 });
      await denied(
        setDoc(result(admin, "big"), {
          tool: { manifest: {}, html: "x".repeat(256_001) },
        }),
      );
      await denied(getDoc(run(alice)));
      await denied(getDocs(collection(alice, "bench", "run-1", "results")));
      await denied(setDoc(result(alice, "r3"), { fixtureId: "n-3" }));
      await deleteDoc(result(admin, "r2"));
    });

    it("sound review ratings: admins save one clip and keep the rest; others can't", async () => {
      const admin = await listedAdmin();
      const rock = { hash: "a", at: 1, verdict: "fix" as const, note: "bass" };
      const pop = { hash: "b", at: 2, verdict: "keep" as const };
      await saveRating(admin, "style-rock", rock);
      await saveRating(admin, "style-pop", pop);
      // Saving a clip again replaces its rating whole, so a cleared note goes.
      const again = { hash: "a", at: 3, verdict: "keep" as const };
      await saveRating(admin, "style-rock", again);
      expect(await loadRatings(admin)).toEqual({
        "style-rock": again,
        "style-pop": pop,
      });
      await denied(loadRatings(alice));
      await denied(saveRating(alice, "style-rock", pop));
    });

    it("Community is readable by everyone; a guest can't publish", async () => {
      expect((await getDocs(collection(guest, "community"))).size).toBe(0);
      await denied(setDoc(doc(guest, "community", "x-tool"), { id: "x-tool" }));
    });

    it("template catalog status: everyone reads it, only admins write it, in its shape", async () => {
      const status = (db: Firestore, id = "status") =>
        doc(db, "templateCatalog", id);
      const good = {
        hidden: ["looper"],
        deleted: ["staff-paper"],
        updatedAt: 1_765_000_000_000,
      };
      // Nobody but an admin writes it: not a guest, not a signed-in musician.
      await denied(setDoc(status(guest), good));
      await denied(setDoc(status(alice), good));
      const admin = await listedAdmin();
      await setDoc(status(admin), good);
      // Everyone reads it, signed out too (the Worker and the build read it over REST, unsigned).
      expect((await getDoc(status(guest))).data()).toEqual(good);
      expect((await getDoc(status(alice))).data()).toEqual(good);
      await denied(updateDoc(status(alice), { hidden: [] }));
      // Admins keep to the one document and its fields.
      await denied(setDoc(status(admin, "other"), good));
      await denied(setDoc(status(admin), { ...good, extra: true }));
      await denied(setDoc(status(admin), { ...good, hidden: "looper" }));
      await denied(
        setDoc(status(admin), {
          ...good,
          deleted: Array.from({ length: 201 }, (_, i) => `t${i}`),
        }),
      );
      await setDoc(status(admin), { hidden: [], deleted: [], updatedAt: 1 });
      await denied(deleteDoc(status(alice)));
      await deleteDoc(status(admin));
    });

    describe("public writes keep the app's own shape (security audit, 9 December)", () => {
      it("reviews: the app's saveReview works; extra fields don't", async () => {
        const community = new FirestoreCommunity(async () => alice);
        await community.saveReview({
          toolKey: "template:looper",
          uid: OWNER,
          name: "Alice",
          rating: 7,
          text: "good",
        });
        expect(
          (
            await getDoc(doc(guest, "reviews", `template:looper__${OWNER}`))
          ).data(),
        ).toMatchObject({ rating: 7, text: "good" });
        await denied(
          setDoc(doc(alice, "reviews", `template:metronome__${OWNER}`), {
            toolKey: "template:metronome",
            uid: OWNER,
            name: "Alice",
            rating: 7,
            text: "",
            padding: "x".repeat(10_000),
          }),
        );
      });

      it("reviews: the times are about now, and the first one stays", async () => {
        const now = Date.now();
        const day = 86_400_000;
        const at = doc(alice, "reviews", `template:looper__${OWNER}`);
        const review = {
          id: `template:looper__${OWNER}`,
          toolKey: "template:looper",
          uid: OWNER,
          name: "Alice",
          rating: 7,
          text: "good",
          createdAt: now,
          updatedAt: now,
        };
        await denied(setDoc(at, { ...review, updatedAt: now + day }));
        await denied(setDoc(at, { ...review, createdAt: now + day }));
        await denied(setDoc(at, { ...review, updatedAt: "9999" }));
        // A device's clock may run a little fast, or any amount slow.
        await setDoc(at, { ...review, updatedAt: now + 20 * 60_000 });
        await setDoc(at, { ...review, updatedAt: now - day });
        await denied(setDoc(at, { ...review, createdAt: now - day }));
      });

      it("reports: the app's report works; a report can't start resolved or carry extra fields", async () => {
        const community = new FirestoreCommunity(async () => alice);
        await community.report({
          publishedId: "bob-riffs",
          reporterId: OWNER,
          reason: "Broken",
        });
        const admin = await listedAdmin();
        expect((await getDocs(collection(admin, "reports"))).size).toBe(1);
        const report = {
          publishedId: "bob-riffs",
          reporterId: OWNER,
          reason: "Broken",
          createdAt: 1,
        };
        await denied(
          setDoc(doc(collection(alice, "reports")), {
            ...report,
            status: "resolved",
          }),
        );
        await denied(
          setDoc(doc(collection(alice, "reports")), {
            ...report,
            status: "open",
            extra: "x",
          }),
        );
      });

      it("comments: the app's addComment works; extra fields and long parent ids don't", async () => {
        await seed("posts/p1", { id: "p1", uid: OTHER, status: "published" });
        await seed(`publicProfiles/${OWNER}`, {
          uid: OWNER,
          username: "alice-plays",
          displayName: "Alice",
        });
        const added = await addComment(alice, "p1", {
          uid: OWNER,
          text: "Nice",
          parentId: null,
        });
        await addComment(alice, "p1", {
          uid: OWNER,
          text: "Also",
          parentId: added.id,
        });
        expect(
          (await getDocs(collection(guest, "posts", "p1", "comments"))).size,
        ).toBe(2);
        const comment = {
          id: "c9",
          uid: OWNER,
          name: "Alice",
          text: "Hi",
          parentId: null,
          createdAt: 1,
        };
        await denied(
          setDoc(doc(alice, "posts", "p1", "comments", "c9"), {
            ...comment,
            link: "https://example.test",
          }),
        );
        await denied(
          setDoc(doc(alice, "posts", "p1", "comments", "c9"), {
            ...comment,
            parentId: "x".repeat(101),
          }),
        );
        await setDoc(doc(alice, "posts", "p1", "comments", "c9"), comment);
      });

      it("comments: the name is the one on the writer's profile, and there is none without a profile (E2)", async () => {
        await seed("posts/p1", { id: "p1", uid: OTHER, status: "published" });
        const at = (db: Firestore) => doc(db, "posts", "p1", "comments", "c1");
        const comment = {
          id: "c1",
          uid: OWNER,
          name: "Alice",
          text: "Hi",
          parentId: null,
          createdAt: 1,
        };
        await denied(setDoc(at(alice), comment));
        await expect(
          addComment(alice, "p1", { uid: OWNER, text: "Hi", parentId: null }),
        ).rejects.toThrow(/public profile/);
        await seed(`publicProfiles/${OWNER}`, {
          uid: OWNER,
          username: "alice-plays",
          displayName: "Alice",
        });
        await denied(setDoc(at(alice), { ...comment, name: "Practice Lab" }));
        await setDoc(at(alice), comment);
      });
    });

    describe("public profiles and posts (B-2, B-3, F-4: 16 December 2026)", () => {
      const DAY = 24 * 60 * 60 * 1000;
      const input = (username: string) => ({
        uid: OWNER,
        username,
        displayName: "Alice",
        bio: "",
        instruments: ["violin"],
        level: null,
        city: "",
        links: [],
      });
      const profileRef = (db: Firestore) => doc(db, "publicProfiles", OWNER);
      const stampRef = (db: Firestore) => doc(db, "usernameStamps", OWNER);
      /** A first profile written straight past the app, with whatever stamp `free` says. */
      function makeProfile(db: Firestore, username: string, free = true) {
        const now = Date.now();
        const batch = writeBatch(db);
        batch.set(profileRef(db), {
          ...input(username),
          createdAt: now,
          updatedAt: now,
        });
        batch.set(doc(db, "usernames", username), { uid: OWNER });
        batch.set(stampRef(db), { at: now, free });
        return batch.commit();
      }
      const post = (overrides: Partial<Post> = {}): Post => ({
        id: "post-1",
        uid: OWNER,
        username: "alice-plays",
        displayName: "Alice",
        title: "Scales",
        body: "Slowly.",
        toolIds: [],
        youtube: "",
        status: "published",
        createdAt: Date.now(),
        updatedAt: Date.now(),
        ...overrides,
      });

      it("a reserved name is refused by the rules, not only by the app (B-2)", async () => {
        await denied(makeProfile(alice, "admin"));
        await denied(makeProfile(alice, "practice-lab"));
        await makeProfile(alice, "alice-plays");
      });

      it("the app's saveProfile takes the free change, then waits; a rename gives the old name back (B-2)", async () => {
        await saveProfile(alice, input("alice-plays"));
        expect((await getDoc(stampRef(alice))).data()).toMatchObject({
          free: true,
        });
        await saveProfile(alice, input("alice-bows"));
        expect(
          (await getDoc(doc(guest, "usernames", "alice-plays"))).exists(),
        ).toBe(false);
        expect((await getDoc(stampRef(alice))).data()).toMatchObject({
          free: false,
        });
        await expect(saveProfile(alice, input("alice-third"))).rejects.toThrow(
          /change it again on/,
        );
        // A rename that keeps the old name too is refused.
        const saved = (await getDoc(profileRef(alice))).data()!;
        await seedValues(`usernameStamps/${OWNER}`, { at: 1, free: false });
        await seedValues(`publicProfiles/${OWNER}`, {
          ...saved,
          usernameChangedAt: 1,
        });
        const rename = (giveBack: boolean) => {
          const now = Date.now();
          const batch = writeBatch(alice);
          batch.set(profileRef(alice), {
            ...saved,
            username: "alice-third",
            usernameChangedAt: now,
            updatedAt: now,
          });
          batch.set(doc(alice, "usernames", "alice-third"), { uid: OWNER });
          batch.set(stampRef(alice), { at: now, free: false });
          if (giveBack) batch.delete(doc(alice, "usernames", "alice-bows"));
          return batch.commit();
        };
        await denied(rename(false));
        await rename(true);
      });

      it("the iPhone builds' account deletion still removes the name and profile, as two writes", async () => {
        // iOS 1.0 (29) and 1.0.1 (37) delete the name first, then the profile (each its own write).
        await saveProfile(alice, input("alice-plays"));
        await deleteDoc(doc(alice, "usernames", "alice-plays"));
        await deleteDoc(profileRef(alice));
        expect((await getDoc(profileRef(alice))).exists()).toBe(false);
        // The profile alone can't go while its name is still claimed: that would keep the name.
        await seedValues(`usernameStamps/${OWNER}`, { at: 1, free: false });
        await saveProfile(alice, input("alice-bows"));
        await denied(deleteDoc(profileRef(alice)));
      });

      it("deleting the profile and making it again waits like a rename; the stamp stays (B-3)", async () => {
        await saveProfile(alice, input("alice-plays"));
        await saveProfile(alice, input("alice-bows"));
        await deletePublicProfile(alice, OWNER);
        expect((await getDoc(profileRef(alice))).exists()).toBe(false);
        expect(
          (await getDoc(doc(guest, "usernames", "alice-bows"))).exists(),
        ).toBe(false);
        await denied(deleteDoc(stampRef(alice)));
        await expect(saveProfile(alice, input("alice-again"))).rejects.toThrow(
          /make your profile again on/,
        );
        // Straight past the app: a first profile's free stamp, or none, is refused.
        await denied(makeProfile(alice, "alice-again"));
        await denied(setDoc(stampRef(alice), { at: Date.now(), free: true }));
        // Once 30 days have passed it can be made again, and counts as the change.
        await seedValues(`usernameStamps/${OWNER}`, {
          at: Date.now() - 31 * DAY,
          free: false,
        });
        const made = await saveProfile(alice, input("alice-again"));
        expect(made.usernameChangedAt).toBeGreaterThan(Date.now() - DAY);
      });

      it("profiles and posts hold only what the pages show, and no time in the future (B-3)", async () => {
        const saved = await saveProfile(alice, input("alice-plays"));
        const later = Date.now() + 365 * DAY;
        await denied(setDoc(profileRef(alice), { ...saved, level: { a: 1 } }));
        await denied(
          setDoc(profileRef(alice), { ...saved, instruments: [{ a: 1 }] }),
        );
        await denied(setDoc(profileRef(alice), { ...saved, updatedAt: later }));
        await denied(setDoc(profileRef(alice), { ...saved, createdAt: 1 }));
        await setDoc(profileRef(alice), {
          ...saved,
          level: "advanced",
          updatedAt: Date.now(),
        });

        await savePost(alice, post());
        const ref = doc(alice, "posts", "post-2");
        await denied(setDoc(ref, post({ id: "post-2", createdAt: later })));
        await denied(setDoc(ref, post({ id: "post-2", updatedAt: later })));
        await denied(
          setDoc(ref, { ...post({ id: "post-2" }), toolIds: [{ a: 1 }] }),
        );
        await denied(setDoc(ref, { ...post({ id: "post-2" }), pinned: true }));
        await denied(setDoc(ref, { ...post({ id: "post-2" }), username: 7 }));
        // The names are the profile's, not the browser's (E2).
        await denied(setDoc(ref, post({ id: "post-2", username: "bob" })));
        await denied(setDoc(ref, post({ id: "post-2", displayName: "Bob" })));
        await setDoc(ref, post({ id: "post-2" }));
        const renamed = await savePost(
          alice,
          post({ id: "post-3", username: "bob", displayName: "Bob" }),
        );
        expect(renamed).toMatchObject({
          username: "alice-plays",
          displayName: "Alice",
        });
        const first = (await getDoc(doc(alice, "posts", "post-1"))).data()!;
        await denied(
          setDoc(doc(alice, "posts", "post-1"), { ...first, createdAt: 1 }),
        );
        await denied(
          setDoc(doc(bob, "posts", "post-1", "likes", OTHER), { pinned: true }),
        );
      });

      it("deleting a comment takes its replies; deleting a post takes its comments and likes (F-4)", async () => {
        await saveProfile(alice, input("alice-plays"));
        await savePost(alice, post());
        const carol = as("carol");
        for (const [uid, displayName] of [
          [OTHER, "Bob"],
          ["carol", "Carol"],
        ] as const)
          await seed(`publicProfiles/${uid}`, {
            uid,
            username: displayName.toLowerCase(),
            displayName,
          });
        const top = await addComment(bob, "post-1", {
          uid: OTHER,
          text: "Nice",
          parentId: null,
        });
        await addComment(alice, "post-1", {
          uid: OWNER,
          text: "Thanks",
          parentId: top.id,
        });
        const other = await addComment(carol, "post-1", {
          uid: "carol",
          text: "Agreed",
          parentId: null,
        });
        const reply = await addComment(alice, "post-1", {
          uid: OWNER,
          text: "Yes",
          parentId: other.id,
        });
        // Someone else's reply to someone else's comment stays out of reach.
        await denied(
          deleteDoc(doc(bob, "posts", "post-1", "comments", reply.id)),
        );
        // Bob's comment goes with the replies to it, Alice's among them.
        await deleteComment(bob, "post-1", top.id);
        const left = await getDocs(
          collection(guest, "posts", "post-1", "comments"),
        );
        expect(left.docs.map((d) => d.id).sort()).toEqual(
          [other.id, reply.id].sort(),
        );

        // The app has no likes, so none can be added; one from before still goes with its post.
        await denied(setDoc(doc(bob, "posts", "post-1", "likes", OTHER), {}));
        await seed("posts/post-1/likes/carol", {});
        await deletePost(alice, "post-1");
        expect(await pastRules("posts/post-1/comments")).toBe(0);
        expect(await pastRules("posts/post-1/likes")).toBe(0);
        expect(await pastRules("posts")).toBe(0);
      });

      it("Delete account works again after a refund that failed left the account empty", async () => {
        const stores = createAccountStorage(alice).repositories(OWNER);
        const community = new FirestoreCommunity(async () => alice);
        await saveProfile(alice, input("alice-plays"));
        await savePost(alice, post());
        let refunds = 0;
        let deleted = false;
        const press = () =>
          deleteAccountInOrder(
            {
              confirmSignIn: async () => {},
              // The steps of SettingsPage's Delete account, in its order.
              deleteData: [
                () =>
                  deleteEverything(stores, {
                    repository: community,
                    uid: OWNER,
                  }),
                () => deletePublicProfile(alice, OWNER),
                () => anonymizeComments(alice, OWNER),
                () => deleteSentRecaps(alice, OWNER),
                () => deleteMyRooms(alice, OWNER),
              ],
              requestRefund: async () => {
                if (++refunds <= 3) throw new Error("offline");
              },
              deleteUser: async () => {
                deleted = true;
              },
            },
            async () => {},
          );
        await expect(press()).rejects.toThrow("couldn't refund");
        expect(deleted).toBe(false);
        expect(await pastRules("publicProfiles")).toBe(0);
        expect(await pastRules("posts")).toBe(0);
        await press();
        expect(deleted).toBe(true);
      });

      describe("a ban and what someone writes on profiles (Bryan, 31 December 2026)", () => {
        const standing = (status: string) =>
          seedValues(`moderation/${OWNER}`, {
            uid: OWNER,
            status,
            note: "",
            by: "admin@example.test",
            at: 1,
          });
        const say = (postId: string) =>
          addComment(alice, postId, {
            uid: OWNER,
            text: "Nice",
            parentId: null,
          });
        const stored = async (id: string) =>
          (await getDoc(doc(alice, "posts", id))).data() as Post;
        const banned = { code: "banned" };

        beforeEach(async () => {
          await saveProfile(alice, input("alice-plays"));
          await savePost(alice, post());
          await savePost(alice, post({ id: "draft-1", status: "draft" }));
          await seedValues("posts/bobs", {
            ...post({ id: "bobs", uid: OTHER, username: "bob" }),
          });
          await say("bobs");
          await say("post-1");
        });

        it("a banned account can't write or change a post or a comment, and is told why", async () => {
          await standing("banned");
          const opened = await stored("post-1");
          await expect(
            savePost(alice, post({ id: "post-2" })),
          ).rejects.toMatchObject(banned);
          await expect(
            savePost(alice, { ...opened, body: "Spam" }, opened),
          ).rejects.toMatchObject(banned);
          await expect(say("bobs")).rejects.toMatchObject(banned);
          await expect(say("post-1")).rejects.toMatchObject(banned);
          // Past the app's own code too: nothing new, no other words, no draft made public, no names with a word beside them.
          const ref = doc(alice, "posts", "post-1");
          await denied(
            setDoc(doc(alice, "posts", "post-3"), post({ id: "post-3" })),
          );
          await denied(updateDoc(ref, { title: "Spam" }));
          await denied(updateDoc(ref, { youtube: "https://youtu.be/x" }));
          await denied(updateDoc(ref, { displayName: "Alice", body: "Spam" }));
          await denied(
            updateDoc(doc(alice, "posts", "draft-1"), { status: "published" }),
          );
          expect(await stored("post-1")).toEqual(opened);
          expect(await pastRules("posts")).toBe(3);
          expect(await pastRules("posts/bobs/comments")).toBe(1);
        });

        it("a warned account, and one whose ban was lifted, still can", async () => {
          await standing("warned");
          const opened = await stored("post-1");
          await savePost(alice, { ...opened, body: "Slower." }, opened);
          await say("bobs");
          await standing("banned");
          await expect(say("bobs")).rejects.toMatchObject(banned);
          await deleteDoc(doc(await listedAdmin(), "moderation", OWNER));
          await say("bobs");
          await savePost(alice, post({ id: "post-2" }));
        });

        it("a banned account's new name still goes on its posts, and only its profile's", async () => {
          await standing("banned");
          const ref = doc(alice, "posts", "post-1");
          await denied(updateDoc(ref, { displayName: "Bob" }));
          await denied(updateDoc(ref, { username: "bob" }));
          await saveProfile(alice, input("alice-bows"));
          for (const id of ["post-1", "draft-1"])
            expect(await stored(id)).toMatchObject({
              username: "alice-bows",
              body: "Slowly.",
            });
        });

        it("a banned account can still delete its own things, and itself", async () => {
          await standing("banned");
          await deleteOwnComments();
          expect(await pastRules("posts/post-1/comments")).toBe(0);
          await deletePost(alice, "post-1");
          await deletePublicProfile(alice, OWNER);
          await anonymizeComments(alice, OWNER);
          expect(await pastRules("publicProfiles")).toBe(0);
          expect(await pastRules("posts")).toBe(1);
          const left = await getDocs(
            collection(guest, "posts", "bobs", "comments"),
          );
          expect(left.docs.map((d) => d.data())).toMatchObject([
            { uid: "former-member", name: "Deleted user", text: "Nice" },
          ]);
        });

        /** Its own comment on its own post, deleted by hand. */
        async function deleteOwnComments() {
          const mine = await getDocs(
            collection(alice, "posts", "post-1", "comments"),
          );
          for (const comment of mine.docs)
            await deleteComment(alice, "post-1", comment.id);
        }
      });

      it("deleting an account takes the name off its comments elsewhere and keeps the words (E2)", async () => {
        await saveProfile(alice, input("alice-plays"));
        await savePost(alice, post());
        await seed(`publicProfiles/${OTHER}`, {
          uid: OTHER,
          username: "bob",
          displayName: "Bob",
        });
        const said = await addComment(bob, "post-1", {
          uid: OTHER,
          text: "Nice",
          parentId: null,
        });
        const own = await addComment(alice, "post-1", {
          uid: OWNER,
          text: "Thanks",
          parentId: said.id,
        });
        const at = (db: Firestore, id = said.id) =>
          doc(db, "posts", "post-1", "comments", id);
        const gone = { uid: "former-member", name: "Deleted user" };
        await denied(updateDoc(at(bob), { ...gone, text: "Changed" }));
        await denied(updateDoc(at(bob), { ...gone, name: "Someone" }));
        await denied(updateDoc(at(bob), { ...gone, uid: OWNER }));
        await denied(updateDoc(at(alice), gone));
        // Everyone's comments, or someone else's, can't be listed across posts.
        await denied(getDocs(collectionGroup(alice, "comments")));
        await denied(
          getDocs(
            query(
              collectionGroup(alice, "comments"),
              where("uid", "==", OTHER),
            ),
          ),
        );

        await deletePublicProfile(bob, OTHER);
        await anonymizeComments(bob, OTHER);
        await anonymizeComments(bob, OTHER);
        expect((await getDoc(at(guest))).data()).toEqual({ ...said, ...gone });
        expect((await getDoc(at(guest, own.id))).data()).toEqual(own);
        // It is nobody's now: its writer can't change or delete it, the post's author still can.
        await denied(deleteDoc(at(bob)));
        await deleteComment(alice, "post-1", said.id);
      });
    });

    it("deleting an account takes the recaps it sent, and nobody else's (E2)", async () => {
      await setDoc(doc(alice, "sharedRoutines", "share-1"), {
        id: "share-1",
        ownerId: OWNER,
        ownerName: "Alice",
        title: "Scales",
        note: "",
        drills: [],
      });
      const send = (db: Firestore, uid: string) =>
        setDoc(doc(db, "sharedRoutines", "share-1", "recaps", `${uid}_s1`), {
          uid,
          name: uid,
          drills: [],
          pickUp: "",
        });
      await send(bob, OTHER);
      await send(as("carol"), "carol");
      await denied(
        getDocs(
          query(collectionGroup(bob, "recaps"), where("uid", "==", "carol")),
        ),
      );
      await deleteSentRecaps(bob, OTHER);
      expect(
        (
          await getDocs(
            collection(alice, "sharedRoutines", "share-1", "recaps"),
          )
        ).docs.map((d) => d.id),
      ).toEqual(["carol_s1"]);
    });

    it("deleting an account takes its live lessons, and its words and name in someone else's (E2)", async () => {
      const person = (id: string, name: string) =>
        ({ id, name, isGuest: false }) as AppUser;
      const teacher = person(OWNER, "Alice");
      const student = person(OTHER, "Bob");
      const hosted = await createRoom(alice, teacher, "Lesson");
      await joinRoom(bob, hosted.id, student);
      await addSegment(alice, hosted.id, teacher, "Hello");
      await addSegment(bob, hosted.id, student, "Hi");
      const signal = { key: "a:b", candidate: { candidate: "x" } };
      await addSignal(alice, hosted.id, {
        ...signal,
        from: "host",
        uid: OWNER,
      });
      await addSignal(bob, hosted.id, { ...signal, from: "guest", uid: OTHER });
      const lines = collection(alice, "liveLessons", hosted.id, "transcript");
      const theirs = (await getDocs(lines)).docs.find(
        (d) => d.data().speakerId === OWNER,
      )!;
      await denied(
        deleteDoc(doc(bob, "liveLessons", hosted.id, "transcript", theirs.id)),
      );

      await deleteMyRooms(bob, OTHER);
      expect((await getDocs(lines)).docs.map((d) => d.data().text)).toEqual([
        "Hello",
      ]);
      expect(
        (await getDoc(doc(alice, "liveLessons", hosted.id))).data(),
      ).toMatchObject({ guestId: "former-member", guestName: "Former member" });
      // The seat stays taken: the student is out, and nobody else can take it.
      await denied(getDoc(doc(bob, "liveLessons", hosted.id)));
      await denied(getDoc(doc(as("carol"), "liveLessons", hosted.id)));

      await deleteMyRooms(alice, OWNER);
      for (const path of [
        "",
        `/${hosted.id}/transcript`,
        `/${hosted.id}/signals`,
      ])
        expect(await pastRules(`liveLessons${path}`)).toBe(0);
    });

    it("a live room only takes the kinds of values the other person's page can show", async () => {
      const person = (id: string, name: string) =>
        ({ id, name, isGuest: false }) as AppUser;
      const room = await createRoom(alice, person(OWNER, "Alice"), "Lesson");
      const hosts = doc(alice, "liveLessons", room.id);
      const guests = doc(bob, "liveLessons", room.id);
      // Made with something in the other person's fields already.
      for (const bad of [
        { guestName: { a: 1 } },
        { hostSession: { a: 1 } },
        { offer: "x" },
        { recordingBy: { a: 1 } },
        { endedAt: "x" },
      ])
        await denied(
          setDoc(doc(alice, "liveLessons", "made-bad"), {
            ...(await getDoc(hosts)).data(),
            id: "made-bad",
            ...bad,
          }),
        );
      // Taking the seat with a bad name.
      await denied(updateDoc(guests, { guestId: OTHER, guestName: { a: 1 } }));
      await joinRoom(bob, room.id, person(OTHER, "Bob"));

      for (const bad of [
        { guestName: { a: 1 } },
        { guestName: "b".repeat(81) },
        { guestName: deleteField() },
        { guestSession: { a: 1 } },
        { guestSession: "s".repeat(41) },
      ])
        await denied(updateDoc(guests, bad));
      for (const bad of [
        { title: { a: 1 } },
        { title: "t".repeat(121) },
        { hostName: ["Alice"] },
        { hostName: "a".repeat(81) },
        { hostSession: 7 },
        { status: { a: 1 } },
        { status: "paused" },
        { endedAt: "now" },
      ])
        await denied(updateDoc(hosts, bad));

      // What the app writes still goes through.
      await claimSession(alice, room.id, "host", newSessionId());
      await claimSession(bob, room.id, "guest", newSessionId());
      await setOffer(alice, room.id, { key: "a:b", sdp: "v=0" });
      await setAnswer(bob, room.id, { key: "a:b", sdp: "v=0" });
      await setRecordingBy(bob, room.id, "Bob");
      await releaseSession(bob, room.id, "guest");
      await endRoom(alice, room.id);
      expect((await getDoc(hosts)).data()).toMatchObject({ status: "ended" });
    });

    it("a live room that already holds a bad value can still be ended and left", async () => {
      const person = (id: string, name: string) =>
        ({ id, name, isGuest: false }) as AppUser;
      const room = await createRoom(alice, person(OWNER, "Alice"), "Lesson");
      await joinRoom(bob, room.id, person(OTHER, "Bob"));
      // As rooms could be written before the rules checked it.
      const response = await fetch(
        `http://${HOST}/v1/projects/${PROJECT}/databases/(default)/documents/liveLessons/${room.id}?updateMask.fieldPaths=guestName&updateMask.fieldPaths=hostSession`,
        {
          method: "PATCH",
          headers: {
            Authorization: "Bearer owner",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            fields: {
              guestName: restValue({ a: 1 }),
              hostSession: restValue({ a: 1 }),
            },
          }),
        },
      );
      expect(response.ok).toBe(true);
      // The list opens with it, as text.
      const [listed] = await listMyRooms(alice, OWNER);
      expect(listed).toMatchObject({ guestName: null, hostSession: null });
      await endRoom(alice, room.id);
      await deleteMyRooms(bob, OTHER);
      await deleteMyRooms(alice, OWNER);
      expect(await pastRules("liveLessons")).toBe(0);
    });

    it("anything not named in the rules is closed", async () => {
      await denied(setDoc(doc(alice, "somewhere", "else"), { a: 1 }));
      await denied(getDoc(doc(alice, "somewhere", "else")));
      await denied(
        setDoc(doc(alice, "users", OWNER, "unknown", "x"), { a: 1 }),
      );
    });
  });
});

describe.skipIf(!HOST)("a routine made with no connection (R10-5-1)", () => {
  it("keeps the steps added to it before the connection came back", async () => {
    const uid = "offline-routine";
    const db = as(uid);
    const kept = new Map<string, string>();
    const here = new RoutinesWithEdits(
      createAccountStorage(db).repositories(uid).routines,
      uid,
      {
        getItem: (key) => kept.get(key) ?? null,
        setItem: (key, value) => void kept.set(key, value),
        removeItem: (key) => void kept.delete(key),
      },
      undefined,
      () => waitForPendingWrites(db).then(() => true),
    );
    const routine = newRoutine(uid, "Morning", []);
    vi.stubGlobal("navigator", { onLine: false });
    await disableNetwork(db);
    const made = here.save(routine);
    const step = newDrill({ kind: "template", file: "interval-ear" }, "Ear");
    await here.edit(routine.id, routine, { ...routine, drills: [step] });

    vi.unstubAllGlobals();
    const online = enableNetwork(db);
    await here.flush();
    await Promise.all([online, made]);
    const other = createAccountStorage(as(uid)).repositories(uid).routines;
    await vi.waitFor(
      async () => {
        const there = await other.get(routine.id);
        expect(there?.drills.map((d) => d.id)).toEqual([step.id]);
      },
      { timeout: 4_000, interval: 100 },
    );
    expect(kept.size).toBe(0);
  }, 20_000);
});
