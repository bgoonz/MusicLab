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

/** One published tool: practice with it, rate it, add it to your library, or report it. */
export function CommunityToolPage() {
  const { publishedId = "" } = useParams();
  const { community, tools, progress, user, analytics } = useServices();
  const { theme } = useTheme();
  const navigate = useNavigate();
  const [entry, setEntry] = useState<PublishedTool | null | undefined>(undefined);
  const [message, setMessage] = useState("");
  usePageMeta(entry ? `${entry.title} | Practice Lab community` : "Practice Lab community", entry?.description ?? "", { index: entry !== null });
  useCountOpened(Boolean(entry), analytics);

  useEffect(() => {
    void community.get(publishedId).then(setEntry).catch(() => setEntry(null));
  }, [community, publishedId]);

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

  async function report() {
    if (!entry) return;
    const reason = window.prompt("What's wrong with this tool? (It goes to the people who run Practice Lab.)");
    if (!reason?.trim()) return;
    try {
      await community.report({ publishedId: entry.id, reporterId: user.id, reason: reason.trim() });
      setMessage("Thanks, it's been reported.");
    } catch (error) {
      setMessage(`Couldn't send the report: ${(error as Error).message}`);
    }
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
            <Link to={`/t/${entry.toolId}`} className="button">Open your copy</Link>
          ) : (
            <button type="button" className="primary" data-testid="add-to-library" onClick={() => void addToLibrary()}>Add to my library</button>
          )}
          {!mine && community.canWrite(user) && <button type="button" className="link" onClick={() => void report()}>Report</button>}
        </div>
      </div>
      {message && <p className="banner" role="status">{message}</p>}
      <ToolIntro permissions={entry.tool.manifest.permissions} instructions={entry.tool.manifest.instructions} />
      <div className="tool-stage">
        <ToolFrame tool={entry.tool} theme={theme} progress={progress} />
      </div>
      <Ratings toolKey={communityKey(entry.id)} ownerId={entry.ownerId} />
    </main>
  );
}
