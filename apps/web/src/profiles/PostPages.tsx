import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useServices } from "../app/services";
import { Ratings } from "../community/Ratings";
import { CommunityToolCards } from "./CommunityToolCards";
import { canBlock, useBlockPerson, useBlocking } from "../community/blocking";
import { FORMER_OWNER_ID, postKey } from "../services/community/community";
import { usePageMeta } from "../app/page-meta";
import type { PublishedTool } from "../services/community/community";
import {
  NoProfileError,
  POST_LIMITS,
  ProfileProblem,
  addComment,
  deleteComment,
  deletePost,
  getPost,
  getProfileByUid,
  listComments,
  newPostId,
  publishedBy,
  savePost,
  threadComments,
  youtubeId,
  type Post,
  type PostComment,
  type PublicProfile,
} from "../services/community/public-profiles";
import { classes } from "../app/interaction/classes";
import { Text } from "../app/text/RichText";
import { useConfirm } from "../app/interaction/dialogs/ConfirmDialog";
import { Button, ButtonLink, Field, PageHeader } from "../ui";
import styles from "./Profiles.module.css";
import {
  LoadFailed,
  NotFoundPage,
  PageLoadFailed,
  PageLoading,
  pageRead,
  useSlow,
} from "../app/load";
import { ActionError, useAction, useSignIn } from "../app/interaction/action";
import { explainActionError } from "../app/load-state";
import { useLeaveWarning } from "../app/frame/leave-warning";
import { t, intlLocale } from "../i18n";
import { writeScene } from "../art/pages";

const c = classes(styles);

