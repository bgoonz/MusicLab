// An exported tool file inlines the SDK; OpenSheetMusicDisplay (about a megabyte) is left out of it.
// <lab-sheet> in such a file says so instead of drawing.
export class OpenSheetMusicDisplay {
  constructor() {
    throw new Error(
      "Scores show only inside Practice Lab. Open this tool there to see the score.",
    );
  }
}
