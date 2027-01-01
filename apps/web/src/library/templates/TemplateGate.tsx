import type { ReactNode } from "react";
import { Navigate, useParams } from "react-router";
import { useIsAdmin } from "../../admin/access";
import { practiceFile } from "../practice-pages/practice-routes";
import { TemplateAdminControls } from "./TemplateAdminControls";
import { currentTemplate, templateManifest } from "./templates";
import { templateState } from "./template-status";
import { useTemplateStatus } from "./useTemplateStatus";

/**
 * Around a built-in template's own pages (/practice/:slug, /templates/:file and its /edit): a deleted
 * template sends the visitor to /templates (the run-time version of firebase.json's 301s, so it needs
 * no deploy), and an admin gets Hide and Delete above the page. Routines, saved copies and links to a
 * routine load the template on their own, so they keep working. At an address without a template it does nothing.
 */
export function TemplateGate({
  by,
  children,
}: {
  by: "slug" | "file";
  children: ReactNode;
}) {
  const params = useParams();
  const named = by === "slug" ? practiceFile(params.slug ?? "") : params.file;
  const file = named ? currentTemplate(named) : undefined;
  const status = useTemplateStatus(file !== undefined);
  const isAdmin = useIsAdmin() === true;
  if (file && templateState(status, file) === "deleted")
    return <Navigate to="/templates" replace />;
  const title = file ? templateManifest(file)?.title : undefined;
  return (
    <>
      {isAdmin && file && title && (
        <div className="template-admin-bar">
          <TemplateAdminControls file={file} title={title} />
        </div>
      )}
      {children}
    </>
  );
}
