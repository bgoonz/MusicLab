import type { BriefSummary } from "@practice-lab/protocol";
import { useMemo } from "react";
import { Link } from "react-router";
import { templatePath } from "../library/practice-pages/practice-routes";
import { closestTemplate } from "../library/templates/template-match";
import { TEMPLATES } from "../library/templates/templates";
import { useListedTemplates } from "../library/templates/useTemplateStatus";

/** Router state for a template opened while a tool is being built (BuildingElsewhereNotice reads it). */
export const BUILDING_ELSEWHERE = { buildingElsewhere: true } as const;

/** A new tool's plan while it's written (the brief, when it's on): "Building: name. Plan." */
export function BriefLine({ brief }: { brief: BriefSummary }) {
  return (
    <span className="muted" data-testid="ai-brief">
      Building: <strong>{brief.title}</strong>. {brief.plan}
    </span>
  );
}

/**
 * While a new tool is built: a template to play meanwhile (Bryan, 11 December), or the one the brief
 * says already does this. Opening it leaves the build running; the template's page says so.
 */
export function WhileYouWait({
  prompt,
  brief,
}: {
  prompt: string;
  brief?: BriefSummary;
}) {
  const { listed } = useListedTemplates();
  const found = useMemo(() => {
    const visible = TEMPLATES.filter((t) => listed(t.file));
    const named = brief?.template?.replace(/\.html$/, "");
    const already = named ? visible.find((t) => t.file === named) : undefined;
    if (already?.tool) return { template: already, already: true };
    const close = closestTemplate(visible, prompt);
    return close?.tool ? { template: close, already: false } : null;
  }, [prompt, brief?.template, listed]);
  if (!found) return null;
  const title = found.template.tool!.manifest.title;
  return (
    <span className="muted" data-testid="while-you-wait">
      {found.already ? (
        <>
          <strong>{title}</strong> already does this.{" "}
        </>
      ) : (
        <>
          While you wait, try <strong>{title}</strong>.{" "}
        </>
      )}
      <Link
        to={templatePath(found.template.file)}
        state={BUILDING_ELSEWHERE}
        data-testid="while-you-wait-open"
      >
        Open it
      </Link>
      : yours keeps building and will be in Your tools.
    </span>
  );
}
