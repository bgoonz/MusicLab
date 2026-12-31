import { afterEach, expect, it, vi } from "vitest";
import { currentUndo, dismissUndo, runUndo, showUndo } from "../../app/interaction/undo-and-retry/undo";
import { offerLooperUndo } from "./looper-undo";

afterEach(() => dismissUndo());

function setup(restores = true) {
  const host = {
    restoreAside: vi.fn(() => restores),
    releaseAside: vi.fn(),
  };
  return { host, offer: offerLooperUndo(() => host) };
}

it("offers Undo for a cleared loop and brings it back", async () => {
  const { host, offer } = setup();
  const aside = { layer: null };
  offer(aside);
  expect(currentUndo()).toMatchObject({ message: "The loop was cleared." });
  await runUndo(currentUndo()!);
  expect(host.restoreAside).toHaveBeenCalledWith(aside);
});

it("lets the sound go when the message goes, however it goes", () => {
  const { host, offer } = setup();
  const aside = { layer: 2 };
  offer(aside);
  expect(currentUndo()).toMatchObject({ message: "Layer 2 was deleted." });
  expect(host.releaseAside).not.toHaveBeenCalled();
  showUndo({ message: "Something else", onUndo: () => {} });
  expect(host.releaseAside).toHaveBeenCalledWith(aside);
});

it("takes its own message away once the loop has changed, and nobody else's", () => {
  const { offer } = setup();
  offer({ layer: 1 });
  offer(null);
  expect(currentUndo()).toBeNull();
  const other = showUndo({ message: "Something else", onUndo: () => {} });
  offer(null);
  expect(currentUndo()?.id).toBe(other);
});
