import {
  collection,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  where,
  type Firestore,
} from "firebase/firestore";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";
import { classes } from "../../app/interaction/classes";
import { RetryNotice } from "../../app/interaction/undo-and-retry/RetryNotice";
import { useServices } from "../../app/services";
import { timeAgo } from "../../library/export/files";
import { FREE_API } from "../../services/ai/builds/generation";
import type { ModerationRecord } from "../../services/community/moderation";
import type { Profile } from "../../services/account/profiles";
import { workerFetch } from "../../services/worker-request";
import { Badge, Button, ButtonLink, Card } from "../../ui";
import { DataGrid, type GridColumn } from "../../ui/DataGrid";
import { usd } from "../home";
import styles from "../AdminPage.module.css";

/**
 * Account search and the account page (Bryan, 7 December: "build it on a branch"). Profiles hold only
 * a name and dates, so search is by name prefix or uid. The page joins Firestore (counts, recent
 * tool titles, moderation) with the Worker's D1 records (credit, free builds, payments, feedback).
 * It never shows prompts, lesson text or tool code. No "Grant credits" (Bryan said no).
 */

const c = classes(styles);
const UID = /^[A-Za-z0-9_-]{20,128}$/;
const STRIPE = "https://dashboard.stripe.com/payments/";

/** What GET /free/admin/account answers (apps/worker/src/admin/admin-reports.ts AdminAccount). */
export interface AdminAccountRecord {
  uid: string;
  balanceMicro: number;
  reservedMicro: number;
  free: { builds: number; repairs: number; createdAt: number } | null;
  entries: {
    kind: string;
    amountMicro: number;
    balanceAfterMicro: number;
    note: string | null;
    createdAt: number;
  }[];
  runs: {
    kind: string;
    title: string | null;
    ok: number | null;
    costMicro: number | null;
    startedAt: number;
  }[];
  purchases: {
    pack: string;
    priceCents: number;
    paymentIntent: string | null;
    createdAt: number;
    paidAt: number | null;
  }[];
  feedback: {
    topic: string;
    status: string;
    awardedMicro: number | null;
    createdAt: number;
  }[];
  refunds: { amountMicro: number; status: string; createdAt: number }[];
}

export interface AccountFirestore {
  profile: Profile | null;
  counts: Record<string, number>;
  tools: string[];
  moderation: ModerationRecord | null;
  /** What couldn't be read, so it isn't shown as "none". */
  unread?: string[];
}

/** Names start with a capital as often as not, so try what was typed and its capitalised form. */
export function namePrefixes(text: string): string[] {
  const typed = text.trim();
  if (!typed) return [];
  const capital = typed[0]!.toUpperCase() + typed.slice(1);
  return [...new Set([typed, capital])];
}

/**
 * The account to open straight away: the one with the id that was typed, or an id no profile answers to
 * (a deleted account still has its credit, purchases and refunds). Null shows what was found instead.
 */
export function accountToOpen(
  text: string,
  found: Pick<Profile, "uid">[],
): string | null {
  const typed = text.trim();
  if (!UID.test(typed)) return null;
  return !found.length || found.some((p) => p.uid === typed) ? typed : null;
}

async function searchProfiles(db: Firestore, text: string): Promise<Profile[]> {
  const users = collection(db, "users");
  const typed = text.trim();
  const found = new Map<string, Profile>();
  if (UID.test(typed)) {
    const snapshot = await getDoc(doc(users, typed));
    if (snapshot.exists()) found.set(typed, snapshot.data() as Profile);
  }
  for (const prefix of namePrefixes(typed)) {
    const snapshot = await getDocs(
      query(
        users,
        where("name", ">=", prefix),
        where("name", "<=", `${prefix}`),
        orderBy("name"),
        limit(10),
      ),
    );
    for (const d of snapshot.docs) found.set(d.id, d.data() as Profile);
  }
  return [...found.values()];
}

