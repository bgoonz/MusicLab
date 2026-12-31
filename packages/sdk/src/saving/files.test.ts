import { afterEach, describe, expect, it, vi } from "vitest";
import type { InputEvent } from "@practice-lab/protocol";
import { createFiles } from "./files";

function host(myFiles: boolean, answer: unknown = null) {
  const listeners: ((event: InputEvent) => void)[] = [];
  const request = vi.fn(async () => answer);
  return {
    request,
    onInput: (listener: (event: InputEvent) => void) =>
      listeners.push(listener),
    myFiles,
    send: (event: InputEvent) =>
      listeners.forEach((listener) => listener(event)),
  };
}

describe("lab.files", () => {
  it("asks the app for a file, with the accept, and hands back a File", async () => {
    const fake = host(true, {
      name: "Riff.gp5",
      type: "",
      bytes: new Uint8Array([71, 80]),
      modified: 1_700_000_000_000,
      from: "my-files",
    });
    const files = createFiles(fake, async () => null);
    expect(files.available).toBe(true);
    const file = await files.pick({ accept: ".gp5,.txt" });
    expect(fake.request).toHaveBeenCalledWith("file.pick", {
      accept: ".gp5,.txt",
    });
    expect(file).toBeInstanceOf(File);
    expect(file?.name).toBe("Riff.gp5");
    expect(file?.lastModified).toBe(1_700_000_000_000);
    expect([...new Uint8Array(await file!.arrayBuffer())]).toEqual([71, 80]);
  });

  it("is null when the musician picks nothing", async () => {
    const files = createFiles(host(true, null), async () => null);
    expect(await files.pick()).toBeNull();
  });

  it("follows the app as My files comes and goes", () => {
    const fake = host(false);
    const files = createFiles(fake, async () => null);
    expect(files.available).toBe(false);
    fake.send({ kind: "my-files", available: true });
    expect(files.available).toBe(true);
    fake.send({ kind: "my-files", available: false });
    expect(files.available).toBe(false);
  });

  it("says so when there was no press, where the browser would open nothing and never answer", async () => {
    const click = vi.fn();
    const input = Object.assign(new EventTarget(), {
      setAttribute() {},
      remove() {},
      click,
      files: [],
    });
    vi.stubGlobal("document", {
      createElement: () => input,
      body: { appendChild() {} },
    });
    const files = createFiles(host(false), async () => null);
    vi.stubGlobal("navigator", { userActivation: { isActive: false } });
    await expect(files.pick()).rejects.toThrow(/only from a press/);
    expect(click).not.toHaveBeenCalled();
    // With a press, or in a browser that can't tell, the chooser opens.
    for (const navigator of [{ userActivation: { isActive: true } }, {}]) {
      vi.stubGlobal("navigator", navigator);
      const picked = files.pick();
      input.dispatchEvent(new Event("cancel"));
      expect(await picked).toBeNull();
    }
    expect(click).toHaveBeenCalledTimes(2);
    vi.unstubAllGlobals();
  });

  it("saves through lab.export", async () => {
    const save = vi.fn(async () => ({ saved: true, name: "Groove.mid" }));
    const files = createFiles(host(true), save);
    const file = { name: "Groove", type: "midi", data: "x" } as never;
    await files.save(file);
    expect(save).toHaveBeenCalledWith(file);
  });
});

describe("a file opened in the tool from My files", () => {
  afterEach(() => vi.unstubAllGlobals());
  const event = (name: string, input = "file") =>
    ({
      kind: "open-file",
      id: 7,
      input,
      name,
      type: "",
      bytes: new Uint8Array([60, 62]),
      modified: 5,
    }) as InputEvent;
  /** A page with one file input that takes scores. */
  const page = () => {
    const input = Object.assign(new EventTarget(), {
      type: "file",
      disabled: false,
      accept: ".musicxml,.XML, .mxl,application/xml",
      files: [] as File[],
    });
    vi.stubGlobal("document", {
      getElementById: (id: string) => (id === "file" ? input : null),
    });
    vi.stubGlobal(
      "DataTransfer",
      class {
        files: File[] = [];
        items = { add: (file: File) => this.files.push(file) };
      },
    );
    const changed = vi.fn(() => input.files.map((file) => file.name));
    input.addEventListener("change", changed);
    const fake = host(false);
    createFiles(fake, async () => null);
    return { input, changed, fake };
  };

  it("reaches the input it names, as if picked there, and is answered", async () => {
    const { input, changed, fake } = page();
    fake.send(event("Tune.MusicXML"));
    expect(changed).toHaveReturnedWith(["Tune.MusicXML"]);
    expect([...new Uint8Array(await input.files[0]!.arrayBuffer())]).toEqual([
      60, 62,
    ]);
    expect(fake.request).toHaveBeenCalledExactlyOnceWith("file.opened", {
      id: 7,
      ok: true,
    });
  });

  it("is refused when the input doesn't take that kind, or isn't there", () => {
    const { changed, fake } = page();
    fake.send(event("Song.mp3"));
    fake.send(event("Tune.xml", "other"));
    expect(changed).not.toHaveBeenCalled();
    expect(fake.request.mock.calls).toEqual([
      ["file.opened", { id: 7, ok: false }],
      ["file.opened", { id: 7, ok: false }],
    ]);
  });
});
