import { useEffect, useState } from "react";
import { IS_NATIVE } from "../platform";
import { Link, useNavigate, useParams } from "react-router";
import { useServices } from "../app/services";
import { useTheme } from "../app/theme";
import { usePageMeta } from "../app/page-meta";
import { ToolFrame } from "../sandbox/ToolFrame";
import { communityImageUrl, communityKey, type PublishedTool } from "../services/community";
import { asNewTool, showableImage } from "../services/tools";
import { ToolIntro } from "../tool/ToolIntro";
import { PermissionBadges } from "../tool/PermissionBadges";
import { useCountOpened } from "../tool/useCountOpened";
import { Ratings } from "./Ratings";
import { ReportForm } from "./ReportForm";
import type { ToolRecord } from "../services/tools";
import { Icon } from "../app/icons";
import { classes } from "../app/classes";
import styles from "./CommunityToolPage.module.css";

const c = classes(styles);

const COPY_NOTE = "A copy is yours to change. The published original stays as its creator made it.";

/** One published tool: practice with it, rate it, add it to your library, or report it. */
export function CommunityToolPage() {
  const { publishedId = "" } = useParams();
  const { community, tools, progress, user, analytics } = useServices();
  const { theme } = useTheme();
  const navigate = useNavigate();
  const [entry, setEntry] = useState<PublishedTool | null | undefined>(undefined);
  const [message, setMessage] = useState("");
  const [reporting, setReporting] = useState(false);
  const [copied, setCopied] = useState(false);
  // Your own copy of this tool, if you added one before.
  const [copy, setCopy] = useState<ToolRecord | null>(null);
  // A tool with a picture gives search results and link previews that picture, served by the Worker as a .jpg.
  const image = entry && showableImage(entry.image) ? communityImageUrl(entry.id) : undefined;
  usePageMeta(entry ? `${entry.title} | Practice Lab community` : "Practice Lab community", entry?.description ?? "", { index: entry !== null, ...(image ? { image } : {}) });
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

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(location.href);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  const tags = [entry.instrument, entry.level].filter(Boolean) as string[];

  return (
    <main className="page tool-page">
      <p className={c("crumbs back")}><Link to="/community"><Icon name="arrow" size={16} /> Back to the community</Link></p>
      <article className={c("head")}>
        <div className={c("pills")}>
          <span className={c("pill dark")}>{entry.category}</span>
          {tags.map((tag) => <span key={tag} className={c("pill")}>{tag}</span>)}
          {mine && <span className={c("pill yours")}>Yours</span>}
        </div>
        <h1 data-testid="community-title">{entry.title}</h1>
        <p className={c("description")}>{entry.description}</p>
        <p className={c("byline")}>
          by {mine ? "you" : entry.ownerName} · version {entry.version} · updated {new Date(entry.updatedAt).toLocaleDateString()}
        </p>
        <PermissionBadges permissions={entry.tool.manifest.permissions} />
        <div className={c("actions")}>
          {mine ? (
            // Your own published tool: you edit the original, which you can republish.
            <>
              {!IS_NATIVE && <Link to={`/t/${entry.toolId}/edit`} className={c("button primary")} data-testid="edit-original">Edit your original</Link>}
              <Link to={`/t/${entry.toolId}`} className={c("button")}>Open in your library</Link>
            </>
          ) : copy ? (
            <>
              <Link to={`/t/${copy.id}`} className={c("button")} data-testid="open-copy">Open your copy</Link>
              <button type="button" data-testid="add-to-library" onClick={() => void addToLibrary()}><Icon name="plus" size={18} /> Add another copy</button>
            </>
          ) : (
            // Secondary, so the tool below stays the first thing to use; the title says what a copy is.
            <button type="button" data-testid="add-to-library" title={COPY_NOTE} onClick={() => void addToLibrary()}><Icon name="plus" size={18} /> Add a copy to my library</button>
          )}
          <button type="button" className={c("ghost")} onClick={() => void copyLink()}><Icon name="link" size={18} /> {copied ? "Link copied" : "Copy link"}</button>
          {!mine && community.canWrite(user) && !reporting && (
            <button type="button" className={c("ghost")} data-testid="report" onClick={() => { setMessage(""); setReporting(true); }}><Icon name="flag" size={18} /> Report</button>
          )}
        </div>
        {mine && <p className={c("note")}>You published this. Edit your original, then choose which version is public from its page.</p>}
      </article>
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
