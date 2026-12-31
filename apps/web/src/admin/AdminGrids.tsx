import type { ICellRendererParams } from "ag-grid-community";
import { useMemo, type ReactNode } from "react";
import { Link } from "react-router";
import { timeAgo } from "../library/export/files";
import { isFormerMember, type PublishedTool } from "../services/community/community";
import type { ModerationRecord } from "../services/community/moderation";
import type { Profile } from "../services/account/profiles";
import type { AdminRewardFeedback } from "../services/credits/reward-feedback";
import { DataGrid, type GridColumn } from "../ui/DataGrid";
import { clip, DAY_COLUMNS, type DayRow, type TotalRow } from "./admin-grids";
import type { Service } from "./system/services";

/**
 * The admin dashboard's grids, without data loading: each takes rows and callbacks, so the dev-only
 * /dev/grids page (and its e2e test) can show them with fixtures. Columns are built in useMemo so
 * AG Grid keeps its sort when the page re-renders.
 */

type Cell<T> = ICellRendererParams<T>;
type Value = { value?: unknown };
const ago = (p: Value) =>
  typeof p.value === "number" && p.value ? timeAgo(p.value) : "–";
const exact = (value: unknown) =>
  typeof value === "number" && value
    ? new Date(value).toLocaleString()
    : undefined;
const number = {
  type: "rightAligned",
  valueFormatter: (p: Value) =>
    typeof p.value === "number"
      ? p.value.toLocaleString()
      : String(p.value ?? ""),
} as const;
const wrap = { wrapText: true, autoHeight: true } as const;
// Button columns keep their own width (flex 0); the rest share what's left.
const actions = {
  headerName: "",
  sortable: false,
  resizable: false,
  autoHeight: true,
  flex: 0,
} as const;

// ---------- admins ----------

export interface AdminRow {
  email: string;
  role: "Owner" | "Admin";
  you: boolean;
}

export function AdminsGrid({
  rows,
  onRemove,
}: {
  rows: AdminRow[];
  onRemove: (email: string) => void;
}) {
  const columns = useMemo<GridColumn<AdminRow>[]>(
    () => [
      {
        field: "email",
        headerName: "Email",
        flex: 2,
        minWidth: 200,
        cellRenderer: (p: Cell<AdminRow>) => (
          <>
            {p.value}
            {p.data?.you && <span className="muted small"> (you)</span>}
          </>
        ),
      },
      {
        field: "role",
        headerName: "Role",
        flex: 1,
        minWidth: 110,
        valueFormatter: (p) =>
          p.value === "Owner" ? "Owner, always an admin" : "Admin",
        hideBelow: 420,
      },
      {
        ...actions,
        colId: "actions",
        minWidth: 110,
        cellRenderer: (p: Cell<AdminRow>) =>
          p.data?.role === "Admin" && (
            <div className="grid-actions">
              <button
                type="button"
                className="danger"
                onClick={() => onRemove(p.data!.email)}
              >
                Remove
              </button>
            </div>
          ),
      },
    ],
    [onRemove],
  );
  return (
    <DataGrid
      rows={rows}
      columns={columns}
      rowId={(r) => r.email}
      label="Admins"
      testId="admin-emails"
    />
  );
}

// ---------- page help ----------

export interface HelpPeriod {
  period: "day" | "week" | "month";
  days: number;
  questions: number;
  answered: number;
  people: number;
  credits: number;
}
const PERIOD = { day: "Last day", week: "7 days", month: "30 days" } as const;

export function HelpGrid({ periods }: { periods: HelpPeriod[] }) {
  const columns = useMemo<GridColumn<HelpPeriod>[]>(
    () => [
      {
        field: "period",
        headerName: "Period",
        minWidth: 100,
        flex: 1,
        valueFormatter: (p) => PERIOD[p.value as HelpPeriod["period"]],
        comparator: (_a, _b, x, y) => (x.data?.days ?? 0) - (y.data?.days ?? 0),
      },
      {
        field: "questions",
        headerName: "Questions",
        minWidth: 105,
        flex: 1,
        ...number,
      },
      {
        field: "answered",
        headerName: "Answered",
        minWidth: 100,
        flex: 1,
        ...number,
      },
      {
        field: "people",
        headerName: "People",
        minWidth: 90,
        flex: 1,
        ...number,
      },
      {
        field: "credits",
        headerName: "Credits used",
        minWidth: 115,
        flex: 1,
        ...number,
      },
    ],
    [],
  );
  return (
    <DataGrid
      rows={periods}
      columns={columns}
      rowId={(r) => r.period}
      label="Page help"
      testId="help-stats-grid"
    />
  );
}

