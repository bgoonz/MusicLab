import { LoadingStatus } from "../../ui/LoadingStatus";
import { doc, getDoc, type Firestore } from "firebase/firestore";
import { useCallback, useEffect, useState } from "react";
import { useServices } from "../../app/services";
import { classes } from "../../app/interaction/classes";
import { Card } from "../../ui";
import { useConfirm } from "../../app/interaction/dialogs/ConfirmDialog";
import { timeAgo } from "../../library/export/files";
import {
  DEFAULT_PROMOTION,
  PROMOTION_LIMITS,
  PROMOTION_LINK,
  effectivePromotion,
  promotionLive,
  type Promotion,
} from "../../services/community/announcement";
import { setPromotion, watchPromotion } from "../../services/community/moderation";
import {
  adminRewardFeedback,
  awardRewardFeedback,
  decideRewardFeedback,
  type AdminRewardFeedback,
  type AdminRewardList,
  type RewardStatus,
} from "../../services/credits/reward-feedback";
import { DELETED_ACCOUNT, RewardsGrid } from "../AdminGrids";
import { logAdminAction } from "../audit-log";
import { useFreshSignIn } from "../fresh-sign-in";
import styles from "../AdminPage.module.css";

const c = classes(styles);

const FILTERS: [RewardStatus | "all", string][] = [
  ["new", "New"],
  ["awarded", "Awarded"],
  ["declined", "Not used"],
  ["all", "All"],
];

/**
 * Feedback for credits: the promotion banner (Firestore announcements/promotion, admins), and the
 * feedback it brings in with an Award button (the Worker, staff in STAFF_UIDS). Awarded credits are
 * a ledger grant, spent on paid AI, which runs on the paid OpenRouter key.
 */
export function FeedbackRewards({ db }: { db: Firestore }) {
  return (
    <Card
      as="section"
      pad="lg"
      id="rewards"
      className={c("admin-card")}
      aria-labelledby="rewards-title"
    >
      <h2 id="rewards-title">Feedback rewards</h2>
      <p className={c("muted small")}>
        Ask for feedback in a banner, then award credits for the feedback you
        use. Credits are spent on paid AI, so they come out of the paid
        OpenRouter key (<code>OPENROUTER_PAID_KEY</code>: $300 total limit,
        expires 31 May 2027). 500 credits is the $5 pack.
      </p>
      <PromotionEditor db={db} />
      <RewardList db={db} />
    </Card>
  );
}

export function PromotionEditor({ db }: { db: Firestore }) {
  const { user } = useServices();
  const [current, setCurrent] = useState<Promotion | null>(null);
  const [text, setText] = useState(DEFAULT_PROMOTION.text);
  const [linkText, setLinkText] = useState(DEFAULT_PROMOTION.linkText);
  const [message, setMessage] = useState("");
  /** Until it is read, a banner everyone sees must not look absent, and the default text isn't what is saved. */
  const [read, setRead] = useState<"reading" | "read" | "failed">("reading");

  useEffect(
    () =>
      watchPromotion(
        db,
        (next) => {
          setRead("read");
          setCurrent(next);
          if (next) {
            setText(next.text);
            setLinkText(next.linkText);
          }
        },
        () => setRead("failed"),
      ),
    [db],
  );

  async function save(active: boolean) {
    try {
      await setPromotion(db, { text, linkText, active, updatedAt: Date.now() });
      void logAdminAction(db, user.email, {
        action: active
          ? "Showed the feedback banner"
          : "Hid the feedback banner",
        target: "Feedback banner",
        ...(active ? { detail: text } : {}),
      });
      setMessage(
        active
          ? "Banner on. Everyone sees it on their next page load."
          : "Banner off.",
      );
    } catch (e) {
      setMessage(`Couldn't save: ${(e as Error).message}`);
    }
  }

  const live = promotionLive(effectivePromotion(current));
  return (
    <div className={c("admin-subsection")}>
      <h3>Banner</h3>
      <p className={c("muted small")}>
        {read === "failed"
          ? "Couldn't read whether it is showing. Reload the page to try again"
          : read === "reading"
            ? "Checking whether it is showing…"
            : live
              ? "Showing now"
              : "Not showing"}
        {read !== "read" || current
          ? ""
          : " (the default text: nothing saved yet)"}
        {read === "reading" ? " " : ". "}It shows to everyone, signed in or not,
        and sits at the top of every page and links to the feedback form (
        <a href={PROMOTION_LINK} target="_blank" rel="noreferrer">
          {PROMOTION_LINK}
        </a>
        ). Signed-out visitors are asked to sign in when they press the button,
        then land on the form. Saving shows it again to people who dismissed it.
      </p>
      <label className={c("field")}>
        <span className={c("field-label")}>Text</span>
        <textarea
          rows={2}
          maxLength={PROMOTION_LIMITS.text}
          value={text}
          data-testid="promotion-text"
          onChange={(event) => setText(event.target.value)}
        />
      </label>
      <label className={c("field")}>
        <span className={c("field-label")}>Link text</span>
        <input
          type="text"
          maxLength={PROMOTION_LIMITS.linkText}
          value={linkText}
          data-testid="promotion-link-text"
          onChange={(event) => setLinkText(event.target.value)}
        />
      </label>
      <div className={c("row")}>
        <button
          type="button"
          className={c("primary")}
          disabled={!text.trim() || read !== "read"}
          data-testid="promotion-publish"
          onClick={() => void save(true)}
        >
          {live ? "Update banner" : "Show banner"}
        </button>
        {live && (
          <button
            type="button"
            className={c("danger")}
            data-testid="promotion-hide"
            onClick={() => void save(false)}
          >
            Hide banner
          </button>
        )}
      </div>
      {message && (
        <p className={c("small")} role="status">
          {message}
        </p>
      )}
    </div>
  );
}

