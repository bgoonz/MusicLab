import type {
  FilePickResult,
  InputEvent,
  RequestMethod,
} from "@practice-lab/protocol";

/**
 * lab.files: the musician's files. `pick({ accept })` opens one file, from My files or this device; where
 * the app has My files (its init said `myFiles`) the app draws the chooser and lists only the files
 * `accept` takes, so the tool never sees the folder, only the file picked. `save` is lab.export.
 *
 * A tool's own `<input type="file">` gets the same chooser: a click on it (or its label, or `click()`
 * from a button) asks the app instead of opening the browser's chooser, with the input's `accept`, and
 * the file picked arrives as the input's `files` with a `change` event, as if the browser had given it.
 * `data-lab-device-only` on an input keeps the browser's own chooser.
 *
 * "Open in …" in My files gives one of the app's own templates a file the same way, with no press in the tool.
 */
export interface Files {
  /** True while My files can be chosen from (the website, with a folder picked). */
  readonly available: boolean;
  /**
   * One file the musician picks: from My files (only files `accept` takes) or from this device. Call it
   * from a click. Null when they pick nothing.
   */
  pick(options?: { accept?: string }): Promise<File | null>;
  /** lab.export by another name: offers the musician a file to save, into My files where there is one. */
  save: (file: never) => Promise<unknown>;
}

interface FilesHost {
  request(method: RequestMethod, params?: unknown): Promise<unknown>;
  onInput(listener: (event: InputEvent) => void): void;
  /** The app answers file.pick, with My files to choose from now. */
  myFiles?: boolean | null;
}

/** The browser's own chooser, from inside the tool: works where the press that called it is still fresh. */
function deviceFile(accept: string): Promise<File | null> {
  // Without a press the browser opens nothing and says nothing: the wait would never end.
  if (navigator.userActivation && !navigator.userActivation.isActive)
    return Promise.reject(
      new Error(
        "lab.files.pick opens the chooser only from a press in the tool.",
      ),
    );
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.hidden = true;
    input.setAttribute("data-lab-device-only", "");
    const done = (file: File | null) => {
      input.remove();
      resolve(file);
    };
    input.addEventListener("change", () => done(input.files?.[0] ?? null), {
      once: true,
    });
    input.addEventListener("cancel", () => done(null), { once: true });
    document.body.appendChild(input);
    input.click();
  });
}

function toFile(result: FilePickResult): File | null {
  if (!result) return null;
  return new File([result.bytes.slice()], result.name, {
    type: result.type,
    lastModified: result.modified,
  });
}

/** Hand `file` to `input` as the browser would: its `files`, then `input` and `change`. */
export function giveToInput(input: HTMLInputElement, file: File): boolean {
  try {
    const transfer = new DataTransfer();
    transfer.items.add(file);
    input.files = transfer.files;
  } catch {
    return false;
  }
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
  return true;
}

/** A file the musician opened in this tool from My files: to the input it names, if that takes such a file. */
function takeFile(event: Extract<InputEvent, { kind: "open-file" }>): boolean {
  const input = document.getElementById(event.input) as HTMLInputElement | null;
  if (input?.type !== "file" || input.disabled) return false;
  const name = event.name.toLowerCase();
  const takes = input.accept
    .toLowerCase()
    .split(",")
    .some((part) => /^\s*\.\w+\s*$/.test(part) && name.endsWith(part.trim()));
  if (!takes) return false;
  const { bytes, type, modified } = event;
  const file = new File([bytes.slice()], event.name, {
    type,
    lastModified: modified,
  });
  return giveToInput(input, file);
}

export function createFiles(
  host: FilesHost,
  save: Files["save"],
): Files & { install(): void } {
  let available = Boolean(host.myFiles);
  host.onInput((event) => {
    if (event.kind === "my-files") available = event.available;
    if (event.kind === "open-file")
      void host
        .request("file.opened", { id: event.id, ok: takeFile(event) })
        .catch(() => {});
  });

  async function pick(options: { accept?: string } = {}): Promise<File | null> {
    const accept = typeof options.accept === "string" ? options.accept : "";
    if (!available) return deviceFile(accept);
    const result = (await host.request("file.pick", {
      accept,
    })) as FilePickResult;
    return toFile(result);
  }

  /** The app's chooser in place of the browser's for a file input, while My files is there. */
  function answer(input: HTMLInputElement) {
    void pick({ accept: input.accept }).then(
      (file) => {
        if (!file || !giveToInput(input, file))
          input.dispatchEvent(new Event("cancel"));
      },
      (error: unknown) => {
        console.warn(
          `lab.files: ${error instanceof Error ? error.message : String(error)}`,
        );
        input.dispatchEvent(new Event("cancel"));
      },
    );
  }

  const ours = (target: EventTarget | null): target is HTMLInputElement =>
    typeof HTMLInputElement !== "undefined" &&
    target instanceof HTMLInputElement &&
    target.type === "file" &&
    !target.disabled &&
    !target.hasAttribute("data-lab-device-only");

  function install() {
    // Only in a page (tests may install the lab without one).
    if (
      typeof document === "undefined" ||
      typeof HTMLInputElement === "undefined"
    )
      return;
    // Capture, so the browser's chooser is stopped before anything else sees the click.
    document.addEventListener(
      "click",
      (event) => {
        if (!available || !ours(event.target) || event.defaultPrevented) return;
        event.preventDefault();
        answer(event.target);
      },
      { capture: true },
    );
    // input.showPicker() opens the chooser without a click.
    const proto = HTMLInputElement.prototype as HTMLInputElement & {
      showPicker?: () => void;
    };
    const showPicker = proto.showPicker;
    if (typeof showPicker === "function") {
      Object.defineProperty(proto, "showPicker", {
        configurable: true,
        writable: true,
        value: function (this: HTMLInputElement) {
          if (available && ours(this)) return answer(this);
          return showPicker.call(this);
        },
      });
    }
  }

  return {
    get available() {
      return available;
    },
    pick,
    save,
    install,
  };
}