// ---------- analytics ----------

export function TotalsGrid({ rows }: { rows: TotalRow[] }) {
  const columns = useMemo<GridColumn<TotalRow>[]>(
    () => [
      { field: "group", headerName: "Group", minWidth: 120, flex: 1 },
      { field: "measure", headerName: "Measure", minWidth: 150, flex: 1.4 },
      {
        field: "count",
        headerName: "Last 30 days",
        minWidth: 110,
        flex: 1,
        ...number,
      },
      { field: "share", headerName: "Share", minWidth: 110, flex: 1 },
    ],
    [],
  );
  return (
    <DataGrid
      rows={rows}
      columns={columns}
      rowId={(r) => r.id}
      label="Analytics totals"
      testId="analytics-totals"
      search="Filter: visits, practice, AI…"
    />
  );
}

export function DaysGrid({ rows }: { rows: DayRow[] }) {
  const columns = useMemo<GridColumn<DayRow>[]>(
    () => [
      { field: "day", headerName: "Day", minWidth: 120, initialSort: "desc" },
      // Social and Direct (also in the totals above) make room below a wide screen.
      ...DAY_COLUMNS.map(([key, label]): GridColumn<DayRow> => ({
        field: key,
        headerName: label,
        minWidth: 90,
        flex: 1,
        ...number,
        ...(key === "visits_social" || key === "visits_direct"
          ? { hideBelow: 1040 }
          : {}),
      })),
    ],
    [],
  );
  return (
    <DataGrid
      rows={rows}
      columns={columns}
      rowId={(r) => r.day}
      label="Analytics by day"
      testId="analytics-days"
      pageSize={14}
    />
  );
}

// ---------- accounts ----------

export function AccountsGrid({
  profiles,
  open,
  onToggle,
}: {
  profiles: Profile[];
  open: string | null;
  onToggle: (uid: string) => void;
}) {
  const columns = useMemo<GridColumn<Profile>[]>(
    () => [
      { field: "name", headerName: "Name", minWidth: 140, flex: 1.5 },
      {
        field: "uid",
        headerName: "Id",
        minWidth: 100,
        cellRenderer: (p: Cell<Profile>) => (
          <code>{String(p.value).slice(0, 8)}</code>
        ),
        hideBelow: 520,
      },
      {
        field: "createdAt",
        headerName: "First seen",
        minWidth: 110,
        valueFormatter: (p) => new Date(p.value as number).toLocaleDateString(),
        hideBelow: 640,
      },
      {
        field: "lastActiveAt",
        headerName: "Last active",
        minWidth: 100,
        initialSort: "desc",
        valueFormatter: ago,
        tooltipValueGetter: (p) => exact(p.value),
      },
      {
        field: "lastPracticedAt",
        headerName: "Last practiced",
        minWidth: 130,
        valueFormatter: ago,
        tooltipValueGetter: (p) => exact(p.value),
        hideBelow: 760,
      },
      {
        ...actions,
        colId: "details",
        minWidth: 80,
        cellRenderer: (p: Cell<Profile>) => (
          <div className="grid-actions">
            <button
              type="button"
              className="link"
              aria-expanded={open === p.data?.uid}
              onClick={() => onToggle(p.data!.uid)}
            >
              {open === p.data?.uid ? "Hide" : "Details"}
            </button>
          </div>
        ),
      },
    ],
    [open, onToggle],
  );
  return (
    <DataGrid
      rows={profiles}
      columns={columns}
      rowId={(r) => r.uid}
      label="Accounts"
      testId="accounts-grid"
      search="Search names and ids"
      rowClass={(r) => (r.uid === open ? "grid-row-open" : undefined)}
    />
  );
}

