import { useEffect, useState } from "react";
import { classes } from "../app/interaction/classes";
import { PageHeader } from "../ui";
import {
  AccountResults,
  AccountView,
  type AccountFirestore,
  type AdminAccountRecord,
} from "./people/AdminAccount";
import { HomeView } from "./AdminHome";
import { MoneyView, type AdminMoney } from "./money/AdminMoney";
import { BuildPoolView, type PoolFigures } from "./money/BuildPool";
import { AdminNav, AdminShortcuts } from "./AdminNav";
import { Services } from "./system/ServicesSection";
import { SetupView } from "./system/SetupStatus";
import { PictureSwaps } from "./pictures/PictureSwaps";
import type { AdminLogEntry } from "./audit-log";
import { attentionItems, type AdminOverview, type GroupId } from "./home";
import { AdminDocs } from "./docs/AdminDocs";
import { swapStep } from "./pictures/picture-swap";
import { linkTargets, type DocEntry, type DocsSource } from "./docs/docs";
import styles from "./AdminPage.module.css";

/**
 * Local development only (/dev/admin): the admin Home, Money and Setup with made-up numbers, so the
 * new layout can be seen (and e2e-tested) without a staff sign-in. Nothing here reads or writes data.
 */

const c = classes(styles);
const NOW = Date.now();
const H = 3_600_000;
const D = 24 * H;

const overview: AdminOverview = {
  freeBudget: {
    period: "2026-12",
    capMicro: 15_000_000,
    spentMicro: 12_100_000,
    reservedMicro: 300_000,
    resetsAt: "2027-01-01T00:00:00Z",
  },
  adminChat: { spentMicro: 1_850_000, capUsd: 10 },
  upstream: {
    level: "ok",
    remainingUsd: 142.5,
    accountUsd: 187.2,
    keyUsd: 142.5,
    lowUsd: 20,
    stopUsd: 5,
  },
  paidKey: { limitUsd: 300, expiresOn: "2027-05-31" },
  billingLive: true,
  setup: {
    paidKey: true,
    managementKey: true,
    relay: false,
    stripe: true,
    stripeWebhook: true,
    completionCodes: true,
    feedbackIssues: true,
    staff: true,
    welcomeEmail: true,
    signInLinks: false,
  },
  reports: {
    refunds: { open: 1, openMicro: 3_200_000 },
    shortfalls: { open: 0, openMicro: 0 },
    rewardFeedback: { new: 3 },
    purchases30d: { count: 7, cents: 4_500 },
    outstandingMicro: 61_400_000,
    lastStripeEventAt: NOW - 5 * H,
    relay7d: { holds: 0, chargedMicro: 0 },
    disputes: { open: 1 },
    dropbox: { connected: 36 },
  },
  staff: ["u1aaaaaaaaaaaaaaaaaaaa"],
  welcomeEmail: {
    configured: true,
    enabled: true,
    sent: 42,
    failed: 1,
    skipped: 0,
    sentToday: 3,
    dailyMax: 90,
    lastSentAt: NOW - 2 * H,
  },
};

const log: AdminLogEntry[] = [
  {
    id: "l1",
    action: "Changed a flag",
    target: "audio is on for everyone.",
    by: "admin@example.com",
    at: NOW - 2 * H,
  },
  {
    id: "l2",
    action: "Warned a publisher",
    target: "Cleo Strings",
    detail: "Please describe what the tool does.",
    by: "admin@example.com",
    at: NOW - D,
  },
  {
    id: "l3",
    action: "Published the announcement",
    target: "Announcement",
    detail: "New: the tuner shows whole cents.",
    by: "admin@example.com",
    at: NOW - 3 * D,
  },
];

const pool: PoolFigures = {
  since: "2026-12-12",
  resetsAt: "2027-01-12T00:00:00.000Z",
  capMicro: 95_000_000,
  dailyMicro: 8_000_000,
  spentMicro: 38_400_000,
  heldMicro: 2_000_000,
  todayMicro: 4_100_000,
  builds: 52,
  visitorBuilds: 41,
  fixes: 17,
  failed: 3,
  stop: null,
};

