import type { Excerpt, Tool } from "@practice-lab/protocol";
import { IS_NATIVE } from "../platform";
import { useAiOff } from "../app/settings";
import { usePassageSlot } from "../excerpts/passage-slot";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useServices } from "../app/services";
import { useTheme } from "../app/theme";
import { downloadTool, timeAgo } from "../library/files";
import { loadTemplate, loadedTemplate } from "../library/templates";
import { ToolFrame } from "../sandbox/ToolFrame";
import { useThumbnailCapture } from "./useThumbnailCapture";
import type { ToolRecord, ToolVersionRecord } from "../services/tools";
import { PublishPanel } from "../community/PublishPanel";
import { Ratings } from "../community/Ratings";
import { templateKey } from "../services/community";
import { ToolIntro } from "./ToolIntro";
import { PermissionBadges } from "./PermissionBadges";
import { useCountOpened } from "./useCountOpened";
import { usePageMeta } from "../app/page-meta";
import { forgetOpened, rememberOpened } from "../services/recent";
import { useConfirm } from "../app/ConfirmDialog";
import { Button, ButtonLink, PageHeader } from "../ui";
import { useSettingsLink } from "./SettingsLink";

type Loaded =
  | { kind: "loading" }
  | { kind: "missing" }
  | { kind: "template"; tool: Tool; file: string }
  | { kind: "saved"; tool: Tool; record: ToolRecord; version: ToolVersionRecord };

/** Run a tool full size: one of yours (/t/:id) or a template (/templates/:file). */
export function ToolPage() {
  const { confirm, dialog } = useConfirm();
  const aiOff = useAiOff();
  usePageMeta("Tool | Practice Lab", "A practice tool in your library.", { index: false });
  const { id, file } = useParams();
  const { tools, progress, analytics, user } = useServices();
  const { theme } = useTheme();
  const navigate = useNavigate();
  const [loaded, setLoaded] = useState<Loaded>(() => {
    // A template preloaded with the page (main.tsx) draws straight away.
    const ready = file ? loadedTemplate(file) : undefined;
    return file && ready ? { kind: "template", tool: ready, file } : { kind: "loading" };
  });
  // For tools that use a passage of music: undefined until the picker knows which one.
  const [excerpt, setExcerpt] = useState<Excerpt | null | undefined>(undefined);
  // On the page above the tool, and under the bar in full screen.
  const passage = usePassageSlot(
    loaded.kind === "saved" && loaded.tool.manifest.excerpt ? `tool:${loaded.record.id}`
      : loaded.kind === "template" && loaded.tool.manifest.excerpt ? `template:${loaded.file}` : null,
    setExcerpt,
  );

  useEffect(() => {
    let live = true;
    if (file) {
      const ready = loadedTemplate(file);
      if (ready !== undefined) setLoaded(ready ? { kind: "template", tool: ready, file } : { kind: "missing" });
      else {
        setLoaded({ kind: "loading" });
        loadTemplate(file).then(
          (tool) => { if (live) setLoaded(tool ? { kind: "template", tool, file } : { kind: "missing" }); },
          () => { if (live) setLoaded({ kind: "missing" }); },
        );
      }
      return () => { live = false; };
    }
    if (!id) return;
    void Promise.all([tools.get(id), tools.current(id)]).then(([record, version]) => {
      if (!live) return;
      setLoaded(record && version ? { kind: "saved", tool: version.tool, record, version } : { kind: "missing" });
    });
    return () => { live = false; };
  }, [id, file, tools]);

  // "Link with settings", and the settings a link opened this page with.
  const settingsLink = useSettingsLink(loaded.kind === "saved" || loaded.kind === "template" ? loaded.tool.manifest.settings : undefined, {
    idPrefix: "tool",
    ...(loaded.kind === "saved" ? { note: "This tool is in your library, so the link opens it only for you. To share it, publish it to the community." } : {}),
  });

  // A tool built with AI that has no picture of this version yet gets one while it runs.
  const snapshot = useThumbnailCapture(loaded.kind === "saved" ? loaded.record : null, loaded.kind === "saved" ? loaded.tool : null);

  // Remember it for the Library's Continue and "last practiced".
  useEffect(() => {
    if (loaded.kind === "saved") rememberOpened(user.id, `/t/${loaded.record.id}`, loaded.record.title);
    else if (loaded.kind === "template") rememberOpened(user.id, `/templates/${loaded.file}`, loaded.tool.manifest.title);
  }, [loaded, user.id]);

  // eslint-disable-next-line react-hooks/rules-of-hooks
  useCountOpened(loaded.kind === "saved" || loaded.kind === "template", analytics);

  if (loaded.kind === "loading") return <main className="page" />;
  if (loaded.kind === "missing") {
    return (
      <main className="page narrow">
        <PageHeader title="Tool not found" lede={<>It may have been deleted. <Link to="/">Back to the library</Link>.</>} />
      </main>
    );
  }

  const { tool } = loaded;
  const editPath = loaded.kind === "saved" ? `/t/${loaded.record.id}/edit` : `/templates/${loaded.file}/edit`;

  async function remove() {
    if (loaded.kind !== "saved") return;
    const { title } = loaded.record;
    if (!(await confirm({
      title: `Delete "${title}"?`,
      body: <p>This can't be undone.</p>,
      action: "Delete tool",
    }))) return;
    await tools.remove(loaded.record.id);
    forgetOpened(user.id, `/t/${loaded.record.id}`);
    navigate("/");
  }

  return (
    <main className="page tool-page">
      {dialog}
      <div className="tool-head">
        <div>
          <p className="crumbs"><Link to="/">Library</Link> / {loaded.kind === "template" ? "Templates" : <Link to="/tools">Your tools</Link>}</p>
          <h1 data-testid="tool-title">{tool.manifest.title}</h1>
          <p className="muted">{tool.manifest.description}</p>
          <p className="muted small">
            {loaded.kind === "template"
              ? `${tool.manifest.category} · Template`
              : `${tool.manifest.category} · saved ${timeAgo(loaded.version.createdAt)}`}
            {" "}<PermissionBadges permissions={tool.manifest.permissions} />
          </p>
        </div>
        <div className="row">
          {!IS_NATIVE && <ButtonLink to={editPath} variant="primary" data-testid="edit-tool">
            {loaded.kind === "template" ? "Customize" : aiOff ? "Edit" : "Change with AI"}
          </ButtonLink>}
          {settingsLink.button}
          <Button onClick={() => downloadTool(tool)}>Export</Button>
          {loaded.kind === "saved" && <Button variant="danger" onClick={() => void remove()}>Delete</Button>}
        </div>
      </div>
      {settingsLink.panel}
      {!IS_NATIVE && loaded.kind === "saved" && <PublishPanel record={loaded.record} version={loaded.version} />}
      <ToolIntro permissions={tool.manifest.permissions} instructions={tool.manifest.instructions} />
      {passage.home}
      {settingsLink.notice}
      <div className="tool-stage">
        {(!tool.manifest.excerpt || excerpt !== undefined) && <ToolFrame tool={tool} theme={theme} progress={progress} settings={settingsLink.settings} excerpt={excerpt ?? null} onSnapshot={snapshot} onFullPageSlot={passage.onFullPageSlot} />}
      </div>
      {loaded.kind === "template" && <Ratings toolKey={templateKey(loaded.file)} />}
    </main>
  );
}
