import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useServices } from "../app/services";
import { usePageMeta } from "../app/page-meta";
import type { PublishedTool } from "../services/community/community";
import {
  LEVELS,
  PROFILE_LIMITS,
  ProfileProblem,
  RECENT_PROFILES,
  getProfileByUid,
  getProfileByUsername,
  instrumentsProblem,
  linksProblem,
  matchesProfile,
  postsBy,
  publicLinkHost,
  publishedBy,
  recentPosts,
  recentProfiles,
  saveProfile,
  typedLinks,
  usernameProblem,
  renameProblem,
  type Level,
  type Post,
  type PublicProfile,
} from "../services/community/public-profiles";
import { classes } from "../app/interaction/classes";
import { CommunityToolCards } from "./CommunityToolCards";
import { canBlock, useBlockPerson, useBlocking } from "../community/blocking";
import { Button, ButtonLink, Field, PageHeader } from "../ui";
import { SIGN_IN_LABEL } from "../services/sign-in/sign-in-method";
import styles from "./Profiles.module.css";
import {
  LoadFailed,
  NotFoundPage,
  PageLoadFailed,
  PageLoading,
  loadScreen,
  pageRead,
  useLoad,
  useSlow,
} from "../app/load";
import { explainActionError } from "../app/load-state";
import { ActionError, useSignIn } from "../app/interaction/action";
import { LoadingStatus } from "../ui/LoadingStatus";
import { t, intlLocale } from "../i18n";
import { useLeaveWarning } from "../app/frame/leave-warning";
import { peopleScene } from "../art/pages";
import { profileScene } from "../art/pages";

const c = classes(styles);

const LEVEL_NAMES: Record<Level, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
  professional: "Professional",
};

