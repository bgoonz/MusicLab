import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { useConfirm } from "../../app/interaction/dialogs/ConfirmDialog";
import { RetryNotice } from "../../app/interaction/undo-and-retry/RetryNotice";
import { useServices } from "../../app/services";
import { classes } from "../../app/interaction/classes";
import { timeAgo } from "../../library/export/files";
import { FREE_API } from "../../services/ai/builds/generation";
import { workerFetch } from "../../services/worker-request";
import { Badge, ButtonLink, Card } from "../../ui";
import { DataGrid, type GridColumn } from "../../ui/DataGrid";
import { logAdminAction } from "../audit-log";
import { useFreshSignIn } from "../fresh-sign-in";
import { cardUsd, usd } from "../home";
import styles from "../AdminPage.module.css";

const c = classes(styles);

/** What GET /free/admin/money answers (apps/worker/src/admin/admin-reports.ts). */
export interface AdminMoney {
  creditsPerUsd: number;
  /** Card disputes from Stripe's webhook, newest first; closedAt is null while open. */
  disputes?: {
    paymentIntent: string;
    openedAt: number;
    closedAt: number | null;
    uid: string | null;
    priceCents: number | null;
  }[];
  purchases: {
    id: string;
    uid: string;
    pack: string;
    priceCents: number;
    currency: string;
    paymentIntent: string | null;
    createdAt: number;
    paidAt: number | null;
  }[];
  refunds: {
    id: string;
    uid: string;
    amountMicro: number;
    reason: string;
    status: string;
    createdAt: number;
    doneAt: number | null;
    paymentIntents?: string[];
  }[];
  shortfalls: {
    id: string;
    uid: string;
    paymentIntent: string;
    amountMicro: number;
    reason: string;
    createdAt: number;
    resolvedAt: number | null;
  }[];
  grants: {
    id: string;
    uid: string;
    amountMicro: number;
    note: string | null;
    createdAt: number;
  }[];
}

const STRIPE = "https://dashboard.stripe.com/payments/";
const ago = (p: { value?: unknown }) =>
  typeof p.value === "number" && p.value ? timeAgo(p.value) : "–";
const micro = (p: { value?: unknown }) =>
  typeof p.value === "number" ? usd(p.value) : "";
export const id = (p: { value?: unknown }) =>
  p.value ? (
    <Link to={`/admin/people/${String(p.value)}`}>
      <code>{String(p.value).slice(0, 8)}</code>
    </Link>
  ) : (
    <span className="muted">–</span>
  );
const stripeLink = (p: { value?: unknown }) =>
  typeof p.value === "string" && p.value.startsWith("pi_") ? (
    <a href={`${STRIPE}${p.value}`} target="_blank" rel="noreferrer">
      Stripe
    </a>
  ) : (
    <span className="muted">–</span>
  );

type Refund = AdminMoney["refunds"][number];
/** `amount`: what goes back to the card, in words. */
type MarkDone = (refund: Refund, amount: string) => void;

/**
 * Money: purchases, refund requests, disputes, credit shortfalls and grants, from D1 through the
 * Worker. The one action is "Mark refunded" after refunding in Stripe (Bryan, 7 December).
 */
