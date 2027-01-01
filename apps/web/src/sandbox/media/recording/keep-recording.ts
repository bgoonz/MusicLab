import { showUndo } from "../../../app/interaction/undo-and-retry/undo";
import { t } from "../../../i18n";
import { keepDataOnDevice } from "../../../services/account/keep-data";
import { downloadBlob } from "../../../services/files/download";
import { PLAYER_TAKE } from "../../../services/recordings/saved-recordings";
import {
  deviceTakeStore,
  type StoredTake,
  type TakeStore,
} from "../../../services/recordings/tool-takes";

/**
 * A recording made in the media player, stopped there or left while it ran (a link, a routine's next drill):
 * kept on this device with the takes, as a tool's own take is, so Saved recordings has it. The message says
 * so, with Delete for one nobody wanted.
 */
export async function keepRecording(
  file: File,
  seconds: number,
  tool: { id: string; title: string },
  store: TakeStore = deviceTakeStore,
): Promise<void> {
  if (!file.size) return;
  const take: StoredTake = {
    id: crypto.randomUUID(),
    owner: tool.id,
    tool: tool.title,
    name: file.name.replace(/\.\w+$/, ""),
    note: "",
    createdAt: Date.now(),
    duration: seconds,
    startBar: null,
    bpm: null,
    rate: 1,
    refStart: null,
    offset: 0,
    mime: file.type,
    bytes: file.size,
    blob: file,
    peaks: [],
    // No tool lists it as its own take: Saved recordings has its Delete.
    data: PLAYER_TAKE,
  };
  try {
    await store.put(take);
  } catch {
    // Still here to open and save until the page closes.
    store.hold(take);
    showUndo({
      message: t(
        "“{name}” isn't kept: this browser's storage is full or blocked. Save it before you close this page.",
        { name: take.name },
      ),
      undoLabel: t("Save"),
      onUndo: () =>
        downloadBlob(file.name, file, {
          hint: { folder: "recordings", sub: tool.title },
        }),
    });
    return;
  }
  void keepDataOnDevice();
  showUndo({
    message: t(
      "Your recording is kept on this device. It's in Saved recordings.",
    ),
    undoLabel: t("Delete"),
    onUndo: () => store.delete(take.id),
  });
}
