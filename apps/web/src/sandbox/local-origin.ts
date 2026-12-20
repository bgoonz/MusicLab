/**
 * Song Studio's services run on a developer's own computer instead (services/transcription and services/stems,
 * local_server.py): where one of them runs, or null when it is off. Off is the default and always outside a
 * development build: only a development build, only in a browser told where the server runs
 * (`localStorage[key]`, "1" for its default address), and only at an address on this computer. Nothing of it
 * reaches the live site.
 */
const LOOPBACK = new Set(["127.0.0.1", "localhost", "[::1]"]);

export function localOrigin(
  key: string,
  fallback: string,
  read: () => string | null = () => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  dev: boolean = import.meta.env.DEV,
): string | null {
  if (!dev) return null;
  const value = read()?.trim();
  if (!value) return null;
  try {
    const url = new URL(value === "1" ? fallback : value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return LOOPBACK.has(url.hostname) ? url.origin : null;
  } catch {
    return null;
  }
}
