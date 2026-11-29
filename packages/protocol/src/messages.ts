import "./zod-config";
import { z } from "zod";
import { LIMITS, ToolSchema } from "./manifest";

/**
 * Messages between the host app (parent window) and the sandbox (iframe).
 *
 * The sandbox runs untrusted, AI-written code in the same realm as the bootstrap,
 * so the host must treat every message from the sandbox as untrusted input:
 * validate it with these schemas and never act on anything else.
 */

export const THEMES = ["light", "dark"] as const;
export type Theme = (typeof THEMES)[number];

export const STORAGE_METHODS = ["storage.load", "storage.save"] as const;
export type StorageMethod = (typeof STORAGE_METHODS)[number];

// ---------- host → sandbox ----------

export const InitMessage = z.object({
  type: z.literal("init"),
  tool: ToolSchema,
  theme: z.enum(THEMES),
});

export const PingMessage = z.object({
  type: z.literal("ping"),
  id: z.number().int(),
});

export const ResponseMessage = z.object({
  type: z.literal("response"),
  id: z.number().int(),
  ok: z.boolean(),
  result: z.unknown().optional(),
  error: z.string().optional(),
});

export const ThemeMessage = z.object({
  type: z.literal("theme"),
  theme: z.enum(THEMES),
});

export const HostToSandboxSchema = z.discriminatedUnion("type", [
  InitMessage,
  PingMessage,
  ResponseMessage,
  ThemeMessage,
]);
export type HostToSandbox = z.infer<typeof HostToSandboxSchema>;

// ---------- sandbox → host ----------

const text = z.string().max(LIMITS.logChars);

export const ReadyMessage = z.object({
  type: z.literal("ready"),
  sdkVersion: z.string().max(20),
});

export const LoadedMessage = z.object({
  type: z.literal("loaded"),
});

export const PongMessage = z.object({
  type: z.literal("pong"),
  id: z.number().int(),
});

export const ErrorMessage = z.object({
  type: z.literal("error"),
  source: z.enum(["runtime", "promise", "load"]),
  message: text,
  stack: text.optional(),
  line: z.number().int().optional(),
  column: z.number().int().optional(),
});

export const ConsoleMessage = z.object({
  type: z.literal("console"),
  level: z.enum(["log", "info", "warn", "error", "debug"]),
  message: text,
});

export const RequestMessage = z.object({
  type: z.literal("request"),
  id: z.number().int(),
  method: z.enum(STORAGE_METHODS),
  params: z.unknown().optional(),
});

export const SandboxToHostSchema = z.discriminatedUnion("type", [
  ReadyMessage,
  LoadedMessage,
  PongMessage,
  ErrorMessage,
  ConsoleMessage,
  RequestMessage,
]);
export type SandboxToHost = z.infer<typeof SandboxToHostSchema>;
export type SandboxError = z.infer<typeof ErrorMessage>;
export type SandboxConsole = z.infer<typeof ConsoleMessage>;

/** Size in bytes of a value once JSON-encoded, or Infinity if it cannot be encoded. */
export function jsonByteLength(value: unknown): number {
  try {
    const encoded = JSON.stringify(value);
    return encoded === undefined ? Infinity : new TextEncoder().encode(encoded).length;
  } catch {
    return Infinity;
  }
}
