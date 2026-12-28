/**
 * The tool runtime, fetched by the app for the sandbox frame (apps/sandbox/runtime-boot.js). The frame has an
 * opaque origin, for which Chrome's HTTP cache keeps nothing, so left to itself it downloads the runtime again
 * for every tool. Here it is cached like the app's own code, and a visit that lands on a tool's page starts
 * the download from the page's first bytes (runtime-preload.ts), beside the app's code instead of after it.
 */

/** The frame's name when the app answers its request; with any other the frame loads the runtime itself. */
export const RUNTIME_FRAME_NAME = "lab-runtime";

/** Downloads by address: started by the page's head script, or here. */
type Downloads = Record<string, Promise<string | null> | undefined>;
declare global {
  interface Window {
    __labRuntime?: Downloads;
  }
}

const MAX_FILES = 20;

/**
 * The files a frame asks for, null when the message isn't that request. Only scripts in the sandbox's own
 * assets folder: a request for anything else asks for nothing.
 */
export function runtimeFiles(message: unknown): string[] | null {
  const { type, files } = (message ?? {}) as {
    type?: unknown;
    files?: unknown;
  };
  if (type !== "runtime" || !Array.isArray(files)) return null;
  return files.length <= MAX_FILES &&
    files.every(
      (file) =>
        typeof file === "string" && /^\/assets\/[\w-][\w.-]*\.js$/.test(file),
    )
    ? (files as string[])
    : [];
}

/** The files' text in the same order, or null when any can't be had (the frame then loads them itself). */
export async function runtimeSources(
  origin: string,
  files: readonly string[],
  get: typeof fetch = fetch,
  scope: { __labRuntime?: Downloads } = window,
): Promise<string[] | null> {
  if (!files.length) return null;
  const downloads = (scope.__labRuntime ??= {});
  const sources = await Promise.all(
    files.map(async (file) => {
      const url = new URL(file, origin).href;
      const source = await (downloads[url] ??= get(url).then(
        (response) => (response.ok ? response.text() : null),
        () => null,
      ));
      // A failure isn't kept: the next tool asks again.
      if (source === null) delete downloads[url];
      return source;
    }),
  );
  return sources.every((source) => source !== null) ? sources : null;
}
