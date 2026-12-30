/** The passage picker is still loading: whoever opens a file by itself may ask again in a moment. */
export class PickerNotReady extends Error {
  constructor() {
    super("Files can't be opened here.");
  }
}
