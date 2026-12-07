import { useState } from "react";
import { classes } from "../app/classes";
import { PageHeader } from "../ui";
import { AccountResults, AccountView, type AccountFirestore, type AdminAccountRecord } from "./AdminAccount";
import { HomeView } from "./AdminHome";
import { MoneyView, type AdminMoney } from "./AdminMoney";
import { SetupView } from "./SetupStatus";
import { Changelog } from "./Changelog";
import type { AdminLogEntry } from "./audit-log";
import { attentionItems, GROUPS, type AdminOverview, type GroupId } from "./home";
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
  freeBudget: { period: "2026-12", capMicro: 15_000_000, spentMicro: 12_100_000, reservedMicro: 300_000, resetsAt: "2027-01-01T00:00:00Z" },
  adminChat: { spentMicro: 1_850_000, capUsd: 10 },
  upstream: { level: "ok", remainingUsd: 142.5, accountUsd: 187.2, keyUsd: 142.5, lowUsd: 20, stopUsd: 5 },
  paidKey: { limitUsd: 300, expiresOn: "2027-05-31" },
  billingLive: true,
  setup: { paidKey: true, managementKey: true, relay: false, stripe: true, stripeWebhook: true, completionCodes: true, feedbackIssues: true, staff: true },
  reports: {
    refunds: { open: 1, openMicro: 3_200_000 },
    shortfalls: { open: 0, openMicro: 0 },
    rewardFeedback: { new: 3 },
    purchases30d: { count: 7, cents: 4_500 },
    outstandingMicro: 61_400_000,
    lastStripeEventAt: NOW - 5 * H,
    relay7d: { holds: 0, chargedMicro: 0 },
    disputes: { open: 1 },
  },
  staff: ["u1aaaaaaaaaaaaaaaaaaaa"],
};

const log: AdminLogEntry[] = [
  { id: "l1", action: "Changed a flag", target: "audio is on for everyone.", by: "admin@example.com", at: NOW - 2 * H },
  { id: "l2", action: "Warned a publisher", target: "Cleo Strings", detail: "Please describe what the tool does.", by: "admin@example.com", at: NOW - D },
  { id: "l3", action: "Published the announcement", target: "Announcement", detail: "New: the tuner shows whole cents.", by: "admin@example.com", at: NOW - 3 * D },
];

const money: AdminMoney = {
  creditsPerUsd: 100,
  refunds: [
    { id: "rr1", uid: "u1aaaaaaaa", amountMicro: 3_200_000, reason: "requested: didn't use it (automatic refund incomplete)", status: "open", createdAt: NOW - 6 * H, doneAt: null, paymentIntents: ["pi_3Test1"] },
    { id: "rr2", uid: "u2bbbbbbbb", amountMicro: 5_000_000, reason: "account_deleted", status: "done", createdAt: NOW - 9 * D, doneAt: NOW - 8 * D },
  ],
  purchases: [
    { id: "cs1", uid: "u1aaaaaaaa", pack: "credits-5", priceCents: 500, currency: "usd", paymentIntent: "pi_3Test1", createdAt: NOW - 2 * D, paidAt: NOW - 2 * D },
    { id: "cs2", uid: "u3cccccccc", pack: "credits-10", priceCents: 1000, currency: "usd", paymentIntent: null, createdAt: NOW - 3 * H, paidAt: null },
    { id: "cs3", uid: "u2bbbbbbbb", pack: "credits-20", priceCents: 2000, currency: "usd", paymentIntent: "pi_3Test3", createdAt: NOW - 12 * D, paidAt: NOW - 12 * D },
  ],
  disputes: [
    { paymentIntent: "pi_3Test3", openedAt: NOW - 2 * D, closedAt: null, uid: "u2bbbbbbbb", priceCents: 2000 },
  ],
  shortfalls: [],
  grants: [{ id: "g1", uid: "u4dddddddd", amountMicro: 5_000_000, note: "Feedback reward: the metronome skips on Android", createdAt: NOW - D }],
};

const accountStore: AccountFirestore = {
  profile: { uid: "u1aaaaaaaaaaaaaaaaaaaa", name: "Ada Lovelace", createdAt: NOW - 40 * D, lastActiveAt: NOW - 3 * H, lastPracticedAt: NOW - D },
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
    { kind: "usage", amountMicro: -200_000, balanceAfterMicro: 1_800_000, note: "Opus build", createdAt: NOW - D },
    { kind: "purchase", amountMicro: 5_000_000, balanceAfterMicro: 5_000_000, note: null, createdAt: NOW - 2 * D },
  ],
  runs: [{ kind: "build", title: "Swing metronome", ok: 1, costMicro: 200_000, startedAt: NOW - D }],
  purchases: [{ pack: "credits-5", priceCents: 500, paymentIntent: "pi_3Test1", createdAt: NOW - 2 * D, paidAt: NOW - 2 * D }],
  feedback: [{ topic: "bug", status: "new", awardedMicro: null, createdAt: NOW - 5 * H }],
  refunds: [{ amountMicro: 3_200_000, status: "open", createdAt: NOW - 6 * H }],
};

export default function DevAdminPage() {
  const [group, setGroup] = useState<GroupId>("home");
  const items = attentionItems({ overview, openReports: 2, sandboxOk: true, adsCheckedAt: NOW - 10 * D, now: NOW });
  return (
    <main className={c("page admin-page")}>
      <PageHeader size="small" title="Admin (made-up data)" lede="Development only: the admin Home, Money, an account page and Setup with fixtures. Nothing is read or saved." />
      <nav className={c("admin-groups")} aria-label="Admin sections">
        {GROUPS.map((g) => (
          <a key={g.id} href={`#${g.id}`} aria-current={g.id === group ? "page" : undefined} onClick={(event) => { event.preventDefault(); setGroup(g.id); }}>{g.label}</a>
        ))}
      </nav>
      {group === "home" && <HomeView items={items} loading={false} overview={overview} numbers={{ active7: 41, practiced7: 23, new7: 9, builds7: 58, failed7: 4 }} log={log} now={NOW} />}
      {group === "money" && <MoneyView money={money} onMarkDone={() => undefined} />}
      {group === "people" && (
        <>
          <AccountResults results={[accountStore.profile!]} />
          <AccountView uid={accountWorker.uid} store={accountStore} worker={accountWorker} />
        </>
      )}
      {group === "system" && <><SetupView overview={overview} checks={{ topup: { at: NOW - 4 * D, by: "admin@example.com" } }} onTick={() => undefined} /><Changelog /></>}
      {!["home", "money", "system", "people"].includes(group) && <p className={c("muted")}>This group shows the existing sections (people, messages, growth); see /dev/grids for their tables.</p>}
    </main>
  );
}
