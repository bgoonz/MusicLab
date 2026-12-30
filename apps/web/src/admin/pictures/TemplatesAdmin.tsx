import { useState } from "react";
import { Link } from "react-router";
import { classes } from "../../app/interaction/classes";
import { TEMPLATES } from "../../library/templates/templates";
import { templatePath } from "../../library/templates/TemplatesPage";
import { useTemplateAdmin } from "../../library/templates/TemplateAdminControls";
import { templateState } from "../../library/templates/template-status";
import { useTemplateStatus } from "../../library/templates/useTemplateStatus";
import { Badge, Button, Card, Field } from "../../ui";
import styles from "../AdminPage.module.css";

const c = classes(styles);

const titleOf = (file: string) =>
  TEMPLATES.find((t) => t.file === file)?.tool?.manifest.title ?? file;

/**
 * Admin, Messages: the built-in templates admins hid or deleted, each with a way back, and a picker to
 * hide or delete another. The same switches sit on each template's card and page; every change is in
 * the audit log. Nothing here removes a file: that is still a code change.
 */
export function TemplatesAdmin() {
  const status = useTemplateStatus(true);
  const { change, busy, message, dialog } = useTemplateAdmin();
  const [pick, setPick] = useState("");
  const changed = [...status.deleted, ...status.hidden].sort((a, b) =>
    titleOf(a).localeCompare(titleOf(b)),
  );
  const listed = TEMPLATES.filter(
    (t) => t.tool && templateState(status, t.file) === "listed",
  );

  return (
    <Card
      as="section"
      pad="lg"
      id="templates"
      className={c("admin-card")}
      aria-labelledby="templates-admin-title"
    >
      <h2 id="templates-admin-title">Templates</h2>
      <p className={c("muted small")}>
        Hide a built-in template to take it out of the Templates page, search,
        suggestions and the AI builder for everyone but admins; its page still
        opens from a link. Delete takes it away for admins too and sends its
        pages to Templates. Routines and copies made from either keep working.
        Changes reach everyone within seconds (the AI builder within a minute),
        with no deploy.
      </p>
      {changed.length === 0 ? (
        <p className={c("muted")} data-testid="templates-admin-empty">
          Every template is listed.
        </p>
      ) : (
        <ul className={c("admin-list")} data-testid="templates-admin-list">
          {changed.map((file) => {
            const state = templateState(status, file);
            const title = titleOf(file);
            return (
              <li key={file} data-testid={`templates-admin-${file}`}>
                <span>
                  {state === "hidden" ? (
                    <Link to={templatePath(file)}>{title}</Link>
                  ) : (
                    title
                  )}{" "}
                  <Badge tone={state === "deleted" ? "bad" : "warn"}>
                    {state === "deleted" ? "Deleted" : "Hidden"}
                  </Badge>
                </span>
                <span className={c("row")}>
                  <Button
                    size="sm"
                    disabled={busy}
                    onClick={() => void change(file, title, "listed")}
                  >
                    Restore
                  </Button>
                  {state === "hidden" && (
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={busy}
                      onClick={() => void change(file, title, "deleted")}
                    >
                      Delete
                    </Button>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <Field label="Hide or delete another template">
        <select
          data-testid="templates-admin-pick"
          value={pick}
          onChange={(event) => setPick(event.target.value)}
        >
          <option value="">Choose a template…</option>
          {listed.map((t) => (
            <option key={t.file} value={t.file}>
              {t.tool!.manifest.title}
            </option>
          ))}
        </select>
      </Field>
      <div className={c("row")}>
        <Button
          size="sm"
          disabled={!pick || busy}
          onClick={() =>
            void change(pick, titleOf(pick), "hidden").then(() => setPick(""))
          }
        >
          Hide
        </Button>
        <Button
          size="sm"
          variant="danger"
          disabled={!pick || busy}
          onClick={() =>
            void change(pick, titleOf(pick), "deleted").then(() => setPick(""))
          }
        >
          Delete
        </Button>
      </div>
      {message && (
        <p className={c("muted small")} role="status">
          {message}
        </p>
      )}
      {dialog}
    </Card>
  );
}
