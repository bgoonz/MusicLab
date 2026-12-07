import { useEffect, useMemo, useState } from "react";
import { useServices } from "../app/services";
import { classes } from "../app/classes";
import { timeAgo } from "../library/files";
import { FREE_API } from "../services/generation";
import { workerFetch } from "../services/worker-request";
import { Badge, Card } from "../ui";
import { DataGrid, type GridColumn } from "../ui/DataGrid";
import { usd } from "./home";
import styles from "./AdminPage.module.css";

const c = classes(styles);

/** What GET /free/admin/money answers (apps/worker/src/admin-reports.ts). */
export interface AdminMoney {
  creditsPerUsd: number;
  purchases: { id: string; uid: string; pack: string; priceCents: number; currency: string; paymentIntent: string | null; createdAt: number; paidAt: number | null }[];
  refunds: { id: string; uid: string; amountMicro: number; reason: string; status: string; createdAt: number; doneAt: number | null }[];
  shortfalls: { id: string; uid: string; paymentIntent: string; amountMicro: number; reason: string; createdAt: number; resolvedAt: number | null }[];
  grants: { id: string; uid: string; amountMicro: number; note: string | null; createdAt: number }[];
}

const STRIPE = "https://dashboard.stripe.com/payments/";
const ago = (p: { value?: unknown }) => (typeof p.value === "number" && p.value ? timeAgo(p.value) : "–");
const micro = (p: { value?: unknown }) => (typeof p.value === "number" ? usd(p.value) : "");
const id = (p: { value?: unknown }) => <code>{String(p.value ?? "").slice(0, 8)}</code>;
const stripeLink = (p: { value?: unknown }) => (typeof p.value === "string" && p.value.startsWith("pi_")
  ? <a href={`${STRIPE}${p.value}`} target="_blank" rel="noreferrer">Stripe</a>
  : <span className="muted">–</span>);

/** Money, read only: purchases, refund requests, credit shortfalls and grants, from D1 through the Worker. */
export function AdminMoneySection() {
  const { auth } = useServices();
  const [money, setMoney] = useState<AdminMoney | null | "staff" | "none">(null);
  useEffect(() => {
    if (!FREE_API) { setMoney("none"); return; }
    let live = true;
    void auth.idToken().then(async (token) => {
      const response = await workerFetch("/free/admin/money", { idToken: token, appCheck: false });
      if (!live) return;
      if (response.status === 403) return setMoney("staff");
      const json = response.ok ? ((await response.json()) as AdminMoney & { enabled: boolean }) : null;
      setMoney(json?.enabled ? json : "none");
    }).catch(() => live && setMoney("none"));
    return () => { live = false; };
  }, [auth]);
  if (money === "staff") return <Card as="section" pad="lg" className={c("admin-card")}><p className={c("muted small")}>Only staff accounts (STAFF_UIDS on the Worker) can see payments.</p></Card>;
  if (money === "none") return <Card as="section" pad="lg" className={c("admin-card")}><p className={c("muted small")}>Payments aren't available (no Worker configured here).</p></Card>;
  return <MoneyView money={money} />;
}

