import { MediaOfferSchema, type MediaOffer } from "@practice-lab/protocol";
import { showNotice } from "../../app/interaction/undo-and-retry/undo";
import { PickerNotReady } from "../../excerpts/picker-not-ready";
import type { DefaultTool } from "../../files/opening/open-in";
import { t } from "../../i18n";

/** The passage picker loads with its page; how long to wait for it, and how often to look. */
const PICKER_TRIES = 40;
const PICKER_EVERY_MS = 250;

/** Opens a file from My files in the tool that has just started, the way that tool takes one (files/opening/open-in.ts). */
export function openHanded(
  { tool, file }: { tool: DefaultTool; file: File },
  frame: {
    /** The tool is still the one on the page. */
    alive(): boolean;
    play(offer: MediaOffer, file: File): void;
    passage(file: File): Promise<void> | undefined;
    /** Whether the tool's input of that id took it. */
    input(file: File, input: string): Promise<boolean>;
  },
): void {
  if (tool.by === "player")
    return frame.play(MediaOfferSchema.parse(tool.offer), file);
  if (tool.by === "input") {
    void frame
      .input(file, tool.input)
      .catch(() => false)
      .then((took) => {
        if (took || !frame.alive()) return;
        showNotice(
          t(
            "{tool} didn't open {name}. Press “{button}” there and choose it.",
            { tool: tool.title, name: file.name, button: tool.button },
          ),
        );
      });
    return;
  }
  const attempt = async (left: number): Promise<void> => {
    if (!frame.alive()) return;
    try {
      await (frame.passage(file) ?? Promise.reject(new Error()));
    } catch (error) {
      if (error instanceof PickerNotReady && left > 0)
        return void setTimeout(() => void attempt(left - 1), PICKER_EVERY_MS);
      showNotice(
        error instanceof Error && error.message
          ? error.message
          : t("That didn't work. Try again."),
      );
    }
  };
  void attempt(PICKER_TRIES);
}