// ---------- health ----------

export interface HealthRow {
  check: string;
  status: ReactNode;
  testId?: string;
}

export function HealthGrid({ rows }: { rows: HealthRow[] }) {
  const columns = useMemo<GridColumn<HealthRow>[]>(
    () => [
      { field: "check", headerName: "Check", minWidth: 110, flex: 1, ...wrap },
      {
        colId: "status",
        headerName: "Status",
        minWidth: 180,
        flex: 2.5,
        sortable: false,
        ...wrap,
        cellRenderer: (p: Cell<HealthRow>) => (
          <span data-testid={p.data?.testId}>{p.data?.status}</span>
        ),
      },
    ],
    [],
  );
  return (
    <DataGrid
      rows={rows}
      columns={columns}
      rowId={(r) => r.check}
      label="Deployment health"
      testId="health-grid"
    />
  );
}

// ---------- moderation ----------

export interface ReportRow {
  id: string;
  publishedId: string;
  reporterId: string;
  reason: string;
  createdAt: number;
  entry: PublishedTool | null;
}

export function ReportsGrid({
  rows,
  onDismiss,
  onUnpublish,
}: {
  rows: ReportRow[] | null;
  onDismiss: (row: ReportRow) => void;
  onUnpublish: (row: ReportRow) => void;
}) {
  const columns = useMemo<GridColumn<ReportRow>[]>(
    () => [
      {
        colId: "tool",
        headerName: "Tool",
        minWidth: 160,
        flex: 1.2,
        valueGetter: (p) => p.data?.entry?.title ?? "(already unpublished)",
        ...wrap,
        cellRenderer: (p: Cell<ReportRow>) =>
          p.data?.entry ? (
            <Link to={`/community/${p.data.entry.id}`}>
              {p.data.entry.title}
            </Link>
          ) : (
            <span className="muted">{p.value}</span>
          ),
      },
      {
        colId: "publisher",
        headerName: "Publisher",
        minWidth: 120,
        flex: 1,
        valueGetter: (p) => p.data?.entry?.ownerName ?? "",
        hideBelow: 560,
      },
      {
        field: "reason",
        headerName: "Reason",
        minWidth: 170,
        flex: 2,
        ...wrap,
      },
      {
        field: "createdAt",
        headerName: "Reported",
        minWidth: 110,
        initialSort: "desc",
        valueFormatter: ago,
        tooltipValueGetter: (p) => exact(p.value),
        hideBelow: 700,
      },
      {
        field: "reporterId",
        headerName: "By",
        minWidth: 100,
        cellRenderer: (p: Cell<ReportRow>) => (
          <code>{String(p.value).slice(0, 8)}</code>
        ),
        hideBelow: 1100,
      },
      {
        ...actions,
        colId: "actions",
        minWidth: 215,
        phoneWidth: 120,
        cellRenderer: (p: Cell<ReportRow>) => (
          <div className="grid-actions">
            <button type="button" onClick={() => onDismiss(p.data!)}>
              Dismiss
            </button>
            {p.data?.entry && (
              <button
                type="button"
                className="danger"
                onClick={() => onUnpublish(p.data!)}
              >
                Unpublish
              </button>
            )}
          </div>
        ),
      },
    ],
    [onDismiss, onUnpublish],
  );
  return (
    <DataGrid
      rows={rows}
      columns={columns}
      rowId={(r) => r.id}
      label="Open reports"
      testId="reports-grid"
      empty="No open reports."
    />
  );
}

