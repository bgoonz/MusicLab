import { resolve } from "node:path";
import { build, type Plugin } from "vite";
import { expect, it } from "vitest";
import { leanZod } from "../packages/protocol/lean-zod";

/** A schema of the kinds the app uses, and what a build with it answers. */
const SAMPLE = `
import { z } from "zod";
const name = z.string().trim().min(2).max(9).regex(/^\\w+$/);
const schema = z.object({
  name, at: z.number().int().min(0).multipleOf(2), kind: z.enum(["a", "b"]).default("a"),
  list: z.array(z.union([z.literal(1), z.string()])).max(2).optional(),
  more: z.record(z.string(), z.number().nullable()).optional(),
});
const check = (value) => {
  const got = schema.safeParse(value);
  return got.success ? got.data : got.error.issues.map((i) => [i.code, i.path, i.message]);
};
let written = "wrote it";
try { schema.toJSONSchema(); } catch (error) { written = error.message; }
export const answers = [
  check({ name: " mia ", at: 4, list: [1, "x"], more: { a: null } }),
  check({ name: "m", at: 3.5, kind: "c", list: [2, 1, 1] }),
  name.minLength, name.maxLength, z.number().min(3).max(7).minValue, z.email().format,
];
export { written };
`;

/** Where zod is found from. */
const ROOT = resolve(import.meta.dirname, "../packages/protocol");

async function built(lean: boolean) {
  const sample: Plugin = {
    name: "sample",
    resolveId: (id) => (id.endsWith("/sample.js") ? `${ROOT}/sample.js` : null),
    load: (id) => (id.endsWith("/sample.js") ? SAMPLE : null),
  };
  const result = await build({
    ...{ configFile: false, logLevel: "silent", root: ROOT },
    plugins: [sample, ...(lean ? [leanZod()] : [])],
    build: {
      ...{ write: false, minify: true, target: "es2022" },
      lib: { entry: "sample.js", formats: ["es"] },
    },
  });
  const [first] = [result].flat() as unknown as {
    output: { code: string }[];
  }[];
  const { code } = first!.output[0]!;
  const made = (await import(
    `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`
  )) as { answers: unknown[]; written: string };
  return { size: code.length, ...made };
}

it("a build without zod's JSON Schema writer checks everything the same", async () => {
  const [whole, lean] = [await built(false), await built(true)];
  expect(lean.answers).toEqual(whole.answers);
  expect(lean.answers.slice(2)).toEqual([2, 9, 3, "email"]);
  expect(whole.written).toBe("wrote it");
  expect(lean.written).toMatch("left out of this build");
  expect(whole.size - lean.size).toBeGreaterThan(12_000);
}, 30_000);
