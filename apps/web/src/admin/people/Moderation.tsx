import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  setDoc,
  orderBy,
  query,
  updateDoc,
  where,
  type Firestore,
} from "firebase/firestore";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useServices } from "../../app/services";
import {
  PublishedGrid,
  RecordsGrid,
  ReportsGrid,
  type ReportRow,
} from "../AdminGrids";
import { forModeration, type PublishedTool } from "../../services/community/community";
import {
  liftModeration,
  listModeration,
  MODERATION_LIMITS,
  setModeration,
  type ModerationRecord,
  type ModerationStatus,
} from "../../services/community/moderation";
import { classes } from "../../app/interaction/classes";
import { Card } from "../../ui";
import { CommunityPictures } from "../pictures/CommunityPictures";
import { PictureSwaps } from "../pictures/PictureSwaps";
import { firestoreSwapCard } from "../pictures/picture-swap";
import { useConfirm } from "../../app/interaction/dialogs/ConfirmDialog";
import { logAdminAction } from "../audit-log";
import { useFreshSignIn } from "../fresh-sign-in";
import styles from "../AdminPage.module.css";

const c = classes(styles);

// ---------- moderation ----------

/** How many the lists read, newest first; at the limit the headings say so. */
const NEWEST = { reports: 50, published: 200 };

interface Report {
  id: string;
  publishedId: string;
  reporterId: string;
  reason: string;
  createdAt: number;
  status: string;
}