export function PublishedGrid({
  rows,
  onWarn,
  onBan,
  onUnpublish,
}: {
  rows: PublishedTool[];
  onWarn: (t: PublishedTool) => void;
  onBan: (t: PublishedTool) => void;
  onUnpublish: (t: PublishedTool) => void;
}) {
  const columns = useMemo<GridColumn<PublishedTool>[]>(
    () => [
      {
        field: "title",
        headerName: "Tool",
        minWidth: 160,
        flex: 1.5,
        ...wrap,
        cellRenderer: (p: Cell<PublishedTool>) => (
          <Link to={`/community/${p.data!.id}`}>{p.value}</Link>
        ),
      },
      {
        field: "ownerName",
        headerName: "Publisher",
        minWidth: 120,
        flex: 1,
        hideBelow: 520,
      },
      {
        field: "version",
        headerName: "Version",
        minWidth: 90,
        ...number,
        valueFormatter: (p) => `v${p.value}`,
        hideBelow: 760,
      },
      {
        field: "updatedAt",
        headerName: "Updated",
        minWidth: 110,
        initialSort: "desc",
        valueFormatter: ago,
        tooltipValueGetter: (p) => exact(p.value),
        hideBelow: 640,
      },
      {
        ...actions,
        colId: "actions",
        minWidth: 300,
        phoneWidth: 170,
        cellRenderer: (p: Cell<PublishedTool>) => (
          <div className="grid-actions">
            {/* A former member's account is gone: there is nobody to warn or ban. */}
            {!isFormerMember(p.data!) && (
              <>
                <button
                  type="button"
                  className="danger"
                  onClick={() => onWarn(p.data!)}
                >
                  Warn…
                </button>
                <button
                  type="button"
                  className="danger"
                  onClick={() => onBan(p.data!)}
                >
                  Ban…
                </button>
              </>
            )}
            <button
              type="button"
              className="danger"
              onClick={() => onUnpublish(p.data!)}
            >
              Unpublish
            </button>
          </div>
        ),
      },
    ],
    [onWarn, onBan, onUnpublish],
  );
  return (
    <DataGrid
      rows={rows}
      columns={columns}
      rowId={(r) => r.id}
      label="Published tools"
      testId="published-grid"
      search="Search tools and publishers"
      pageSize={25}
      empty="Nothing published yet."
    />
  );
}

export function RecordsGrid({
  rows,
  onLift,
}: {
  rows: ModerationRecord[];
  onLift: (r: ModerationRecord) => void;
}) {
  const columns = useMemo<GridColumn<ModerationRecord>[]>(
    () => [
      { field: "name", headerName: "Publisher", minWidth: 130, flex: 1 },
      {
        field: "status",
        headerName: "Status",
        minWidth: 100,
        valueFormatter: (p) => (p.value === "banned" ? "Banned" : "Warned"),
      },
      {
        field: "at",
        headerName: "When",
        minWidth: 110,
        initialSort: "desc",
        valueFormatter: ago,
        tooltipValueGetter: (p) => exact(p.value),
        hideBelow: 640,
      },
      { field: "by", headerName: "By", minWidth: 140, flex: 1, hideBelow: 800 },
      {
        field: "note",
        headerName: "Note",
        minWidth: 180,
        flex: 2,
        ...wrap,
        hideBelow: 520,
      },
      {
        ...actions,
        colId: "actions",
        minWidth: 90,
        cellRenderer: (p: Cell<ModerationRecord>) => (
          <div className="grid-actions">
            <button type="button" onClick={() => onLift(p.data!)}>
              Lift
            </button>
          </div>
        ),
      },
    ],
    [onLift],
  );
  return (
    <DataGrid
      rows={rows}
      columns={columns}
      rowId={(r) => r.uid}
      label="Warned and banned publishers"
      testId="moderation-records"
      empty="None."
    />
  );
}

// ---------- services ----------

