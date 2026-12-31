import type { MediaState } from "@practice-lab/protocol";
import {
  analyseSamples,
  cancelChordAnalysis,
} from "../../chord-chart/chord-analysis";
import { drumHits } from "../../chord-chart/drum-hits";
import {
  createHostedParts,
  notesTakePiano,
  notesTakeSix,
  type NotesEnv,
} from "../../transcription/hosted-parts";
import {
  createLocalParts,
  localModels,
  localPartsOrigin,
  localPiano,
} from "../../transcription/local-parts";
import {
  createMediaAnalyser,
  createMediaTranscriber,
  decodeOnce,
  type StemReader,
} from "../../transcription/media-transcribe";
import {
  SAMPLE_RATE,
  cancelSongTranscription,
  monoSamples,
  transcribeSamples,
} from "../../transcription/transcribe";

/** The song being listened to: the one open in the player, or one the app goes on with after its page. */
export interface OpenSong {
  file(): Blob | null;
  state(): MediaState | null;
  stems: StemReader;
}

/** Whether a model writes each part of a separated song: a local server's --trial, or the service once it is offered. */
export const sixParts = () =>
  localPartsOrigin() ? localModels().length > 0 : notesTakeSix();

/** Whether a piano playing alone can be written better than on this device: the same two. */
export const pianoAlone = () =>
  localPartsOrigin() ? localPiano() : notesTakePiano();

/**
 * Everything the app hears in an open song: its beats and chords, its notes, and each instrument named apart. One
 * decoded copy serves them all.
 */
export function createEars(
  song: OpenSong,
  env: Pick<NotesEnv, "idToken" | "jobs"> & { mayHearParts(): boolean },
) {
  const decode = decodeOnce(async (file) =>
    monoSamples(await file.arrayBuffer()),
  );
  // MuScriptor writing each instrument named: on this computer in a development build told where it runs, else on the
  // app's service when the Worker offers it.
  const local = localPartsOrigin();
  const analyser = createMediaAnalyser(
    song.file,
    song.state,
    {
      decode,
      analyse: analyseSamples,
      cancel: cancelChordAnalysis,
      drums: (samples) => drumHits(samples, SAMPLE_RATE),
    },
    song.stems,
  );
  return {
    transcribe: createMediaTranscriber(
      song.file,
      song.state,
      {
        decode,
        transcribe: transcribeSamples,
        parts: local ? createLocalParts(local) : createHostedParts(env),
        mayHearParts: env.mayHearParts,
        sixParts,
        pianoAlone,
        rate: SAMPLE_RATE,
      },
      song.stems,
    ),
    analyze: analyser.analyze,
    /** The tool stopped listening: the beats and chords, and the notes of a whole song. */
    cancel() {
      analyser.cancel();
      cancelSongTranscription();
    },
  };
}
export type Ears = ReturnType<typeof createEars>;
