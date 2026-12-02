import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useServices } from "../app/services";
import { useTheme } from "../app/theme";
import { usePageMeta } from "../app/page-meta";
import { ToolFrame } from "../sandbox/ToolFrame";
import { communityKey, type PublishedTool } from "../services/community";
import { asNewTool } from "../services/tools";
import { ToolIntro } from "../tool/ToolIntro";
import { PermissionBadges } from "../tool/PermissionBadges";
import { useCountOpened } from "../tool/useCountOpened";
import { Ratings } from "./Ratings";
import { ReportForm } from "./ReportForm";
import type { ToolRecord } from "../services/tools";

/** One published tool: practice with it, rate it, add it to your library, or report it. */
export function CommunityToolPage() {
  const { publishedId = "" } = useParams();
  const { community, tools, progress, user, analytics } = useServices();
  const { theme } = useTheme();
  const navigate = useNavigate();
  const [entry, setEntry] = useState<PublishedTool | null | undefined>(undefined);
  const [message, setMessage] = useState("");
  const [reporting, setReporting] = useState(false);
  // Your own copy of this tool, if you added one before.
  const [copy, setCopy] = useState<ToolRecord | null>(null);
  usePageMeta(entry ? `${entry.title} | Practice Lab community` : "Practice Lab community", entry?.description ?? "", { index: entry !== null });
  useCountOpened(Boolean(entry), analytics);

  useEffect(() => {
    void community.get(publishedId).then(setEntry).catch(() => setEntry(null));
  }, [community, publishedId]);

  useEffect(() => {
    let live = true;
    void tools.list().then((list) => live && setCopy(list.find((t) => t.basedOn === publishedId) ?? null)).catch(() => {});
    return () => { live = false; };
  }, [tools, publishedId]);

  if (entry === undefined) return <main className="page" />;
  if (entry === null) {
    return (
      <main className="page narrow">
        <h1>Not found</h1>
        <p className="muted">This tool isn't published any more. <Link to="/community">Back to the community</Link>.</p>
      </main>
    );
  }

  const mine = entry.ownerId === user.id;

  async function addToLibrary() {
    if (!entry) return;
    const copy = asNewTool(entry.tool);
    const { record } = await tools.addVersion({ tool: copy, label: `Added from the community (${entry.title} by ${entry.ownerName})`, kind: "copied", basedOn: entry.id });
    navigate(`/t/${record.id}`);
  }

  async function report(reason: string) {
    if (!entry) return;
    await community.report({ publishedId: entry.id, reporterId: user.id, reason });
    setReporting(false);
    setMessage("Thanks. The report went to the people who run Practice Lab; they'll review the tool.");
  }

  return (
    <main className="page tool-page">
      <div className="tool-head">
        <div>
          <p className="crumbs"><Link to="/community">Community</Link> / {entry.category}</p>
          <h1 data-testid="community-title">{entry.title}</h1>
          <p className="muted">{entry.description}</p>
          <p className="muted small">
            Shared by <strong>{entry.ownerName}</strong> · version {entry.version} · {new Date(entry.updatedAt).toLocaleDateString()}{" "}
            <PermissionBadges permissions={entry.tool.manifest.permissions} />
          </p>
        </div>
        <div className="row">
          {mine ? (
            // Your own published tool: you edit the original, which you can republish.
            <>
              <Link to={`/t/${entry.toolId}/edit`} className="button primary" data-testid="edit-original">Edit your original</Link>
              <Link to={`/t/${entry.toolId}`} className="button">Open in your library</Link>
            </>
          ) : copy ? (
            <>
              <Link to={`/t/${copy.id}`} className="button primary" data-testid="open-copy">Open your copy</Link>
              <button type="button" data-testid="add-to-library" onClick={() => void addToLibrary()}>Add another copy</button>
            </>
          ) : (
            <button type="button" className="primary" data-testid="add-to-library" onClick={() => void addToLibrary()}>Add a copy to my library</button>
          )}
          {!mine && community.canWrite(user) && !reporting && <button type="button" className="link" data-testid="report" onClick={() => { setMessage(""); setReporting(true); }}>Report</button>}
        </div>
        <p className="muted small" style={{ flexBasis: "100%", margin: 0 }}>
          {mine
            ? "You published this. Edit your original, then choose which version is public from its page."
            : "A copy is yours to change. The published original stays as its creator made it."}
        </p>
      </div>
      {reporting && <ReportForm onSend={report} onCancel={() => setReporting(false)} />}
      {message && <p className="banner" role="status">{message}</p>}
      <ToolIntro permissions={entry.tool.manifest.permissions} instructions={entry.tool.manifest.instructions} />
      <div className="tool-stage">
        <ToolFrame tool={entry.tool} theme={theme} progress={progress} storageKey={`community:${entry.id}`} />
      </div>
      <Ratings toolKey={communityKey(entry.id)} ownerId={entry.ownerId} />
    </main>
  );
}
