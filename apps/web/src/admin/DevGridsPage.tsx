import { useCallback, useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router";
import {
  FORMER_OWNER_ID,
  FORMER_OWNER_NAME,
  type PublishedTool,
} from "../services/community/community";
import type { ModerationRecord } from "../services/community/moderation";
import type { Profile } from "../services/account/profiles";
import type { AdminRewardFeedback } from "../services/credits/reward-feedback";
import { Card, PageHeader } from "../ui";
import {
  AccountsGrid,
  AdminsGrid,
  DaysGrid,
  HealthGrid,
  HelpGrid,
  PublishedGrid,
  RecordsGrid,
  ReportsGrid,
  RewardsGrid,
  ServicesGrid,
  TotalsGrid,
  type ReportRow,
} from "./AdminGrids";
import {
  analyticsTotals,
  dayRows,
  sumDays,
  type DayCounts,
} from "./admin-grids";
import { COUNTERS, type Counter } from "../services/analytics/analytics";
import type { Service } from "./system/services";

/**
 * Local development only (/dev/grids): every admin dashboard grid with made-up rows, so the grids
 * can be checked (and e2e-tested) without a staff sign-in. Buttons write what they'd do to a log.
 */

const NOW = Date.now();
const H = 3_600_000;
const D = 24 * H;
const ALL = Object.keys(COUNTERS) as Counter[];

const profiles: Profile[] = [
  {
    uid: "u1aaaaaaaaaa",
    name: "Ada Player",
    createdAt: NOW - 40 * D,
    lastActiveAt: NOW - 2 * H,
    lastPracticedAt: NOW - 3 * H,
  },
  {
    uid: "u2bbbbbbbbbb",
    name: "Ben Drums",
    createdAt: NOW - 10 * D,
    lastActiveAt: NOW - 5 * D,
    lastPracticedAt: null,
  },
  {
    uid: "u3cccccccccc",
    name: "Cleo Strings",
    createdAt: NOW - 2 * D,
    lastActiveAt: NOW - 30 * 60_000,
    lastPracticedAt: NOW - D,
  },
];

const tool = (
  id: string,
  title: string,
  ownerName: string,
  version: number,
  updatedAt: number,
) =>
  ({
    id,
    ownerId: `owner-${id}`,
    ownerName,
    toolId: id,
    version,
    title,
    description: "",
    category: "Rhythm",
    updatedAt,
  }) as unknown as PublishedTool;
const published = [
  tool("t1", "Swing Metronome", "Ada Player", 3, NOW - 4 * H),
  tool("t2", "Interval Ear", "Ben Drums", 1, NOW - 3 * D),
  tool("t3", "Odd Meter Coach", "Cleo Strings", 7, NOW - 20 * D),
  // Its publisher deleted their account: nobody to warn or ban, only Unpublish.
  {
    ...tool("t4", "Chord Flash", FORMER_OWNER_NAME, 2, NOW - 40 * D),
    ownerId: FORMER_OWNER_ID,
  },
];

const reports: ReportRow[] = [
  {
    id: "r1",
    publishedId: "t2",
    reporterId: "reporter-1xyz",
    reason: "The sound doesn't stop when I leave the page, and it's very loud.",
    createdAt: NOW - 6 * H,
    entry: published[1]!,
  },
  {
    id: "r2",
    publishedId: "gone",
    reporterId: "reporter-2xyz",
    reason: "Spam",
    createdAt: NOW - 2 * D,
    entry: null,
  },
];

const records: ModerationRecord[] = [
  {
    uid: "owner-t3",
    status: "warned",
    note: "Please describe what the tool does.",
    name: "Cleo Strings",
    at: NOW - 3 * D,
    by: "admin@example.com",
  },
];

const days: DayCounts[] = Array.from({ length: 20 }, (_, i) => ({
  day: new Date(NOW - i * D).toISOString().slice(0, 10),
  visits: 40 + ((i * 7) % 23),
  visits_search: 10 + (i % 5),
  visits_social: 3,
  visits_direct: 20,
  visits_other: 2,
  land_home: 20,
  land_practice: 15,
  land_community: 3,
  land_other: 2,
  tool_opened: 30 + (i % 9),
  routine_started: 6,
  session_completed: 4,
  gen_started: 3,
  gen_completed: 2,
  gen_failed: i % 3 === 0 ? 1 : 0,
  gen_delivered: i % 3 === 0 ? 1 : 2,
  gen_delivery_failed: i % 3 === 0 ? 1 : 0,
  gen_ms: 2 * 45_000,
  gen_cost_micro_usd: 340_000,
  lesson_cleaned: 1,
}));

const rewards: AdminRewardFeedback[] = [
  {
    id: "f1",
    uid: "u1aaaaaaaaaa",
    topic: "promotion",
    message:
      "The tuner needle jumps around a lot with my violin. A slower needle option would help me a lot when I practise long tones in the evening.",
    page: "/practice/chromatic-tuner",
    status: "new",
    createdAt: NOW - 3 * H,
  } as AdminRewardFeedback,
  {
    id: "f2",
    uid: "u2bbbbbbbbbb",
    topic: "paid-limit",
    message: "Hit the limit building a drum tool.",
    status: "awarded",
    awardedCredits: 500,
    createdAt: NOW - 2 * D,
    decidedAt: NOW - D,
  } as AdminRewardFeedback,
  {
    id: "f3",
    uid: "u9zzzzzzzzzz",
    topic: "promotion",
    message: "Nice site",
    status: "declined",
    createdAt: NOW - 5 * D,
  } as AdminRewardFeedback,
];

const services: Service[] = [
  {
    name: "Firebase",
    group: "Hosting and data",
    usedFor: "Hosting, accounts and Firestore.",
    links: [{ label: "Console", url: "https://console.firebase.google.com/" }],
    details: ["project demo"],
    configured: true,
  },
  {
    name: "Cloudflare Pages",
    group: "Hosting and data",
    usedFor: "The tool sandbox.",
    links: [{ label: "Pages", url: "https://dash.cloudflare.com/" }],
    configured: false,
  },
  {
    name: "Stripe",
    group: "Payments",
    usedFor: "Credit packs and refunds.",
    links: [
      { label: "Dashboard", url: "https://dashboard.stripe.com/" },
      { label: "Logs", url: "https://dashboard.stripe.com/logs" },
    ],
  },
] as unknown as Service[];

export default function DevGridsPage() {
  const [log, setLog] = useState<string[]>([]);
  const say = useCallback(
    (line: string) => setLog((current) => [line, ...current].slice(0, 5)),
    [],
  );
  const [openUser, setOpenUser] = useState<string | null>(null);
  const [openReward, setOpenReward] = useState<string | null>(null);
  const totals = useMemo(() => analyticsTotals(sumDays(days, ALL)), []);
  const byDay = useMemo(() => dayRows(days, ALL), []);
  const admins = useMemo(
    () => [
      { email: "owner@example.com", role: "Owner" as const, you: false },
      { email: "helper@example.com", role: "Admin" as const, you: true },
    ],
    [],
  );
  const names = useMemo(
    () => ({ u1aaaaaaaaaa: "Ada Player", u2bbbbbbbbbb: "Ben Drums" }),
    [],
  );
  const reward = rewards.find((r) => r.id === openReward);

  const section = (id: string, title: string, body: ReactNode) => (
    <Card
      as="section"
      pad="lg"
      className="admin-card"
      aria-labelledby={`${id}-title`}
      id={id}
    >
      <h2 id={`${id}-title`}>{title}</h2>
      {body}
    </Card>
  );

  return (
    <main className="page admin-page">
      <PageHeader
        size="small"
        title="Admin grids (local)"
        lede={
          <>
            Development only: the <Link to="/admin">admin dashboard</Link>'s
            grids with made-up rows.
          </>
        }
      />
      <p className="small" role="status" data-testid="grid-log">
        {log[0] ?? "Nothing pressed yet."}
      </p>
      {section(
        "admins",
        "Admins",
        <AdminsGrid
          rows={admins}
          onRemove={(email) => say(`remove ${email}`)}
        />,
      )}
      {section(
        "help",
        "Page help",
        <HelpGrid
          periods={[
            {
              period: "day",
              days: 1,
              questions: 4,
              answered: 4,
              people: 3,
              credits: 12,
            },
            {
              period: "week",
              days: 7,
              questions: 31,
              answered: 29,
              people: 14,
              credits: 96,
            },
            {
              period: "month",
              days: 30,
              questions: 1204,
              answered: 1180,
              people: 380,
              credits: 3410,
            },
          ]}
        />,
      )}
      {section(
        "analytics",
        "Analytics",
        <>
          <TotalsGrid rows={totals} />
          <h3>By day</h3>
          <DaysGrid rows={byDay} />
        </>,
      )}
      {section(
        "users",
        "Accounts",
        <>
          <AccountsGrid
            profiles={profiles}
            open={openUser}
            onToggle={(uid) => setOpenUser((c) => (c === uid ? null : uid))}
          />
          {openUser && (
            <div className="grid-detail" data-testid="user-detail">
              Details for {profiles.find((p) => p.uid === openUser)?.name}
            </div>
          )}
        </>,
      )}
      {section(
        "health",
        "Deployment health",
        <HealthGrid
          rows={[
            {
              check: "Last app deploy",
              status: "Not recorded (local development)",
            },
            {
              check: "Free AI budget",
              status: (
                <span className="warn">
                  $12.40 of $15.00 used (2026-12) · Running low: new users will
                  be refused when it's gone.
                </span>
              ),
              testId: "free-budget",
            },
            {
              check: "Sandbox",
              status: <span className="good">Responding (42 ms)</span>,
            },
          ]}
        />,
      )}
      {section(
        "moderation",
        "Moderation",
        <>
          <h3>Open reports</h3>
          <ReportsGrid
            rows={reports}
            onDismiss={(r) => say(`dismiss ${r.id}`)}
            onUnpublish={(r) => say(`unpublish ${r.publishedId} for ${r.id}`)}
          />
          <h3>Published tools</h3>
          <PublishedGrid
            rows={published}
            onWarn={(t) => say(`warn ${t.ownerName}`)}
            onBan={(t) => say(`ban ${t.ownerName}`)}
            onUnpublish={(t) => say(`unpublish ${t.id}`)}
          />
          <h3>Warned and banned publishers</h3>
          <RecordsGrid rows={records} onLift={(r) => say(`lift ${r.name}`)} />
        </>,
      )}
      {section(
        "rewards",
        "Feedback rewards",
        <>
          <RewardsGrid
            items={rewards}
            names={names}
            open={openReward}
            onToggle={(id) => setOpenReward((c) => (c === id ? null : id))}
          />
          {reward && (
            <div className="grid-detail" data-testid="reward-detail">
              <p data-testid="reward-full">{reward.message}</p>
            </div>
          )}
        </>,
      )}
      {section(
        "services",
        "Services",
        <ServicesGrid
          services={services}
          status={(s) =>
            s.configured ? (
              <span className="good">Set up</span>
            ) : (
              <span className="muted">Not set up in this build</span>
            )
          }
        />,
      )}
    </main>
  );
}
