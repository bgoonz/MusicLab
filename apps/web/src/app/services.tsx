import { PageLoadFailed, PageLoading, useSlow } from "./load";
import { UndoMessage } from "./interaction/undo-and-retry/UndoMessage";
import { heldStart } from "./held-start";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  LocalAuthService,
  guestUser,
  type AppUser,
  type AuthService,
} from "../services/sign-in/auth";
import {
  FirestoreAnalytics,
  NoAnalytics,
  type Analytics,
} from "../services/analytics/analytics";
import {
  DeviceCommunity,
  FirestoreCommunity,
  type CommunityRepository,
} from "../services/community/community";
import type { CommunityRest } from "../services/firestore/firestore-rest";
import { PublicDocs } from "../services/firestore/public-docs";
import {
  NoProfiles,
  type ProfileRepository,
} from "../services/account/profiles";
import { accountFiles } from "../files/connect/account-files";
import { AccountCacheAuth } from "../services/account/account-cache";
import { forgetAccountProgress } from "../services/tools/offline-progress";
import { afterStartup } from "../services/after-startup";
import { setFailureSink } from "../services/analytics/failures";
import { setAppToken } from "../services/sign-in/app-token";
import { currentPlatform } from "../sandbox/offline-sandbox";
import { IS_NATIVE } from "../platform";
import type { createAccountStorage } from "../services/firestore/firestore";
import {
  accountWritesSettled,
  connectFirebase,
  markAccountCacheForClearing,
  emulatorHost,
  firebaseConfig,
  startGoogleAnalytics,
} from "../services/firebase";
import {
  IndexedDbLessonRepository,
  type LessonRepository,
} from "../services/lessons/lessons";
import {
  IndexedDbRecords,
  type EditableRecords,
  type RecordRepository,
} from "../services/records";
import type {
  RoutineEdits,
  RoutineRecord,
  SessionRecord,
} from "../services/practice/routines/routines";
import { forgetKeptEdits } from "../services/kept-edits/kept-edits-key";
import type { CalendarWeek } from "../services/practice/calendar/calendar";
import type { ExcerptRecord } from "../services/lessons/excerpts";
import type { SetupRecord, SetupRepository } from "../services/tools/setups";
import type { ScoreRecord } from "../services/lessons/scores";
import type { DataStores } from "../services/data";
import type {
  SavedVideo,
  VideoPlaylist,
} from "../services/tools/youtube-library";
import {
  LocalSettingsRepository,
  type SettingsRepository,
} from "../services/account/user-settings";
import {
  LocalProgressRepository,
  type ProgressRepository,
} from "../services/tools/progress";
import {
  DeviceMemoryRepository,
  MemoryFileStore,
  type MemoryRepository,
} from "../services/tools/memory";
import { BrowserSecretStore, type SecretStore } from "../services/ai/secrets";
import {
  IndexedDbToolRepository,
  type ToolRepository,
} from "../services/tools/tools";
import type { Firestore } from "firebase/firestore";

/**
 * Everything the pages need from the outside world, behind interfaces. Signed out, tools live on
 * this device (IndexedDB); signed in, they live in the account (Firestore). This file is the one
 * place that picks implementations.
 */
export interface Services {
  auth: AuthService;
  user: AppUser;
  tools: ToolRepository;
  progress: ProgressRepository;
  /** What tools keep with lab.memory: with the account when signed in, on this device for a guest. */
  memory: MemoryRepository;
  /** Files tools keep with lab.memory, on this device (owned by the account when signed in). */
  memoryFiles: MemoryFileStore;
  lessons: LessonRepository;
  routines: EditableRecords<RoutineRecord> & Partial<RoutineEdits>;
  sessions: RecordRepository<SessionRecord>;
  /** The practice calendar, one record per week. */
  calendar: EditableRecords<CalendarWeek>;
  /** Passages of music the musician imported (MusicXML), for tools that use them. */
  excerpts: RecordRepository<ExcerptRecord>;
  /** Score files attached to lessons. On this device only, signed in or not (they can be large). */
  scores: RecordRepository<ScoreRecord>;
  videos: RecordRepository<SavedVideo>;
  playlists: EditableRecords<VideoPlaylist>;
  /** Named setups of tools (services/tools/setups.ts): private, with the account or on this device. */
  setups: SetupRepository;
  settings: SettingsRepository;
  /** An account's, for a backup: only what the server itself answers (services/data.ts). */
  fromServer?: DataStores["fromServer"];
  /** Published tools and ratings, shared with everyone (or on this device without accounts). */
  community: CommunityRepository;
  /** Signed-in accounts' small profile records (for the admin dashboard). */
  profiles: ProfileRepository;
  /** Daily usage counters on the live site; nothing elsewhere. */
  analytics: Analytics;
  /** The database supplied to signed-in accounts and public routes that query it directly. */
  db: Firestore | null;
  loadDb: (() => Promise<Firestore>) | null;
  /** The site's public documents for someone not signed in (services/firestore/public-docs.ts); null: use the database. */
  publicDocs: PublicDocs | null;
  secrets: SecretStore;
  /** This device's guest storage, so what was made as a guest can be moved into an account after signing in. */
  device: {
    tools: ToolRepository;
    progress: ProgressRepository;
    memory: MemoryRepository;
    memoryFiles: MemoryFileStore;
    lessons: LessonRepository;
    routines: EditableRecords<RoutineRecord>;
    sessions: RecordRepository<SessionRecord>;
    calendar: EditableRecords<CalendarWeek>;
    excerpts: RecordRepository<ExcerptRecord>;
    videos: RecordRepository<SavedVideo>;
    playlists: EditableRecords<VideoPlaylist>;
    setups: SetupRepository;
    /** The guest's lesson scores (re-owned by the account when lessons are moved). */
    scores: RecordRepository<ScoreRecord>;
    settings: SettingsRepository;
  };
}