const money: AdminMoney = {
  creditsPerUsd: 100,
  refunds: [
    {
      id: "rr1",
      uid: "u1aaaaaaaa",
      amountMicro: 3_200_000,
      reason: "requested: didn't use it (automatic refund incomplete)",
      status: "open",
      createdAt: NOW - 6 * H,
      doneAt: null,
      paymentIntents: ["pi_3Test1"],
    },
    {
      id: "rr2",
      uid: "u2bbbbbbbb",
      amountMicro: 5_000_000,
      reason: "account_deleted",
      status: "done",
      createdAt: NOW - 9 * D,
      doneAt: NOW - 8 * D,
    },
  ],
  purchases: [
    {
      id: "cs1",
      uid: "u1aaaaaaaa",
      pack: "credits-5",
      priceCents: 500,
      currency: "usd",
      paymentIntent: "pi_3Test1",
      createdAt: NOW - 2 * D,
      paidAt: NOW - 2 * D,
    },
    {
      id: "cs2",
      uid: "u3cccccccc",
      pack: "credits-10",
      priceCents: 1000,
      currency: "usd",
      paymentIntent: null,
      createdAt: NOW - 3 * H,
      paidAt: null,
    },
    {
      id: "cs3",
      uid: "u2bbbbbbbb",
      pack: "credits-20",
      priceCents: 2000,
      currency: "usd",
      paymentIntent: "pi_3Test3",
      createdAt: NOW - 12 * D,
      paidAt: NOW - 12 * D,
    },
  ],
  disputes: [
    {
      paymentIntent: "pi_3Test3",
      openedAt: NOW - 2 * D,
      closedAt: null,
      uid: "u2bbbbbbbb",
      priceCents: 2000,
    },
  ],
  shortfalls: [],
  grants: [
    {
      id: "g1",
      uid: "u4dddddddd",
      amountMicro: 5_000_000,
      note: "Feedback reward: the metronome skips on Android",
      createdAt: NOW - D,
    },
  ],
};

const accountStore: AccountFirestore = {
  profile: {
    uid: "u1aaaaaaaaaaaaaaaaaaaa",
    name: "Ada Lovelace",
    createdAt: NOW - 40 * D,
    lastActiveAt: NOW - 3 * H,
    lastPracticedAt: NOW - D,
  },
  counts: { tools: 6, lessons: 2, routines: 3, sessions: 18 },
  tools: ["Drone in D", "Interval trainer", "Swing metronome"],
  moderation: null,
};
const accountWorker: AdminAccountRecord = {
  uid: "u1aaaaaaaaaaaaaaaaaaaa",
  balanceMicro: 1_800_000,
  reservedMicro: 0,
  free: { builds: 2, repairs: 1, createdAt: NOW - 40 * D },
  entries: [
    {
      kind: "usage",
      amountMicro: -200_000,
      balanceAfterMicro: 1_800_000,
      note: "Opus build",
      createdAt: NOW - D,
    },
    {
      kind: "purchase",
      amountMicro: 5_000_000,
      balanceAfterMicro: 5_000_000,
      note: null,
      createdAt: NOW - 2 * D,
    },
  ],
  runs: [
    {
      kind: "build",
      title: "Swing metronome",
      ok: 1,
      costMicro: 200_000,
      startedAt: NOW - D,
    },
  ],
  purchases: [
    {
      pack: "credits-5",
      priceCents: 500,
      paymentIntent: "pi_3Test1",
      createdAt: NOW - 2 * D,
      paidAt: NOW - 2 * D,
    },
  ],
  feedback: [
    { topic: "bug", status: "new", awardedMicro: null, createdAt: NOW - 5 * H },
  ],
  refunds: [{ amountMicro: 3_200_000, status: "open", createdAt: NOW - 6 * H }],
};

// Admin → Docs with a few made-up files (the real ones come from the Worker, staff only).
const PIXEL =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const devDocs: Record<string, string> = {
  "docs/README.md":
    "# Docs index\n\nStart with the [working rules](rules.md), then [credits](features/app/credits.md#refunds).\n\nCode lives in [the Worker](../apps/worker/src/app.ts), not [an old file](../apps/old/gone.ts). See [Google](https://example.com). The [setup guide](setup.md) moved. Screens are in [pictures](pictures/).\n\n| Doc | For |\n|---|---|\n| rules.md | how to work |\n| setup.md | a new computer |\n\n<!-- a note for editors -->\n<script>window.injected = true</script>\n\n" +
    "<details>\n<summary>Keyboard shortcuts</summary>\n\nPress <kbd>Cmd</kbd>+<kbd>K</kbd> to search.<br>Footnote<sup>1</sup>.\n\n</details>\n\n" +
    '<a id="a1"></a>\n\nFill in <lesson title> later. <img src="x" onerror="window.injected = true"> [Bad](javascript:window.injected=true)\n\n![The library](pictures/library.png)\n',
  "docs/rules.md":
    "# Working rules\n\n## In flight\n\nAdd a line before editing. Back to the [index](README.md).\n\n" +
    "Files named in text: `features/app/credits.md#refunds`, `../packages/sdk/REFERENCE.md`, `firestore.rules`, plain apps/worker/src/app.ts, and `apps/old/gone.ts` (removed).\n\n" +
    "```\ndocs/features/credits.md\n```\n\n## Committing\n\nStage your own files by name.\n\n" +
    "Keep each commit to one change.\n\n".repeat(30) +
    "## Deploying\n\nOnly main's commit, after a rollback row.\n\n## Branches\n\nNever delete one without Bryan's OK.\n",
  "docs/features/app/credits.md":
    "# Credits\n\n" +
    "Credits are shown as credits.\n\n".repeat(40) +
    "## Refunds\n\nUnused purchased credit goes back to the card.\n",
  "docs/history/old-plan.md": "# An old plan\n\nFinished.\n",
  "packages/sdk/REFERENCE.md":
    "# SDK reference\n\nThe tool API. Working rules: `docs/rules.md`.\n",
};
const devDocsSource: DocsSource = {
  list: async () => [
    ...Object.entries(devDocs).map(
      ([path, text]): DocEntry => ({
        path,
        title: /^# (.+)$/m.exec(text)![1]!,
        kind: "markdown",
        bytes: text.length,
        links: linkTargets(text),
      }),
    ),
    {
      path: "docs/pictures/library.png",
      title: "library.png",
      kind: "image",
      bytes: 70,
    },
  ],
  text: async (path) => devDocs[path] ?? "",
  asOf: async () => "2026-12-21T21:53:00Z",
  repoFiles: async () => [
    "apps/worker/src/app.ts",
    "docs/README.md",
    "docs/rules.md",
    "firestore.rules",
    "packages/sdk/REFERENCE.md",
  ],
  file: async () =>
    new Blob([Uint8Array.from(atob(PIXEL), (ch) => ch.charCodeAt(0))], {
      type: "image/png",
    }),
};

