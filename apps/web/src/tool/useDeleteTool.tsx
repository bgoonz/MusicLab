import { Text } from "../app/RichText";
import { t } from "../i18n";
import { useCallback } from "react";
import { useConfirm } from "../app/ConfirmDialog";
import { useServices } from "../app/services";
import { publishedId, unpublishTool } from "../services/community";
import { forgetOpened } from "../services/recent";
import { DELETED_KEEP_DAYS, type ToolRecord } from "../services/tools";

/**
 * Delete one of your tools, from wherever it's shown (its page, the Workshop, a library card, its
 * Community page), behind one "Are you sure?" dialog. The tool goes to Recently deleted in the
 * library for 30 days. A tool that is published is always taken out of the community too, and the
 * dialog says so: one choice with one outcome, rather than a published entry whose original is in
 * the bin. Restoring it later doesn't publish it again.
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
              {published && (
                <p data-testid="delete-published-note">
                  <Text>
                    {t(
                      "**It's published to the community.** Deleting it takes it out of the community now. Restoring it later won't publish it again; ratings stay attached in case you do. Copies other people added stay theirs.",
                    )}
                  </Text>
                </p>
              )}
            </>
          ),
          action: published ? t("Delete and unpublish") : t("Delete tool"),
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
          body: (
            <p>
              {(error as Error).message || t("Something went wrong.")}{" "}
              {t("Check your connection and try again.")}
            </p>
          ),
          action: t("OK"),
          tone: "primary",
        });
        return false;
      }
      forgetOpened(user.id, `/t/${record.id}`);
      return true;
    },
    [confirm, community, tools, user.id],
  );

  return { deleteTool, dialog };
}
