# Score library

107 bundled scores and tabs shipped in `8b72c006`. Sources, licences, where tools offer them, and how a deploy ships them are in [the archive](../../archive/plans/songs-and-scores/score-library.md).

## Not covered yet

- Guitar Pro and tab are machine-fingered from MIDI: playable and low on the neck, but not the fingering an editor would print, and held bass notes become one rhythm per onset (each slice lasts until the next note). Worth a guitarist's look at a few.
- No rock/pop-style tabs (riffs, bends, slides): no free-licensed source exists for real songs. Tab Riff Trainer's own riffs cover that.
- No jazz lead sheets or chord charts, no drums, no MuseScore-only sources (OpenScore quartets, OpenWTC). With MuseScore's command line, `scripts/score-library/build.mjs` could convert those.
- The iOS/Android offline copy now includes `scores/` (1.2 MB); not checked on a device.
- Lesson scores (`LessonScores.tsx`) don't offer the library.
