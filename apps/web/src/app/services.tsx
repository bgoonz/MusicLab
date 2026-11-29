import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { FirebaseAuthService, LocalAuthService, guestUser, type AppUser, type AuthService } from "../services/auth";
import { connectFirebase, firebaseConfig } from "../services/firebase";
import { FirestoreLessonRepository, FirestoreProgressRepository, FirestoreToolRepository } from "../services/firestore";
import { IndexedDbLessonRepository, type LessonRepository } from "../services/lessons";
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
  secrets: SecretStore;
  /** This device's guest storage, so its tools and lessons can be moved into an account after signing in. */
  device: { tools: ToolRepository; progress: ProgressRepository; lessons: LessonRepository };
}

/** Long-lived pieces chosen once at startup. */
export interface Platform {
  auth: AuthService;
  secrets: SecretStore;
  db: Firestore | null;
}

export function createPlatform(): Platform {
  const config = firebaseConfig();
  if (!config) return { auth: new LocalAuthService(), secrets: new BrowserSecretStore(), db: null };
  const firebase = connectFirebase(config);
  return { auth: new FirebaseAuthService(firebase.auth), secrets: new BrowserSecretStore(), db: firebase.db };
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
    };
  }, []);

  const services = useMemo<Services>(() => {
    const cloud = !user.isGuest && platform.db;
    return {
      auth: platform.auth,
      user,
      secrets: platform.secrets,
      device,
      tools: cloud ? new FirestoreToolRepository(platform.db!, user.id) : device.tools,
      progress: cloud ? new FirestoreProgressRepository(platform.db!, user.id) : device.progress,
      lessons: cloud ? new FirestoreLessonRepository(platform.db!, user.id) : device.lessons,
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
