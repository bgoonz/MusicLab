/**
 * Everything a tool that plays a recording or a video needs in the app: the panels, and hearing the notes, chords
 * and parts in a file. ToolFrame loads it before it starts such a tool; no other tool downloads it.
 */
import { notesAreOffered } from "../transcription/hosted-parts";
import { askLocalModels, localPartsOrigin } from "../transcription/local-parts";

export { MediaPanel } from "./MediaPanel";
export { VideoPanel } from "./VideoPanel";
export { analyseSamples, cancelChordAnalysis } from "../chord-chart/chord-analysis";
export {
  createMediaAnalyser,
  createMediaTranscriber,
  decodeOnce,
} from "../transcription/media-transcribe";
export { SAMPLE_RATE, monoSamples, transcribeSamples } from "../transcription/transcribe";
export {
  askLocalModels,
  createLocalParts,
  localModels,
  localPartsOrigin,
} from "../transcription/local-parts";
export { createLocalSeparator, localStemsOrigin } from "./local-stems";
export {
  NOTES_BY,
  createHostedParts,
  notesAreOffered,
  notesOfferedNow,
  notesTakeSix,
} from "../transcription/hosted-parts";
export { separate, stemSamples, stemsAreOffered, stemsQuote } from "./stems";
export { keepRecording } from "./keep-recording";
export { drumHits } from "../chord-chart/drum-hits";

// Whether the app's MuScriptor service is offered, asked as soon as such a tool can open: the tool learns it
// when its page has loaded (partsMedia in ToolFrame), and by then the answer is in.
void notesAreOffered();
// And which models a server on this computer offers for each part (a development build only).
const here = localPartsOrigin();
if (here) void askLocalModels(here);
