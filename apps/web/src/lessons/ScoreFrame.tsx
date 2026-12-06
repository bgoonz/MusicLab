import { useEffect, useRef, useState } from "react";
import { SANDBOX_ORIGIN } from "../config";

/**
 * A MusicXML score drawn by the sandbox's score page (OpenSheetMusicDisplay). The file is outside
 * data, so it's drawn on the sandbox site, not here: this frame only sends the text and takes back
 * whether it worked and how tall it is.
 */
export function ScoreFrame({ xml, title, theme }: { xml: string; title: string; theme: "light" | "dark" }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(240);
  const [state, setState] = useState<"waiting" | "shown" | "error">("waiting");
  const src = new URL(`/score.html#theme=${theme}`, SANDBOX_ORIGIN).href;

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (event.source !== frame.current?.contentWindow || event.origin !== SANDBOX_ORIGIN) return;
      const data = event.data as { type?: unknown; status?: unknown; height?: unknown };
      if (data?.type === "lab-score-ready") {
        frame.current?.contentWindow?.postMessage({ type: "lab-score", xml }, SANDBOX_ORIGIN);
      } else if (data?.type === "lab-score-state") {
        if (data.status === "shown" || data.status === "error") setState(data.status);
        if (typeof data.height === "number" && Number.isFinite(data.height)) setHeight(Math.min(20_000, Math.max(120, Math.ceil(data.height))));
      }
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [xml]);

  return (
    <iframe ref={frame} key={`${theme}-${xml.length}`} src={src} title={`Score: ${title}`} data-testid="score-frame" data-state={state}
      sandbox="allow-scripts allow-same-origin" referrerPolicy="no-referrer"
      style={{ width: "100%", height, border: "1px solid var(--line, #8883)", borderRadius: 12, background: theme === "dark" ? "#1b1d22" : "#fff" }} />
  );
}
