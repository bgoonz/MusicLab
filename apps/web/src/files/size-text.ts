import { intlLocale, t, tn } from "../i18n";

// By itself: every tool's page says a size, and shouldn't load the My files list for it.
/** "512 bytes", "48 KB", "3.2 MB". */
export function sizeText(bytes: number) {
  if (bytes < 1_000) return tn(bytes, "{count} byte", "{count} bytes");
  if (bytes < 1_000_000)
    return t("{count} KB", { count: Math.max(1, Math.round(bytes / 1_000)) });
  return t("{count} MB", {
    count: (bytes / 1_000_000).toLocaleString(intlLocale(), {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }),
  });
}