/** The same docs from a Worker that sends no date. */
const undatedDocsSource: DocsSource = {
  ...devDocsSource,
  asOf: async () => "",
};

/** Two Community cards with their old pictures, kept in this page only, to try PictureSwaps on. */
function PictureSwapsSample() {
  const [cards, setCards] = useState<Record<string, string>>(() => ({
    "sample-one": "data:image/jpeg;base64,AAAA",
    "sample-two": "data:image/jpeg;base64,BBBB",
  }));
  return (
    <section>
      <h2>Community pictures</h2>
      <PictureSwaps
        deps={{
          userId: "me",
          tools: { get: async () => null, setDrawing: async () => undefined },
          swapCard: async (id, from, to) => {
            if (!(id in cards)) return { card: "gone" };
            const step = swapStep(cards[id], from, to);
            if (step === "swap") setCards((all) => ({ ...all, [id]: to }));
            return {
              card: step === "swap" ? "done" : step,
              ownerId: id === "sample-one" ? "me" : "someone-else",
              toolId: id,
            };
          },
        }}
        onChanged={() => undefined}
      />
      <pre data-testid="picture-swaps-cards">
        {Object.entries(cards)
          .map(([id, drawing]) => `${id} ${drawing}`)
          .join("\n")}
      </pre>
    </section>
  );
}

export default function DevAdminPage() {
  // ?docs=real opens Docs on the real docs/ folder (dev-docs.ts), for looking at real pages; ?docs=undated,
  // on made-up docs without a date.
  const docsParam = new URLSearchParams(window.location.search).get("docs");
  const realDocs = docsParam === "real";
  const [group, setGroup] = useState<GroupId>(realDocs ? "docs" : "home");
  const [docsSource, setDocsSource] = useState<DocsSource | null>(
    realDocs
      ? null
      : docsParam === "undated"
        ? undatedDocsSource
        : devDocsSource,
  );
  useEffect(() => {
    if (realDocs)
      void import("./docs/dev-docs").then((m) =>
        setDocsSource(m.realDocsSource),
      );
  }, [realDocs]);
  const items = attentionItems({
    overview,
    openReports: 2,
    sandboxOk: true,
    adsCheckedAt: NOW - 10 * D,
    now: NOW,
  });
  return (
    <main className={c("page admin-page")}>
      <PageHeader
        size="small"
        title="Admin (made-up data)"
        actions={group === "home" && <AdminShortcuts />}
        lede="Development only: the admin Home, Money, an account page and Setup with fixtures. Nothing is read or saved."
      />
      <AdminNav group={group} preview={setGroup} />
      {group === "home" && (
        <HomeView
          items={items}
          loading={false}
          overview={overview}
          numbers={{
            active7: 41,
            practiced7: 23,
            new7: 9,
            builds7: 58,
            failed7: 4,
          }}
          log={log}
          now={NOW}
        />
      )}
      {group === "money" && (
        <>
          <BuildPoolView pool={pool} />
          <MoneyView money={money} onMarkDone={() => undefined} />
        </>
      )}
      {group === "people" && (
        <>
          <AccountResults results={[accountStore.profile!]} />
          <AccountView
            uid={accountWorker.uid}
            store={accountStore}
            worker={accountWorker}
          />
          <PictureSwapsSample />
        </>
      )}
      {group === "system" && (
        <>
          <Services preview={{ stems: { perDay: 5 }, notes: { perDay: 15 } }} />
          <SetupView
            overview={overview}
            checks={{ topup: { at: NOW - 4 * D, by: "admin@example.com" } }}
            onTick={() => undefined}
          />
        </>
      )}
      {group === "docs" && docsSource && <AdminDocs source={docsSource} />}
      {!["home", "money", "system", "people", "docs"].includes(group) && (
        <p className={c("muted")}>
          This group shows the existing sections (people, messages, growth); see
          /dev/grids for their tables.
        </p>
      )}
    </main>
  );
}
