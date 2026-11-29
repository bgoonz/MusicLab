import { createContext, useContext, type ReactNode } from "react";
import { LocalAuthService, type AuthService } from "../services/auth";
import { LocalProgressRepository, type ProgressRepository } from "../services/progress";
import { BrowserSecretStore, type SecretStore } from "../services/secrets";
import { IndexedDbToolRepository, type ToolRepository } from "../services/tools";

/**
 * Everything the pages need from the outside world, behind interfaces. This is the one place
 * that picks implementations: local today, Firebase later.
 */
export interface Services {
  auth: AuthService;
  tools: ToolRepository;
  progress: ProgressRepository;
  secrets: SecretStore;
}

export function createLocalServices(): Services {
  const auth = new LocalAuthService();
  return {
    auth,
    tools: new IndexedDbToolRepository(auth.currentUser().id),
    progress: new LocalProgressRepository(),
    secrets: new BrowserSecretStore(),
  };
}

const ServicesContext = createContext<Services | null>(null);

export function ServicesProvider({ services, children }: { services: Services; children: ReactNode }) {
  return <ServicesContext.Provider value={services}>{children}</ServicesContext.Provider>;
}

export function useServices(): Services {
  const services = useContext(ServicesContext);
  if (!services) throw new Error("useServices must be used inside <ServicesProvider>.");
  return services;
}
