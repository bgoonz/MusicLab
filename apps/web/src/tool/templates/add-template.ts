import type { Tool } from "@practice-lab/protocol";
import { t } from "../../i18n";
import { asNewTool, type ToolRecord, type ToolRepository } from "../../services/tools/tools";

/**
 * "Add to your tools" on a template (U2): a copy of it as it is, no change first. Like a copy made by
 * Customize, it remembers the template and its version, so the template's later updates are offered on it
 * (library/templates/template-update.ts).
 */
export async function addTemplateToTools(
  tools: Pick<ToolRepository, "addVersion">,
  template: Tool,
): Promise<ToolRecord> {
  const { record } = await tools.addVersion({
    tool: asNewTool(template),
    label: t("Added from Templates"),
    kind: "copied",
    basedOn: template.manifest.id,
    basedOnVersion: template.manifest.version,
  });
  return record;
}
