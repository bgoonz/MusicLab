import type { VideoState } from "@practice-lab/protocol";
import { expect, it } from "vitest";
import type { SavedVideo } from "../services/tools/youtube-library";
import {
  cantPlay,
  explainVideoError,
  pastedVideoId,
  sharedCategory,
} from "./video-rules";

it("reads a link with a share sheet's words around it, YouTube only", () => {
  expect(pastedVideoId("Watch this! https://youtu.be/M7lc1UVf-VE")).toBe(
    "M7lc1UVf-VE",
  );
  expect(pastedVideoId("https://youtu.be/M7lc1UVf-VE?t=10")).toBe(
    "M7lc1UVf-VE",
  );
  expect(pastedVideoId("M7lc1UVf-VE")).toBe("M7lc1UVf-VE");
  expect(
    pastedVideoId("https://www.tiktok.com/@a/video/6718335390845095173"),
  ).toBeNull();
  expect(pastedVideoId("")).toBeNull();
});

it("a category follows the other videos' capitals, not the edited video's own", () => {
  const video = (id: string, category: string) =>
    ({ id, category }) as SavedVideo;
  expect(sharedCategory([video("a", "jazz")], "a", "Jazz")).toBe("Jazz");
  expect(
    sharedCategory([video("a", "jazz"), video("b", "jazz")], "a", "Jazz"),
  ).toBe("jazz");
  expect(sharedCategory([video("a", "jazz")], "new", "JAZZ")).toBe("jazz");
});

it("shows the app's own refusals, never Firebase's words", () => {
  expect(
    explainVideoError("Couldn't.", new Error("This video is already here.")),
  ).toBe("This video is already here.");
  const firebase = Object.assign(new Error("Failed to get document"), {
    name: "FirebaseError",
    code: "unavailable",
  });
  const shown = explainVideoError("Couldn't.", firebase);
  expect(shown).toMatch(/^Couldn't\. /);
  expect(shown).not.toContain("document");
});

it("only a player that loaded can say a video won't play", () => {
  const state = (over: Partial<VideoState>) =>
    ({ loaded: true, playing: false, ...over }) as VideoState;
  expect(cantPlay(state({ error: "YouTube couldn't play this." }))).toBe(true);
  // No connection, or a slow one: the next video would fail the same way.
  expect(cantPlay(state({ loaded: false, error: "Too long." }))).toBe(false);
  expect(cantPlay(state({}))).toBe(false);
});
