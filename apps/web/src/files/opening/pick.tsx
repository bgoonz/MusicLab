import { useCallback, useEffect, useRef, useState } from "react";
import { loadChunk, warmChunk } from "../../app/chunk-recovery";
import { Icon } from "../../app/frame/icons";
import { showNotice } from "../../app/interaction/undo-and-retry/undo";
import { explainError } from "../../app/load-state";
import { t } from "../../i18n";
import { IS_NATIVE } from "../../platform";
import { afterStartup } from "../../services/after-startup";
import { Button } from "../../ui";
import { filesState, loadFiles, type FilesState } from "../storage/location";
import { eligibleFiles } from "./eligible";
import type { FileStore } from "../store";
import { useAllFiles, useFilesState } from "../useFiles";

/**
 * Opening a file from My files (docs/plans/product/my-files.md): one chooser for every tool and page that opens
 * a file. It lists only the files the opener's `accept` takes (an `<input type="file">` accept, matched
 * by `acceptsFile`), newest first, beside "From this device". A tool in the sandbox reaches it through
 * lab.files.pick; the tool then gets the one file picked, never the list.
 */

/** Where a pick came from. */
export interface Picked {
  file: File;
  from: "my-files" | "device";
}

/** A list in My files only works on the website with a folder (the phone apps keep their own chooser). */
export function storeOf(state: FilesState): FileStore | null {
  if (IS_NATIVE) return null;
  return state.status === "ready" || state.status === "cloud"
    ? state.store
    : null;
}

/** True where My files can be chosen from now: a folder picked on the website, allowed or waiting for an OK. */
export function canPickFromMyFiles(state: FilesState = filesState()): boolean {
  return !IS_NATIVE && ["ready", "locked", "cloud"].includes(state.status);
}

/**
 * The browser's own chooser, from this page: needs a press that is still fresh. Null when the musician
 * closes it. `doc` for tests.
 */
export function chooseFromDevice(
  accept: string,
  doc: Document = document,
): Promise<File | null> {
  return new Promise((resolve) => {
    const input = doc.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.hidden = true;
    input.dataset.testid = "pick-file-input";
    let settled = false;
    const done = (file: File | null) => {
      if (settled) return;
      settled = true;
      input.remove();
      resolve(file);
    };
    input.addEventListener("change", () => done(input.files?.[0] ?? null));
    input.addEventListener("cancel", () => done(null));
    doc.body.appendChild(input);
    input.click();
  });
}

// The dialog itself (pick-dialog.tsx) comes after the page: every tool's page has this file, few ever open one.
const importDialog = () => import("./pick-dialog");
type Dialog = Awaited<ReturnType<typeof importDialog>>["PickFileDialog"];

/** The dialog, or null with a notice when it couldn't be fetched (no network). */
async function loadDialog(): Promise<Dialog | null> {
  try {
    return await loadChunk(importDialog, (module) => module.PickFileDialog);
  } catch (error) {
    showNotice(explainError(error));
    return null;
  }
}

/** Where My files can be chosen from, fetches the dialog once the page is quiet, so a press doesn't wait for it. */
function useDialogReady(wanted: boolean) {
  useEffect(() => {
    if (!wanted) return;
    return afterStartup(() => void warmChunk(importDialog));
  }, [wanted]);
}

/**
 * The chooser for a tool (lab.files.pick, and its own `<input type="file">`): `pick(accept)` shows it and
 * resolves to the file picked and where from, or null. With nothing in My files the tool could open, it
 * goes straight to the browser's chooser while the press is fresh. Render `dialog`.
 */
export function usePickFile(title?: string) {
  const [asking, setAsking] = useState<{
    Dialog: Dialog;
    accept: string;
    resolve: (picked: Picked | null) => void;
  } | null>(null);
  useDialogReady(canPickFromMyFiles(useFilesState()));
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  // Leaving the page answers "nothing" to a chooser still open.
  useEffect(
    () => () => {
      asking?.resolve(null);
    },
    [asking],
  );

  const pick = useCallback(async (accept: string): Promise<Picked | null> => {
    await loadFiles();
    const state = filesState();
    const store = storeOf(state);
    if (store) {
      // The cloud's first list still on its way: nothing here yet isn't nothing there, so the chooser waits for it.
      const waiting = store.waiting ?? false;
      const all = await store.all().catch(() => null);
      const fresh = (
        navigator as Navigator & { userActivation?: { isActive: boolean } }
      ).userActivation?.isActive;
      if (all && !waiting && eligibleFiles(all, accept).length === 0 && fresh) {
        const file = await chooseFromDevice(accept);
        return file ? { file, from: "device" } : null;
      }
    }
    const Dialog = live.current ? await loadDialog() : null;
    if (!Dialog || !live.current) return null;
    return new Promise<Picked | null>((resolve) =>
      setAsking({ Dialog, accept, resolve }),
    );
  }, []);

  const finish = (picked: Picked | null) => {
    asking?.resolve(picked);
    // Only its own: a later question may be open by now.
    setAsking((now) => (now === asking ? null : now));
  };

  const dialog = asking ? (
    <asking.Dialog
      accept={asking.accept}
      {...(title ? { title } : {})}
      onPick={(file) => finish({ file, from: "my-files" })}
      onDevice={() => {
        void chooseFromDevice(asking.accept).then((file) => {
          if (file) finish({ file, from: "device" });
        });
      }}
      onClose={() => finish(null)}
    />
  ) : null;
  return { pick, dialog };
}

/**
 * "From My files" beside a page's own Open button: shown where My files is set up and holds a file
 * `accept` takes (or is waiting for the browser's OK, when it can't tell). Opens the chooser with My
 * files only; `onFile` gets the File picked.
 */
export function FromMyFiles({
  accept,
  onFile,
  title,
  size = "sm",
  className,
  disabled,
  plainClassName,
  testId = "from-my-files",
}: {
  accept: string;
  onFile: (file: File) => void;
  title?: string;
  size?: "sm" | "md";
  className?: string;
  disabled?: boolean;
  /** A plain <button> with these classes, for a panel with its own button look (the media player). */
  plainClassName?: string;
  testId?: string;
}) {
  const state = useFilesState();
  const store = storeOf(state);
  const { files } = useAllFiles(store);
  const [open, setOpen] = useState<{ Dialog: Dialog } | null>(null);
  useDialogReady(canPickFromMyFiles(state));
  const show = () =>
    void loadDialog().then((Dialog) => Dialog && setOpen({ Dialog }));
  const any = files ? eligibleFiles(files, accept).length > 0 : false;
  if (!canPickFromMyFiles(state)) return null;
  if (state.status !== "locked" && !any) return null;
  return (
    <>
      {plainClassName ? (
        <button
          type="button"
          className={plainClassName}
          data-testid={testId}
          disabled={disabled}
          onClick={show}
        >
          {t("From My files")}
        </button>
      ) : (
        <Button
          size={size}
          {...(className ? { className } : {})}
          icon={<Icon name="folder" size={16} />}
          data-testid={testId}
          disabled={disabled}
          onClick={show}
        >
          {t("From My files")}
        </Button>
      )}
      {open && (
        <open.Dialog
          accept={accept}
          {...(title ? { title } : {})}
          onPick={(file) => {
            setOpen(null);
            onFile(file);
          }}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  );
}
