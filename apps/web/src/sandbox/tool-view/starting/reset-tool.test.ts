import { expect, it } from "vitest";
import { resetTool } from "./reset-tool";

const run = async (forget: () => Promise<unknown>) => {
  const steps: string[] = [];
  await resetTool({
    stop: () => steps.push("stop"),
    forget: () => {
      steps.push("forget");
      return forget();
    },
    restart: () => steps.push("restart"),
    failed: (error) => steps.push(`failed: ${(error as Error).message}`),
  });
  return steps;
};

it("stops the tool before forgetting what it saved, then starts it again", async () => {
  expect(await run(async () => {})).toEqual(["stop", "forget", "restart"]);
});

it("says when it couldn't forget, and still starts the tool again", async () => {
  expect(
    await run(async () => {
      throw new Error("refused");
    }),
  ).toEqual(["stop", "forget", "failed: refused", "restart"]);
});