type AccountStorage = ReturnType<typeof createAccountStorage>;

/** Long-lived pieces chosen once at startup. */
export interface Platform {
  auth: AuthService;
  secrets: SecretStore;
  loadDb: (() => Promise<Firestore>) | null;
  account: {
    current: () => AccountStorage | null;
    load: () => Promise<AccountStorage>;
  } | null;
  community: CommunityRepository;
  analytics: Analytics;
  /** Reads the documents every page follows without the Firestore client; null in the phone app, which has it. */
  publicDocs: PublicDocs | null;
}

const noProfiles = new NoProfiles();

export function createPlatform(): Platform {
  const config = firebaseConfig();
  const secrets = new BrowserSecretStore();
  if (!config)
    return {
      auth: new LocalAuthService(),
      secrets,
      loadDb: null,
      account: null,
      community: new DeviceCommunity(),
      analytics: new NoAnalytics(),
      publicDocs: null,
      ...(import.meta.env.DEV ? heldStart() : null),
    };
  const firebase = connectFirebase(config);
  const { loadDb } = firebase;
  const rest: CommunityRest = {
    // firebaseConfig() has one, or there is no Firebase here.
    projectId: config.projectId!,
    emulatorHost: emulatorHost(),
  };
  // The phone app counts nothing (privacy policy); it also runs on localhost.
  const live =
    import.meta.env.PROD &&
    !IS_NATIVE &&
    !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  // Google Analytics loads its own script; it starts once the page is on screen.
  if (live) afterStartup(() => void startGoogleAnalytics(firebase));
  // Tests (and anyone trying the community without an account) can keep it on the device.
  let deviceCommunity = false;
  try {
    deviceCommunity =
      localStorage.getItem("practice-lab:community") === "device";
  } catch {
    // Storage blocked (a privacy setting): the app still starts.
  }
  // Signing out or deleting the account clears its data from this browser (F-5).
  // Android has no NativeSignIn plugin yet. Keep public Community reads, but use the local guest
  // instead of offering providers that cannot complete sign-in.
  const guestOnly = IS_NATIVE && currentPlatform() === "android";
  const auth = guestOnly
    ? new LocalAuthService()
    : new AccountCacheAuth(
        () => firebase.loadAuth().then((started) => started.service),
        {
          settled: () => accountWritesSettled(),
          forgetProgress: (uid, all) => {
            forgetAccountProgress(uid, all);
            // An edit still to be sent stays at sign-out, as progress does; all goes with the account.
            if (!all) return;
            forgetKeptEdits(uid);
            return Promise.race([
              import("../services/recordings/kept-loops").then(
                ({ forgetLoops }) => forgetLoops(uid),
                () => {},
              ),
              new Promise<void>((done) => setTimeout(done, 2_000)),
            ]);
          },
          markForClearing: () => markAccountCacheForClearing(),
          files: accountFiles(),
          restart: (to) => (to ? location.replace(to) : location.reload()),
        },
      );
  if (emulatorHost() && auth instanceof AccountCacheAuth) {
    // The live-lesson browser tests sign in as made-up people (the emulator has no Google accounts);
    // the name shown is the part of the address before the @.
    (
      window as unknown as { __testSignIn?: (email: string) => Promise<void> }
    ).__testSignIn = async (email) => {
      await auth.start();
      await (await firebase.loadAuth()).testSignIn(email);
    };
  }
  // Only the built site counts usage; local development and tests don't.
  const analytics = live ? new FirestoreAnalytics(rest) : new NoAnalytics();
  setFailureSink((failure) => analytics.count(failure));
  setAppToken(() => auth.idToken());
  let accountStorage: AccountStorage | null = null;
  let loadingAccount: Promise<AccountStorage> | undefined;
  return {
    auth,
    secrets,
    loadDb,
    account: {
      current: () => accountStorage,
      load: () =>
        (loadingAccount ??= Promise.all([
          loadDb(),
          import("../services/firestore/firestore"),
          import("../services/kept-edits/keeping-edits"),
        ])
          .then(([db, { createAccountStorage }, { keepingEdits }]) => {
            accountStorage = keepingEdits(createAccountStorage(db));
            return accountStorage;
          })
          .catch((error: unknown) => {
            loadingAccount = undefined;
            throw error;
          })),
    },
    community: deviceCommunity
      ? new DeviceCommunity()
      : new FirestoreCommunity(
          loadDb,
          // The list reads cards and pictures by Firestore's REST API (services/community/community.ts).
          rest,
        ),
    analytics,
    publicDocs: IS_NATIVE ? null : new PublicDocs(rest),
  };
}