/** "Find an account": a box, then up to 20 matches linking to their pages. */
export function AccountSearch({ db }: { db: Firestore }) {
  const navigate = useNavigate();
  const [text, setText] = useState("");
  const [results, setResults] = useState<Profile[] | null>(null);
  const [error, setError] = useState("");
  async function search() {
    setError("");
    try {
      const found = await searchProfiles(db, text);
      const open = accountToOpen(text, found);
      if (open) return navigate(`/admin/people/${open}`);
      setResults(found);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <Card
      as="section"
      pad="lg"
      id="find"
      className={c("admin-card")}
      aria-labelledby="find-title"
    >
      <h2 id="find-title">Find an account</h2>
      <p className={c("muted small")}>
        By the start of the name people chose, or paste an account id (from a
        refund, report or email). Accounts have no email here.
      </p>
      <form
        className={c("row")}
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          void search();
        }}
      >
        <input
          type="search"
          aria-label="Name or account id"
          placeholder="Name or account id"
          value={text}
          data-testid="account-search"
          onChange={(event) => setText(event.target.value)}
        />
        <button type="submit" disabled={!text.trim()}>
          Find
        </button>
      </form>
      {error && <p className={c("error small")}>{error}</p>}
      {results &&
        (results.length === 0 ? (
          <p className={c("muted small")} role="status">
            No account starts with that name.
          </p>
        ) : (
          <AccountResults results={results} />
        ))}
    </Card>
  );
}

export function AccountResults({ results }: { results: Profile[] }) {
  return (
    <ul className={c("admin-list")} data-testid="account-results">
      {results.map((p) => (
        <li key={p.uid}>
          <div className={c("issue-copy")}>
            <Link to={`/admin/people/${p.uid}`}>
              <strong>{p.name || "(no name)"}</strong>
            </Link>
            <p className={c("small")}>
              Active {timeAgo(p.lastActiveAt)} · joined{" "}
              {new Date(p.createdAt).toLocaleDateString()}
            </p>
          </div>
          <code className={c("muted small")}>{p.uid.slice(0, 8)}</code>
        </li>
      ))}
    </ul>
  );
}

type WorkerRead = AdminAccountRecord | null | "staff" | "none" | "failed";

/** /admin/people/:uid: loads both halves, then shows AccountView. */
export function AccountPage({ db, uid }: { db: Firestore; uid: string }) {
  const { auth } = useServices();
  const [store, setStore] = useState<AccountFirestore | null>(null);
  const [worker, setWorker] = useState<WorkerRead>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    const sub = (name: string) => collection(db, "users", uid, name);
    void Promise.all([
      getDoc(doc(db, "users", uid)).then((s) =>
        s.exists() ? (s.data() as Profile) : null,
      ),
      Promise.all(
        ["tools", "lessons", "routines", "sessions"].map((name) =>
          getCountFromServer(sub(name))
            .then((s) => [name, s.data().count] as const)
            .catch(() => [name, -1] as const),
        ),
      ),
      getDocs(query(sub("tools"), orderBy("updatedAt", "desc"), limit(10)))
        .then((s) =>
          s.docs.map((d) =>
            String((d.data() as { title?: string }).title ?? d.id),
          ),
        )
        .catch(() => []),
      getDoc(doc(db, "moderation", uid))
        .then((s) => (s.exists() ? (s.data() as ModerationRecord) : null))
        .catch(() => "failed" as const),
    ])
      .then(([profile, counts, tools, moderation]) => {
        if (live)
          setStore({
            profile,
            counts: Object.fromEntries(counts),
            tools,
            moderation: moderation === "failed" ? null : moderation,
            unread: moderation === "failed" ? ["warnings and bans"] : [],
          });
      })
      .catch(
        () =>
          live &&
          setStore({
            profile: null,
            counts: {},
            tools: [],
            moderation: null,
            unread: ["profile", "warnings and bans"],
          }),
      );
    return () => {
      live = false;
    };
  }, [db, uid, attempt]);

  useEffect(() => {
    if (!FREE_API) {
      setWorker("none");
      return;
    }
    setWorker(null);
    const leaving = new AbortController();
    const { signal } = leaving;
    void auth
      .idToken()
      .then(async (token) => {
        const response = await workerFetch(
          `/free/admin/account?uid=${encodeURIComponent(uid)}`,
          { idToken: token, appCheck: false, signal },
        );
        if (signal.aborted) return;
        if (response.status === 403) return setWorker("staff");
        if (!response.ok) return setWorker("failed");
        const json = (await response.json()) as AdminAccountRecord & {
          enabled: boolean;
        };
        setWorker(json.enabled ? json : "none");
      })
      .catch(() => !signal.aborted && setWorker("failed"));
    return () => {
      leaving.abort();
    };
  }, [auth, uid, attempt]);

  return (
    <AccountView
      uid={uid}
      store={store}
      worker={worker}
      onRetry={() => setAttempt((n) => n + 1)}
    />
  );
}

const ago = (p: { value?: unknown }) =>
  typeof p.value === "number" && p.value ? timeAgo(p.value) : "–";
const micro = (p: { value?: unknown }) =>
  typeof p.value === "number" ? usd(p.value) : "–";
