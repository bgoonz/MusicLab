import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { FirebaseAuthService, LocalAuthService, guestUser, type AppUser, type AuthService } from "../services/auth";
import { FirestoreAnalytics, NoAnalytics, type Analytics } from "../services/analytics";
import { DeviceCommunity, FirestoreCommunity, type CommunityRepository } from "../services/community";
import { FirestoreProfiles, NoProfiles, type ProfileRepository } from "../services/profiles";
import { connectFirebase, firebaseConfig, startGoogleAnalytics } from "../services/firebase";
import { FirestoreLessonRepository, FirestoreProgressRepository, FirestoreToolRepository } from "../services/firestore";
import { IndexedDbLessonRepository, type LessonRepository } from "../services/lessons";
import { FirestoreRecords, IndexedDbRecords, type RecordRepository } from "../services/records";
import type { RoutineRecord, SessionRecord } from "../services/routines";
import type { CalendarWeek } from "../services/calendar";
import type { ExcerptRecord } from "../services/excerpts";
import type { PieceRecord } from "../services/repertoire";
import { FirestoreSettingsRepository, LocalSettingsRepository, type SettingsRepository } from "../services/user-settings";
import { LocalProgressRepository, type ProgressRepository } from "../services/progress";
import { BrowserSecretStore, type SecretStore } from "../services/secrets";
import { IndexedDbToolRepository, type ToolRepository } from "../services/tools";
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
  lessons: LessonRepository;
  routines: RecordRepository<RoutineRecord>;
  sessions: RecordRepository<SessionRecord>;
  /** The practice calendar, one record per week. */
  calendar: RecordRepository<CalendarWeek>;
  /** Passages of music the musician imported (MusicXML), for tools that use them. */
  excerpts: RecordRepository<ExcerptRecord>;
  /** Pieces you're learning, their sections and tempo benchmarks. */
  pieces: RecordRepository<PieceRecord>;
  settings: SettingsRepository;
  /** Published tools and ratings, shared with everyone (or on this device without accounts). */
  community: CommunityRepository;
  /** Signed-in accounts' small profile records (for the admin dashboard). */
  profiles: ProfileRepository;
  /** Daily usage counters on the live site; nothing elsewhere. */
  analytics: Analytics;
  /** The Firestore database, when accounts are set up (the admin dashboard reads it directly). */
  db: Firestore | null;
  secrets: SecretStore;
  /** This device's guest storage, so what was made as a guest can be moved into an account after signing in. */
  device: {
    tools: ToolRepository;
    progress: ProgressRepository;
    lessons: LessonRepository;
    routines: RecordRepository<RoutineRecord>;
    sessions: RecordRepository<SessionRecord>;
    calendar: RecordRepository<CalendarWeek>;
    excerpts: RecordRepository<ExcerptRecord>;
    pieces: RecordRepository<PieceRecord>;
    settings: SettingsRepository;
  };
}

/** Long-lived pieces chosen once at startup. */
export interface Platform {
  auth: AuthService;
  secrets: SecretStore;
  db: Firestore | null;
  community: CommunityRepository;
  profiles: ProfileRepository;
  analytics: Analytics;
}

export function createPlatform(): Platform {
  const config = firebaseConfig();
  if (!config) return { auth: new LocalAuthService(), secrets: new BrowserSecretStore(), db: null, community: new DeviceCommunity(), profiles: new NoProfiles(), analytics: new NoAnalytics() };
  const firebase = connectFirebase(config);
  const live = import.meta.env.PROD && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  if (live) void startGoogleAnalytics(firebase.app);
  // Tests (and anyone trying the community without an account) can keep it on the device.
  const deviceCommunity = localStorage.getItem("practice-lab:community") === "device";
  return {
    auth: new FirebaseAuthService(firebase.auth),
    secrets: new BrowserSecretStore(),
    db: firebase.db,
    community: deviceCommunity ? new DeviceCommunity() : new FirestoreCommunity(firebase.db),
    profiles: new FirestoreProfiles(firebase.db),
    // Only the built site counts usage; local development and tests don't.
    analytics: live ? new FirestoreAnalytics(firebase.db) : new NoAnalytics(),
  };
}

const ServicesContext = createContext<Services | null>(null);

export function ServicesProvider({ platform, children }: { platform: Platform; children: ReactNode }) {
  const [user, setUser] = useState<AppUser>(() => platform.auth.currentUser());
  const [ready, setReady] = useState(false);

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
      lessons: new IndexedDbLessonRepository(guest.id) as LessonRepository,
      routines: new IndexedDbRecords<RoutineRecord>(guest.id, "routines") as RecordRepository<RoutineRecord>,
      sessions: new IndexedDbRecords<SessionRecord>(guest.id, "sessions") as RecordRepository<SessionRecord>,
      calendar: new IndexedDbRecords<CalendarWeek>(guest.id, "calendar") as RecordRepository<CalendarWeek>,
      excerpts: new IndexedDbRecords<ExcerptRecord>(guest.id, "excerpts") as RecordRepository<ExcerptRecord>,
      pieces: new IndexedDbRecords<PieceRecord>(guest.id, "pieces") as RecordRepository<PieceRecord>,
      settings: new LocalSettingsRepository() as SettingsRepository,
    };
  }, []);

  const services = useMemo<Services>(() => {
    const cloud = !user.isGuest && platform.db;
    return {
      auth: platform.auth,
      user,
      secrets: platform.secrets,
      community: platform.community,
      profiles: platform.profiles,
      analytics: platform.analytics,
      db: platform.db,
      device,
      tools: cloud ? new FirestoreToolRepository(platform.db!, user.id) : device.tools,
      progress: cloud ? new FirestoreProgressRepository(platform.db!, user.id) : device.progress,
      lessons: cloud ? new FirestoreLessonRepository(platform.db!, user.id) : device.lessons,
      routines: cloud ? new FirestoreRecords<RoutineRecord>(platform.db!, user.id, "routines") : device.routines,
      sessions: cloud ? new FirestoreRecords<SessionRecord>(platform.db!, user.id, "sessions") : device.sessions,
      calendar: cloud ? new FirestoreRecords<CalendarWeek>(platform.db!, user.id, "calendar") : device.calendar,
      excerpts: cloud ? new FirestoreRecords<ExcerptRecord>(platform.db!, user.id, "excerpts") : device.excerpts,
      pieces: cloud ? new FirestoreRecords<PieceRecord>(platform.db!, user.id, "pieces") : device.pieces,
      settings: cloud ? new FirestoreSettingsRepository(platform.db!, user.id) : device.settings,
    };
    // Rebuild only when the signed-in account changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.id, platform, device]);

  useEffect(() => platform.analytics.visit(), [platform]);
  useEffect(() => {
    if (ready && !user.isGuest) void platform.profiles.touch(user).catch(() => {});
  }, [ready, user, platform]);

  // Until Firebase knows whether someone is signed in, show nothing rather than the wrong library.
  if (!ready) return null;
  return <ServicesContext.Provider value={services}>{children}</ServicesContext.Provider>;
}

export function useServices(): Services {
  const services = useContext(ServicesContext);
  if (!services) throw new Error("useServices must be used inside <ServicesProvider>.");
  return services;
}