export function Moderation({ db }: { db: Firestore }) {
  const { confirm, ask, dialog } = useConfirm();
  const freshSignIn = useFreshSignIn();
  const [reports, setReports] = useState<Report[] | null>(null);
  const [published, setPublished] = useState<PublishedTool[]>([]);
  const [titles, setTitles] = useState<Record<string, PublishedTool | null>>(
    {},
  );
  const [message, setMessage] = useState("");
  const [records, setRecords] = useState<ModerationRecord[]>([]);
  const [recordsUnread, setRecordsUnread] = useState(false);
  const { tools, user } = useServices();

  async function refresh() {
    const known = await listModeration(db).catch(() => null);
    setRecordsUnread(known === null);
    if (known) setRecords(known);
    const [open, all] = await Promise.all([
      getDocs(
        query(
          collection(db, "reports"),
          where("status", "==", "open"),
          orderBy("createdAt", "desc"),
          limit(NEWEST.reports),
        ),
      ),
      getDocs(
        query(
          collection(db, "community"),
          orderBy("updatedAt", "desc"),
          limit(NEWEST.published),
        ),
      ),
    ]);
    const list = open.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<Report, "id">),
    }));
    setReports(list);
    setPublished(all.docs.map((d) => forModeration(d.id, d.data())));
    // The reported entries: most are among the newest 200 just read; only the others are read one
    // by one (S-9 of professionalization pass 3).
    const newest = new Map(all.docs.map((d) => [d.id, d] as const));
    const entries = await Promise.all(
      list.map(async (r) => {
        const read = newest.get(r.publishedId);
        if (read)
          return [
            r.publishedId,
            forModeration(r.publishedId, read.data()),
          ] as const;
        const snapshot = await getDoc(doc(db, "community", r.publishedId));
        return [
          r.publishedId,
          snapshot.exists()
            ? forModeration(r.publishedId, snapshot.data())
            : null,
        ] as const;
      }),
    );
    setTitles(Object.fromEntries(entries));
    // Reports sent before the under-review mark existed: mark their tools now, so they leave search too.
    await Promise.all(
      entries
        .filter(([, entry]) => entry)
        .map(([id]) =>
          getDoc(doc(db, "underReview", id))
            .then((mark) =>
              mark.exists()
                ? undefined
                : setDoc(doc(db, "underReview", id), {
                    publishedId: id,
                    since: Date.now(),
                  }),
            )
            .catch(() => {}),
        ),
    );
  }
  useEffect(() => {
    void refresh().catch((e: unknown) => setMessage((e as Error).message));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refresh is rebuilt each render; load only when db changes
  }, [db]);

  const openReportsOn = (publishedId: string) =>
    getDocs(
      query(
        collection(db, "reports"),
        where("publishedId", "==", publishedId),
        where("status", "==", "open"),
      ),
    );

  async function unpublish(publishedId: string, title: string) {
    if (
      !(await confirm({
        title: `Unpublish "${title}"?`,
        body: (
          <p>
            It disappears from the community; the publisher keeps their own
            copy.
          </p>
        ),
        action: "Unpublish",
      }))
    )
      return;
    try {
      await freshSignIn();
      await deleteDoc(doc(db, "community", publishedId));
      await deleteDoc(doc(db, "underReview", publishedId)).catch(() => {});
    } catch (e) {
      return setMessage(`Couldn't unpublish: ${(e as Error).message}`);
    }
    setMessage(`Unpublished "${title}".`);
    void logAdminAction(db, user.email, {
      action: "Unpublished a tool",
      target: title,
    });
    // Every report on it is answered by this, whichever list it was unpublished from.
    try {
      await Promise.all(
        (await openReportsOn(publishedId)).docs.map((report) =>
          updateDoc(report.ref, { status: "removed", resolvedAt: Date.now() }),
        ),
      );
    } catch (e) {
      setMessage(
        `Unpublished "${title}", but couldn't close its reports: ${(e as Error).message}`,
      );
    }
    await reread();
  }

  /** After a change: the change stands even when the lists can't be read again. */
  const reread = () =>
    refresh().catch((e: unknown) =>
      setMessage(
        (said) =>
          `${said} Couldn't read the lists again: ${(e as Error).message}`,
      ),
    );

  /** Warn or ban a publisher. A ban also stops new publishing and reviews (firestore.rules). */
  async function moderate(entry: PublishedTool, status: ModerationStatus) {
    if (
      status === "warned" &&
      records.some((r) => r.uid === entry.ownerId && r.status === "banned")
    )
      return setMessage(`${entry.ownerName} is banned. Lift the ban first.`);
    const note = await ask({
      title:
        status === "banned"
          ? `Ban ${entry.ownerName}?`
          : `Warn ${entry.ownerName}?`,
      body: (
        <p>
          {status === "banned"
            ? "They can't publish or review any more. Their published tools stay until you unpublish them."
            : "They see this note when they next publish."}
        </p>
      ),
      action: status === "banned" ? "Ban publisher" : "Warn publisher",
      note: {
        label: "Note shown to them",
        initial:
          status === "banned"
            ? "Your account can no longer publish to the community."
            : "",
        max: MODERATION_LIMITS.note,
      },
    });
    if (note === null) return;
    try {
      await freshSignIn();
      await setModeration(db, {
        uid: entry.ownerId,
        status,
        note: note.trim().slice(0, MODERATION_LIMITS.note),
        name: entry.ownerName,
        at: Date.now(),
        by: user.email ?? user.id,
      });
      setMessage(
        status === "banned"
          ? `Banned ${entry.ownerName}.`
          : `Warned ${entry.ownerName}.`,
      );
      void logAdminAction(db, user.email, {
        action:
          status === "banned" ? "Banned a publisher" : "Warned a publisher",
        target: entry.ownerName,
        detail: note.trim(),
      });
      await reread();
    } catch (e) {
      setMessage(`Couldn't save: ${(e as Error).message}`);
    }
  }

  async function lift(record: ModerationRecord) {
    if (
      !(await confirm({
        title: `Lift the ${record.status === "banned" ? "ban on" : "warning for"} ${record.name}?`,
        body: (
          <p>
            {record.status === "banned"
              ? "They can publish again straight away."
              : "They stop seeing the warning."}
          </p>
        ),
        action: "Lift it",
        tone: "primary",
      }))
    )
      return;
    try {
      await freshSignIn();
      await liftModeration(db, record.uid);
    } catch (e) {
      return setMessage(`Couldn't lift it: ${(e as Error).message}`);
    }
    setMessage(`Lifted for ${record.name}.`);
    void logAdminAction(db, user.email, {
      action: record.status === "banned" ? "Lifted a ban" : "Lifted a warning",
      target: record.name,
    });
    await reread();
  }

  async function dismiss(report: Pick<Report, "id" | "publishedId">) {
    try {
      await updateDoc(doc(db, "reports", report.id), {
        status: "dismissed",
        resolvedAt: Date.now(),
      });
    } catch (e) {
      return setMessage(`Couldn't dismiss it: ${(e as Error).message}`);
    }
    setMessage("Dismissed the report.");
    void logAdminAction(db, user.email, {
      action: "Dismissed a report",
      target: report.id,
    });
    // Back into search once no report on the tool is still open.
    try {
      if ((await openReportsOn(report.publishedId)).empty)
        await deleteDoc(doc(db, "underReview", report.publishedId));
    } catch (e) {
      setMessage(
        `Dismissed the report, but the tool may still be hidden from search: ${(e as Error).message}`,
      );
    }
    await reread();
  }

  // Stable callbacks, so the grids keep their sort while the page re-renders.
  const act = useRef({ dismiss, unpublish, moderate, lift });
  act.current = { dismiss, unpublish, moderate, lift };
  const onDismiss = useCallback(
    (row: ReportRow) => void act.current.dismiss(row),
    [],
  );
  const onUnpublishReport = useCallback((row: ReportRow) => {
    if (row.entry) void act.current.unpublish(row.entry.id, row.entry.title);
  }, []);
  const onWarn = useCallback(
    (entry: PublishedTool) => void act.current.moderate(entry, "warned"),
    [],
  );
  const onBan = useCallback(
    (entry: PublishedTool) => void act.current.moderate(entry, "banned"),
    [],
  );
  const onUnpublishTool = useCallback(
    (entry: PublishedTool) => void act.current.unpublish(entry.id, entry.title),
    [],
  );
  const onLift = useCallback(
    (record: ModerationRecord) => void act.current.lift(record),
    [],
  );
  const reportRows = useMemo<ReportRow[] | null>(
    () =>
      reports &&
      reports.map((r) => ({ ...r, entry: titles[r.publishedId] ?? null })),
    [reports, titles],
  );

  return (
    <Card
      as="section"
      pad="lg"
      id="moderation"
      className={c("admin-card")}
      aria-labelledby="moderation-title"
    >
      {dialog}
      <h2 id="moderation-title">Moderation</h2>
      {message && (
        <p className={c("small")} role="status">
          {message}
        </p>
      )}
      <h3>
        Open reports
        {reports?.length === NEWEST.reports && ` (newest ${NEWEST.reports})`}
      </h3>
      <ReportsGrid
        rows={reportRows}
        onDismiss={onDismiss}
        onUnpublish={onUnpublishReport}
      />
      <h3>
        Published tools ({published.length === NEWEST.published && "newest "}
        {published.length})
      </h3>
      <CommunityPictures
        db={db}
        published={published}
        onDone={() => void refresh()}
      />
      <PictureSwaps
        deps={{ userId: user.id, tools, swapCard: firestoreSwapCard(db) }}
        onChanged={(changed, direction) => {
          void logAdminAction(db, user.email, {
            action:
              direction === "replace"
                ? "Replaced Community pictures"
                : "Put Community pictures back",
            target: `${changed.length} tools`,
            detail: changed.join(", "),
          });
          void refresh();
        }}
      />
      <PublishedGrid
        rows={published}
        onWarn={onWarn}
        onBan={onBan}
        onUnpublish={onUnpublishTool}
      />
      <h3>
        Warned and banned publishers
        {recordsUnread ? "" : ` (${records.length})`}
      </h3>
      {recordsUnread && (
        <p className={c("error small")} role="alert">
          Couldn't read who is warned or banned. Reload the page to try again.
        </p>
      )}
      <RecordsGrid rows={records} onLift={onLift} />
    </Card>
  );
}
