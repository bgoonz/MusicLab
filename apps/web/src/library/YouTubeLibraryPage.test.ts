import { expect, it } from "vitest";
import { notHere } from "./YouTubeLibraryPage";

it("offline, a video this device never held counts as not saved yet; other failures are told", async () => {
  const offline = Object.assign(new Error("client is offline"), {
    code: "unavailable",
  });
  expect(await Promise.reject(offline).catch(notHere)).toBeNull();
  const refused = Object.assign(new Error("no"), { code: "permission-denied" });
  await expect(Promise.reject(refused).catch(notHere)).rejects.toBe(refused);
});