const RUN_KIND: Record<string, string> = {
  build: "Build",
  repair: "Fix",
  assist: "Notes or planner",
};
const ENTRY_KIND: Record<string, string> = {
  grant: "Given",
  purchase: "Bought",
  usage: "Used",
  adjustment: "Adjusted",
  refund: "Refunded",
};

export function AccountView({
  uid,
  store,
  worker,
  onRetry,
}: {
  uid: string;
  store: AccountFirestore | null;
  worker: WorkerRead;
  onRetry?: () => void;
}) {
  const name =
    store?.profile?.name ||
    (!store
      ? "…"
      : store.unread?.includes("profile")
        ? "(profile not read)"
        : "(no profile)");
  const w = typeof worker === "object" ? worker : null;
  const entryColumns = useMemo<
    GridColumn<AdminAccountRecord["entries"][number]>[]
  >(
    () => [
      {
        field: "createdAt",
        headerName: "When",
        minWidth: 100,
        valueFormatter: ago,
      },
      {
        field: "kind",
        headerName: "What",
        minWidth: 90,
        valueFormatter: (p) => ENTRY_KIND[String(p.value)] ?? String(p.value),
      },
      {
        field: "amountMicro",
        headerName: "Credit",
        minWidth: 90,
        type: "rightAligned",
        valueFormatter: micro,
      },
      {
        field: "balanceAfterMicro",
        headerName: "Balance",
        minWidth: 90,
        type: "rightAligned",
        valueFormatter: micro,
        hideBelow: 520,
      },
      {
        field: "note",
        headerName: "Note",
        minWidth: 140,
        flex: 2,
        wrapText: true,
        autoHeight: true,
        hideBelow: 640,
      },
    ],
    [],
  );
  const runColumns = useMemo<GridColumn<AdminAccountRecord["runs"][number]>[]>(
    () => [
      {
        field: "startedAt",
        headerName: "When",
        minWidth: 100,
        valueFormatter: ago,
      },
      {
        field: "title",
        headerName: "Tool",
        minWidth: 140,
        flex: 2,
        wrapText: true,
        autoHeight: true,
        valueFormatter: (p) => String(p.value ?? "–"),
      },
      {
        field: "kind",
        headerName: "Kind",
        minWidth: 80,
        valueFormatter: (p) => RUN_KIND[String(p.value)] ?? String(p.value),
      },
      {
        field: "ok",
        headerName: "Result",
        minWidth: 90,
        cellRenderer: (p: { value?: unknown }) =>
          p.value === null || p.value === undefined ? (
            <span className="muted">Running</span>
          ) : (
            <Badge tone={p.value ? "good" : "bad"}>
              {p.value ? "Done" : "Failed"}
            </Badge>
          ),
      },
      {
        field: "costMicro",
        headerName: "Cost",
        minWidth: 80,
        type: "rightAligned",
        valueFormatter: micro,
        hideBelow: 520,
      },
    ],
    [],
  );
  const purchaseColumns = useMemo<
    GridColumn<AdminAccountRecord["purchases"][number]>[]
  >(
    () => [
      {
        field: "createdAt",
        headerName: "When",
        minWidth: 100,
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
        cellRenderer: (p: { value?: unknown }) =>
          typeof p.value === "string" ? (
            <a href={`${STRIPE}${p.value}`} target="_blank" rel="noreferrer">
              Stripe
            </a>
          ) : (
            <span className="muted">–</span>
          ),
      },
    ],
    [],
  );

  return (
    <Card
      as="section"
      pad="lg"
      id="account"
      className={c("admin-card")}
      aria-labelledby="account-title"
      data-testid="account-page"
    >
      <p className={c("small")}>
        <Link to="/admin/people">← People</Link>
      </p>
      <h2 id="account-title">{name}</h2>
      <p className={c("muted small")}>
        <code>{uid}</code>
        {store?.profile && (
          <>
            {" "}
            · joined {new Date(store.profile.createdAt).toLocaleDateString()} ·
            active {timeAgo(store.profile.lastActiveAt)}
            {store.profile.lastPracticedAt
              ? ` · practiced ${timeAgo(store.profile.lastPracticedAt)}`
              : ""}
          </>
        )}
      </p>
      {store?.unread?.length ? (
        <p
          className={c("error small")}
          role="alert"
          data-testid="account-unread"
        >
          Couldn't read this account's {store.unread.join(" or ")}.{" "}
          {onRetry && (
            <Button variant="link" onClick={onRetry}>
              Try again
            </Button>
          )}
        </p>
      ) : null}
      {store?.moderation && (
        <p data-testid="account-moderation">
          <Badge tone="bad">
            {store.moderation.status === "banned" ? "Banned" : "Warned"}
          </Badge>{" "}
          {store.moderation.note}{" "}
          <span className={c("muted small")}>
            ({timeAgo(store.moderation.at)}; change it under Moderation)
          </span>
        </p>
      )}

      <div className={c("stats")}>
        <Fact
          label="Credit"
          value={w ? usd(w.balanceMicro) : "–"}
          note={
            w && w.reservedMicro
              ? `${usd(w.reservedMicro)} held for a run`
              : undefined
          }
        />
        <Fact
          label="Free builds used"
          value={w ? String(w.free?.builds ?? 0) : "–"}
          note={
            w?.free
              ? `${w.free.repairs} ${w.free.repairs === 1 ? "fix" : "fixes"}`
              : undefined
          }
        />
        {["tools", "lessons", "routines", "sessions"].map((k) => (
          <Fact
            key={k}
            label={
              k === "sessions"
                ? "Sessions (routines and free play)"
                : k[0]!.toUpperCase() + k.slice(1)
            }
            value={
              store
                ? (store.counts[k] ?? -1) < 0
                  ? "!"
                  : String(store.counts[k])
                : "…"
            }
          />
        ))}
      </div>
      {store && store.tools.length > 0 && (
        <p className={c("muted small")}>
          Recent tools: {store.tools.join(", ")}
        </p>
      )}

      {worker === "staff" && (
        <p className={c("muted small")}>
          Credit and payments need a staff account (STAFF_UIDS on the Worker).
        </p>
      )}
      {worker === "failed" && (
        <>
          <p className={c("muted small")}>
            Credit and payments couldn't be read.
          </p>
          {onRetry && (
            <RetryNotice
              message="Couldn't read credit and payments."
              onRetry={onRetry}
            />
          )}
        </>
      )}
      {worker === "none" && (
        <p className={c("muted small")}>
          Credit and payments aren't available (no Worker configured here).
        </p>
      )}
      {(worker === null || w) && (
        <>
          <h3>Credit history, newest 50</h3>
          <DataGrid
            rows={w?.entries ?? null}
            columns={entryColumns}
            rowId={(r) => `${r.createdAt}-${r.kind}-${r.amountMicro}`}
            label="Credit history"
            testId="account-entries"
            empty="No credit yet."
            pageSize={10}
          />
          <h3>Free AI requests, newest 20</h3>
          <DataGrid
            rows={w?.runs ?? null}
            columns={runColumns}
            rowId={(r) => `${r.startedAt}-${r.kind}`}
            label="Free AI requests"
            testId="account-runs"
            empty="No free AI requests."
            pageSize={10}
          />
          <h3>Purchases, newest 20</h3>
          <DataGrid
            rows={w?.purchases ?? null}
            columns={purchaseColumns}
            rowId={(r) => `${r.createdAt}-${r.pack}`}
            label="Purchases"
            testId="account-purchases"
            empty="No purchases."
          />
          {w && (w.refunds.length > 0 || w.feedback.length > 0) && (
            <>
              <h3>Refunds and feedback</h3>
              <ul className={c("admin-list")}>
                {w.refunds.map((r) => (
                  <li key={`r${r.createdAt}`}>
                    <span>Refund request, {usd(r.amountMicro)} of credit</span>
                    <span>
                      <Badge tone={r.status === "open" ? "bad" : "good"}>
                        {r.status === "open" ? "Open" : "Done"}
                      </Badge>{" "}
                      <span className={c("muted small")}>
                        {timeAgo(r.createdAt)}
                      </span>
                    </span>
                  </li>
                ))}
                {w.feedback.map((f) => (
                  <li key={`f${f.createdAt}`}>
                    <span>Feedback: {f.topic}</span>
                    <span>
                      {f.awardedMicro ? (
                        <Badge tone="good">Awarded {usd(f.awardedMicro)}</Badge>
                      ) : (
                        <Badge>{f.status}</Badge>
                      )}{" "}
                      <span className={c("muted small")}>
                        {timeAgo(f.createdAt)}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
              {w.refunds.some((r) => r.status === "open") && (
                <ButtonLink size="sm" to="/admin/money#payments">
                  Open refund requests
                </ButtonLink>
              )}
            </>
          )}
        </>
      )}
    </Card>
  );
}

function Fact({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note?: string | undefined;
}) {
  return (
    <div className={c("ui-card tone-muted pad-sm stat")}>
      <span className={c("stat-value")}>{value}</span>
      <span className={c("stat-label")}>{label}</span>
      {note && <span className={c("muted small")}>{note}</span>}
    </div>
  );
}
