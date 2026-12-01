import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useServices } from "../app/services";
import { usePageMeta } from "../app/page-meta";
import type { PublishedTool } from "../services/community";
import {
  POST_LIMITS, addComment, deleteComment, deletePost, getPost, getProfileByUid, hasLiked, likeCount, listComments, newPostId, publishedBy, savePost, setLiked,
  threadComments, youtubeId, type Post, type PostComment, type PublicProfile,
} from "../services/public-profiles";
import { classes } from "../app/classes";

const c = classes();

/** /posts/:postId: one post with its tools, likes and comments. */
export function PostPage() {
  const { postId = "" } = useParams();
  const { db, user, auth, community } = useServices();
  const navigate = useNavigate();
  const [post, setPost] = useState<Post | null | undefined>(undefined);
  const [tools, setTools] = useState<PublishedTool[]>([]);
  const [likes, setLikes] = useState(0);
  const [liked, setLikedState] = useState(false);
  const [comments, setComments] = useState<PostComment[]>([]);
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<string | null>(null);
  usePageMeta(post ? `${post.title} | ${post.displayName} | Practice Lab` : "Post | Practice Lab", post?.body.slice(0, 150) ?? "", { index: post?.status === "published" });

  useEffect(() => {
    if (!db) { setPost(null); return; }
    let live = true;
    void getPost(db, postId).then(async (found) => {
      if (!live) return;
      setPost(found);
      if (!found) return;
      const [count, mine, list, entries] = await Promise.all([
        likeCount(db, postId).catch(() => 0),
        user.isGuest ? Promise.resolve(false) : hasLiked(db, postId, user.id).catch(() => false),
        listComments(db, postId).catch(() => []),
        Promise.all(found.toolIds.map((id) => community.get(id).catch(() => null))),
      ]);
      if (!live) return;
      setLikes(count);
      setLikedState(mine);
      setComments(list);
      setTools(entries.filter((e): e is PublishedTool => Boolean(e)));
    }).catch(() => live && setPost(null));
    return () => { live = false; };
  }, [db, postId, user, community]);

  if (post === undefined) return <main className={c("page")} />;
  if (!post || !db) return <main className={c("page narrow")}><h1>Post not found</h1><p><Link to="/discover">Discover</Link></p></main>;

  const mine = post.uid === user.id;
  const video = youtubeId(post.youtube);

  async function toggleLike() {
    if (!db || user.isGuest) return;
    await setLiked(db, postId, user.id, !liked);
    setLikedState(!liked);
    setLikes((n) => n + (liked ? -1 : 1));
  }

  async function comment() {
    if (!db || !draft.trim()) return;
    const added = await addComment(db, postId, { uid: user.id, name: user.name.slice(0, 40), text: draft, parentId: replyTo });
    setComments((list) => [...list, added]);
    setDraft("");
    setReplyTo(null);
  }

  const canRemove = (comment: PostComment) => comment.uid === user.id || mine;

  return (
    <main className={c("page narrow")} data-testid="post">
      <p className={c("crumbs")}><Link to={`/u/${post.username}`}>{post.displayName}</Link></p>
      <h1>{post.title}</h1>
      <p className={c("muted small")}>
        {new Date(post.createdAt).toLocaleDateString(undefined, { dateStyle: "medium" })}
        {post.status === "draft" && " · Draft (only you can see it)"}
      </p>
      {mine && (
        <p className={c("row")}>
          <Link to={`/posts/${post.id}/edit`} className={c("button")}>Edit</Link>
          <button type="button" className={c("danger")} onClick={() => { if (window.confirm("Delete this post and its comments?")) void deletePost(db, post.id).then(() => navigate(`/u/${post.username}`)); }}>Delete</button>
        </p>
      )}
      {post.body.split(/\n{2,}/).map((paragraph, i) => <p key={i} style={{ whiteSpace: "pre-line" }}>{paragraph}</p>)}
      {video && (
        <p><a href={`https://www.youtube.com/watch?v=${video}`} target="_blank" rel="noopener noreferrer nofollow">Watch on YouTube</a></p>
      )}
      {tools.length > 0 && (
        <div className={c("cards")}>
          {tools.map((tool) => (
            <Link key={tool.id} to={`/community/${tool.id}`} className={c("card")}>
              <span className={c("card-category")}>{tool.category}</span>
              <strong>{tool.title}</strong>
              <span className={c("card-description")}>{tool.description}</span>
            </Link>
          ))}
        </div>
      )}
      <p className={c("row")}>
        <button type="button" aria-pressed={liked} disabled={user.isGuest} data-testid="like" onClick={() => void toggleLike()}>{liked ? "♥ Liked" : "♡ Like"}</button>
        <span className={c("muted small")}>{likes} {likes === 1 ? "like" : "likes"}{user.isGuest ? " · sign in to like and comment" : ""}</span>
      </p>

      <section aria-labelledby="comments-title">
        <h2 id="comments-title">Comments ({comments.length})</h2>
        <ul data-testid="comments">
          {threadComments(comments).map(({ comment, replies }) => (
            <li key={comment.id}>
              <CommentLine comment={comment} canRemove={canRemove(comment)} onReply={user.isGuest ? undefined : () => setReplyTo(comment.id)}
                onRemove={() => void deleteComment(db, postId, comment.id).then(() => setComments((list) => list.filter((x) => x.id !== comment.id && x.parentId !== comment.id)))} />
              {replies.length > 0 && (
                <ul>
                  {replies.map((reply) => (
                    <li key={reply.id}>
                      <CommentLine comment={reply} canRemove={canRemove(reply)} onRemove={() => void deleteComment(db, postId, reply.id).then(() => setComments((list) => list.filter((x) => x.id !== reply.id)))} />
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
        {!user.isGuest ? (
          <form onSubmit={(event) => { event.preventDefault(); void comment(); }} style={{ display: "grid", gap: 6 }}>
            {replyTo && <span className={c("small")}>Replying to {comments.find((x) => x.id === replyTo)?.name} <button type="button" className={c("link")} onClick={() => setReplyTo(null)}>Cancel</button></span>}
            <textarea rows={2} maxLength={POST_LIMITS.comment} value={draft} placeholder="Add a comment" aria-label="Comment" data-testid="comment-text" onChange={(event) => setDraft(event.target.value)} />
            <span><button type="submit" disabled={!draft.trim()} data-testid="comment-send">Comment</button></span>
          </form>
        ) : auth.canSignIn ? <p><button type="button" className={c("link")} onClick={() => void auth.signIn().catch(() => {})}>Sign in</button> to comment.</p> : null}
      </section>
    </main>
  );
}

function CommentLine({ comment, canRemove, onReply, onRemove }: { comment: PostComment; canRemove: boolean; onReply?: () => void; onRemove: () => void }) {
  return (
    <div>
      <strong>{comment.name}</strong> <span className={c("muted small")}>{new Date(comment.createdAt).toLocaleDateString()}</span>
      <div style={{ whiteSpace: "pre-line" }}>{comment.text}</div>
      <span className={c("row small")}>
        {onReply && <button type="button" className={c("link")} onClick={onReply}>Reply</button>}
        {canRemove && <button type="button" className={c("link")} onClick={onRemove}>Delete</button>}
      </span>
    </div>
  );
}

/** /posts/new and /posts/:postId/edit: write or change a post. */
export function PostEditorPage() {
  const { postId } = useParams();
  const { db, user } = useServices();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<PublicProfile | null | undefined>(undefined);
  const [post, setPost] = useState<Post | null>(null);
  const [myTools, setMyTools] = useState<PublishedTool[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  usePageMeta(postId ? "Edit post | Practice Lab" : "New post | Practice Lab", "", { index: false });

  useEffect(() => {
    if (!db || user.isGuest) { setProfile(null); return; }
    let live = true;
    void (async () => {
      const found = await getProfileByUid(db, user.id);
      if (!live) return;
      setProfile(found);
      if (!found) return;
      setMyTools(await publishedBy(db, user.id));
      const existing = postId ? await getPost(db, postId) : null;
      if (!live) return;
      const now = Date.now();
      setPost(existing && existing.uid === user.id ? existing : {
        id: newPostId(), uid: user.id, username: found.username, displayName: found.displayName,
        title: "", body: "", toolIds: [], youtube: "", status: "draft", createdAt: now, updatedAt: now,
      });
    })();
    return () => { live = false; };
  }, [db, user, postId]);

  if (profile === undefined) return <main className={c("page")} />;
  if (!profile) return <main className={c("page narrow")}><h1>Posts</h1><p className={c("muted")}>Make a <Link to="/profile">public profile</Link> first; posts appear on it.</p></main>;
  if (!post) return <main className={c("page")} />;

  async function save(status: Post["status"]) {
    if (!db || !post) return;
    setBusy(true);
    setError("");
    try {
      const saved = await savePost(db, { ...post, status, username: profile!.username, displayName: profile!.displayName });
      navigate(`/posts/${saved.id}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  const set = <K extends keyof Post>(key: K, value: Post[K]) => setPost({ ...post, [key]: value });

  return (
    <main className={c("page narrow")}>
      <p className={c("crumbs")}><Link to={`/u/${profile.username}`}>Your profile</Link></p>
      <h1>{postId ? "Edit post" : "New post"}</h1>
      <label><span>Title</span><input type="text" maxLength={POST_LIMITS.title} value={post.title} data-testid="post-title" onChange={(event) => set("title", event.target.value)} /></label>
      <label><span>Post</span><textarea rows={10} maxLength={POST_LIMITS.body} value={post.body} data-testid="post-body" placeholder="What you're working on, a practice tip, how a tool helped…" onChange={(event) => set("body", event.target.value)} /></label>
      <label><span>YouTube link (optional)</span><input type="url" value={post.youtube} placeholder="https://youtu.be/…" onChange={(event) => set("youtube", event.target.value)} /></label>
      {post.youtube && !youtubeId(post.youtube) && <p className={c("error small")}>That isn't a YouTube link; it won't be shown.</p>}
      {myTools.length > 0 && (
        <fieldset>
          <legend className={c("small")}>Attach your published tools (up to {POST_LIMITS.tools})</legend>
          {myTools.map((tool) => (
            <label key={tool.id} className={c("row small")}>
              <input type="checkbox" checked={post.toolIds.includes(tool.id)} disabled={!post.toolIds.includes(tool.id) && post.toolIds.length >= POST_LIMITS.tools}
                onChange={(event) => set("toolIds", event.target.checked ? [...post.toolIds, tool.id] : post.toolIds.filter((id) => id !== tool.id))} />
              {tool.title}
            </label>
          ))}
        </fieldset>
      )}
      <div className={c("row")}>
        <button type="button" className={c("primary")} disabled={busy || !post.title.trim()} data-testid="post-publish" onClick={() => void save("published")}>Publish</button>
        <button type="button" disabled={busy || !post.title.trim()} onClick={() => void save("draft")}>Save draft</button>
      </div>
      {error && <p className={c("error")} role="alert">{error}</p>}
    </main>
  );
}
