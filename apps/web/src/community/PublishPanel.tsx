import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useServices } from "../app/services";
import { communityKey, publicName, publishedId, type PublishedTool, type RatingSummary } from "../services/community";
import type { ToolRecord, ToolVersionRecord } from "../services/tools";
import { RatingBadge } from "./Ratings";

/**
 * On a tool you built: publish the version you're looking at to the community, update it, or take
 * it down. Shows its rating once published.
 */
export function PublishPanel({ record, version }: { record: ToolRecord; version: ToolVersionRecord }) {
  const { community, user, auth } = useServices();
  const id = publishedId(user.id, record.id);
  const [published, setPublished] = useState<PublishedTool | null | undefined>(undefined);
  const [summary, setSummary] = useState<RatingSummary | null>(null);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(publicName(user));
  const [state, setState] = useState<{ kind: "idle" | "busy" } | { kind: "error"; message: string }>({ kind: "idle" });

  useEffect(() => {
    let live = true;
    void community.get(id).then((entry) => {
      if (!live) return;
      setPublished(entry);
      if (entry) void community.summary(communityKey(entry.id)).then((s) => live && setSummary(s));
    }).catch(() => live && setPublished(null));
    return () => { live = false; };
  }, [community, id]);

  if (published === undefined) return null;

  if (!community.canWrite(user)) {
    return (
      <p className="publish-panel muted small">
        <button type="button" className="link" onClick={() => void auth.signIn().catch(() => {})}>Sign in</button> to share this tool with the community.
      </p>
    );
  }

  async function publish() {
    setState({ kind: "busy" });
    try {
      const entry = await community.publish({
        id,
        ownerId: user.id,
        ownerName: name.trim().slice(0, 40) || publicName(user),
        toolId: record.id,
        version: version.number,
        title: version.tool.manifest.title,
        description: version.tool.manifest.description,
        category: version.tool.manifest.category,
        tool: version.tool,
      });
      setPublished(entry);
      setOpen(false);
      setState({ kind: "idle" });
    } catch (error) {
      setState({ kind: "error", message: (error as Error).message });
    }
  }

  async function unpublish() {
    if (!window.confirm("Take this tool out of the community? Ratings stay attached in case you publish it again.")) return;
    setState({ kind: "busy" });
    await community.unpublish(id);
    setPublished(null);
    setState({ kind: "idle" });
  }

  return (
    <div className="publish-panel" data-testid="publish-panel">
      {published ? (
        <div className="row">
          <span className="small">
            <strong>Published</strong> (version {published.version}) as {published.ownerName} · <RatingBadge summary={summary} />
          </span>
          <Link to={`/community/${published.id}`} className="button" data-testid="view-published">View in community</Link>
          {published.version !== version.number && (
            <button type="button" disabled={state.kind === "busy"} onClick={() => void publish()}>Publish version {version.number} instead</button>
          )}
          <button type="button" className="danger" disabled={state.kind === "busy"} onClick={() => void unpublish()}>Unpublish</button>
        </div>
      ) : open ? (
        <form className="publish-form" onSubmit={(event) => { event.preventDefault(); void publish(); }}>
          <p className="small">
            Anyone will be able to open, use and copy version {version.number} of <strong>{version.tool.manifest.title}</strong>: its title,
            description and code. Your saved progress and other versions stay private.
          </p>
          <label>
            <span className="small">Show my name as</span>
            <input type="text" maxLength={40} value={name} data-testid="publish-name" onChange={(event) => setName(event.target.value)} />
          </label>
          <div className="row">
            <button type="submit" className="primary" data-testid="confirm-publish" disabled={state.kind === "busy"}>Publish</button>
            <button type="button" onClick={() => setOpen(false)}>Cancel</button>
          </div>
        </form>
      ) : (
        <button type="button" data-testid="publish" onClick={() => setOpen(true)}>Publish to community</button>
      )}
      {state.kind === "error" && <p className="error small" role="alert">Couldn't publish: {state.message}</p>}
    </div>
  );
}
