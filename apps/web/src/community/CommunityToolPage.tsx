import { LoadingStatus } from "../ui/LoadingStatus";
import { Suspense, useEffect, useState } from "react";
import { lazyChunk } from "../app/chunk-recovery";
import { IS_NATIVE } from "../platform";
import { Link, useNavigate, useParams } from "react-router";
import { useServices } from "../app/services";
import { useTheme } from "../app/theme";
import { usePageMeta } from "../app/page-meta";
import { ToolFrame } from "../sandbox/ToolFrame";
import type { Excerpt } from "@practice-lab/protocol";
import { usePassageSlot } from "../excerpts/passage-slot";
import { useKeepScore } from "../tool/KeepScore";
import { communityImageUrl, communityKey, searchIndexable, type PublishedTool, type RatingSummary } from "../services/community";
import { asNewTool, showableImage } from "../services/tools";
import { ToolIntro } from "../tool/ToolIntro";
import { PermissionBadges } from "../tool/PermissionBadges";
import { useCountOpened } from "../tool/useCountOpened";
import { Ratings } from "./Ratings";
import { ReportForm } from "./ReportForm";
import type { ToolRecord } from "../services/tools";
import { Icon } from "../app/icons";
import { classes } from "../app/classes";
import { Badge, Button, ButtonLink, Card, Notice, PageHeader } from "../ui";
import { useDeleteTool } from "../tool/useDeleteTool";
import styles from "./CommunityToolPage.module.css";

const c = classes(styles);

const RelatedPractice = lazyChunk(() => import("../library/RelatedPractice"), (m) => m.RelatedPractice);