const ServicesContext = createContext<Services | null>(null);

export function ServicesProvider({
  platform,
  children,
}: {
  platform: Platform;
  children: ReactNode;
}) {
  const [user, setUser] = useState<AppUser>(() => platform.auth.currentUser());
  // main.tsx waits for Auth before the first render, so this is usually true from the start and the
  // pre-rendered page is replaced by the same page, never by an empty one.
  const [ready, setReady] = useState(() => platform.auth.isReady());
  const [account, setAccount] = useState(
    () => platform.account?.current() ?? null,
  );
  const [accountFailed, setAccountFailed] = useState<unknown>(null);
  const [accountAttempt, setAccountAttempt] = useState(0);
  // Someone signing in on a page already on screen: the page stays the guest's until the account's
  // storage is here, then person and storage change together. Taking the page down for that moment threw
  // away what was typed on it, a running tool and practice not saved yet.
  const waiting = !user.isGuest && Boolean(platform.account) && !account;
  const onScreen = useRef<AppUser | null>(null);
  const pageUser =
    waiting && !accountFailed && onScreen.current ? onScreen.current : user;
  useEffect(() => {
    if (ready && !waiting) onScreen.current = user;
  }, [ready, waiting, user]);

  useEffect(() => {
    if (user.isGuest || !platform.account || account) return;
    let active = true;
    setAccountFailed(null);
    void platform.account.load().then(
      (loaded) => {
        if (active) setAccount(loaded);
      },
      (error: unknown) => {
        if (active) setAccountFailed(error ?? new Error("No answer"));
      },
    );
    return () => {
      active = false;
    };
  }, [user.isGuest, platform.account, account, accountAttempt]);

  useEffect(() => {
    let live = true;
    void platform.auth.ready.then(() => {
      if (!live) return;
      setUser(platform.auth.currentUser());
      setReady(true);
    });
    const unsubscribe = platform.auth.onChange(setUser);
    return () => {
      live = false;
      unsubscribe();
    };
  }, [platform]);

  const device = useMemo(() => {
    const guest = guestUser();
    return {
      tools: new IndexedDbToolRepository(guest.id) as ToolRepository,
      progress: new LocalProgressRepository() as ProgressRepository,
      memory: new DeviceMemoryRepository(guest.id) as MemoryRepository,
      memoryFiles: new MemoryFileStore(guest.id),
      lessons: new IndexedDbLessonRepository(guest.id) as LessonRepository,
      routines: new IndexedDbRecords<RoutineRecord>(guest.id, "routines"),
      sessions: new IndexedDbRecords<SessionRecord>(
        guest.id,
        "sessions",
      ) as RecordRepository<SessionRecord>,
      calendar: new IndexedDbRecords<CalendarWeek>(guest.id, "calendar"),
      excerpts: new IndexedDbRecords<ExcerptRecord>(
        guest.id,
        "excerpts",
      ) as RecordRepository<ExcerptRecord>,
      videos: new IndexedDbRecords<SavedVideo>(guest.id, "videos"),
      playlists: new IndexedDbRecords<VideoPlaylist>(guest.id, "playlists"),
      setups: new IndexedDbRecords<SetupRecord>(guest.id, "setups"),
      scores: new IndexedDbRecords<ScoreRecord>(
        guest.id,
        "scores",
      ) as RecordRepository<ScoreRecord>,
      settings: new LocalSettingsRepository() as SettingsRepository,
    };
  }, []);

  const stored = useMemo(() => {
    const cloud = pageUser.isGuest ? null : account;
    return {
      auth: platform.auth,
      secrets: platform.secrets,
      community: platform.community,
      profiles: cloud?.profiles ?? noProfiles,
      analytics: platform.analytics,
      db: cloud?.db ?? null,
      loadDb: platform.loadDb,
      publicDocs: cloud ? null : platform.publicDocs,
      device,
      ...(cloud?.repositories(pageUser.id) ?? device),
      scores: pageUser.isGuest
        ? device.scores
        : (new IndexedDbRecords<ScoreRecord>(
            pageUser.id,
            "scores",
          ) as RecordRepository<ScoreRecord>),
      // Files belong to whoever owns the items: the account once its storage is here.
      memoryFiles: cloud
        ? new MemoryFileStore(pageUser.id)
        : device.memoryFiles,
    };
    // Rebuild repositories when the account or its storage changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a new user object for the same account must not rebuild every repository
  }, [pageUser.id, platform, device, account]);
  // Apart from the repositories: the same account's name or picture can come later.
  const { id, name, email, photoUrl } = pageUser;
  const services = useMemo<Services>(
    () => ({ ...stored, user: pageUser }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a new object for the same person changes nothing on the page
    [stored, id, name, email, photoUrl],
  );

  useEffect(() => platform.analytics.visit(), [platform]);
  useEffect(() => {
    if (ready && !user.isGuest && account)
      void account.profiles.touch(user).catch(() => {});
  }, [ready, user, account]);

  // Until Firebase knows whether someone is signed in, a sketch of the page rather than the wrong
  // library, or nothing at all (pass 3, E-9). Retry reloads: sign-in itself has nothing to retry.
  if (!ready)
    return (
      <>
        <DatabaseStatus error={null} onRetry={reloadPage} />
        <UndoMessage />
      </>
    );
  // Signed-in reads and writes must use the account repositories as soon as pages mount.
  if (!pageUser.isGuest && platform.account && !account)
    return (
      <>
        <DatabaseStatus
          error={accountFailed}
          onRetry={() => setAccountAttempt((n) => n + 1)}
        />
        <UndoMessage />
      </>
    );
  return (
    <ServicesContext.Provider value={services}>
      {children}
    </ServicesContext.Provider>
  );
}

/** The services, or null outside <ServicesProvider> (a tool frame shown on its own). */
export function useOptionalServices(): Services | null {
  return useContext(ServicesContext);
}

export function useServices(): Services {
  const services = useContext(ServicesContext);
  if (!services)
    throw new Error("useServices must be used inside <ServicesProvider>.");
  return services;
}

const reloadPage = () => location.reload();

/**
 * Waiting for sign-in or for the account's storage: the page's sketch, with Retry once it takes long;
 * <UndoMessage> beside it draws the notice, as the app that usually does isn't there yet. A failure says why (offline, unreachable) with Retry, never "Connecting…" for ever (pass 3, E-9).
 */
function DatabaseStatus({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry: () => void;
}) {
  const slow = useSlow(!error);
  // Outside the router (App.tsx), so no "back" link: Retry is the way on.
  if (error)
    return <PageLoadFailed error={error} onRetry={onRetry} back={null} />;
  return <PageLoading slow={slow} onRetry={onRetry} />;
}

/** Public routes that access Firestore directly need it even for a signed-out visitor. */
export function DatabaseRoute({ children }: { children: ReactNode }) {
  const services = useServices();
  const { db, loadDb } = services;
  const [routeDb, setRouteDb] = useState<Firestore | null>(null);
  const [failed, setFailed] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (db || !loadDb || routeDb) return;
    let active = true;
    setFailed(null);
    void loadDb().then(
      (loaded) => {
        if (active) setRouteDb(loaded);
      },
      (error: unknown) => {
        if (active) setFailed(error ?? new Error("No answer"));
      },
    );
    return () => {
      active = false;
    };
  }, [db, loadDb, routeDb, attempt]);

  if (db || !loadDb) return children;
  if (!routeDb)
    return (
      <DatabaseStatus error={failed} onRetry={() => setAttempt((n) => n + 1)} />
    );
  return (
    <ServicesContext.Provider value={{ ...services, db: routeDb }}>
      {children}
    </ServicesContext.Provider>
  );
}
