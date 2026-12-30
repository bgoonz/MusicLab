# Theory Calculator: is it right, and is it useful?

19 December 2026. Bryan asked for both audits before any redesign. Version 3 of the template was run on 50 sets
of notes and its answers compared with ones worked out by hand. Version 4 fixes what was wrong. Its answers are
checked by `templates/theory-calculator.test.ts`, which works out every chord, interval, scale and numeral from
letters and half steps, without the code under test.

## Accuracy

**Right before, and still right.** C E G is I in C, IV in G, V in F, III in A minor, VI in E minor and VII in
D minor (natural minor's own chord on the 7th). It is also V in F minor: minor keys raise the 7th to make that
chord, and it's the one players meet. Interval names, inversions, secondary dominants, the Neapolitan and the
three augmented 6ths were right too.

| Notes | Version 3 said | Now |
| --- | --- | --- |
| C D♭ E | A D♭ chord, "DbmMaj7no5" | No common name; the notes are listed |
| F♯ A♭ C | A♭7 without its 5th, over F♯ | Italian augmented 6th, with F♯ at the bottom |
| C E G D, and C E G♭ | Symbols like "CMadd9" and "CM♭5" | Cadd9; no common name |
| C E G A | Root position (7), but numbered vi65 | C6, also Am7/C; the numeral says which it reads |
| C F G, and C E B♭ | Figures counted from the number of notes: both (5/3) | Csus4 has none; C7 is (7), with its missing G named |
| G B D F A in C | "Not one of its numerals. Check the spelling" | Built on the 5th note, with the key's own notes |
| C E G♯ in A minor | Not a numeral, though it "fits A harmonic minor" | III+ (also i with a major 7th) |
| Any major chord | Other keys cut at six with no word of it, so V in a minor key could go missing | All seven |
| C G C | No name | Power chord |
| B D F A♭, and C E G♯ | One root, stated as fact | The same, and that any of its notes can be the root |

Pressed keys have no spelling, so the tool picks the usual one (D♭7, not C♯7). Typed and written notes keep
theirs: A♭ C E♭ F♯ is a German augmented 6th and A♭ C E♭ G♭ is A♭7.

One gap was in the SDK: `lab.theory.analyze` didn't know harmonic minor's III+, i(maj7) and III+(maj7). It does
now (`packages/sdk/src/theory/numerals.ts`).

**Where theory has no single answer.** C E♭ G B♭ over E♭ is named E♭6, with Cm7/E♭ beside it. C major in C minor is
V/iv or a borrowed I; the tool gives both. Jazz voicings without a root aren't guessed at.

## Usefulness

Each function was judged as a student with homework, a guitarist with a shape under their fingers, a songwriter
looking for the next chord, and a teacher at a lesson.

| Function | Who needs it | Decision |
| --- | --- | --- |
| Name a chord, interval or scale | Everyone | Keep: the main screen |
| Inversion and figures | Student, teacher | Keep, in one line |
| Keys it belongs to | Songwriter, student | Keep. "Fits in" and "In other keys" are now one line, with the numerals |
| Its job in one key | Student, songwriter | Keep. Any key is the start; picking one adds the chords that go with it |
| Find a chord, scale or interval | Guitarist, student | Keep, as Find it, shown on the instrument |
| Find a Roman numeral | Student | Keep: "spell V65/V in C" is real homework |
| A scale's chords | Songwriter | Keep: each is a button that plays |
| Typed notes | Student | Keep: the only quick way to say F♯ and not G♭ |
| Staff | Student, teacher | Keep, as a fourth instrument |
| Scale up and back down, "above the bass" list | Few | Merged: Play, and "Made of" |
| Key signature on the staff, line or stacked layout | Nobody in a calculator | Drop; Staff Writer has them |
| Soprano and other rare clefs, grand staff | Very few | Drop; treble, bass, alto and tenor stay |
| MIDI numbers and Hz | Nobody here | Drop |
| Movable do, ut and number names | Very few | Drop; letters, German and fixed solfège stay |

Nothing left the SDK. An old link or saved setup opens: a value that is gone falls back to the default.

## Left out on purpose

- A guitar takes one note per string, so a seven-note scale can't be named on it. Bass, keyboard and typing can.
- No MIDI keyboard input yet. Pressing a key adds a note and pressing again takes it off; a played chord would
  need a different rule.
