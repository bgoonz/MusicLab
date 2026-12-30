import { Text } from "../app/text/RichText";
import { t } from "../i18n";
import { explainError } from "../app/load-state";
import { useCallback } from "react";
import { useConfirm } from "../app/interaction/ConfirmDialog";
import { useServices } from "../app/services";
import { publishedId, unpublishTool } from "../services/community/community";
import { forgetOpened } from "../services/tools/recent";
import { showUndo } from "../app/interaction/undo";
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
      const entry = await community.get(id).catch(() => null);
      const published = entry !== null && entry.ownerId === user.id;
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
        if (published) await unpublishTool(community, user.id, record.id);
        await tools.trash(record.id);
      } catch (error) {
        await confirm({
          title: t("Couldn't delete it"),
          body: <p>{explainError(error)}</p>,
          action: t("OK"),
          tone: "primary",
        });
        return false;
      }
      forgetOpened(user.id, `/t/${record.id}`);
      if (!published)
        showUndo({
          message: t('Deleted "{title}". It\'s in Recently deleted.', {
            title: record.title,
          }),
          onUndo: async () => {
            await tools.restore(record.id);
            announceToolRestored(record.id);
          },
        });
      return true;
    },
    [confirm, community, tools, user.id],
  );

  return { deleteTool, dialog };
}
