import { expect, it } from "vitest";
import { HostToSandboxSchema } from "@practice-lab/protocol";
import { badInit } from "./bad-init";

const read = (data: unknown) =>
  badInit(data, HostToSandboxSchema.safeParse(data).error!);

it("says which part of the tool's first message couldn't be read", () => {
  expect(read({ type: "init", tool: {}, theme: "dark" })).toMatch(
    /couldn't start.*tool/,
  );
});

it("lets any other unreadable message go", () => {
  for (const data of [{ type: "theme", theme: "pink" }, { type: "x" }, null, 3])
    expect(read(data)).toBeNull();
});