export function AdminMoneySection() {
  const { auth, db, user } = useServices();
  const { confirm, dialog } = useConfirm();
  const freshSignIn = useFreshSignIn();
  const [money, setMoney] = useState<
    AdminMoney | null | "staff" | "none" | "failed"
  >(null);
  const [message, setMessage] = useState("");
  const [reload, setReload] = useState(0);
  useEffect(() => {
    if (!FREE_API) {
      setMoney("none");
      return;
    }
    const leaving = new AbortController();
    const { signal } = leaving;
    void auth
      .idToken()
      .then(async (token) => {
        const response = await workerFetch("/free/admin/money", {
          idToken: token,
          appCheck: false,
          signal,
        });
        if (signal.aborted) return;
        if (response.status === 403) return setMoney("staff");
        if (!response.ok) return setMoney("failed");
        const json = (await response.json()) as AdminMoney & {
          enabled: boolean;
        };
        setMoney(json.enabled ? json : "none");
      })
      .catch(() => !signal.aborted && setMoney("failed"));
    return () => {
      leaving.abort();
    };
  }, [auth, reload]);

  const markDone = useCallback(
    (refund: Refund, amount: string) => {
      void confirm({
        title: `Mark ${amount} refunded?`,
        body: (
          <p>
            Only after you've refunded the card in Stripe. This closes the
            request; it doesn't move any money.
          </p>
        ),
        action: "Mark refunded",
      })
        .then(async (ok) => {
          if (!ok) return;
          await freshSignIn();
          const response = await workerFetch("/free/admin/refunds/done", {
            idToken: await auth.idToken(),
            appCheck: false,
            body: { id: refund.id },
          });
          if (response.status === 409) {
            // Stripe's own message has closed it meanwhile.
            setMessage(
              `The request for ${amount} is already closed: Stripe told us about the refund.`,
            );
            setReload((n) => n + 1);
            return;
          }
          if (!response.ok)
            return setMessage(
              (
                (await response.json().catch(() => null)) as {
                  error?: string;
                } | null
              )?.error ?? "Couldn't mark it refunded.",
            );
          setMessage(`Marked ${amount} refunded.`);
          if (db)
            void logAdminAction(db, user.email, {
              action: "Marked a refund done",
              target: refund.uid,
              detail: amount,
            });
          setReload((n) => n + 1);
        })
        .catch((e: unknown) => setMessage((e as Error).message));
    },
    [auth, confirm, db, freshSignIn, user.email],
  );

  if (money === "staff")
    return (
      <Card as="section" id="payments" pad="lg" className={c("admin-card")}>
        <p className={c("muted small")}>
          Only staff accounts (STAFF_UIDS on the Worker) can see payments.
        </p>
      </Card>
    );
  if (money === "none")
    return (
      <Card as="section" id="payments" pad="lg" className={c("admin-card")}>
        <p className={c("muted small")}>
          Payments aren't available (no Worker configured here).
        </p>
      </Card>
    );
  if (money === "failed")
    return (
      <Card as="section" id="payments" pad="lg" className={c("admin-card")}>
        <p className={c("muted small")}>Payments couldn't be read.</p>
        <RetryNotice
          message="Couldn't read the payments."
          onRetry={() => {
            setMoney(null);
            setReload((n) => n + 1);
          }}
        />
      </Card>
    );
  return (
    <>
      {dialog}
      <MoneyView money={money} onMarkDone={markDone} message={message} />
    </>
  );
}

/** An open request's two steps: refund the card in Stripe, then mark it done here. */
export function RefundActions({
  refund,
  amount,
  onMarkDone,
}: {
  refund: Refund;
  amount: string;
  onMarkDone?: MarkDone;
}) {
  if (refund.status !== "open") return <span className="muted">–</span>;
  // A check names its own payment ("check:pi_…:…"), and must be looked at before anything is sent back.
  const check = /^check:(pi_[^:]+):/.exec(refund.id)?.[1];
  const payments = check ? [check] : (refund.paymentIntents ?? []);
  return (
    <div className="grid-actions">
      {check && <span className="muted small">{refund.reason}</span>}
      {/* Newest first. The refund may be of any of them, or some of each. */}
      {(payments.length ? payments : [null]).map((pi, i) => (
        <ButtonLink
          key={pi}
          size="sm"
          href={pi ? `${STRIPE}${pi}` : "https://dashboard.stripe.com/payments"}
          target="_blank"
          rel="noreferrer"
        >
          {check
            ? "Check in Stripe"
            : pi
              ? `Refund in Stripe${payments.length > 1 ? ` (${i + 1} of ${payments.length})` : ""}`
              : "Find in Stripe"}
        </ButtonLink>
      ))}
      {onMarkDone && (
        <button
          type="button"
          className="primary button-sm"
          onClick={() => onMarkDone(refund, amount)}
        >
          Mark refunded
        </button>
      )}
    </div>
  );
}

