import type { SandboxStatus } from "../../controller";

/**
 * Whether a tool is still starting after its sandbox reports `status` (phone app plan M6), so ToolFrame
 * keeps the placeholder (the tool's title in the page's colours) over the frame instead of a blank box.
 * It starts with the frame and lasts until the sandbox says the tool has loaded ("running", from the
 * sandbox's existing "loaded" message). A failure ends it too, since the failure screen takes its place,
 * except when the live sandbox didn't start and the app moves the tool to its own copy (`fallsBack`):
 * the tool is still on its way then.
 */
export function stillStarting(
  status: SandboxStatus,
  fallsBack: boolean,
): boolean {
  if (status === "booting") return true;
  return status === "unavailable" && fallsBack;
}

/** How long the placeholder takes to fade once the tool has loaded (none with reduced motion, in CSS). */
export const PLACEHOLDER_FADE_MS = 200;