/** /u/:username: a musician's public profile and the tools they published. */
export function ProfilePage() {
  const { username = "" } = useParams();
  const { db, user } = useServices();
  // The profile with its shelf and posts, read together: a failure says why with Retry, and is never
  // shown as "not found" or as an empty shelf (pass 3, B1).
  const page = useLoad<{
    profile: PublicProfile;
    shelf: PublishedTool[];
    posts: Post[];
  } | null>(async () => {
    if (!db) return null;
    const found = await getProfileByUsername(db, username);
    if (!found) return null;
    const [shelf, posts] = await Promise.all([
      publishedBy(db, found.uid),
      postsBy(db, found.uid, found.uid === user.id),
    ]);
    return { profile: found, shelf, posts };
  }, [db, username, user.id]);
  const profile =
    page.status === "loaded" ? (page.value?.profile ?? null) : undefined;
  const shelf = page.value?.shelf ?? [];
  const posts = page.value?.posts ?? [];
  // A person you blocked: their profile shows only that, with Unblock (blocking.tsx).
  const { isBlocked, unblock } = useBlocking();
  const { dialog: blockDialog, askToBlock } = useBlockPerson();
  usePageMeta(
    profile
      ? `${profile.displayName} (@${profile.username}) | Practice Lab`
      : "Musician | Practice Lab",
    profile?.bio.slice(0, 150) ?? "",
    { index: Boolean(profile) },
  );

  const back = { to: "/discover", label: t("Discover musicians") };
  const screen = loadScreen(page, { back });
  if (screen) return screen;
  if (!profile)
    return (
      <NotFoundPage
        detail={t("No one has the name @{username}.", { username })}
        back={back}
      />
    );

  if (profile.uid !== user.id && isBlocked(profile.uid)) {
    return (
      <main className={c("page narrow")} data-testid="profile-blocked">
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
          <Button data-testid="unblock" onClick={() => unblock(profile.uid)}>
            Unblock {profile.displayName}
          </Button>
        </p>
      </main>
    );
  }

  return (
    <main className={c("page narrow")} data-testid="profile">
      {blockDialog}
      <PageHeader
        art={profileScene}
        crumbs={[{ label: "Discover", to: "/discover" }]}
        title={profile.displayName}
      >
        <p className={c("muted small")}>
          @{profile.username}
          {profile.level && ` · ${LEVEL_NAMES[profile.level]}`}
          {profile.instruments.length > 0 &&
            ` · ${profile.instruments.join(", ")}`}
          {profile.city && ` · ${profile.city}`}
        </p>
      </PageHeader>
      {profile.bio && <p className={c("pre-line")}>{profile.bio}</p>}
      {profile.links.some((link) => publicLinkHost(link)) && (
        <ul className={c("row links")} aria-label="Links">
          {profile.links.map((link) => {
            const host = publicLinkHost(link);
            if (!host) return null;
            return (
              <li key={link}>
                <a
                  href={link}
                  rel="nofollow noopener noreferrer ugc"
                  target="_blank"
                >
                  {host}
                </a>
              </li>
            );
          })}
        </ul>
      )}
      {canBlock(profile.uid, user.id) && (
        <p className={c("row")}>
          <Button
            variant="ghost"
            data-testid="block-profile"
            onClick={() => void askToBlock(profile.uid, profile.displayName)}
          >
            Block {profile.displayName}
          </Button>
        </p>
      )}
      {profile.uid === user.id && (
        <p className={c("row")}>
          <ButtonLink to="/profile">Edit your profile</ButtonLink>
          <ButtonLink to="/posts/new" variant="primary" data-testid="new-post">
            Write a post
          </ButtonLink>
        </p>
      )}
      {posts.length > 0 && (
        <section aria-labelledby="posts-title">
          <h2 id="posts-title">Posts</h2>
          <ul data-testid="profile-posts">
            {posts.map((post) => (
              <li key={post.id}>
                <Link to={`/posts/${post.id}`}>{post.title}</Link>
                <span className={c("muted small")}>
                  {" "}
                  · {new Date(post.createdAt).toLocaleDateString(intlLocale())}
                  {post.status === "draft" ? " · draft" : ""}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section aria-labelledby="shelf-title">
        <h2 id="shelf-title">Published tools</h2>
        {shelf.length === 0 ? (
          <p className={c("muted")}>Nothing published yet.</p>
        ) : (
          <CommunityToolCards tools={shelf} testId="profile-shelf" />
        )}
      </section>
    </main>
  );
}

/** /profile: create or edit your own public profile. */
export function EditProfilePage() {
  usePageMeta("Your profile | Practice Lab", "", { index: false });
  const { db, user, auth } = useServices();
  const navigate = useNavigate();
  const [form, setForm] = useState<Omit<
    PublicProfile,
    "createdAt" | "updatedAt"
  > | null>(null);
  const [instruments, setInstruments] = useState("");
  const [links, setLinks] = useState("");
  // What the form held when it loaded: leaving with it changed asks first.
  const [baseline, setBaseline] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // What Save found wrong with one field, shown on it until it's changed. The username's is about that name.
  const [refused, setRefused] = useState<{
    username?: { name: string; why: string };
    instruments?: string | null;
    links?: string | null;
  }>({});
  const { dialog: leaveDialog } = useLeaveWarning(
    form !== null &&
      !busy &&
      JSON.stringify({ form, instruments, links }) !== baseline,
  );
  const [original, setOriginal] = useState<{
    username: string;
    usernameChangedAt?: number;
  } | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);
  const retry = () => setAttempt((n) => n + 1);
  const slow = useSlow(!form && !loadError, attempt);
  const { signIn, error: signInError } = useSignIn();

  useEffect(() => {
    if (!db || user.isGuest) return;
    let live = true;
    setLoadError(null);
    pageRead(() => getProfileByUid(db, user.id)).then(
      (found) => {
        if (!live) return;
        setOriginal(
          found
            ? {
                username: found.username,
                usernameChangedAt: found.usernameChangedAt,
              }
            : null,
        );
        const base = found ?? {
          uid: user.id,
          username: "",
          displayName: user.name,
          bio: "",
          instruments: [],
          level: null,
          city: "",
          links: [],
        };
        setForm(base);
        setInstruments(base.instruments.join(", "));
        setLinks(base.links.join("\n"));
        setBaseline(
          JSON.stringify({
            form: base,
            instruments: base.instruments.join(", "),
            links: base.links.join("\n"),
          }),
        );
      },
      (e: unknown) => live && setLoadError(e ?? new Error("No answer")),
    );
    return () => {
      live = false;
    };
  }, [db, user, attempt]);

  if (!db || !auth.canSignIn) {
    return (
      <main className={c("page narrow")}>
        <PageHeader
          art={profileScene}
          size="small"
          title="Your profile"
          lede="Profiles need accounts, which aren't set up on this copy of the app."
        />
      </main>
    );
  }
  if (user.isGuest) {
    return (
      <main className={c("page narrow")}>
        <PageHeader
          art={profileScene}
          size="small"
          title="Your profile"
          lede="Sign in to make a public profile that shows the tools you publish."
          actions={
            <Button variant="primary" onClick={() => void signIn()}>
              {SIGN_IN_LABEL}
            </Button>
          }
        />
        <ActionError error={signInError} />
      </main>
    );
  }
  if (loadError) return <PageLoadFailed error={loadError} onRetry={retry} />;
  if (!form) return <PageLoading slow={slow} onRetry={retry} />;

  const nameProblem = form.username
    ? (usernameProblem(form.username.toLowerCase()) ??
      renameProblem(original, form.username.toLowerCase()) ??
      (refused.username?.name === form.username ? refused.username.why : null))
    : null;
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm({ ...form, [key]: value });

  async function save() {
    if (!db || !form) return;
    setError("");
    const typed = {
      instruments: instruments.split(","),
      links: typedLinks(links),
    };
    const problems = {
      instruments: instrumentsProblem(typed.instruments),
      links: linksProblem(typed.links),
    };
    setRefused(problems);
    if (problems.instruments || problems.links) return;
    setBusy(true);
    try {
      const saved = await saveProfile(db, { ...form, ...typed });
      navigate(`/u/${saved.username}`);
    } catch (e) {
      if (e instanceof ProfileProblem)
        setRefused({ username: { name: form.username, why: e.message } });
      else setError(explainActionError(t("Couldn't save your profile."), e));
      setBusy(false);
    }
  }

  return (
    <main className={c("page narrow")}>
      {leaveDialog}
      <PageHeader
        art={profileScene}
        size="small"
        title="Your public profile"
        lede="Anyone can see this. Your practice history and private tools never appear on it."
      />
      <form
        className={c("form")}
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <Field
          label="Username"
          error={nameProblem}
          hint={
            nameProblem
              ? undefined
              : "You can change it once every 30 days, so links to your page keep working."
          }
        >
          <input
            type="text"
            required
            maxLength={24}
            value={form.username}
            placeholder="sam-plays-bass"
            data-testid="profile-username"
            onChange={(event) =>
              set("username", event.target.value.toLowerCase())
            }
          />
        </Field>
        <Field label="Name to show">
          <input
            type="text"
            required
            maxLength={PROFILE_LIMITS.displayName}
            value={form.displayName}
            onChange={(event) => set("displayName", event.target.value)}
          />
        </Field>
        <Field label="About you">
          <textarea
            rows={4}
            maxLength={PROFILE_LIMITS.bio}
            value={form.bio}
            onChange={(event) => set("bio", event.target.value)}
          />
        </Field>
        <Field
          label="Instruments (comma-separated)"
          error={refused.instruments}
        >
          <input
            type="text"
            value={instruments}
            placeholder="bass, guitar"
            onChange={(event) => {
              setInstruments(event.target.value);
              setRefused((all) => ({ ...all, instruments: null }));
            }}
          />
        </Field>
        <Field label="Level">
          <select
            value={form.level ?? ""}
            onChange={(event) =>
              set("level", (event.target.value || null) as Level | null)
            }
          >
            <option value="">Don't say</option>
            {LEVELS.map((level) => (
              <option key={level} value={level}>
                {LEVEL_NAMES[level]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="City (optional)">
          <input
            type="text"
            maxLength={PROFILE_LIMITS.city}
            value={form.city}
            onChange={(event) => set("city", event.target.value)}
          />
        </Field>
        <Field
          label={<>Links (https, up to {PROFILE_LIMITS.links}, one per line)</>}
          error={refused.links}
        >
          <textarea
            rows={3}
            value={links}
            placeholder="https://youtube.com/@you"
            onChange={(event) => {
              setLinks(event.target.value);
              setRefused((all) => ({ ...all, links: null }));
            }}
          />
        </Field>
        <div className={c("row")}>
          <Button
            type="submit"
            variant="primary"
            disabled={
              busy ||
              !form.username ||
              Boolean(nameProblem) ||
              !form.displayName.trim()
            }
            data-testid="profile-save"
          >
            {busy ? "Saving…" : "Save profile"}
          </Button>
          {form.username && !nameProblem && (
            <span className={c("muted small")}>
              Your page: /u/{form.username}
            </span>
          )}
        </div>
        {error && (
          <p className={c("error")} role="alert">
            {error}
          </p>
        )}
      </form>
    </main>
  );
}

/** /discover: find musicians by name, instrument or what they wrote about themselves. */
export function DiscoverPage() {
  usePageMeta(
    "Discover musicians | Practice Lab",
    "Find musicians and the practice tools they share.",
  );
  const { db, user } = useServices();
  const list = useLoad(
    () => (db ? recentProfiles(db) : Promise.resolve([])),
    [db],
  );
  const profiles = list.value ?? null;
  const [search, setSearch] = useState("");
  const [instrument, setInstrument] = useState("");
  const [allPosts, setPosts] = useState<Post[]>([]);
  // People you blocked aren't listed, nor their posts (blocking.tsx).
  const { isBlocked } = useBlocking();
  const posts = allPosts.filter((post) => !isBlocked(post.uid));

  useEffect(() => {
    if (!db) return;
    void recentPosts(db)
      .then(setPosts)
      .catch(() => setPosts([]));
  }, [db]);

  const instruments = useMemo(
    () => [...new Set((profiles ?? []).flatMap((p) => p.instruments))].sort(),
    [profiles],
  );
  const shown = (profiles ?? []).filter(
    (p) => !isBlocked(p.uid) && matchesProfile(p, search, instrument),
  );

  return (
    <main className={c("page")}>
      <PageHeader
        art={peopleScene}
        title="Discover musicians"
        lede="Open a profile to see the tools they published."
        actions={
          !user.isGuest && <ButtonLink to="/profile">Your profile</ButtonLink>
        }
      />
      <div className={c("row")}>
        <input
          type="search"
          className={c("grow")}
          value={search}
          placeholder="Search names, instruments, cities…"
          aria-label="Search musicians"
          onChange={(event) => setSearch(event.target.value)}
        />
        <select
          value={instrument}
          aria-label="Instrument"
          onChange={(event) => setInstrument(event.target.value)}
        >
          <option value="">Any instrument</option>
          {instruments.map((i) => (
            <option key={i} value={i}>
              {i}
            </option>
          ))}
        </select>
      </div>
      {posts.length > 0 && !search && !instrument && (
        <section aria-labelledby="recent-posts">
          <h2 id="recent-posts">Recent posts</h2>
          <ul data-testid="discover-posts">
            {posts.slice(0, 8).map((post) => (
              <li key={post.id}>
                <Link to={`/posts/${post.id}`}>{post.title}</Link>{" "}
                <span className={c("muted small")}>
                  by <Link to={`/u/${post.username}`}>{post.displayName}</Link>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <h2>Musicians</h2>
      {list.status === "failed" ? (
        <LoadFailed
          error={list.error}
          onRetry={list.retry}
          what={t("The musicians didn't load.")}
        />
      ) : profiles === null ? (
        <LoadingStatus>{t("Loading…")}</LoadingStatus>
      ) : shown.length === 0 ? (
        <p className={c("muted")}>
          {profiles.length >= RECENT_PROFILES
            ? `No match among the ${RECENT_PROFILES} most recently updated profiles.`
            : "No musicians match yet."}
        </p>
      ) : (
        <div className={c("cards")} data-testid="discover-list">
          {shown.map((profile) => (
            <Link
              key={profile.uid}
              to={`/u/${profile.username}`}
              className={c("card")}
            >
              <span className={c("card-category")}>
                {profile.instruments.join(", ") || "Musician"}
              </span>
              <strong>{profile.displayName}</strong>
              <span className={c("card-description")}>{profile.bio}</span>
              <span className={c("card-meta")}>
                @{profile.username}
                {profile.city ? ` · ${profile.city}` : ""}
              </span>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
