import { useEffect, useState } from "react";
import { useServices } from "../app/services";
import { useConfirm } from "../app/ConfirmDialog";
import { orphanedEntries, type PublishedTool } from "../services/community";
import { Button, Notice } from "../ui";

/**
 * Clean-up for tools deleted before deleting also unpublished them (8 December): the owner sees
 * which of their community entries have no tool in their library any more, and one button takes them
 * off. Nothing is removed without that click. Only the owner can tell, since libraries are private;
 * other people keep seeing those entries until the owner presses it (or an admin unpublishes them).
 */
export function OrphanedNotice({ published, onRemoved }: { published: PublishedTool[] | null; onRemoved: (ids: string[]) => void }) {
  const { tools, community, user } = useServices();
  const { confirm, dialog } = useConfirm();
  const [libraryIds, setLibraryIds] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const anyMine = Boolean(published?.some((entry) => entry.ownerId === user.id));
  useEffect(() => {
    let live = true;
    setLibraryIds(null);
    if (!anyMine || !community.canWrite(user)) return;
    // A library that fails to load shows nothing, rather than calling every entry orphaned.
    tools.list().then((list) => live && setLibraryIds(list.map((t) => t.id)), () => {});
    return () => { live = false; };
  }, [tools, community, user, anyMine]);

  if (!published || !libraryIds) return null;
  const orphans = orphanedEntries(published, user.id, libraryIds);
  if (!orphans.length) return null;

  async function takeOff() {
    if (!(await confirm({
      title: orphans.length === 1 ? `Take "${orphans[0]!.title}" out of the community?` : `Take these ${orphans.length} tools out of the community?`,
      body: <p>Their tools aren't in your library any more. Ratings stay attached, and copies other people added stay theirs.</p>,
      action: "Unpublish",
    }))) return;
    setBusy(true);
    setError("");
    const done: string[] = [];
    try {
      for (const entry of orphans) {
        await community.unpublish(entry.id);
        done.push(entry.id);
      }
    } catch (e) {
      setError(`Couldn't unpublish them all: ${(e as Error).message}`);
    } finally {
      setBusy(false);
      if (done.length) onRemoved(done);
    }
  }

  return (
    <>
      {dialog}
      <Notice tone="warn" data-testid="orphaned-notice"
        action={<Button variant="danger" disabled={busy} data-testid="orphaned-unpublish" onClick={() => void takeOff()}>Take {orphans.length === 1 ? "it" : "them"} off</Button>}>
        {orphans.length === 1 ? "A tool you deleted is" : `${orphans.length} tools you deleted are`} still in the community:{" "}
        {orphans.map((entry) => `"${entry.title}"`).join(", ")}.
        {error && <> {error}</>}
      </Notice>
    </>
  );
}
