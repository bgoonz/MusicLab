import type { Excerpt } from "@practice-lab/protocol";
import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { ExcerptPicker, type PassageFileOpener } from "./ExcerptPicker";

/**
 * The passage picker for a tool page ("excerpt": true tools): above the tool on the page, and under the
 * full-screen bar while the tool is full screen, so Import and Paste tab stay in reach there too (on a
 * phone, full screen is where people practise).
 *
 * The picker is drawn once into a box of its own, and that box moves between the two places, so an
 * import half done (choosing bars) carries on when full screen starts or ends.
 *
 * Use: put `home` where the picker goes on the page, and pass `onFullPageSlot` and `openFile` (a score file
 * chosen in the tool) to the ToolFrame.
 */
export function usePassageSlot(
  toolKey: string | null,
  onChange: (excerpt: Excerpt | null) => void,
): {
  home: ReactNode;
  onFullPageSlot: (slot: HTMLElement | null) => void;
  openFile: (file: File) => Promise<void>;
} {
  const [homeEl, setHomeEl] = useState<HTMLDivElement | null>(null);
  const [fullPageEl, setFullPageEl] = useState<HTMLElement | null>(null);
  const [box] = useState(() =>
    typeof document === "undefined" ? null : document.createElement("div"),
  );

  const picker = useRef<PassageFileOpener | null>(null);
  const openFile = useCallback(async (file: File) => {
    if (!picker.current) throw new Error("Files can't be opened here.");
    await picker.current(file);
  }, []);

  useLayoutEffect(() => {
    const place = fullPageEl ?? homeEl;
    if (!box || !place) return;
    place.appendChild(box);
    return () => {
      if (box.parentNode === place) place.removeChild(box);
    };
  }, [box, homeEl, fullPageEl]);

  if (!toolKey) return { home: null, onFullPageSlot: setFullPageEl, openFile };
  return {
    home: (
      <div className="tool-before" ref={setHomeEl}>
        {box &&
          createPortal(
            <ExcerptPicker
              key={toolKey}
              toolKey={toolKey}
              onChange={onChange}
              opener={picker}
            />,
            box,
          )}
      </div>
    ),
    onFullPageSlot: setFullPageEl,
    openFile,
  };
}
