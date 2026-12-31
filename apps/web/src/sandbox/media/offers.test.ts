// What the Worker offers (separating a song, writing its notes), asked again when it couldn't be reached.
import { beforeEach, expect, it, vi } from "vitest";

const offer = vi.hoisted(() => ({ fetch: vi.fn() }));
vi.mock("../../services/ai/generation", () => ({ fetchFreeOffer: offer.fetch }));

beforeEach(() => {
  vi.resetModules();
  offer.fetch.mockReset();
});

it("asks about separating songs again after a failed answer, then once", async () => {
  const { stemsAreOffered } = await import("./stems");
  offer.fetch.mockResolvedValueOnce(null);
  offer.fetch.mockResolvedValue({ stems: true });
  expect(await stemsAreOffered()).toBe(false);
  expect(await stemsAreOffered()).toBe(true);
  expect(await stemsAreOffered()).toBe(true);
  expect(offer.fetch).toHaveBeenCalledTimes(2);
});

it("asks about writing notes again after a failed answer, then once", async () => {
  const { notesAreOffered, notesOfferedNow } = await import("../transcription/hosted-parts");
  offer.fetch.mockResolvedValueOnce(null);
  offer.fetch.mockResolvedValue({ notes: true });
  expect(await notesAreOffered()).toBe(false);
  expect(notesOfferedNow()).not.toBe(true);
  expect(await notesAreOffered()).toBe(true);
  expect(notesOfferedNow()).toBe(true);
  await notesAreOffered();
  expect(offer.fetch).toHaveBeenCalledTimes(2);
});

it("keeps a no from the Worker for the visit", async () => {
  const { stemsAreOffered } = await import("./stems");
  offer.fetch.mockResolvedValue({ stems: false });
  await stemsAreOffered();
  expect(await stemsAreOffered()).toBe(false);
  expect(offer.fetch).toHaveBeenCalledTimes(1);
});

it("sends a separated song's six parts only once the Worker says the service takes them", async () => {
  const { notesAreOffered, notesTakeSix } = await import("../transcription/hosted-parts");
  offer.fetch.mockResolvedValueOnce(null);
  offer.fetch.mockResolvedValue({ notes: { perDay: 15, parts: true } });
  await notesAreOffered();
  expect(notesTakeSix()).toBe(false);
  await notesAreOffered();
  expect(notesTakeSix()).toBe(true);
});

it("sends no six parts to a service whose Worker doesn't mention them", async () => {
  const { notesAreOffered, notesTakeSix } = await import("../transcription/hosted-parts");
  offer.fetch.mockResolvedValue({ notes: { perDay: 15 } });
  expect(await notesAreOffered()).toBe(true);
  expect(notesTakeSix()).toBe(false);
});
