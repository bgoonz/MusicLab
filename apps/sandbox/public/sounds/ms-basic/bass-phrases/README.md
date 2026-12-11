# Walking-bass phrases

walking.json and two-feel.json are the walking-bass and two-feel phrase databases of **JJazzLab**'s
jjSwing rhythm engine, by Jerome Lelasseux (https://github.com/jjazzboss/JJazzLab, files
plugins/JJSwing/src/main/resources/org/jjazz/jjswing/bass/db/WalkingBassMidiDB.mid,
WalkingBass2feelAMidiDB.mid and WalkingBass2feelBMidiDB.mid), converted from MIDI to JSON by
scripts/build-bass-phrases.ts in the Practice Lab repository: the same notes, timings, velocities and
chord symbols, with chord spellings changed to the ones Tonal reads.

They are licensed under the GNU Lesser General Public License, version 2.1 (LICENSE-LGPL-2.1.txt beside
this file). They are a separate data file that Practice Lab loads at run time: you may replace them
with your own version of the same format, and the app uses it. The original files are available from
the JJazzLab repository above; ask Practice Lab for the converted ones if that repository is ever gone.
