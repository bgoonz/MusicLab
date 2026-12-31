# Tab Riff Trainer

[Completed work](../../archive/plans/songs-and-scores/tab-riff-trainer.md)

Version 11 (19 December 2026, Bryan's feedback) has two sides, **Practice** and **Write my own**, and one way to open a file.

- **Writing** is by the neck: each press adds the next note with the chosen length and bars are added for ever. Nothing plays but a short quiet note. A note pressed in the tab is picked, and the same buttons then change it. Tabs save themselves as they are written (`mine`, with `counted: true`; tabs from before version 11 lose the empty places after their last note as they load, and the old unsaved draft becomes "My own tab").
- **Open a file** gives the file to the app's passage picker (`lab.reading.pickPassage`). A file with one part and at most 32 bars is used at once; otherwise the picker asks for the part and bars. Community pages don't offer it, because a tool there is someone else's code and the picker saves what it opens.
- **Left out on purpose:** the count-in switch (always one bar), bars per line, the writing grid, Edit as text, and the step, loops and top tempo of Speed up (now one choice).

Still worth doing with real players: guitarists writing a riff of their own on a phone, and opening original Guitar Pro, MusicXML and text tab files with techniques and several parts. Run the trainer's browser tests with the flag enabled before publishing or featuring it.