/** A day as YYYY-MM-DD (UTC), for <time> and the sitemap's lastmod. */
const isoDay = (time: number) => new Date(time).toISOString().slice(0, 10);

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
  const [rating, setRating] = useState<RatingSummary | null>(null);
  // A reported tool stays public but out of search until an admin has reviewed it.
  const [reviewing, setReviewing] = useState(false);
  const indexable = entry !== null && (entry === undefined || (searchIndexable(entry) && !reviewing));
  // A tool with a picture gives search results and link previews that picture, served by the Worker as a .jpg.
  const image = entry && showableImage(entry.image) ? communityImageUrl(entry.id) : undefined;
  usePageMeta(entry ? `${entry.title} | Practice Lab community` : "Practice Lab community", entry?.description ?? "", { index: indexable, ...(image ? { image } : {}) });
  useCountOpened(Boolean(entry), analytics);
  // Signed out, a finished score asks to sign in rather than staying on the device without a word.
  const keepScore = useKeepScore(publishedId ? `community:${publishedId}` : null);
  // Tools that take a passage of music (Tab Riff Trainer): Import and Paste tab, as on the template page.
  // Undefined until the picker has read the saved choice.
  const [excerpt, setExcerpt] = useState<Excerpt | null | undefined>(undefined);
  const passage = usePassageSlot(entry?.tool.manifest.excerpt ? `community:${entry.id}` : null, setExcerpt);

  useEffect(() => {
    let live = true;
    // Both before the page shows, so the pre-render reads the review state with the entry.
    void Promise.all([community.get(publishedId), community.underReview(publishedId).catch(() => false)])
      .then(([found, review]) => { if (live) { setReviewing(review); setEntry(found); } })
      .catch(() => live && setEntry(null));
    return () => { live = false; };
  }, [community, publishedId]);

  useEffect(() => {
    let live = true;
    void tools.list().then((list) => live && setCopy(list.find((t) => t.basedOn === publishedId) ?? null)).catch(() => {});
    return () => { live = false; };
  }, [tools, publishedId]);

  // Your own published tool, when its original is still in your library: it can be deleted from here.
  const [original, setOriginal] = useState<ToolRecord | null>(null);
  const { deleteTool, dialog: deleteDialog } = useDeleteTool();
  const ownerToolId = entry && entry.ownerId === user.id ? entry.toolId : null;
  useEffect(() => {
    setOriginal(null);
    if (!ownerToolId) return;
    let live = true;
    void tools.get(ownerToolId).then((record) => live && setOriginal(record)).catch(() => {});
    return () => { live = false; };
  }, [tools, ownerToolId]);

  if (entry === undefined) return <main className="page" />;
  if (entry === null) {
    return (
      <main className="page narrow">
        <PageHeader title="Not found" lede={<>This tool isn't published any more. <Link to="/community">Back to the community</Link>.</>} />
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
    setReviewing(true);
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
      {deleteDialog}
      <p className={c("crumbs back")}><Link to="/community"><Icon name="arrow" size={16} /> Back to the community</Link></p>
      {/* The data-* attributes are what the build's pre-render reads for the page's structured data and sitemap date. */}
      <Card as="article" pad="lg" className={c("head")} data-testid="community-entry"
        data-indexable={String(indexable)} data-under-review={String(reviewing)} data-category={entry.category} data-instrument={entry.instrument ?? ""}
        data-level={entry.level ?? ""} data-version={entry.version} data-published={isoDay(entry.publishedAt)} data-updated={isoDay(entry.updatedAt)}
        data-rating-average={rating?.average ?? ""} data-rating-count={rating?.count ?? ""}
        data-owner={entry.ownerName === "(unknown)" ? "" : entry.ownerName}>
        <div className={c("pills")}>
          <Badge>{entry.category}</Badge>
          {tags.map((tag) => <Badge key={tag}>{tag}</Badge>)}
          {mine && <Badge tone="accent">Yours</Badge>}
        </div>
        <h1 data-testid="community-title">{entry.title}</h1>
        <p className="lede">{entry.description}</p>
        <p className={c("byline")}>
          by {mine ? "you" : entry.ownerName} · version {entry.version} · updated <time dateTime={isoDay(entry.updatedAt)}>{new Date(entry.updatedAt).toLocaleDateString()}</time>
        </p>
        <PermissionBadges permissions={entry.tool.manifest.permissions} />
        <div className={c("actions")}>
          {mine ? (
            // Your own published tool: you edit the original, which you can republish.
            <>
              {!IS_NATIVE && <ButtonLink to={`/t/${entry.toolId}/edit`} variant="primary" size="lg" data-testid="edit-original">Edit your original</ButtonLink>}
              <ButtonLink to={`/t/${entry.toolId}`} size="lg">Open in your library</ButtonLink>
              {original && (
                <Button variant="danger" size="lg" data-testid="delete-tool"
                  onClick={() => void deleteTool(original).then((ok) => ok && navigate("/tools"))}>Delete</Button>
              )}
            </>
          ) : copy ? (
            <>
              <ButtonLink to={`/t/${copy.id}`} size="lg" data-testid="open-copy">Open your copy</ButtonLink>
              <Button size="lg" data-testid="add-to-library" icon={<Icon name="plus" size={18} />} onClick={() => void addToLibrary()}>Add another copy</Button>
            </>
          ) : (
            // Secondary, so the tool below stays the first thing to use; the title says what a copy is.
            <Button size="lg" data-testid="add-to-library" title={COPY_NOTE} icon={<Icon name="plus" size={18} />} onClick={() => void addToLibrary()}>Add a copy to my library</Button>
          )}
          <Button variant="ghost" size="lg" icon={<Icon name="link" size={18} />} onClick={() => void copyLink()}>{copied ? "Link copied" : "Copy link"}</Button>
          {!mine && community.canWrite(user) && !reporting && (
            <Button variant="ghost" size="lg" data-testid="report" icon={<Icon name="flag" size={18} />} onClick={() => { setMessage(""); setReporting(true); }}>Report</Button>
          )}
        </div>
        {mine && <p className={c("note")}>You published this. Edit your original, then choose which version is public from its page.</p>}
      </Card>
      {reporting && <ReportForm onSend={report} onCancel={() => setReporting(false)} />}
      {message && <Notice role="status">{message}</Notice>}
      <ToolIntro permissions={entry.tool.manifest.permissions} instructions={entry.tool.manifest.instructions} />
      {passage.home}
      <div className="tool-stage">
        {keepScore.ready && (!entry.tool.manifest.excerpt || excerpt !== undefined)
          ? <ToolFrame tool={entry.tool} theme={theme} progress={progress} storageKey={`community:${entry.id}`}
            excerpt={excerpt ?? null} onFullPageSlot={passage.onFullPageSlot}
            onEvent={keepScore.onEvent} onActivity={keepScore.onActivity} />
          : <LoadingStatus>Loading the tool…</LoadingStatus>}
      </div>
      {keepScore.prompt}
      <Ratings toolKey={communityKey(entry.id)} ownerId={entry.ownerId} onChange={setRating} />
      {!IS_NATIVE && <Suspense fallback={null}><RelatedPractice category={entry.category} instrument={entry.instrument} /></Suspense>}
    </main>
  );
}