/** /posts/:postId: one post with its tools, ratings out of 10 (like tools) and comments. */
export function PostPage() {
  const { confirm, dialog } = useConfirm();
  const { postId = "" } = useParams();
  const { db, user, auth, community } = useServices();
  const navigate = useNavigate();
  const [post, setPost] = useState<Post | null | undefined>(undefined);
  const [tools, setTools] = useState<PublishedTool[]>([]);
  const [comments, setComments] = useState<PostComment[]>([]);
  // A failed read says why and offers Retry, never "not found" (pass 3, B1).
  const [loadError, setLoadError] = useState<unknown>(null);
  // The post is here but its comments or tools aren't: said, never shown as none.
  const [partError, setPartError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);
  const retry = () => setAttempt((n) => n + 1);
  const slow = useSlow(post === undefined && !loadError, attempt);
  const removing = useAction();
  const { signIn, error: signInError } = useSignIn();
  const [draft, setDraft] = useState("");
  // Whether you have a public profile: a comment carries its name (undefined while it's being read).
  const [hasProfile, setHasProfile] = useState<boolean | undefined>(undefined);
  const commenting = useAction();
  const uncommenting = useAction();
  const [replyTo, setReplyTo] = useState<string | null>(null);
  // People you blocked: their post, and their comments, are hidden from you (blocking.tsx).
  const { isBlocked, unblock } = useBlocking();
  const { dialog: blockDialog, askToBlock } = useBlockPerson();
  usePageMeta(
    post
      ? `${post.title} | ${post.displayName} | Practice Lab`
      : "Post | Practice Lab",
    post?.body.slice(0, 150) ?? "",
    { index: post?.status === "published" },
  );

  useEffect(() => {
    let live = true;
    setHasProfile(undefined);
    if (db && !user.isGuest)
      // A failed read leaves the form up: sending says what went wrong.
      void getProfileByUid(db, user.id)
        .then((found) => live && setHasProfile(Boolean(found)))
        .catch(() => live && setHasProfile(true));
    return () => {
      live = false;
    };
  }, [db, user]);

  const shownPost = useRef<string | undefined>(undefined);
  useEffect(() => {
    let live = true;
    // Another post opened in the same page: never show the last one's comments and tools under it.
    // A re-read of this one (signing in, Retry) keeps it on screen.
    if (shownPost.current !== postId) {
      setPost(undefined);
      setComments([]);
      setTools([]);
      // Nor what was being written to it.
      setDraft("");
      setReplyTo(null);
    }
    shownPost.current = postId;
    setLoadError(null);
    setPartError(null);
    // Without accounts on this copy of the app there are no posts: the read answers "none".
    void pageRead(() => (db ? getPost(db, postId) : Promise.resolve(null)))
      .then(async (found) => {
        if (!live) return;
        setPost(found);
        if (!found || !db) return;
        const [list, ...entries] = await Promise.allSettled([
          listComments(db, postId),
          ...found.toolIds.map((id) => community.get(id)),
        ]);
        if (!live) return;
        if (list.status === "fulfilled") setComments(list.value);
        setTools(
          entries.flatMap((e) =>
            e.status === "fulfilled" && e.value ? [e.value] : [],
          ),
        );
        const failed = [list, ...entries].find((e) => e.status === "rejected");
        if (failed) setPartError(failed.reason ?? new Error("No answer"));
      })
      .catch((e: unknown) => live && setLoadError(e ?? new Error("No answer")));
    return () => {
      live = false;
    };
  }, [db, postId, user, community, attempt]);

  const back = { to: "/discover", label: t("Discover musicians") };
  if (loadError)
    return <PageLoadFailed error={loadError} onRetry={retry} back={back} />;
  if (post === undefined) return <PageLoading slow={slow} onRetry={retry} />;
  if (!post || !db)
    return (
      <NotFoundPage
        detail={t("This post may have been deleted, or it isn't public.")}
        back={back}
      />
    );

  const mine = post.uid === user.id;
  if (!mine && isBlocked(post.uid)) {
    return (
      <main className={c("page narrow")} data-testid="post-blocked">
        <PageHeader
          title="You blocked this person"
          lede={
            <>
              Their posts, tools and comments are hidden from you.{" "}
              <Link to="/community">Back to the community</Link>.
            </>
          }
        />
        <p>
          <Button data-testid="unblock" onClick={() => void unblock(post.uid)}>
            Unblock {post.displayName}
          </Button>
        </p>
      </main>
    );
  }
  const shownComments = comments.filter((x) => !isBlocked(x.uid));
  const blockFor = (x: PostComment) =>
    canBlock(x.uid, user.id) ? () => void askToBlock(x.uid, x.name) : undefined;
  const video = youtubeId(post.youtube);

  async function comment() {
    if (!db || !draft.trim()) return;
    const added = await addComment(db, postId, {
      uid: user.id,
      text: draft,
      parentId: replyTo,
    }).catch((error: unknown) => {
      if (!(error instanceof NoProfileError)) throw error;
      // The page then says to make a profile, in place of the form.
      setHasProfile(false);
      return null;
    });
    // Sent, but another post is open by now.
    if (!added || shownPost.current !== postId) return;
    setComments((list) => [...list, added]);
    setDraft("");
    setReplyTo(null);
  }

  async function removeComment({ id, uid }: PostComment) {
    if (!db) return;
    const answered = comments.some((x) => x.parentId === id);
    if (
      (uid !== user.id || answered) &&
      !(await confirm({
        title: t("Delete this comment?"),
        body: (
          <p>
            {answered
              ? t("Its replies go too. It can't be undone.")
              : t("It can't be undone.")}
          </p>
        ),
        action: t("Delete comment"),
      }))
    )
      return;
    void uncommenting.run(async () => {
      await deleteComment(db, postId, id);
      setComments((list) =>
        list.filter((x) => x.id !== id && x.parentId !== id),
      );
      // A reply being written to it has nothing to answer any more.
      setReplyTo((to) => (to === id ? null : to));
    }, t("Couldn't delete the comment."));
  }

  // A draft takes no comments (firestore.rules), not even its writer's.
  const open = post.status === "published";
  const canRemove = (comment: PostComment) => comment.uid === user.id || mine;

  return (
    <main className={c("page narrow")} data-testid="post">
      {dialog}
      {blockDialog}
      <PageHeader
        crumbs={[{ label: post.displayName, to: `/u/${post.username}` }]}
        title={post.title}
      >
        <p className={c("muted small")}>
          {new Date(post.createdAt).toLocaleDateString(intlLocale(), {
            dateStyle: "medium",
          })}
          {post.status === "draft" && " · Draft (only you can see it)"}
        </p>
      </PageHeader>
      {mine && (
        <p className={c("row")}>
          <ButtonLink to={`/posts/${post.id}/edit`}>Edit</ButtonLink>
          <Button
            variant="danger"
            disabled={removing.busy}
            onClick={() =>
              void confirm({
                title: "Delete this post?",
                body: <p>Its comments go too.</p>,
                action: "Delete post",
              }).then((ok) => {
                if (ok)
                  void removing.run(async () => {
                    await deletePost(db, post.id);
                    navigate(`/u/${post.username}`);
                  }, t("Couldn't delete the post."));
              })
            }
          >
            {removing.busy ? t("Deleting…") : "Delete"}
          </Button>
        </p>
      )}
      {mine && <ActionError error={removing.error} />}
      {post.body.split(/\n{2,}/).map((paragraph, i) => (
        <p key={i} className={c("pre-line")}>
          {paragraph}
        </p>
      ))}
      {video && (
        <p>
          <a
            href={`https://www.youtube.com/watch?v=${video}`}
            target="_blank"
            rel="noopener noreferrer nofollow"
          >
            Watch on YouTube
          </a>
        </p>
      )}
      {Boolean(partError) && (
        <LoadFailed
          error={partError}
          onRetry={retry}
          what={t("Some of this page didn't load.")}
        />
      )}
      {tools.length > 0 && <CommunityToolCards tools={tools} />}
      {post.status === "published" && (
        <Ratings toolKey={postKey(post.id)} ownerId={post.uid} subject="post" />
      )}

      <section aria-labelledby="comments-title">
        <h2 id="comments-title">Comments ({shownComments.length})</h2>
        <ul data-testid="comments">
          {threadComments(shownComments).map(({ comment, replies }) => (
            <li key={comment.id}>
              <CommentLine
                comment={comment}
                canRemove={canRemove(comment)}
                onBlock={blockFor(comment)}
                onReply={
                  user.isGuest || !open
                    ? undefined
                    : () => setReplyTo(comment.id)
                }
                onRemove={() => void removeComment(comment)}
              />
              {replies.length > 0 && (
                <ul>
                  {replies.map((reply) => (
                    <li key={reply.id}>
                      <CommentLine
                        comment={reply}
                        canRemove={canRemove(reply)}
                        onBlock={blockFor(reply)}
                        onRemove={() => void removeComment(reply)}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
        <ActionError error={uncommenting.error} />
        {!open ? null : !user.isGuest && hasProfile === false ? (
          <p data-testid="comment-needs-profile">
            <Text>
              {t(
                "[Make a public profile](/profile) to comment: its name goes on your comments.",
              )}
            </Text>
          </p>
        ) : !user.isGuest ? (
          <form
            className={c("comment-form")}
            onSubmit={(event) => {
              event.preventDefault();
              void commenting.run(comment, t("Couldn't send the comment."));
            }}
          >
            {replyTo && (
              <span className={c("small")}>
                Replying to {comments.find((x) => x.id === replyTo)?.name}{" "}
                <Button variant="link" onClick={() => setReplyTo(null)}>
                  Cancel
                </Button>
              </span>
            )}
            <textarea
              rows={2}
              maxLength={POST_LIMITS.comment}
              value={draft}
              placeholder="Add a comment"
              aria-label="Comment"
              data-testid="comment-text"
              onChange={(event) => setDraft(event.target.value)}
            />
            <Button
              type="submit"
              disabled={!draft.trim() || !hasProfile || commenting.busy}
              data-testid="comment-send"
            >
              Comment
            </Button>
          </form>
        ) : auth.canSignIn ? (
          <p>
            <Button variant="link" onClick={() => void signIn()}>
              Sign in
            </Button>{" "}
            to comment.
          </p>
        ) : null}
        <ActionError error={commenting.error} />
        <ActionError error={signInError} />
      </section>
    </main>
  );
}

function CommentLine({
  comment,
  canRemove,
  onReply,
  onRemove,
  onBlock,
}: {
  comment: PostComment;
  canRemove: boolean;
  onReply?: () => void;
  onRemove: () => void;
  /** Block the comment's writer (absent for your own comments). */
  onBlock?: () => void;
}) {
  return (
    <div>
      <strong>
        {comment.uid === FORMER_OWNER_ID ? t("Deleted user") : comment.name}
      </strong>{" "}
      <span className={c("muted small")}>
        {new Date(comment.createdAt).toLocaleDateString(intlLocale())}
      </span>
      <div className={c("pre-line")}>{comment.text}</div>
      <span className={c("row small")}>
        {onReply && (
          <Button variant="link" onClick={onReply}>
            Reply
          </Button>
        )}
        {canRemove && (
          <Button variant="link" onClick={onRemove}>
            Delete
          </Button>
        )}
        {onBlock && (
          <Button
            variant="link"
            data-testid="block-commenter"
            onClick={onBlock}
          >
            Block
          </Button>
        )}
      </span>
    </div>
  );
}

/** What someone writes in the editor, to tell whether it changed. */
const written = (post: Post | null) =>
  post && JSON.stringify([post.title, post.body, post.youtube, post.toolIds]);

/** /posts/new and /posts/:postId/edit: write or change a post. */
export function PostEditorPage() {
  const { postId } = useParams();
  const { db, user } = useServices();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<PublicProfile | null | undefined>(
    undefined,
  );
  const [post, setPost] = useState<Post | null>(null);
  // The post as it was loaded: leaving with it changed asks first.
  const [loadedPost, setLoadedPost] = useState<Post | null>(null);
  const [missing, setMissing] = useState(false);
  const [myTools, setMyTools] = useState<PublishedTool[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);
  const retry = () => setAttempt((n) => n + 1);
  const slow = useSlow(
    (profile === undefined || (profile !== null && !post)) &&
      !loadError &&
      !missing,
    attempt,
  );
  const { dialog: leaveDialog } = useLeaveWarning(
    !busy && post !== null && written(post) !== written(loadedPost),
  );
  usePageMeta(
    postId ? "Edit post | Practice Lab" : "New post | Practice Lab",
    "",
    { index: false },
  );

  useEffect(() => {
    if (!db || user.isGuest) {
      setProfile(null);
      return;
    }
    let live = true;
    setLoadError(null);
    setMissing(false);
    void pageRead(async () => {
      const found = await getProfileByUid(db, user.id);
      if (!live) return;
      setProfile(found);
      if (!found) return;
      const published = await publishedBy(db, user.id);
      setMyTools(published);
      const existing = postId ? await getPost(db, postId) : null;
      if (!live) return;
      // Deleted, or someone else's: never a blank that would be published as a new post.
      if (postId && existing?.uid !== user.id) {
        setMissing(true);
        return;
      }
      const now = Date.now();
      const opened: Post = existing ?? {
        id: newPostId(),
        uid: user.id,
        username: found.username,
        displayName: found.displayName,
        title: "",
        body: "",
        toolIds: [],
        youtube: "",
        status: "draft",
        createdAt: now,
        updatedAt: now,
      };
      // One taken out of the community since can't be seen or unticked here, but would count towards the limit.
      const shown = {
        ...opened,
        toolIds: opened.toolIds.filter((id) =>
          published.some((tool) => tool.id === id),
        ),
      };
      setPost(shown);
      setLoadedPost(shown);
    }).catch((e: unknown) => live && setLoadError(e ?? new Error("No answer")));
    return () => {
      live = false;
    };
  }, [db, user, postId, attempt]);

  if (loadError) return <PageLoadFailed error={loadError} onRetry={retry} />;
  if (profile === undefined) return <PageLoading slow={slow} onRetry={retry} />;
  if (!profile)
    return (
      <main className={c("page narrow")}>
        <PageHeader
          art={writeScene}
          size="small"
          title="Posts"
          lede={
            <>
              Make a <Link to="/profile">public profile</Link> first; posts
              appear on it.
            </>
          }
        />
      </main>
    );
  if (missing)
    return (
      <NotFoundPage
        detail={t("This post may have been deleted, or it isn't public.")}
        back={{ to: "/discover", label: t("Discover musicians") }}
      />
    );
  if (!post) return <PageLoading slow={slow} onRetry={retry} />;

  async function save(status: Post["status"]) {
    if (!db || !post) return;
    setBusy(true);
    setError("");
    try {
      const saved = await savePost(
        db,
        { ...post, status },
        postId && loadedPost ? loadedPost : undefined,
      );
      navigate(`/posts/${saved.id}`);
    } catch (e) {
      setError(
        e instanceof ProfileProblem
          ? e.message
          : explainActionError(t("Couldn't save the post."), e),
      );
      setBusy(false);
    }
  }

  const set = <K extends keyof Post>(key: K, value: Post[K]) =>
    setPost({ ...post, [key]: value });

  return (
    <main className={c("page narrow")}>
      {leaveDialog}
      <PageHeader
        art={writeScene}
        size="small"
        crumbs={[{ label: "Your profile", to: `/u/${profile.username}` }]}
        title={postId ? "Edit post" : "New post"}
      />
      <Field label="Title">
        <input
          type="text"
          maxLength={POST_LIMITS.title}
          value={post.title}
          data-testid="post-title"
          onChange={(event) => set("title", event.target.value)}
        />
      </Field>
      <Field label="Post">
        <textarea
          rows={10}
          maxLength={POST_LIMITS.body}
          value={post.body}
          data-testid="post-body"
          placeholder="What you're working on, a practice tip, how a tool helped…"
          onChange={(event) => set("body", event.target.value)}
        />
      </Field>
      <Field label="YouTube link (optional)">
        <input
          type="url"
          value={post.youtube}
          placeholder="https://youtu.be/…"
          onChange={(event) => set("youtube", event.target.value)}
        />
      </Field>
      {post.youtube && !youtubeId(post.youtube) && (
        <p className={c("error small")}>
          That isn't a YouTube link; it won't be shown.
        </p>
      )}
      {myTools.length > 0 && (
        <fieldset>
          <legend className={c("small")}>
            Attach your published tools (up to {POST_LIMITS.tools})
          </legend>
          {myTools.map((tool) => (
            <label key={tool.id} className={c("row small")}>
              <input
                type="checkbox"
                checked={post.toolIds.includes(tool.id)}
                disabled={
                  !post.toolIds.includes(tool.id) &&
                  post.toolIds.length >= POST_LIMITS.tools
                }
                onChange={(event) =>
                  set(
                    "toolIds",
                    event.target.checked
                      ? [...post.toolIds, tool.id]
                      : post.toolIds.filter((id) => id !== tool.id),
                  )
                }
              />
              {tool.title}
            </label>
          ))}
        </fieldset>
      )}
      <div className={c("row")}>
        <Button
          variant="primary"
          disabled={busy || !post.title.trim()}
          data-testid="post-publish"
          onClick={() => void save("published")}
        >
          Publish
        </Button>
        <Button
          disabled={busy || !post.title.trim()}
          onClick={() => void save("draft")}
        >
          Save draft
        </Button>
      </div>
      {error && (
        <p className={c("error")} role="alert">
          {error}
        </p>
      )}
    </main>
  );
}
