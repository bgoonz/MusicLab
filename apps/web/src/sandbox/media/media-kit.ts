/**
 * Everything a tool that plays a recording or a video needs in the app: the panels, and hearing the notes, chords
 * and parts in a file. ToolFrame loads it before it starts such a tool; no other tool downloads it.
 */
import { notesAreOffered } from "../transcription/hosted-parts";
import { askLocalModels, localPartsOrigin } from "../transcription/local-parts";

export { MediaPanel } from "./MediaPanel";
export { VideoPanel } from "./video/VideoPanel";
export { createEars, pianoAlone, sixParts } from "./song-work/ears";
export { createSongFrame, onOpenSong, songToShow } from "./song-work/song-work";
export { monoSamples } from "../transcription/transcribe";
export {
  askLocalModels,
  localModels,
  localPartsOrigin,
} from "../transcription/local-parts";
export { createLocalSeparator, localStemsOrigin } from "./stems/local-stems";
export {
  NOTES_BY,
  notesAreOffered,
  notesOfferedNow,
} from "../transcription/hosted-parts";
export { separate, stemSamples, stemsAreOffered, stemsQuote } from "./stems/stems";
export { keepRecording } from "./recording/keep-recording";
export { DEFAULT_TOOLS } from "../../files/opening/open-in";

// Whether the app's MuScriptor service is offered, asked as soon as such a tool can open: the tool learns it
// when its page has loaded (partsMedia in ToolFrame), and by then the answer is in.
void notesAreOffered();
// And which models a server on this computer offers for each part (a development build only).
const here = localPartsOrigin();
if (here) void askLocalModels(here);