function RewardList({ db }: { db: Firestore }) {
  const { auth, user } = useServices();
  const { confirm, dialog } = useConfirm();
  const freshSignIn = useFreshSignIn();
  const [list, setList] = useState<AdminRewardList | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<RewardStatus | "all">("new");
  const [open, setOpen] = useState<string | null>(null);
  const [credits, setCredits] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [names, setNames] = useState<Record<string, string>>({});
  const toggle = useCallback(
    (id: string) => setOpen((current) => (current === id ? null : id)),
    [],
  );

  const load = useCallback(async () => {
    setError("");
    try {
      const token = await auth.idToken();
      if (!token) throw new Error("Sign in again.");
      setList(await adminRewardFeedback(token));
    } catch (e) {
      setError((e as Error).message);
    }
  }, [auth]);
  useEffect(() => {
    void load();
  }, [load]);

  // Names from each account's small profile (users/{uid}), which admins can read.
  useEffect(() => {
    if (!list?.enabled) return;
    const missing = [...new Set(list.items.map((item) => item.uid))].filter(
      (uid) => uid && !(uid in names),
    );
    if (!missing.length) return;
    void Promise.all(
      missing.map((uid) =>
        getDoc(doc(db, "users", uid)).then(
          (s) =>
            [
              uid,
              String((s.data() as { name?: string } | undefined)?.name ?? ""),
            ] as const,
          () => [uid, ""] as const,
        ),
      ),
    ).then((found) =>
      setNames((current) => ({ ...current, ...Object.fromEntries(found) })),
    );
  }, [db, list, names]);

  function replace(item: AdminRewardFeedback) {
    setList((current) =>
      current?.enabled
        ? {
            ...current,
            items: current.items.map((i) => (i.id === item.id ? item : i)),
          }
        : current,
    );
  }

  async function act(
    id: string,
    run: (token: string) => Promise<AdminRewardFeedback>,
    /** For the admin log, once it has been done. */
    done: { action: string; target: string; detail?: string },
    signInFirst = false,
  ) {
    setBusy(id);
    setError("");
    try {
      if (signInFirst) await freshSignIn();
      const token = await auth.idToken();
      if (!token) throw new Error("Sign in again.");
      replace(await run(token));
      void logAdminAction(db, user.email, done);
    } catch (e) {
      // The list is read again first: that clears the line this is told in.
      await load();
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  const nameOf = (item: AdminRewardFeedback) =>
    item.uid
      ? names[item.uid] || `account ${item.uid.slice(0, 8)}`
      : DELETED_ACCOUNT;

  async function award(item: AdminRewardFeedback, amount: number) {
    const who = nameOf(item);
    const ok = await confirm({
      title: `Award ${amount} credits?`,
      body: (
        <p>
          {who} gets {amount} credits for this feedback. They're spent on paid
          AI (the paid OpenRouter key). A feedback message can be awarded once,
          and this can't be undone here.
        </p>
      ),
      action: `Award ${amount} credits`,
      tone: "primary",
    });
    if (ok)
      await act(
        item.id,
        (token) => awardRewardFeedback(token, item.id, amount),
        {
          action: "Awarded credits for feedback",
          target: who,
          detail: `${amount} credits`,
        },
        true,
      );
  }

  if (!list && !error) return <LoadingStatus>Loading feedback…</LoadingStatus>;
  if (list && !list.enabled) {
    const why =
      list.reason === "staff_only"
        ? "Only staff accounts (STAFF_UIDS on the Worker) can read feedback and award credits."
        : list.reason === "no_worker"
          ? "This build has no Worker address (VITE_FREE_API)."
          : "The Worker doesn't have feedback rewards set up yet (deploy the Worker with migration 0013).";
    return <p className={c("muted small")}>{why}</p>;
  }

  const items = list?.enabled
    ? list.items.filter((item) => filter === "all" || item.status === filter)
    : [];
  // The open message stays open when its status changes (awarded, not used), even if the filter hides its row.
  const opened = list?.enabled
    ? list.items.find((item) => item.id === open)
    : undefined;
  const count = (status: RewardStatus) =>
    list?.enabled
      ? list.items.filter((item) => item.status === status).length
      : 0;
  const fallback = list?.enabled ? list.defaultCredits : 500;
  const max = list?.enabled ? list.maxCredits : 2500;

  return (
    <div className={c("admin-subsection")}>
      <div className={c("row spread")}>
        <h3>Feedback</h3>
        <button
          type="button"
          className={c("small-button")}
          onClick={() => void load()}
        >
          Refresh
        </button>
      </div>
      <div className={c("row")} role="group" aria-label="Show">
        {FILTERS.map(([value, label]) => (
          <button
            key={value}
            type="button"
            className={c(
              filter === value ? "small-button primary" : "small-button",
            )}
            aria-pressed={filter === value}
            onClick={() => setFilter(value)}
          >
            {label}
            {value !== "all" && ` (${count(value)})`}
          </button>
        ))}
      </div>
      {error && (
        <p className={c("error small")} role="alert">
          {error}
        </p>
      )}
      {items.length === 0 ? (
        <p className={c("muted small")}>Nothing here.</p>
      ) : (
        <RewardsGrid
          items={items}
          names={names}
          open={open}
          onToggle={toggle}
        />
      )}
      {opened &&
        (() => {
          const item = opened;
          const amount = Number(credits[item.id] ?? fallback);
          const valid =
            Number.isInteger(amount) && amount >= 1 && amount <= max;
          return (
            <div
              className={c("grid-detail reward-detail")}
              data-testid="reward-detail"
              role="region"
              aria-label="Feedback message"
            >
              <p className={c("muted small")}>
                {item.uid ? (
                  <>
                    {names[item.uid] || "Unnamed account"} ·{" "}
                    <code>{item.uid}</code>
                  </>
                ) : (
                  DELETED_ACCOUNT
                )}{" "}
                · {new Date(item.createdAt).toLocaleString()}
                {item.page ? (
                  <>
                    {" "}
                    · from <code>{item.page}</code>
                  </>
                ) : null}
              </p>
              <p className={c("reward-message")} data-testid="reward-full">
                {item.message}
              </p>
              {item.status === "awarded" ? (
                <p className={c("small good")}>
                  Awarded {item.awardedCredits ?? ""} credits
                  {item.decidedAt ? ` ${timeAgo(item.decidedAt)}` : ""}.
                </p>
              ) : (
                <div className={c("row")}>
                  {item.uid ? (
                    <>
                      <label className={c("field inline-field")}>
                        <span className={c("field-label")}>Credits</span>
                        <input
                          type="number"
                          min={1}
                          max={max}
                          step={1}
                          value={credits[item.id] ?? String(fallback)}
                          data-testid="reward-credits"
                          onChange={(event) =>
                            setCredits((current) => ({
                              ...current,
                              [item.id]: event.target.value,
                            }))
                          }
                        />
                      </label>
                      <button
                        type="button"
                        className={c("primary")}
                        disabled={!valid || busy === item.id}
                        data-testid="reward-award"
                        onClick={() => void award(item, amount)}
                      >
                        {busy === item.id
                          ? "Working…"
                          : `Award ${valid ? amount : ""} credits`}
                      </button>
                    </>
                  ) : (
                    <p className={c("small muted")}>
                      The sender deleted their account, so it can't be awarded.
                    </p>
                  )}
                  {item.status === "new" ? (
                    <button
                      type="button"
                      disabled={busy === item.id}
                      data-testid="reward-decline"
                      onClick={() =>
                        void act(
                          item.id,
                          (token) =>
                            decideRewardFeedback(token, item.id, "declined"),
                          {
                            action: "Marked feedback not used",
                            target: nameOf(item),
                          },
                        )
                      }
                    >
                      Not used
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busy === item.id}
                      onClick={() =>
                        void act(
                          item.id,
                          (token) =>
                            decideRewardFeedback(token, item.id, "new"),
                          {
                            action: "Put feedback back to new",
                            target: nameOf(item),
                          },
                        )
                      }
                    >
                      Back to new
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })()}
      {dialog}
    </div>
  );
}
