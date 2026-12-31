import { describe, expect, it } from "vitest";
import { ConfirmQueue, type PendingQuestion } from "./confirm-queue";

const setup = () => {
  const shown: (string | null)[] = [];
  const queue = new ConfirmQueue<string>(
    (current: PendingQuestion<string> | null) =>
      shown.push(current?.request ?? null),
  );
  const ask = (title: string) =>
    new Promise<boolean>((resolve) => queue.add(title, (ok) => resolve(ok)));
  return { queue, shown, ask };
};

describe("ConfirmQueue", () => {
  it("answers two questions asked at once, in order, instead of dropping the first", async () => {
    const { queue, shown, ask } = setup();
    const exporting = ask("Save Groove.mid?");
    const saving = ask("Save Take 1.webm?");
    expect(shown).toEqual(["Save Groove.mid?"]);
    queue.close(true);
    expect(shown).toEqual(["Save Groove.mid?", "Save Take 1.webm?"]);
    queue.close(false);
    expect(shown.at(-1)).toBeNull();
    await expect(exporting).resolves.toBe(true);
    await expect(saving).resolves.toBe(false);
  });

  it("answers no to every waiting question when the page goes away, and to later ones", async () => {
    const { queue, ask } = setup();
    const first = ask("one");
    const second = ask("two");
    queue.dispose();
    await expect(first).resolves.toBe(false);
    await expect(second).resolves.toBe(false);
    await expect(ask("three")).resolves.toBe(false);
    queue.open();
    const fourth = ask("four");
    expect(queue.current?.request).toBe("four");
    queue.close(true);
    await expect(fourth).resolves.toBe(true);
  });

  it("passes the note typed and gives each question its own id", () => {
    const { queue } = setup();
    let note = "";
    queue.add("a", (_ok, typed) => {
      note = typed;
    });
    const firstId = queue.current!.id;
    queue.add("b", () => {});
    queue.close(true, "hello");
    expect(note).toBe("hello");
    expect(queue.current!.id).not.toBe(firstId);
    // A late second answer for the first question doesn't answer the next one.
    queue.close(false, "", firstId);
    expect(queue.current?.request).toBe("b");
  });
});
