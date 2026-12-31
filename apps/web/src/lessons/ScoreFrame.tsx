import { scrollBehavior } from "../app/interaction/motion";
import { useEffect, useRef, useState } from "react";
import { SANDBOX_ORIGIN } from "../config";

/** What the score page posts back. */
type ScoreMessage = {
  type?: unknown;
  status?: unknown;
  height?: unknown;
  cursor?: { top?: unknown; bottom?: unknown };
};

/**
 * A MusicXML score drawn by the sandbox's score page (OpenSheetMusicDisplay). The file is outside
 * data, so it's drawn and played on the sandbox site, not here: this frame only sends the text and
 * takes back whether it worked, how tall it is, and where the playing cursor is.
 */
export function ScoreFrame({
  xml,
  title,
  theme,
}: {
  xml: string;
  title: string;
  theme: "light" | "dark";
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(240);
  const [state, setState] = useState<"waiting" | "shown" | "error">("waiting");
  const src = new URL(`/score.html#theme=${theme}`, SANDBOX_ORIGIN).href;

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (
        event.source !== frame.current?.contentWindow ||
        event.origin !== SANDBOX_ORIGIN
      )
        return;
      const data = event.data as ScoreMessage;
      if (data?.type === "lab-score-ready") {
        frame.current?.contentWindow?.postMessage(
          { type: "lab-score", xml },
          SANDBOX_ORIGIN,
        );
      } else if (data?.type === "lab-score-state") {
        if (data.status === "shown" || data.status === "error")
          setState(data.status);
        if (typeof data.height === "number" && Number.isFinite(data.height))
          setHeight(Math.min(20_000, Math.max(120, Math.ceil(data.height))));
        // While it plays, keep the line with the cursor on screen.
        const top = Number(data.cursor?.top);
        const bottom = Number(data.cursor?.bottom);
        if (frame.current && Number.isFinite(top) && Number.isFinite(bottom)) {
          const box = frame.current.getBoundingClientRect();
          if (
            box.top + top < 60 ||
            box.top + bottom > window.innerHeight - 20
          ) {
            window.scrollBy({
              top: box.top + top - window.innerHeight * 0.25,
              behavior: scrollBehavior(),
            });
          }
        }
      }
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [xml]);

  return (
    <iframe
      ref={frame}
      key={`${theme}-${xml.length}`}
      src={src}
      title={`Score: ${title}`}
      data-testid="score-frame"
      data-state={state}
      sandbox="allow-scripts allow-same-origin"
      referrerPolicy="no-referrer"
      style={{
        width: "100%",
        height,
        border: "1px solid var(--line)",
        borderRadius: "var(--radius)",
        background: "var(--surface)",
      }}
    />
  );
}
