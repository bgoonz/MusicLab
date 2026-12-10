/**
 * Opens this app's page in the phone's Settings (iOS: Settings → Practice Lab, where the Microphone switch
 * is). `app-settings:` is UIApplication.openSettingsURLString, which every iOS app may open. Only the app's
 * build loads this (IS_NATIVE), so the website never ships the plugin. Resolves false when it couldn't.
 */
import { AppLauncher } from "@capacitor/app-launcher";

export const APP_SETTINGS_URL = "app-settings:";

export async function openAppSettings(): Promise<boolean> {
  try {
    return (await AppLauncher.openUrl({ url: APP_SETTINGS_URL })).completed;
  } catch {
    return false;
  }
}