export function MoneyView({ money }: { money: AdminMoney | null }) {
  const refundColumns = useMemo<GridColumn<AdminMoney["refunds"][number]>[]>(() => [
    { field: "status", headerName: "Status", minWidth: 90, cellRenderer: (p: { value?: unknown }) => <Badge tone={p.value === "open" ? "bad" : "good"}>{p.value === "open" ? "Open" : "Done"}</Badge> },
    { field: "amountMicro", headerName: "Credit", minWidth: 90, type: "rightAligned", valueFormatter: micro },
    { field: "createdAt", headerName: "Asked", minWidth: 100, valueFormatter: ago },
    { field: "uid", headerName: "Account", minWidth: 100, cellRenderer: id, hideBelow: 520 },
    { field: "reason", headerName: "Reason", minWidth: 160, flex: 2, wrapText: true, autoHeight: true, hideBelow: 640 },
  ], []);
  const purchaseColumns = useMemo<GridColumn<AdminMoney["purchases"][number]>[]>(() => [
    { field: "createdAt", headerName: "When", minWidth: 100, initialSort: "desc", valueFormatter: ago },
    { field: "priceCents", headerName: "Price", minWidth: 80, type: "rightAligned", valueFormatter: (p) => `$${((p.value as number) / 100).toFixed(2)}` },
    { field: "paidAt", headerName: "Paid", minWidth: 80, valueFormatter: (p) => (p.value ? "Paid" : "Not paid") },
    { field: "paymentIntent", headerName: "", minWidth: 80, sortable: false, cellRenderer: stripeLink },
    { field: "pack", headerName: "Pack", minWidth: 90, hideBelow: 560 },
    { field: "uid", headerName: "Account", minWidth: 100, cellRenderer: id, hideBelow: 720 },
  ], []);
  const shortfallColumns = useMemo<GridColumn<AdminMoney["shortfalls"][number]>[]>(() => [
    { field: "resolvedAt", headerName: "Status", minWidth: 100, cellRenderer: (p: { value?: unknown }) => <Badge tone={p.value ? "good" : "bad"}>{p.value ? "Resolved" : "Open"}</Badge> },
    { field: "amountMicro", headerName: "Credit", minWidth: 90, type: "rightAligned", valueFormatter: micro },
    { field: "paymentIntent", headerName: "", minWidth: 80, sortable: false, cellRenderer: stripeLink },
    { field: "createdAt", headerName: "When", minWidth: 100, valueFormatter: ago, hideBelow: 520 },
    { field: "reason", headerName: "Reason", minWidth: 160, flex: 2, wrapText: true, autoHeight: true, hideBelow: 640 },
  ], []);
  const grantColumns = useMemo<GridColumn<AdminMoney["grants"][number]>[]>(() => [
    { field: "createdAt", headerName: "When", minWidth: 100, initialSort: "desc", valueFormatter: ago },
    { field: "amountMicro", headerName: "Credit", minWidth: 90, type: "rightAligned", valueFormatter: micro },
    { field: "note", headerName: "Note", minWidth: 140, flex: 2, wrapText: true, autoHeight: true },
    { field: "uid", headerName: "Account", minWidth: 100, cellRenderer: id, hideBelow: 560 },
  ], []);

  const openRefunds = money?.refunds.filter((r) => r.status === "open").length ?? 0;
  return (
    <Card as="section" pad="lg" id="payments" className={c("admin-card")} aria-labelledby="payments-title" data-testid="admin-money">
      <h2 id="payments-title">Payments and credit</h2>
      <p className={c("muted small")}>
        Read only, newest 50 of each. Refunds are made in Stripe; mark one done with the <code>wrangler d1</code> command in
        docs/features/credits.md. Credit amounts are in dollars of AI spend.
      </p>
      <h3>Refund requests {openRefunds > 0 && <Badge tone="bad">{openRefunds} open</Badge>}</h3>
      <DataGrid rows={money?.refunds ?? null} columns={refundColumns} rowId={(r) => r.id} label="Refund requests" testId="money-refunds" empty="No refund requests." />
      <h3>Purchases</h3>
      <DataGrid rows={money?.purchases ?? null} columns={purchaseColumns} rowId={(r) => r.id} label="Purchases" testId="money-purchases" empty="No purchases yet." pageSize={10} />
      <h3>Credit shortfalls</h3>
      <DataGrid rows={money?.shortfalls ?? null} columns={shortfallColumns} rowId={(r) => r.id} label="Credit shortfalls" testId="money-shortfalls" empty="None. (A shortfall is a refund or dispute for credit that was already spent.)" />
      <h3>Credit given</h3>
      <DataGrid rows={money?.grants ?? null} columns={grantColumns} rowId={(r) => r.id} label="Credit given" testId="money-grants" empty="No credit given yet." pageSize={10} />
    </Card>
  );
}