export function ServicesGrid({
  services,
  status,
}: {
  services: Service[];
  status: (s: Service) => ReactNode;
}) {
  const columns = useMemo<GridColumn<Service>[]>(
    () => [
      {
        field: "name",
        headerName: "Service",
        minWidth: 140,
        flex: 1,
        ...wrap,
        cellRenderer: (p: Cell<Service>) => <strong>{p.value}</strong>,
      },
      { field: "group", headerName: "Group", minWidth: 120, hideBelow: 700 },
      {
        colId: "usedFor",
        headerName: "Used for",
        minWidth: 220,
        flex: 2.5,
        ...wrap,
        valueGetter: (p) =>
          `${p.data?.usedFor ?? ""} ${p.data?.details?.join(" ") ?? ""}`,
        cellRenderer: (p: Cell<Service>) => (
          <div className="grid-stack">
            <span>{p.data!.usedFor}</span>
            {p.data!.details && (
              <span className="muted small">{p.data!.details.join(" · ")}</span>
            )}
          </div>
        ),
      },
      {
        colId: "links",
        headerName: "Open",
        minWidth: 150,
        flex: 1.2,
        sortable: false,
        ...wrap,
        getQuickFilterText: (p) =>
          p.data?.links.map((link) => link.label).join(" ") ?? "",
        cellRenderer: (p: Cell<Service>) => (
          <div className="grid-actions small">
            {p.data!.links.map((link) => (
              <a
                key={link.label}
                href={link.url}
                target="_blank"
                rel="noreferrer"
              >
                {link.label}
              </a>
            ))}
          </div>
        ),
      },
      {
        colId: "status",
        headerName: "Status",
        minWidth: 130,
        sortable: false,
        ...wrap,
        cellRenderer: (p: Cell<Service>) => (
          <span className="small">{status(p.data!)}</span>
        ),
        hideBelow: 520,
      },
    ],
    [status],
  );
  return (
    <DataGrid
      rows={services}
      columns={columns}
      rowId={(r) => r.name}
      label="Services"
      testId="services-grid"
      search="Filter: firebase, analytics, payments…"
    />
  );
}

// ---------- feedback rewards ----------

/** Who sent it, once their account is gone: the words are kept without the ID (the privacy policy). */
export const DELETED_ACCOUNT = "Deleted account";

const TOPIC: Record<AdminRewardFeedback["topic"], string> = {
  promotion: "Banner",
  "paid-limit": "AI limit report",
};

export function RewardsGrid({
  items,
  names,
  open,
  onToggle,
}: {
  items: AdminRewardFeedback[];
  names: Record<string, string>;
  open: string | null;
  onToggle: (id: string) => void;
}) {
  const columns = useMemo<GridColumn<AdminRewardFeedback>[]>(
    () => [
      {
        field: "createdAt",
        headerName: "When",
        minWidth: 100,
        initialSort: "desc",
        valueFormatter: ago,
        tooltipValueGetter: (p) => exact(p.value),
      },
      {
        colId: "who",
        headerName: "Who",
        minWidth: 120,
        flex: 1,
        valueGetter: (p) =>
          p.data!.uid
            ? names[p.data!.uid] || p.data!.uid.slice(0, 8)
            : DELETED_ACCOUNT,
        cellRenderer: (p: Cell<AdminRewardFeedback>) =>
          names[p.data!.uid] || !p.data!.uid ? p.value : <code>{p.value}</code>,
        hideBelow: 480,
      },
      {
        field: "topic",
        headerName: "From",
        minWidth: 110,
        valueFormatter: (p) => TOPIC[p.value as AdminRewardFeedback["topic"]],
        hideBelow: 720,
      },
      {
        field: "message",
        headerName: "Feedback",
        minWidth: 200,
        flex: 3,
        ...wrap,
        valueFormatter: (p) => clip(String(p.value ?? "")),
      },
      {
        field: "status",
        headerName: "Status",
        minWidth: 110,
        valueGetter: (p) =>
          p.data!.status === "awarded"
            ? `${p.data!.awardedCredits ?? ""} credits`
            : p.data!.status === "declined"
              ? "Not used"
              : "New",
        cellClass: (p) => (p.data?.status === "awarded" ? "good" : undefined),
        hideBelow: 400,
      },
      {
        ...actions,
        colId: "read",
        minWidth: 90,
        cellRenderer: (p: Cell<AdminRewardFeedback>) => (
          <div className="grid-actions">
            <button
              type="button"
              className="link"
              aria-expanded={open === p.data!.id}
              data-testid="reward-open"
              onClick={() => onToggle(p.data!.id)}
            >
              {open === p.data!.id ? "Hide" : "Read"}
            </button>
          </div>
        ),
      },
    ],
    [names, open, onToggle],
  );
  return (
    <DataGrid
      rows={items}
      columns={columns}
      rowId={(r) => r.id}
      label="Feedback"
      testId="reward-table"
      search="Search feedback"
      rowClass={(r) => (r.id === open ? "grid-row-open" : undefined)}
      pageSize={25}
    />
  );
}
