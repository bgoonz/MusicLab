import type { Tool } from "@practice-lab/protocol";
import { loadChunk } from "../../app/chunk-recovery";
import { showNotice } from "../../app/interaction/undo-and-retry/undo";
import { explainError } from "../../app/load-state";
import { t } from "../../i18n";

/**
 * "Export" on a practice page: `downloadTool`, fetched on the press. It downloads the tool player then anyway,
 * and the page has to be small for its tool to start soon.
 */
export async function exportTool(tool: Tool): Promise<void> {
  try {
    const download = await loadChunk(
      () => import("./files"),
      (module) => module.downloadTool,
    );
    await download(tool);
  } catch (error) {
    showNotice(`${t("The export didn't finish.")} ${explainError(error)}`);
  }
}
