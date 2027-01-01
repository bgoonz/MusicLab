/**
 * Leaves zod's JSON Schema writer out of what a browser downloads: about 5 KiB in every tool's start and as much in the
 * app, for `z.toJSONSchema`, which nothing here uses. zod's own schemas name it, so no bundler can drop it by itself.
 *
 * Only that writer goes. The file it is in also reads a schema's limits (`aggregateChecks`, for `.minLength` and the
 * like), which stays as it is. Builds only: tests, the Worker and the dev server have the whole of zod. When a zod
 * update changes these files, the build stops here rather than guess.
 */
const WRITER = /[\\/]zod[\\/]v4[\\/]core[\\/]to-json-schema\.js$/;
const PROCESSORS = /[\\/]zod[\\/]v4[\\/]core[\\/]json-schema-processors\.js$/;
/** In the processors' file, everything before this is kept. */
const FIRST_PROCESSOR = "export const stringProcessor";

const LEFT_OUT = `const leftOut = () => { throw new Error("z.toJSONSchema is left out of this build (packages/protocol/lean-zod.ts)."); };`;

/** The same exports, each of which says so when it is called. */
function stubs(code: string): string {
  const names = [
    ...code.matchAll(/^export (?:const|function) (\w+)/gm),
    ...code.matchAll(/^export \{ \w+ as (\w+) \};/gm),
  ].map((match) => match[1]!);
  return names.map((name) => `leftOut as ${name}`).join(", ");
}

export function leanZodFile(id: string, code: string): string | null {
  const path = id.split("?")[0]!;
  if (WRITER.test(path)) {
    const names = stubs(code);
    if (!names.includes("createToJSONSchemaMethod"))
      throw new Error("lean-zod.ts: zod's to-json-schema.js has changed.");
    return `${LEFT_OUT}\nexport { ${names} };`;
  }
  if (PROCESSORS.test(path)) {
    const at = code.indexOf(FIRST_PROCESSOR);
    const kept = code.slice(0, at);
    if (at < 0 || !kept.includes("export function aggregateChecks"))
      throw new Error(
        "lean-zod.ts: zod's json-schema-processors.js has changed.",
      );
    return `${kept}\n${LEFT_OUT}\nexport { ${stubs(code.slice(at))} };`;
  }
  return null;
}

/** The Vite plugin (typed by shape: this package doesn't depend on Vite). */
export function leanZod() {
  return {
    name: "lean-zod",
    apply: "build" as const,
    transform(code: string, id: string) {
      const lean = leanZodFile(id, code);
      return lean === null ? null : { code: lean, map: null };
    },
  };
}
