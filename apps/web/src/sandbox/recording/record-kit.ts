/**
 * What a tool with the "record" permission needs from the app: the take recorder and the looper, their
 * panels, and the device's take store. ToolFrame imports this only for such tools, as the frame starts
 * (never inside a press: the microphone and audio need the press's activation, which a slow import could
 * outlast). Most tools, a plain metronome included, never load it.
 */
export { TakeHost, browserTakeEnv } from "./takes";
export { LooperHost, browserLooperEnv } from "../looper/looper";
export { RecordingIndicator, TakesPanel } from "./TakesPanel";
export { RecordInputPicker, recordsTakes } from "./RecordInputPicker";
export { LooperPanel, LooperRecordingIndicator } from "../looper/LooperPanel";
export { deviceTakeStore } from "../../services/recordings/tool-takes";
export { deviceLoopKeeper } from "../../services/recordings/kept-loops";
export { waveformPeaks } from "../../services/recordings/takes";
export { currentOutput, currentOutputRoute } from "../../services/sound/output-route";
