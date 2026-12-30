import type { Manifest } from "./sound-review";
import manifest from "./manifest.json";

/**
 * The rendered clips (npm run sounds:review): their measurements, and each MP3 as a hashed asset. Only
 * the admin pages import this, so the phone apps (which leave Admin out) don't carry the audio.
 */
const files = import.meta.glob<string>("./clips/*.mp3", {
  query: "?url",
  import: "default",
  eager: true,
});

export const MANIFEST = manifest as Manifest;

export const clipUrl = (file: string) =>
  files[`./clips/${file}`] ?? "";
