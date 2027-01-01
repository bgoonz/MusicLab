import { PROMPT_IMAGE_LIMITS } from "@practice-lab/protocol";
import { describe, expect, it } from "vitest";
import {
  addPromptImages,
  imageFilesFromTransfer,
  promptWithPictures,
  shrinkDataUrl,
  transferHasFiles,
  usablePromptImages,
} from "./prompt-images";

const jpeg = "data:image/jpeg;base64,/9j/4AAQ";

describe("prompt pictures", () => {
  it("uses a picture-only sentence when the box is empty", () => {
    expect(promptWithPictures("  a metronome  ", 1)).toBe("a metronome");
    expect(promptWithPictures("  ", 1)).toBe(
      "Build a practice tool like the attached picture.",
    );
    expect(promptWithPictures("  ", 0)).toBe("");
  });

  it("keeps only JPEG data URLs the generate request accepts", () => {
    expect(
      usablePromptImages([jpeg, "data:image/svg+xml;base64,PHN2Zy8+"]),
    ).toEqual([]);
    expect(usablePromptImages([jpeg])).toEqual([jpeg]);
  });

  it("reads image files from a paste and ignores other files", () => {
    const shot = new File(["png"], "shot.png", { type: "image/png" });
    const note = new File(["hi"], "notes.txt", { type: "text/plain" });
    expect(
      imageFilesFromTransfer({
        items: [
          { kind: "file", type: "image/png", getAsFile: () => shot },
          { kind: "file", type: "text/plain", getAsFile: () => note },
        ],
      }),
    ).toEqual([shot]);
    expect(imageFilesFromTransfer({ files: [note, shot] })).toEqual([shot]);
    // An iPhone photo dropped in a browser that doesn't know HEIC: kept, so the person is told why it fails.
    const heic = new File(["heic"], "IMG_1.HEIC");
    expect(
      imageFilesFromTransfer({ files: [heic, new File([""], "a")] }),
    ).toEqual([heic]);
    expect(transferHasFiles({ types: ["Files"] })).toBe(true);
    expect(transferHasFiles({ types: ["text/plain"] })).toBe(false);
  });

  it("shrinks until the data URL fits, and stops when it never does", async () => {
    const calls: number[] = [];
    const fitted = await shrinkDataUrl(async (edge) => {
      calls.push(edge);
      return edge < 1280
        ? jpeg
        : "x".repeat(PROMPT_IMAGE_LIMITS.maxDataUrlChars + 1);
    });
    expect(fitted).toBe(jpeg);
    expect(calls[0]).toBe(1280);
    expect(calls[1]).toBeLessThan(1280);
    await expect(
      shrinkDataUrl(async () =>
        "x".repeat(PROMPT_IMAGE_LIMITS.maxDataUrlChars + 1),
      ),
    ).rejects.toThrow(/too large/);
  });

  it("adds pictures up to the limit and reports the ones that fail", async () => {
    const file = new File(["png"], "shot.png", { type: "image/png" });
    const added = await addPromptImages(
      [],
      [file, new File(["t"], "a.txt", { type: "text/plain" })],
      async () => jpeg,
    );
    expect(added).toEqual({ images: [jpeg] });
    const full = await addPromptImages(
      [jpeg, jpeg, jpeg],
      [file],
      async () => jpeg,
    );
    expect(full.error).toMatch(/up to 3/);
    expect(full.images).toHaveLength(3);
    const broken = await addPromptImages([], [file], async () => {
      throw new Error(
        "Couldn't read that picture. Try a JPEG or PNG screenshot.",
      );
    });
    expect(broken).toEqual({
      images: [],
      error: "Couldn't read that picture. Try a JPEG or PNG screenshot.",
    });
  });
});
