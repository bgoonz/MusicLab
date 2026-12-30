/**
 * Everything a tool that plays a recording or a video needs in the app: the panels, and hearing the notes, chords
 * and parts in a file. ToolFrame loads it before it starts such a tool; no other tool downloads it.
 */
import { notesAreOffered } from "./hosted-parts";

export { MediaPanel } from "./MediaPanel";
export { VideoPanel } from "./VideoPanel";
export { analyseSamples, cancelChordAnalysis } from "./chord-analysis";
export {
  createMediaAnalyser,
  createMediaTranscriber,
  decodeOnce,
} from "./media-transcribe";
export { SAMPLE_RATE, monoSamples, transcribeSamples } from "./transcribe";
export { createLocalParts, localPartsOrigin } from "./local-parts";
export { createLocalSeparator, localStemsOrigin } from "./local-stems";
export {
  createHostedParts,
  notesAreOffered,
  notesOfferedNow,
} from "./hosted-parts";
export { separate, stemSamples, stemsAreOffered, stemsQuote } from "./stems";
export { drumHits } from "./drum-hits";

// Whether the app's MuScriptor service is offered, asked as soon as such a tool can open: the tool learns it
// when its page has loaded (partsMedia in ToolFrame), and by then the answer is in.
void notesAreOffered();
