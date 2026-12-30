import { Capacitor, registerPlugin } from "@capacitor/core";
import type { DriveReturn } from "../files/connect/drive-return";
import type { AppSide } from "../files/sync/drive-files";
import { createScreenAwake } from "../sandbox/tool-view/wake-lock";

/**
 * What My files' sync needs from the phone (CloudSyncPlugin.swift): the system's own sign-in window for Google's or
 * Dropbox's Allow screen, which neither shows inside a web view, and whether the phone is on mobile data, which a page
 * can't tell. Only the app's build loads this.
 */
export interface CloudSyncPlugin {
  /** Opens an Allow screen and waits for our page to hand back its answer. Rejects "cancelled" when closed. */
  signIn(options: { url: string }): Promise<{ state: string; code?: string }>;
  network(): Promise<{ metered: boolean }>;
  addListener(
    event: "network",
    listener: (now: { metered: boolean }) => void,
  ): Promise<unknown>;
}

const CloudSync = registerPlugin<CloudSyncPlugin>("CloudSync");

/** Null in a build without the plugin (Android so far): My files then syncs with nothing. */
export async function cloudSyncApp(
  plugin: CloudSyncPlugin = CloudSync,
  available = Capacitor.isPluginAvailable("CloudSync"),
): Promise<AppSide | null> {
  if (!available) return null;
  // Until the phone has said otherwise, a big file waits.
  let metered = true;
  const listeners = new Set<() => void>();
  const hear = (now: { metered: boolean }) => {
    if (now.metered === metered) return;
    metered = now.metered;
    for (const listener of [...listeners]) listener();
  };
  await plugin.addListener("network", hear);
  hear(await plugin.network().catch(() => ({ metered: true })));
  const screen = createScreenAwake();
  return {
    async signIn(url): Promise<DriveReturn | null> {
      try {
        const { state, code } = await plugin.signIn({ url });
        return { state, code: code ?? null };
      } catch (error) {
        if ((error as { code?: string })?.code === "cancelled") return null;
        throw error;
      }
    },
    network: {
      metered: () => metered,
      onChange(listener) {
        listeners.add(listener);
        return () => void listeners.delete(listener);
      },
    },
    awake: (on) => screen.set(on),
  };
}
