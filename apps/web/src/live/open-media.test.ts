import { expect, it } from "vitest";
import { openMedia } from "./open-media";

/** A computer that opens only the devices named here; `asked` is what was tried, in order. */
function computer(has: { audio: string[]; video: string[] }) {
  const asked: string[] = [];
  const wanted = (want: unknown) =>
    want
      ? ((want as { deviceId?: { exact: string } }).deviceId?.exact ?? "any")
      : "none";
  const picked = (list: string[], id: string) => {
    if (id === "none") return id;
    const found = id === "any" ? list[0] : list.find((x) => x === id);
    if (!found) throw new Error("NotFoundError");
    return found;
  };
  const devices = {
    getUserMedia: async (want: MediaStreamConstraints) => {
      const audio = wanted(want.audio);
      const video = wanted(want.video);
      asked.push(`${audio}/${video}`);
      return `${picked(has.audio, audio)}/${picked(has.video, video)}`;
    },
  } as unknown as MediaDevices;
  return { asked, devices };
}

it("without a camera, the chosen microphone is still the one that opens", async () => {
  const { devices } = computer({ audio: ["built-in", "interface"], video: [] });
  expect(await openMedia(devices, true, "interface", null)).toBe(
    "interface/none",
  );
});

it("an unplugged camera doesn't cost the chosen microphone, nor an unplugged microphone the camera", async () => {
  const { devices } = computer({
    audio: ["built-in", "interface"],
    video: ["webcam"],
  });
  expect(await openMedia(devices, true, "interface", "gone")).toBe(
    "interface/webcam",
  );
  expect(await openMedia(devices, true, "gone", null)).toBe("built-in/webcam");
});

it("asks no more often than it has different things to ask for", async () => {
  // Each try can be another permission prompt.
  const { devices, asked } = computer({ audio: [], video: [] });
  await expect(openMedia(devices, true, null, null)).rejects.toThrow();
  expect(asked).toEqual(["any/any", "any/none"]);
});
