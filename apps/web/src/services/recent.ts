/**
 * Which tools this person opened last, kept on this device (per account), so the Library can offer
 * Continue and show when each tool was last practiced. Nothing here leaves the browser.
 */

export interface RecentTool {
  /** The app address that opens it: /t/{id}, /practice/{slug} or /templates/{file}. */
  path: string;
  title: string;
  at: number;
}

const MAX = 30;
const key = (userId: string) => `practice-lab:recent:${userId}`;

export function recentTools(userId: string): RecentTool[] {
  try {
    const list = JSON.parse(localStorage.getItem(key(userId)) ?? "[]") as RecentTool[];
    return Array.isArray(list) ? list.filter((r) => typeof r?.path === "string" && typeof r.at === "number") : [];
  } catch {
    return [];
  }
}

export function rememberOpened(userId: string, path: string, title: string, at = Date.now()) {
  const list = [{ path, title, at }, ...recentTools(userId).filter((r) => r.path !== path)].slice(0, MAX);
  try {
    localStorage.setItem(key(userId), JSON.stringify(list));
  } catch {
    // Storage full or blocked: Continue just won't show.
  }
}

/** When each path was last opened. */
export const lastOpened = (userId: string) => new Map(recentTools(userId).map((r) => [r.path, r.at]));

export function forgetOpened(userId: string, path: string) {
  localStorage.setItem(key(userId), JSON.stringify(recentTools(userId).filter((r) => r.path !== path)));
}
