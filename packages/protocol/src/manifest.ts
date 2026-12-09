import "./zod-config";
import { z } from "zod";
import { SettingsSchema } from "./settings";

/** Bumped whenever the SDK surface available to tools changes incompatibly. */
export const SDK_VERSION = "0";

export const CATEGORIES = [
  "Metronome",
  "Play-along",
  "Rhythm",
  "Ear training",
  "Technique",
  "Sight-reading",
  "Theory",
] as const;
export type Category = (typeof CATEGORIES)[number];

/**
 * Capabilities a tool must declare before the host grants them.
 * Everything else (network, storage of its own, popups, navigation) is never available.
 * "export" lets a tool offer files to save (lab.export); the app still asks about every file.
 * "record" lets a tool ask the app to record takes and play them back (lab.takes); the audio stays
 * with the app, on this device.
 */
export const PERMISSIONS = [
  "microphone",
  "midi",
  "youtube",
  "audio",
  "video",
  "media",
  "export",
  "record",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export const LIMITS = {
  /** Maximum size of a tool's HTML source. */
  toolHtmlBytes: 256_000,
  /** Maximum size of the JSON a tool may persist with lab.save(). */
  stateBytes: 100_000,
  /** Maximum length of one forwarded console/error message. */
  logChars: 4_000,
} as const;

export const ToolManifestSchema = z.object({
  id: z
    .string()
    .regex(
      /^[a-z0-9][a-z0-9-]{1,79}$/,
      "id must be lowercase letters, digits and dashes",
    ),
  version: z.number().int().min(1),
  sdkVersion: z.literal(SDK_VERSION),
  title: z.string().trim().min(1).max(80),
  description: z.string().trim().max(300).default(""),
  category: z.enum(CATEGORIES),
  instructions: z.string().trim().max(1_000).optional(),
  permissions: z.array(z.enum(PERMISSIONS)).max(PERMISSIONS.length).default([]),
  /** Settings a routine can preset when it opens the tool (see settings.ts). */
  settings: SettingsSchema.optional(),
  /** True when the tool can bring back items it reported as missed (lab.review). */
  review: z.boolean().optional(),
  /** True when the tool can use a score excerpt the musician imported (lab.excerpt). */
  excerpt: z.boolean().optional(),
});
export type ToolManifest = z.infer<typeof ToolManifestSchema>;
export type ToolManifestInput = z.input<typeof ToolManifestSchema>;

export const ToolSchema = z.object({
  manifest: ToolManifestSchema,
  /** An HTML fragment (styles, markup, scripts) that runs inside the sandbox with `window.lab` available. */
  html: z.string().max(LIMITS.toolHtmlBytes),
});
export type Tool = z.infer<typeof ToolSchema>;
