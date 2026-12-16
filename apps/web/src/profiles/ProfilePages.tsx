import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useServices } from "../app/services";
import { usePageMeta } from "../app/page-meta";
import type { PublishedTool } from "../services/community";
import {
  LEVELS,
  PROFILE_LIMITS,
  getProfileByUid,
  getProfileByUsername,
  matchesProfile,
  postsBy,
  publicLinkHost,
  publishedBy,
  recentPosts,
  recentProfiles,
  saveProfile,
  usernameProblem,
  renameProblem,
  type Level,
  type Post,
  type PublicProfile,
} from "../services/public-profiles";
import { classes } from "../app/classes";
import { CommunityToolCards } from "./CommunityToolCards";
import { canBlock, useBlockPerson, useBlocking } from "../community/blocking";
import { Button, ButtonLink, Field, PageHeader } from "../ui";
import { SIGN_IN_LABEL } from "../services/sign-in-method";
import styles from "./Profiles.module.css";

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
  const [profile, setProfile] = useState<PublicProfile | null | undefined>(
    undefined,
  );
  const [shelf, setShelf] = useState<PublishedTool[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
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

  useEffect(() => {
    if (!db) {
      setProfile(null);
      return;
    }
    let live = true;
    // Another profile opened in the same page: never show the last one's shelf and posts under it.
    setProfile(undefined);
    setShelf([]);
    setPosts([]);
    void getProfileByUsername(db, username)
      .then(async (found) => {
        if (!live) return;
        setProfile(found);
        if (found) {
          const shelf = await publishedBy(db, found.uid);
          if (!live) return;
          setShelf(shelf);
          const posts = await postsBy(
            db,
            found.uid,
            found.uid === user.id,
          ).catch(() => []);
          if (live) setPosts(posts);
        }
      })
      .catch(() => live && setProfile(null));
    return () => {
      live = false;
    };
  }, [db, username, user.id]);

  if (profile === undefined) return <main className={c("page")} />;
  if (!profile) {
    return (
      <main className={c("page narrow")}>
        <PageHeader
          title="Musician not found"
          lede={
            <>
              No one has the name @{username}.{" "}
              <Link to="/discover">Discover musicians</Link>.
            </>
          }
        />
      </main>
    );
  }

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
                  · {new Date(post.createdAt).toLocaleDateString()}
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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [original, setOriginal] = useState<{
    username: string;
    usernameChangedAt?: number;
  } | null>(null);

  useEffect(() => {
    if (!db || user.isGuest) return;
    let live = true;
    void getProfileByUid(db, user.id).then((found) => {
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
    });
    return () => {
      live = false;
    };
  }, [db, user]);

  if (!db || !auth.canSignIn) {
    return (
      <main className={c("page narrow")}>
        <PageHeader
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
          size="small"
          title="Your profile"
          lede="Sign in to make a public profile that shows the tools you publish."
          actions={
            <Button
              variant="primary"
              onClick={() => void auth.signIn().catch(() => {})}
            >
              {SIGN_IN_LABEL}
            </Button>
          }
        />
      </main>
    );
  }
  if (!form) return <main className={c("page")} />;

  const nameProblem = form.username
    ? (usernameProblem(form.username.toLowerCase()) ??
      renameProblem(original, form.username.toLowerCase()))
    : null;
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm({ ...form, [key]: value });

  async function save() {
    if (!db || !form) return;
    setBusy(true);
    setError("");
    try {
      const saved = await saveProfile(db, {
        ...form,
        instruments: instruments.split(","),
        links: links.split(/\s+/),
      });
      navigate(`/u/${saved.username}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <main className={c("page narrow")}>
      <PageHeader
        size="small"
        title="Your public profile"
        lede="Anyone can see this, and it's listed on Discover. Your practice history and private tools never appear on it."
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
        <Field label="Instruments (comma-separated)">
          <input
            type="text"
            value={instruments}
            placeholder="bass, guitar"
            onChange={(event) => setInstruments(event.target.value)}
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
        >
          <textarea
            rows={3}
            value={links}
            placeholder="https://youtube.com/@you"
            onChange={(event) => setLinks(event.target.value)}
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
  const [profiles, setProfiles] = useState<PublicProfile[] | null>(null);
  const [search, setSearch] = useState("");
  const [instrument, setInstrument] = useState("");
  const [allPosts, setPosts] = useState<Post[]>([]);
  // People you blocked aren't listed, nor their posts (blocking.tsx).
  const { isBlocked } = useBlocking();
  const posts = allPosts.filter((post) => !isBlocked(post.uid));

  useEffect(() => {
    if (!db) {
      setProfiles([]);
      return;
    }
    void recentProfiles(db)
      .then(setProfiles)
      .catch(() => setProfiles([]));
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
        title="Discover musicians"
        lede="Musicians who made a public profile, most recently updated first. Open one to see the tools they published."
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
      {profiles === null ? null : shown.length === 0 ? (
        <p className={c("muted")}>No musicians match yet.</p>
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
