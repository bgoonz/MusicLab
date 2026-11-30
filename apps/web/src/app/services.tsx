import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { FirebaseAuthService, LocalAuthService, guestUser, type AppUser, type AuthService } from "../services/auth";
import { DeviceCommunity, FirestoreCommunity, type CommunityRepository } from "../services/community";
import { connectFirebase, firebaseConfig } from "../services/firebase";
import { FirestoreLessonRepository, FirestoreProgressRepository, FirestoreToolRepository } from "../services/firestore";
import { IndexedDbLessonRepository, type LessonRepository } from "../services/lessons";
import { FirestoreRecords, IndexedDbRecords, type RecordRepository } from "../services/records";
import type { RoutineRecord, SessionRecord } from "../services/routines";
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
  settings: SettingsRepository;
  /** Published tools and ratings, shared with everyone (or on this device without accounts). */
  community: CommunityRepository;
  secrets: SecretStore;
  /** This device's guest storage, so what was made as a guest can be moved into an account after signing in. */
  device: {
    tools: ToolRepository;
    progress: ProgressRepository;
    lessons: LessonRepository;
    routines: RecordRepository<RoutineRecord>;
    sessions: RecordRepository<SessionRecord>;
    settings: SettingsRepository;
  };
}

/** Long-lived pieces chosen once at startup. */
export interface Platform {
  auth: AuthService;
  secrets: SecretStore;
  db: Firestore | null;
  community: CommunityRepository;
}

export function createPlatform(): Platform {
  const config = firebaseConfig();
  if (!config) return { auth: new LocalAuthService(), secrets: new BrowserSecretStore(), db: null, community: new DeviceCommunity() };
  const firebase = connectFirebase(config);
  // Tests (and anyone trying the community without an account) can keep it on the device.
  const deviceCommunity = localStorage.getItem("practice-lab:community") === "device";
  return {
    auth: new FirebaseAuthService(firebase.auth),
    secrets: new BrowserSecretStore(),
    db: firebase.db,
    community: deviceCommunity ? new DeviceCommunity() : new FirestoreCommunity(firebase.db),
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
      device,
      tools: cloud ? new FirestoreToolRepository(platform.db!, user.id) : device.tools,
      progress: cloud ? new FirestoreProgressRepository(platform.db!, user.id) : device.progress,
      lessons: cloud ? new FirestoreLessonRepository(platform.db!, user.id) : device.lessons,
      routines: cloud ? new FirestoreRecords<RoutineRecord>(platform.db!, user.id, "routines") : device.routines,
      sessions: cloud ? new FirestoreRecords<SessionRecord>(platform.db!, user.id, "sessions") : device.sessions,
      settings: cloud ? new FirestoreSettingsRepository(platform.db!, user.id) : device.settings,
    };
    // Rebuild only when the signed-in account changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.id, platform, device]);

  // Until Firebase knows whether someone is signed in, show nothing rather than the wrong library.
  if (!ready) return null;
  return <ServicesContext.Provider value={services}>{children}</ServicesContext.Provider>;
}

export function useServices(): Services {
  const services = useContext(ServicesContext);
  if (!services) throw new Error("useServices must be used inside <ServicesProvider>.");
  return services;
}