export function MoneyView({
  money,
  onMarkDone,
  message,
}: {
  money: AdminMoney | null;
  onMarkDone?: MarkDone;
  message?: string;
}) {
  const creditsPerUsd = money?.creditsPerUsd ?? 100;
  const refundColumns = useMemo<GridColumn<Refund>[]>(
    () => [
      {
        field: "status",
        headerName: "Status",
        minWidth: 76,
        cellRenderer: (p: { value?: unknown }) => (
          <Badge tone={p.value === "open" ? "bad" : "good"}>
            {p.value === "open" ? "Open" : "Done"}
          </Badge>
        ),
      },
      {
        // What to type into Stripe. Not the credit, which is worth less in AI spend than it cost.
        colId: "card",
        field: "amountMicro",
        headerName: "To card",
        minWidth: 90,
        type: "rightAligned",
        valueFormatter: (p) =>
          typeof p.value === "number" ? cardUsd(p.value, creditsPerUsd) : "",
      },
      {
        colId: "actions",
        headerName: "",
        minWidth: 280,
        phoneWidth: 146,
        flex: 0,
        resizable: false,
        sortable: false,
        autoHeight: true,
        cellRenderer: (p: { data?: Refund }) =>
          p.data ? (
            <RefundActions
              refund={p.data}
              amount={cardUsd(p.data.amountMicro, creditsPerUsd)}
              {...(onMarkDone ? { onMarkDone } : {})}
            />
          ) : null,
      },
      {
        field: "createdAt",
        headerName: "Asked",
        minWidth: 100,
        valueFormatter: ago,
      },
      {
        field: "amountMicro",
        headerName: "Credit",
        minWidth: 90,
        type: "rightAligned",
        valueFormatter: micro,
        hideBelow: 800,
      },
      {
        field: "uid",
        headerName: "Account",
        minWidth: 100,
        cellRenderer: id,
        hideBelow: 520,
      },
      {
        field: "reason",
        headerName: "Reason",
        minWidth: 160,
        flex: 2,
        wrapText: true,
        autoHeight: true,
        hideBelow: 640,
      },
    ],
    [creditsPerUsd, onMarkDone],
  );
  const disputeColumns = useMemo<
    GridColumn<NonNullable<AdminMoney["disputes"]>[number]>[]
  >(
    () => [
      {
        field: "closedAt",
        headerName: "Status",
        minWidth: 90,
        cellRenderer: (p: { value?: unknown }) => (
          <Badge tone={p.value ? "good" : "bad"}>
            {p.value ? "Closed" : "Open"}
          </Badge>
        ),
      },
      {
        field: "priceCents",
        headerName: "Price",
        minWidth: 80,
        type: "rightAligned",
        valueFormatter: (p) =>
          typeof p.value === "number" ? `$${(p.value / 100).toFixed(2)}` : "–",
      },
      {
        field: "paymentIntent",
        headerName: "",
        minWidth: 80,
        sortable: false,
        cellRenderer: stripeLink,
      },
      {
        field: "openedAt",
        headerName: "Opened",
        minWidth: 100,
        valueFormatter: ago,
        hideBelow: 520,
      },
      {
        field: "uid",
        headerName: "Account",
        minWidth: 100,
        cellRenderer: id,
        hideBelow: 640,
      },
    ],
    [],
  );
  const purchaseColumns = useMemo<
    GridColumn<AdminMoney["purchases"][number]>[]
  >(
    () => [
      {
        field: "createdAt",
        headerName: "When",
        minWidth: 100,
        initialSort: "desc",
        valueFormatter: ago,
      },
      {
        field: "priceCents",
        headerName: "Price",
        minWidth: 80,
        type: "rightAligned",
        valueFormatter: (p) => `$${((p.value as number) / 100).toFixed(2)}`,
      },
      {
        field: "paidAt",
        headerName: "Paid",
        minWidth: 80,
        valueFormatter: (p) => (p.value ? "Paid" : "Not paid"),
      },
      {
        field: "paymentIntent",
        headerName: "",
        minWidth: 80,
        sortable: false,
        cellRenderer: stripeLink,
      },
      { field: "pack", headerName: "Pack", minWidth: 90, hideBelow: 560 },
      {
        field: "uid",
        headerName: "Account",
        minWidth: 100,
        cellRenderer: id,
        hideBelow: 720,
      },
    ],
    [],
  );
  const shortfallColumns = useMemo<
    GridColumn<AdminMoney["shortfalls"][number]>[]
  >(
    () => [
      {
        field: "resolvedAt",
        headerName: "Status",
        minWidth: 100,
        cellRenderer: (p: { value?: unknown }) => (
          <Badge tone={p.value ? "good" : "bad"}>
            {p.value ? "Resolved" : "Open"}
          </Badge>
        ),
      },
      {
        field: "amountMicro",
        headerName: "Credit",
        minWidth: 90,
        type: "rightAligned",
        valueFormatter: micro,
      },
      {
        field: "paymentIntent",
        headerName: "",
        minWidth: 80,
        sortable: false,
        cellRenderer: stripeLink,
      },
      {
        field: "createdAt",
        headerName: "When",
        minWidth: 100,
        valueFormatter: ago,
        hideBelow: 520,
      },
      {
        field: "reason",
        headerName: "Reason",
        minWidth: 160,
        flex: 2,
        wrapText: true,
        autoHeight: true,
        hideBelow: 640,
      },
    ],
    [],
  );
  const grantColumns = useMemo<GridColumn<AdminMoney["grants"][number]>[]>(
    () => [
      {
        field: "createdAt",
        headerName: "When",
        minWidth: 100,
        initialSort: "desc",
        valueFormatter: ago,
      },
      {
        field: "amountMicro",
        headerName: "Credit",
        minWidth: 90,
        type: "rightAligned",
        valueFormatter: micro,
      },
      {
        field: "note",
        headerName: "Note",
        minWidth: 140,
        flex: 2,
        wrapText: true,
        autoHeight: true,
      },
      {
        field: "uid",
        headerName: "Account",
        minWidth: 100,
        cellRenderer: id,
        hideBelow: 560,
      },
    ],
    [],
  );

  const openRefunds =
    money?.refunds.filter((r) => r.status === "open").length ?? 0;
  const openDisputes = money?.disputes?.filter((d) => !d.closedAt).length ?? 0;
  return (
    <Card
      as="section"
      pad="lg"
      id="payments"
      className={c("admin-card")}
      aria-labelledby="payments-title"
      data-testid="admin-money"
    >
      <h2 id="payments-title">Payments and credit</h2>
      <p className={c("muted small")}>
        Newest 50 of each. To refund: open the payment in Stripe, refund the "To
        card" amount there, then press Mark refunded. "Check in Stripe" means
        the refund may be there already: read its reason first. Stripe tells the
        Worker, which takes the credit back. Credit amounts are in dollars of AI
        spend, which is less than the credit cost.
      </p>
      {message && (
        <p className={c("small")} role="status">
          {message}
        </p>
      )}
      <h3 id="refunds">
        Refund requests{" "}
        {openRefunds > 0 && <Badge tone="bad">{openRefunds} open</Badge>}
      </h3>
      <DataGrid
        rows={money?.refunds ?? null}
        columns={refundColumns}
        rowId={(r) => r.id}
        label="Refund requests"
        testId="money-refunds"
        empty="No refund requests."
      />
      <h3 id="disputes">
        Card disputes{" "}
        {openDisputes > 0 && <Badge tone="bad">{openDisputes} open</Badge>}
      </h3>
      <p className={c("muted small")}>
        A buyer asked their bank to reverse a payment. Answer in Stripe before
        the deadline it shows.
      </p>
      <DataGrid
        rows={money?.disputes ?? null}
        columns={disputeColumns}
        rowId={(r) => r.paymentIntent}
        label="Card disputes"
        testId="money-disputes"
        empty="No disputes."
      />
      <h3 id="purchases">Purchases</h3>
      <DataGrid
        rows={money?.purchases ?? null}
        columns={purchaseColumns}
        rowId={(r) => r.id}
        label="Purchases"
        testId="money-purchases"
        empty="No purchases yet."
        pageSize={10}
      />
      <h3 id="shortfalls">Credit shortfalls</h3>
      <DataGrid
        rows={money?.shortfalls ?? null}
        columns={shortfallColumns}
        rowId={(r) => r.id}
        label="Credit shortfalls"
        testId="money-shortfalls"
        empty="None. (A shortfall is a refund or dispute for credit that was already spent.)"
      />
      <h3 id="grants">Credit given</h3>
      <DataGrid
        rows={money?.grants ?? null}
        columns={grantColumns}
        rowId={(r) => r.id}
        label="Credit given"
        testId="money-grants"
        empty="No credit given yet."
        pageSize={10}
      />
    </Card>
  );
}
