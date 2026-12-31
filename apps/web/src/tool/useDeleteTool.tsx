import { forgetPublishedIds } from "../library/published-ids";
import { Text } from "../app/text/RichText";
import { t } from "../i18n";
import { explainError } from "../app/load-state";
import { useCallback } from "react";
import { useConfirm } from "../app/interaction/dialogs/ConfirmDialog";
import { useServices } from "../app/services";
import { publishedId, unpublishTool } from "../services/community/community";
import { forgetOpened, restoreOpened } from "../services/tools/recent";
import { showUndo } from "../app/interaction/undo-and-retry/undo";
import { announceToolRestored } from "./tool-events";
import { DELETED_KEEP_DAYS, type ToolRecord } from "../services/tools/tools";

/**
 * Delete one of your tools, from wherever it's shown (its page, the Workshop, a library card, its
 * Community page). The tool goes to Recently deleted in the library for 30 days. A tool that isn't
 * published goes at once, with an Undo message (U5: undo, don't ask). A published tool is always taken
 * out of the community too, which Undo can't put back (restoring doesn't publish it again), so that one
 * still asks first and says so.
 *
 * const { deleteTool, dialog } = useDeleteTool(); … if (await deleteTool(record)) navigate("/"); render {dialog}.
 */
export function useDeleteTool() {
  const { confirm, dialog } = useConfirm();
  const { tools, community, user } = useServices();

  const deleteTool = useCallback(
    async (record: Pick<ToolRecord, "id" | "title">): Promise<boolean> => {
      const id = publishedId(user.id, record.id);
      const failed = async (error: unknown) => {
        await confirm({
          title: t("Couldn't delete it"),
          body: <p>{explainError(error)}</p>,
          action: t("OK"),
          tone: "primary",
        });
        return false;
      };
      // A lookup that fails isn't "not published": the tool would go without the warning, and its public copy stay.
      let published = false;
      try {
        if (community.canWrite(user))
          published = (await community.get(id))?.ownerId === user.id;
      } catch (error) {
        return failed(error);
      }
      if (
        published &&
        !(await confirm({
          title: t('Delete "{title}"?', { title: record.title }),
          body: (
            <>
              <p>
                <Text>
                  {t(
                    "It moves to **Recently deleted** in your library, with its saved progress. You can restore it there for {count} days; after that it's gone for good.",
                    { count: DELETED_KEEP_DAYS },
                  )}
                </Text>
              </p>
              <p data-testid="delete-published-note">
                <Text>
                  {t(
                    "**It's published to the community.** Deleting it takes it out of the community now. Restoring it later won't publish it again; ratings stay attached in case you do. Copies other people added stay theirs.",
                  )}
                </Text>
              </p>
            </>
          ),
          action: t("Delete and unpublish"),
        }))
      )
        return false;
      // Unpublished first: if that fails, nothing is deleted, so Community never lists a deleted tool.
      try {
        if (published) {
          await unpublishTool(community, user.id, record.id);
          forgetPublishedIds(community, user.id);
        }
        await tools.trash(record.id);
      } catch (error) {
        return failed(error);
      }
      const path = `/t/${record.id}`;
      const opened = forgetOpened(user.id, path);
      if (!published)
        showUndo({
          message: t('Deleted "{title}". It\'s in Recently deleted.', {
            title: record.title,
          }),
          onUndo: async () => {
            await tools.restore(record.id);
            restoreOpened(user.id, path, opened);
            announceToolRestored(record.id);
          },
        });
      return true;
    },
    [confirm, community, tools, user],
  );

  return { deleteTool, dialog };
}
