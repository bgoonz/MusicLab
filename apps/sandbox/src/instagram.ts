import type { VideoPlayback } from "@practice-lab/protocol";
import { connectBridge } from "./players/bridge";
import { readVideo } from "./players/loop";

/**
 * Instagram's post embed. Instagram offers no way for another page to control or follow its
 * player, so this page only shows the post; the musician uses Instagram's own controls. The tool
 * hears only that it loaded.
 */
const video = readVideo("instagram");
const status = document.getElementById("status")!;
if (!video || video.source.provider !== "instagram") {
  status.textContent =
    "Couldn't load this Instagram post. Close the player and open it again.";
} else {
  let loaded = false;
  const state = (): VideoPlayback => ({
    provider: "instagram",
    loaded,
    playing: false,
    time: 0,
    duration: 0,
    rate: 1,
    start: 0,
    end: null,
    loop: false,
    gap: 0,
    passes: 0,
  });
  const bridge = connectBridge(
    () => {},
    () => bridge.send(state()),
  );
  const screen = document.getElementById("screen")!;
  screen.classList.add("portrait");
  const iframe = document.createElement("iframe");
  iframe.title = "Instagram video";
  iframe.allow = "autoplay; encrypted-media; fullscreen; picture-in-picture";
  iframe.allowFullscreen = true;
  iframe.src = `https://www.instagram.com/${video.source.kind}/${video.source.id}/embed/`;
  iframe.addEventListener("load", () => {
    loaded = true;
    status.textContent =
      "Instagram doesn't let other sites loop or slow its videos. Use the post's own controls.";
    bridge.send(state());
  });
  screen.append(iframe);
}
