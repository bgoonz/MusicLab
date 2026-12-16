import { expect, it } from "vitest";
import { takeNewCommands } from "./VideoPanel";

it("a panel for a newly offered video doesn't apply the last video's commands again", () => {
  const add = { id: 1, command: { action: "marker-add" } };
  const play = { id: 2, command: { action: "play" } };
  // The first video's panel applied the marker command.
  expect(takeNewCommands([add], 0)).toEqual([add]);
  // The tool offers another video: its new panel starts from 0 with the frame's same list, and
  // gets only what came after.
  expect(takeNewCommands([add, play], 0)).toEqual([play]);
  expect(takeNewCommands([add, play], 0)).toEqual([]);
});
