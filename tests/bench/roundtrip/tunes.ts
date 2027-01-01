/**
 * Written melodies for tuning and testing the rhythm, meter and bar-line reader
 * (packages/sdk/src/song/rhythm/rhythm.ts). The reader sees only note times, so what matters here is that each
 * tune's notation (meter, pickup, rhythm values, bar lines) is what a musician would really write.
 *
 * About forty are traditional or public-domain melodies (folk songs, carols, hymns, fiddle tunes,
 * spirituals and classical themes by composers who died before 1930), written from memory: the rhythm
 * and bar lines are the usual ones, some pitches are simplified. The rest are lines written here (CC0,
 * Practice Lab): swung heads and solos, blues and funk riffs, Latin syncopation, bass lines, ballads.
 *
 * ABC as `parseAbc` reads it (packages/sdk/src/reading/abc.ts): no repeats, chords or chord symbols, so
 * every bar is played once as written. A pickup is a short first bar; the last bar is full. Swung tunes
 * are written in straight eighths with `swing: true`. Tempo is quarter notes a minute, 6/8 too.
 *
 * Every third tune is held out (`heldOut`). Don't tune on them, and don't reorder the list: that would
 * move tunes between the two sets. Add new tunes at the end.
 */

export interface Tune {
  id: string;
  title: string;
  kind: "tune" | "bass" | "riff" | "solo";
  /** Quarter notes a minute, also for 6/8. */
  tempo: number;
  /** Eighths are written straight and played swung. */
  swing?: boolean;
  abc: string;
  heldOut: boolean;
}

interface Spec {
  id: string;
  title: string;
  kind: Tune["kind"];
  meter: "4/4" | "3/4" | "2/4" | "6/8";
  /** ABC unit note length, "1/8" unless given. */
  unit?: string;
  key: string;
  tempo: number;
  swing?: boolean;
  body: string;
}

const RAW: Spec[] = [
  // ----- traditional and public domain -----
  {
    id: "saints",
    title: "When the Saints Go Marching In",
    kind: "tune",
    meter: "4/4",
    key: "C",
    tempo: 160,
    body: `C2 E2 F2 | G8- | G2 C2 E2 F2 | G8- | G2 C2 E2 F2 | G4 E4 | C4 E4 | D8- | D2 E2 E2 D2 |
C6 C2 | E4 G4 | G2 F6- | F2 E2 F2 G2 | E4 C4 | D4 D4 | C8 |]`,
  },
  {
    id: "brahms-lullaby",
    title: "Brahms, Wiegenlied (Lullaby)",
    kind: "tune",
    meter: "3/4",
    key: "C",
    tempo: 66,
    body: `E E | G4 E E | G4 E G | c2 B4 | A4 G2 | D E F4 | D E F4 | D F B A G2 | B2 c3 C |
c4 A F | G4 E C | F G A2 G2 | E4 C C | c4 A F | G4 E C | F E D2 E2 | C6 |]`,
  },
  {
    id: "joy-to-the-world",
    title: "Joy to the World (Antioch)",
    kind: "tune",
    meter: "2/4",
    key: "C",
    tempo: 100,
    body: `c2 B3/2 A/ | G3 F | E2 D2 | C3 G | A3 A | B3 B | c4 | c c B A | G3/2 F/ E E |
E E E E/F/ | G3 F/E/ | C c2 A | G3/2 F/ E F | E2 D2 | C4 |]`,
  },
  {
    id: "irish-washerwoman",
    title: "The Irish Washerwoman (jig)",
    kind: "tune",
    meter: "6/8",
    key: "G",
    tempo: 174,
    body: `d c | BGG DGG | BGB dcB | cAA EAA | cAc edc | BGG DGG | BGB dcB | cBc Adc | BGG G2 d |
gdB gdB | gfg dBG | cAA EAA | cAc edc | BGG DGG | BGB dcB | cBc Adc | BGG G2 z |]`,
  },
  {
    id: "shenandoah",
    title: "Shenandoah",
    kind: "tune",
    meter: "4/4",
    key: "G",
    tempo: 72,
    body: `D2 | G2 G2 G3 A | B2 c2 e2 d2- | d4 z2 g2 | f2 e4 d2 | e2 d2 B2 d2- | d6 d2 | e2 e2 e3 B |
d2 B2 A2 G2- | G4 z2 A2 | B4 G2 B2 | d4 z2 G2 | A4 G2 A2 | B4 A2 G2 | A2 G2 E2 D2 | G8 |]`,
  },
  {
    id: "clementine",
    title: "Oh My Darling, Clementine",
    kind: "tune",
    meter: "3/4",
    key: "C",
    tempo: 120,
    body: `C C | C3 G, E E | E3 C C E | G3 G F E | D4 D E | F3 F E D | E3 C C E | D3 G, B, D | C4 C C |
C3 G, E E | E3 C C E | G3 G F E | D4 D E | F3 F E D | E3 C C E | D3 G, B, D | C6 |]`,
  },
  {
    id: "jingle-bells",
    title: "Jingle Bells (chorus)",
    kind: "tune",
    meter: "4/4",
    key: "G",
    tempo: 120,
    body: `B2 B2 B4 | B2 B2 B4 | B2 d2 G3 A | B8 | c2 c2 c3 c | c2 B2 B2 B B | B2 A2 A2 B2 | A4 d4 |
B2 B2 B4 | B2 B2 B4 | B2 d2 G3 A | B8 | c2 c2 c3 c | c2 B2 B2 B B | d2 d2 c2 A2 | G8 |]`,
  },
  {
    id: "johnny-marching",
    title: "When Johnny Comes Marching Home",
    kind: "tune",
    meter: "6/8",
    key: "Em",
    tempo: 168,
    body: `B, | E2 E E2 G | B2 B B2 A | G2 F E2 D | E3- E2 B, | E2 E E2 G | B2 B B2 c | d2 B A2 F | B6 |
e3- e2 d | B3- B2 G | A2 B c2 B | A2 F D2 B, | E2 E E2 G | B2 B B2 A | G2 F E2 D | E5 z |]`,
  },
  {
    id: "deck-the-halls",
    title: "Deck the Halls",
    kind: "tune",
    meter: "4/4",
    key: "C",
    tempo: 120,
    body: `G3 F E2 D2 | C2 D2 E2 C2 | D E F D E3 D | C2 B,2 C4 | G3 F E2 D2 | C2 D2 E2 C2 |
D E F D E3 D | C2 B,2 C4 | D3 E F2 D2 | E3 F G2 D2 | E F G2 A B c2 | B2 A2 G4 | G3 F E2 D2 |
C2 D2 E2 C2 | A A A A G3 F | E2 D2 C4 |]`,
  },
  {
    id: "my-bonnie",
    title: "My Bonnie Lies Over the Ocean",
    kind: "tune",
    meter: "3/4",
    key: "C",
    tempo: 120,
    body: `G2 | e3 d c2 | d2 c2 A2 | G2 E4- | E4 G2 | e3 d c2 | c2 B2 c2 | d6- | d4 G2 | e3 d c2 |
d2 c2 A2 | G2 E4- | E4 G2 | A2 d2 c2 | B2 A2 B2 | c6- | c4 z2 |]`,
  },
  {
    id: "turkey-in-the-straw",
    title: "Turkey in the Straw",
    kind: "tune",
    meter: "2/4",
    key: "G",
    tempo: 112,
    body: `d/c/ | B G G G/A/ | B/c/ d/c/ B A | B G G G/A/ | B/c/ d/B/ A2 | B G G G/A/ |
B/c/ d/c/ B/A/ G/A/ | B/d/ c/A/ B/G/ A/F/ | G2 G2 | d>e d/B/ G/A/ | B/A/ G/F/ G2 |
d>e d/B/ G/A/ | B/c/ d/B/ A2 | B G G G/A/ | B/c/ d/c/ B/A/ G/A/ | B/d/ c/A/ B/G/ A/F/ | G2 G z |]`,
  },
  {
    id: "pop-goes-the-weasel",
    title: "Pop Goes the Weasel",
    kind: "tune",
    meter: "6/8",
    key: "C",
    tempo: 150,
    body: `C2 C D2 D | E G E C3 | C2 C D2 D | E3 C3 | C2 C D2 D | E G E C2 A, | D3 F2 E | C3 z3 |]`,
  },
  {
    id: "god-rest-ye",
    title: "God Rest Ye Merry, Gentlemen",
    kind: "tune",
    meter: "4/4",
    key: "Em",
    tempo: 112,
    body: `E2 | e2 e2 d2 c2 | B2 A2 G2 F2 | E2 F2 G2 E2 | B6 E2 | e2 e2 d2 c2 | B2 A2 G2 F2 |
E2 F2 G2 E2 | B6 B2 | c2 A2 B2 c2 | d2 e2 B2 A2 | G2 E2 F2 G2 | A4 G2 A2 | B4 c2 B2 |
B2 A2 G2 F2 | E6 z2 |]`,
  },
  {
    id: "we-wish-you",
    title: "We Wish You a Merry Christmas",
    kind: "tune",
    meter: "3/4",
    key: "G",
    tempo: 126,
    body: `D2 | G2 G A G F | E2 C2 E2 | A2 A B A G | F2 D2 D2 | B2 B c B A | G2 E2 D D | E2 A2 F2 |
G4 D2 | G2 G2 G2 | F4 F2 | G2 F2 E2 | D4 A2 | B2 A2 G2 | d2 D2 D D | E2 A2 F2 | G6 |]`,
  },
  {
    id: "can-can",
    title: "Offenbach, Galop infernal (Can-can)",
    kind: "tune",
    meter: "2/4",
    key: "C",
    tempo: 176,
    body: `C2 C D/F/ | E/D/ G2 G | G A/E/ G F | D2 D D | D F/E/ D/C/ c/B/ | A/G/ F/E/ D2 |
C2 C D/F/ | E/D/ G2 G | G A/E/ G F | D2 D D | D F/E/ D/C/ G/D/ | E/C/ D/B,/ C2 |]`,
  },
  {
    id: "kesh-jig",
    title: "The Kesh (jig)",
    kind: "tune",
    meter: "6/8",
    key: "G",
    tempo: 174,
    body: `G3 GAB | A3 ABd | edd gdd | edB dBA | G3 GAB | A3 ABd | edd gdB | AGF G3 |
B3 dBd | ege dBA | B3 dBG | ABA ABd | edd gdd | edB dBA | edd gdB | AGF G3 |]`,
  },
  {
    id: "adeste-fideles",
    title: "O Come, All Ye Faithful (Adeste Fideles)",
    kind: "tune",
    meter: "4/4",
    key: "G",
    tempo: 96,
    body: `G2 | G4 D2 G2 | A4 D4 | B2 A2 B2 c2 | B4 A2 G2 | G4 F2 E2 | F2 G2 A2 B2 | F4 E3 D |
D6 d2 | d4 c2 B2 | c4 B4 | A2 B2 G2 A2 | F3 E D2 G2 | G2 F2 G2 A2 | G4 D2 B2 | A2 G2 F3 G |
G6 z2 |]`,
  },
  {
    id: "o-tannenbaum",
    title: "O Tannenbaum",
    kind: "tune",
    meter: "3/4",
    key: "G",
    tempo: 96,
    body: `D2 | G3 G G2 | A3 B B2 | B2 B A c2 | F2 A2 G2 | d2 d B e2 | d2 d c c2 | c2 c A d2 |
c2 c B B2 | D2 G3 G | G2 A3 B | B2 B A c2 | F2 A2 G2 |]`,
  },
  {
    id: "swing-low",
    title: "Swing Low, Sweet Chariot",
    kind: "tune",
    meter: "4/4",
    key: "C",
    tempo: 66,
    body: `E4 C2 E2- | E4 z2 E E | G2 G G G2 G2 | E8 | E4 C2 E2- | E4 z2 D C | D2 D D D2 C2 | C8 |
E4 G2 c2- | c4 z2 c c | A2 A A G2 E2 | G8 | E4 C2 E2- | E4 z2 D C | D2 D D C2 D2 | C8 |]`,
  },
  {
    id: "surprise-symphony",
    title: "Haydn, Surprise Symphony, Andante theme and a variation",
    kind: "tune",
    meter: "2/4",
    key: "C",
    tempo: 76,
    body: `C C E E | G G E2 | F F D D | B, B, G,2 | C C E E | G G c2 | A F D B, | C2 z2 |
C/E/ D/F/ E/G/ F/A/ | G/c/ B/A/ G2 | F/A/ G/F/ E/G/ F/E/ | D2 z2 | C C E E | G G c2 | A F D B, | C2 z2 |]`,
  },
  {
    id: "jolly-good-fellow",
    title: "For He's a Jolly Good Fellow",
    kind: "tune",
    meter: "6/8",
    key: "C",
    tempo: 132,
    body: `C | E2 E E D E | F3 E2 E | D2 D D C D | E3 C2 C | E2 E E D E | F3 A2 A | G2 G F2 D | C3 z2 C |
E2 E E D E | F3 E2 E | D2 D D C D | C5 z |]`,
  },
  {
    id: "old-hundredth",
    title: "Old Hundredth (hymn)",
    kind: "tune",
    meter: "4/4",
    key: "G",
    tempo: 80,
    body: `G4 G4 | F4 E4 | D4 G4 | A4 B4 | B4 B4 | A4 G4 | c4 B4 | A8 | G4 A4 | B4 A4 | G4 E4 |
F4 D4 | d4 B4 | G4 A4 | B4 A4 | G8 |]`,
  },
  {
    id: "scarborough-fair",
    title: "Scarborough Fair",
    kind: "tune",
    meter: "3/4",
    key: "Ddor",
    tempo: 100,
    body: `D4 D2 | A4 A2 | E3 F E2 | D6 | z2 A2 c2 | d4 c2 | A2 B2 G2 | A6 | z2 d2 d2 | d4 c2 |
A2 A2 G2 | F2 E2 C2 | D4 A2 | G2 F2 E2 | D2 C2 E2 | D6 |]`,
  },
  {
    id: "michael-row",
    title: "Michael, Row the Boat Ashore",
    kind: "tune",
    meter: "4/4",
    key: "C",
    tempo: 100,
    body: `C2 E2 G4- | G2 E2 G2 A2 | G8 | E2 G2 A4 | G8 | E2 G2 G4- | G2 E2 F2 E2 | D8 | C2 D2 E4- |
E2 C2 D2 E2 | D4 C4- | C8 |]`,
  },
  {
    id: "simple-gifts",
    title: "Simple Gifts",
    kind: "tune",
    meter: "2/4",
    key: "C",
    tempo: 84,
    body: `G, G, | C C/D/ E/C/ E/F/ | G G F/E/ D | D2 D E | D B, G, G, | C C/D/ E/C/ E/F/ |
G G/F/ E/D/ C | D D/E/ D B, | C2 C/D/ E | G3 E | D/E/ D/C/ D E | C3 C | C4 |]`,
  },
  {
    id: "three-blind-mice",
    title: "Three Blind Mice",
    kind: "tune",
    meter: "6/8",
    key: "C",
    tempo: 132,
    body: `E3 D3 | C6 | E3 D3 | C6 | G3 F2 F | E6 | G3 F2 F | E5 G | c2 c B A B | c2 G G2 G |
c2 c B A B | c2 G G2 G | c2 c B A B | c2 G G2 F | E3 D3 | C6 |]`,
  },
  {
    id: "londonderry-air",
    title: "Londonderry Air",
    kind: "tune",
    meter: "4/4",
    key: "C",
    tempo: 66,
    body: `C D E | F3 E F A G F | D C3 z C D E | F3 E F A c B | A6 G A | c3 A G F D C |
D4 z C D E | F3 E F A G F | D C3 z C D E | F3 G A c d c | A6 z c | d3 c A F G A | F6 z2 |]`,
  },
  {
    id: "home-on-the-range",
    title: "Home on the Range",
    kind: "tune",
    meter: "3/4",
    key: "C",
    tempo: 104,
    body: `G,2 G,2 | C4 C D | E4 C B, | A,2 F2 F2 | F6 | E2 F2 G2 | E4 C2 | C2 B,2 A,2 | B,4 G,2 |
G6 | F2 E2 D2 | E6 | z2 G,2 G,2 | C4 C D | E2 D2 B,2 | C4 z2 |]`,
  },
  {
    id: "drowsy-maggie",
    title: "Drowsy Maggie (reel)",
    kind: "tune",
    meter: "4/4",
    key: "Edor",
    tempo: 200,
    body: `E2BE dEBE | E2BE AFDF | E2BE dEBE | BABc dAFD | E2BE dEBE | E2BE AFDF | E2BE dEBE |
BABc dAFA | d2fd c2ec | defg afge | d2fd c2ec | BABc dAFD |]`,
  },
  {
    id: "morning-mood",
    title: "Grieg, Morning Mood",
    kind: "tune",
    meter: "6/8",
    key: "C",
    tempo: 90,
    body: `G2 E D2 C | D2 E G2 E | D2 C D2 E | D2 E G2 E | G2 A E2 A | G2 E D2 C | D2 E D2 E | D6 |
G2 E D2 C | D2 E G2 E | D2 C D2 E | C6 |]`,
  },
  {
    id: "happy-farmer",
    title: "Schumann, The Happy Farmer",
    kind: "tune",
    meter: "4/4",
    key: "F",
    tempo: 120,
    body: `C | F2 A>B c2 A>F | G2 B>c d2 B>G | A2 c>d e2 c>A | B2 G2 E3 C | F2 A>B c2 A>F |
G2 B>c d2 B>G | c>B A>G F>E D>E | F6 z2 |]`,
  },
  {
    id: "first-noel",
    title: "The First Noel",
    kind: "tune",
    meter: "3/4",
    key: "C",
    tempo: 96,
    body: `E D | C3 D E F | G4 A B | c2 B2 A2 | G4 A B | c2 B2 A2 | G2 A2 B2 | c2 G2 F2 | E4 E D |
C3 D E F | G4 A B | c2 B2 A2 | G4 A B | c2 B2 A2 | G2 A2 B2 | c2 G2 F2 | E6 |]`,
  },
  {
    id: "mountain-king",
    title: "Grieg, In the Hall of the Mountain King",
    kind: "tune",
    meter: "4/4",
    key: "Am",
    tempo: 120,
    body: `A,B,CD ECE2 | ^DB,^D2 =DB,D2 | A,B,CD ECEA | GECE G4 | A,B,CD ECE2 | ^DB,^D2 =DB,D2 |
A,B,CD ECEA | GECE G4 | EFGA BGB2 | ^AF^A2 =AFA2 | EFGA BGBe | dBGB d4 |]`,
  },
  {
    id: "mulberry-bush",
    title: "Here We Go Round the Mulberry Bush",
    kind: "tune",
    meter: "6/8",
    key: "C",
    tempo: 132,
    body: `C2 C C2 E | G2 G E2 C | D2 D B,2 G, | D2 D B,2 G, | C2 C C2 E | G2 G E2 C | D2 G, B,2 D | C3 C2 z |]`,
  },
  {
    id: "new-world-largo",
    title: "Dvořák, New World Symphony, Largo theme",
    kind: "tune",
    meter: "4/4",
    key: "C",
    tempo: 56,
    body: `E3 G G4 | E3 D C4 | D2 E2 G2 E2 | D8 | E3 G G4 | E3 D C4 | D2 E2 D2 C2 | C8 | G3 A c4 |
A3 G E4 | G3 A c3 A | G8 | E3 G G4 | E3 D C4 | D2 E2 D2 C2 | C8 |]`,
  },
  {
    id: "blue-danube",
    title: "Johann Strauss II, The Blue Danube",
    kind: "tune",
    meter: "3/4",
    key: "D",
    tempo: 176,
    body: `D2 D2 F2 | A4 A2 | z2 a2 a2 | z2 f2 f2 | D2 D2 F2 | A4 A2 | z2 a2 a2 | z2 g2 g2 | C2 C2 E2 |
B4 B2 | z2 b2 b2 | z2 g2 g2 | C2 C2 E2 | B4 B2 | z2 b2 b2 | z2 a2 a2 |]`,
  },
  {
    id: "red-river-valley",
    title: "Red River Valley",
    kind: "tune",
    meter: "4/4",
    key: "G",
    tempo: 92,
    body: `D G | B2 B2 B2 A B | A2 G6 | z2 D G B2 G2 | d4 c2 B2 | A8 | z2 d c B2 B2 | A2 G2 A2 c2 |
B6 z2 | z2 D D F2 G2 | A4 B2 A2 | G2 F2 E2 F2 | G6 z2 |]`,
  },
  {
    id: "humpty-dumpty",
    title: "Humpty Dumpty",
    kind: "tune",
    meter: "6/8",
    key: "C",
    tempo: 120,
    body: `E2 G F2 A | G A B c3 | E2 G F2 A | G6 | E2 E D2 D | C2 E G2 E | D2 F E2 D | C3 z3 |]`,
  },
  {
    id: "battle-hymn",
    title: "Battle Hymn of the Republic (John Brown's Body)",
    kind: "tune",
    meter: "4/4",
    key: "G",
    tempo: 104,
    body: `D>D | D>C B,>D G>A B>G | d2 d>c B4 | E>E E>F G>F G>E | D>E D>B, D4 | D>C B,>D G>A B>G |
d2 d>c B3 B | c2 c2 B2 A2 | G6 z2 |]`,
  },
  {
    id: "good-king-wenceslas",
    title: "Good King Wenceslas",
    kind: "tune",
    meter: "4/4",
    key: "G",
    tempo: 112,
    body: `G2 G2 G2 A2 | G2 G2 D4 | E2 D2 E2 F2 | G4 G4 | G2 G2 G2 A2 | G2 G2 D4 | E2 D2 E2 F2 |
G4 G4 | d2 c2 B2 A2 | B2 A2 G4 | E2 D2 E2 F2 | G4 G4 | D2 D2 E2 F2 | G2 G2 A4 | d2 c2 B2 A2 | G8 |]`,
  },

  // ----- written here (CC0, Practice Lab) -----
  {
    id: "swing-head-f",
    title: "Swing head in F, anticipations tied over the bar",
    kind: "tune",
    meter: "4/4",
    key: "F",
    tempo: 160,
    swing: true,
    body: `z2 FA c2 dc- | c4 z2 dc | BAGF- F2 z2 | z G A B c2 A2 | G6 z2 | z2 FA c2 d_e- | e4 d c B A |
B2 A G- G4 | z A B c- c2 A F | G2 F2 D4 | z2 D F A2 G F- | F8 | z2 c d e f g e | f2 d2 c2 A2 |
B A G F E G c B | A2 F2 z4 |]`,
  },
  {
    id: "bebop-line-f",
    title: "Bebop solo in F, eighths and triplets",
    kind: "solo",
    meter: "4/4",
    key: "F",
    tempo: 200,
    swing: true,
    body: `z c d e f g a f | (3gag f e d c B A | G F E G c2 z c | B G E C D F A c | (3_efe d2 c B A G |
F2 z3 A c e | g f e c d B G E | F4 z4 | z2 (3cdc B A G F | E G B d c A F D | E2 (3FGA c2 B G |
F6 z2 |]`,
  },
  {
    id: "walking-bass-f-blues",
    title: "Walking bass, F blues",
    kind: "bass",
    meter: "4/4",
    unit: "1/4",
    key: "F clef=bass",
    tempo: 140,
    swing: true,
    body: `F,, A,, C, _E, | B,, D, F, _A, | F,, A,, C, A,, | F,, A,, B,, =B,, | B,, D, F, D, |
B,, C, _D, =D, | C, A,, F,, (3F,/=E,/_E,/ | D, F,, ^F,, A,, | G,, B,, D, F, | C, B,, A,, G,, |
F,, A,, C, D, | C, (3G,,/A,,/B,,/ C, E,, |]`,
  },
  {
    id: "jazz-waltz-head",
    title: "Jazz waltz head",
    kind: "tune",
    meter: "3/4",
    key: "F",
    tempo: 150,
    swing: true,
    body: `z2 A c e2- | e2 d c A2 | G4 z F | A2 G F D2- | D6 | z2 B d f2- | f2 e d B2 | A6 | z c d e f g |
a2 g f (3efe | d4 z c | A2 F2 G2 | F6 |]`,
  },
  {
    id: "afro-68-melody",
    title: "6/8 Afro-Cuban melody, syncopated",
    kind: "tune",
    meter: "6/8",
    key: "G",
    tempo: 150,
    body: `G2 B- B d2 | c2 A- A F2 | G2 B d2 e- | e3 d2 B | c2 e- e g2 | f2 d- d B2 | c2 A F2 A | G3 z3 |
d2 d- d e2 | c2 c- c B2 | A2 c B2 G | G6 |]`,
  },
  {
    id: "bebop-line-c",
    title: "Bebop solo in C, starting on beat 2",
    kind: "solo",
    meter: "4/4",
    key: "C",
    tempo: 180,
    swing: true,
    body: `z2 E F G A B c | ^c d e g f d B G | _B A G F E C D E | F2 (3FGA c2 z2 | z2 d e f e d c |
B G ^F G A c e g | f e d c (3BcB A G | E2 C2 z4 | z c' b a g f e d | c B A G ^F A c e |
d2 B2 G2 (3FED | C6 z2 |]`,
  },
  {
    id: "blues-riff-c",
    title: "Swung blues riff in C, 12 bars",
    kind: "riff",
    meter: "4/4",
    key: "C",
    tempo: 120,
    swing: true,
    body: `z G _B c- c2 z2 | z G _B c _e c _B G | z G _B c- c2 z2 | z G _B c _e c _B c | z c _e f- f2 z2 |
z c _e f _a f _e c | z G _B c- c2 z2 | z G _B c _e c _B G | z d f g- g2 z2 | z c _e f- f2 z2 |
z G _B c _e c _B G | c2 z2 z4 |]`,
  },
  {
    id: "waltz-bass-g",
    title: "Waltz bass in G",
    kind: "bass",
    meter: "3/4",
    unit: "1/4",
    key: "G clef=bass",
    tempo: 132,
    body: `G,, D, B,, | G,, D, B,, | C, G, E, | C, G, E, | D, A, F, | D, A, F, | G,, D, B,, |
G,, A,,/ B,,/ C, | C, E, G, | A,, C, E, | D,2 F,, | G,,2 z |]`,
  },
  {
    id: "ballad-68",
    title: "6/8 ballad with an eighth-note pickup",
    kind: "tune",
    meter: "6/8",
    key: "D",
    tempo: 72,
    body: `A, | D3 F2 E | D2 B, A,3 | B,3 D2 F | E6 | F3 A2 F | E2 D B,3 | D2 E F2 E | D5 z |]`,
  },
  {
    id: "funk-riff-e",
    title: "Funk riff in E, sixteenths",
    kind: "riff",
    meter: "4/4",
    unit: "1/16",
    key: "Edor",
    tempo: 96,
    body: `E2 z E G2 z A B z A G E2 z2 | z2 E G z A B2 d2 B z A G z2 | E2 z E G2 z A B z A G E2 z2 |
z2 e d B A G E- E4 z4 | A2 z A c2 z d e z d c A2 z2 | z2 A c z d e2 g2 e z d c z2 |
E2 z E G2 z A B z A G E2 z2 | B2 z B d2 B A- A4 G2 E2 |]`,
  },
  {
    id: "funk-bass-e",
    title: "Funk bass in E, sixteenths",
    kind: "bass",
    meter: "4/4",
    unit: "1/16",
    key: "Edor clef=bass",
    tempo: 100,
    body: `E,,2 z E,, E,2 z E,, z2 G,,A,, B,,2 z2 | E,,2 z E,, E,2 D, B,, z2 A,, G,, E,,2 z2 |
E,,2 z E,, E,2 z E,, z2 G,,A,, B,,2 z2 | E,,2 z E,, E,2 z E,, G,,2 A,,2 B,, D, E,2 |
A,,2 z A,, A,2 z A,, z2 C, D, E,2 z2 | A,,2 z A,, A,2 G, E, z2 D, C, A,,2 z2 |
E,,2 z E,, E,2 z E,, z2 G,,A,, B,,2 z2 | B,,2 z B,, B,2 A, F, E,2 D,2 B,,2 z2 |]`,
  },
  {
    id: "ballad-waltz",
    title: "Ballad waltz with an eighth-note pickup",
    kind: "tune",
    meter: "3/4",
    key: "C",
    tempo: 72,
    body: `G | c4 B A | G3 E2 F | E4 D C | D6- | D4 z G | A4 G F | E3 C2 D | E4 F G | c6 | B4 A G |
A2 F2 D2 | C5 z |]`,
  },
  {
    id: "walking-bass-bb",
    title: "Walking bass in B flat, fast",
    kind: "bass",
    meter: "4/4",
    unit: "1/4",
    key: "Bb clef=bass",
    tempo: 180,
    swing: true,
    body: `C, D, E, =E, | F, E, D, C, | B,, C, D, F, | A,, B,, C, D, | E, G, B, G, | _A,, C, E, D, |
D, F,/ F,/ E, C, | B,, F,, (3G,,/A,,/B,,/ C, | C, E, G, B, | F, A, F, E, | D, B,, F,, D,, | B,,2 z2 |]`,
  },
  {
    id: "rock-bass-a",
    title: "Rock bass in A, driving eighths",
    kind: "bass",
    meter: "4/4",
    key: "A clef=bass",
    tempo: 120,
    body: `A,,A,,A,,A,, A,,A,,C,D, | E,E,E,E, D,D,C,B,, | A,,A,,A,,A,, A,,A,,C,D, | E,E,D,D, C,C,B,,G,, |
D,D,D,D, D,D,F,G, | A,A,A,A, G,G,F,E, | A,,A,,A,,A,, E,E,G,,G,, | A,,2 z2 A,,4 |]`,
  },
  {
    id: "pop-ties-g",
    title: "Pop melody, anticipations tied over the bar",
    kind: "tune",
    meter: "4/4",
    key: "G",
    tempo: 104,
    body: `z2 B,D G2 A B- | B4 z2 A G | A2 G E- E2 D E- | E8 | z2 B,D G2 A B- | B2 d2 z B A G- |
G4 z A B c- | c2 B2 A2 G2 | z E G B d2 c B- | B2 A G A2 B c- | c2 B A- A2 G2 | z2 G A B d- d2 |
e4 d2 B G- | G6 z2 |]`,
  },
  {
    id: "jazz-ballad-eb",
    title: "Jazz ballad in E flat, triplet pickup",
    kind: "tune",
    meter: "4/4",
    key: "Eb",
    tempo: 64,
    swing: true,
    body: `(3B,CD | E6 F G | B4- B2 (3AGF | G2 E2 C3 D | E8 | z2 (3EFG B2 c B | G6 F E | (3FGA c2- c2 B G |
F6 z2 | z2 B c d2 e f | g4 (3fed c2 | B2 G2 (3FGF E2 | E8 |]`,
  },
  {
    id: "blues-riff-68",
    title: "6/8 blues riff, sixteenths",
    kind: "riff",
    meter: "6/8",
    unit: "1/16",
    key: "G",
    tempo: 96,
    body: `G,2 z2 _B,2 C2 z ^C D2 | z2 G,2 _B,2 C4 z2 | G,2 z2 _B,2 C2 z ^C D2 | F2 D2 C2 _B,2 G,4 |
C2 z2 _E2 F2 z ^F G2 | z2 C2 _E2 F4 z2 | G,2 z2 _B,2 C2 z ^C D2 | G,6 z6 |]`,
  },
  {
    id: "bossa-c",
    title: "Bossa melody, syncopated",
    kind: "tune",
    meter: "4/4",
    key: "C",
    tempo: 140,
    body: `z E G A- A2 G2 | E3 D- D4 | z E G A- A2 G E- | E8 | z F A c- c2 B2 | A3 G- G4 | z F A c- c2 B A- |
A8 | z G B d- d2 c B- | B3 A- A2 G2 | z F A c- c B A G- | G4 z4 | z E G c- c2 B G- | G3 F- F2 D2 |
z D E G- G2 E C- | C8 |]`,
  },
  {
    id: "swing-solo-g",
    title: "Swing solo in G, quarter-note triplets",
    kind: "solo",
    meter: "4/4",
    key: "G",
    tempo: 140,
    swing: true,
    body: `z2 (3d2c2B2 A G | F A c e d2 B2 | (3GAB d2 z B A G | E2 D2 z4 | z B, D G B d ^c d |
(3e2d2B2 G E D B, | C E G B (3ABA G F | G6 z2 | z2 g f e d B G | ^G A B c e d B G |
(3A2B2c2 (3ded c B | G4 z4 |]`,
  },
  {
    id: "latin-riff-dm",
    title: "Latin montuno riff in D minor, sixteenths",
    kind: "riff",
    meter: "4/4",
    unit: "1/16",
    key: "Dm",
    tempo: 104,
    body: `D2 z F A2 z D F2 z A d2 z2 | z2 c A z F D2 z2 E F G2 F E | C2 z E G2 z C E2 z G c2 z2 |
z2 B G z E C2 z2 D E F2 E D | D2 z F A2 z D F2 z A d2 z2 | z2 c A z F D2 z2 E F G2 F E |
C2 z E G2 z C E2 z G c2 z2 | z2 B G z E C2 D4 z4 |]`,
  },
  {
    id: "bass-68-am",
    title: "6/8 bass line in A minor",
    kind: "bass",
    meter: "6/8",
    key: "Am clef=bass",
    tempo: 120,
    body: `A,,3 E,2 A,, | C,3 E,2 C, | G,,3 D,2 G,, | B,,3 D,2 G,, | F,,3 C,2 F,, | A,,3 C,2 E, |
E,,3 B,,2 ^G,, | A,,3 z3 |]`,
  },
  {
    id: "long-rests",
    title: "Call line with long rests, starting on beat 3",
    kind: "tune",
    meter: "4/4",
    key: "G",
    tempo: 112,
    body: `z4 G A B d | e4 d2 z2 | z8 | z4 B c d e | g4 e2 d2 | z8 | z6 d e | d2 B2 G4 | z8 | z4 A B c e |
d6 z2 | z4 B A G E | G8 |]`,
  },
  {
    id: "pop-ballad-d",
    title: "Pop ballad in D, sixteenth pickup",
    kind: "tune",
    meter: "4/4",
    unit: "1/16",
    key: "D",
    tempo: 70,
    body: `A,B, | D4 F2 E2- E4 z2 D E | F4 A2 F2 E6 z2 | z4 B,2 D2 F3 E- E4 | D8 z6 F G | A4 B2 A2- A4 F2 D2 |
E6 F2 G4 F2 E2 | F3 E D2 B,2- B,4 A,2 B,2 | D12 z4 |]`,
  },
  {
    id: "fast-waltz-d",
    title: "Fast waltz in D, quarter-note pickup",
    kind: "tune",
    meter: "3/4",
    key: "D",
    tempo: 190,
    body: `A2 | d4 e2 | f4 e2 | d2 c2 B2 | A4 A2 | B2 c2 d2 | e4 c2 | A6- | A4 A2 | d4 f2 | a4 f2 | g2 f2 e2 |
d2 B2 G2 | F4 G2 | A2 B2 c2 | d4 z2 |]`,
  },
  {
    id: "tango-am",
    title: "2/4 tango-like melody in A minor",
    kind: "tune",
    meter: "2/4",
    unit: "1/16",
    key: "Am",
    tempo: 120,
    body: `A3 B c2 e2 | d3 c B2 z2 | z B c d e2 c2 | A4 E4 | A3 B c2 e2 | f3 e d2 c2 | B E ^G B d2 c B | A4 z4 |
c3 d e2 a2 | g3 f e2 z2 | f e d c B2 ^G2 | A4 z4 |]`,
  },
  {
    id: "fast-rock-a",
    title: "Fast rock'n'roll tune in A",
    kind: "tune",
    meter: "4/4",
    key: "A",
    tempo: 196,
    body: `A2 c e a2 e c | B2 d f a2 f d | c e a c' b a f e | f2 e2 c2 z2 | d2 f a d'2 a f | c2 e a c'2 a e |
B c d e f e d B | A2 z2 z c d e | f2 f e f2 a2 | e2 c A c2 e2 | d2 d c d2 f2 | c4 z4 | A2 c e a2 e c |
B2 d f e2 d B | c e d B c A B G | A6 z2 |]`,
  },
  {
    id: "waltz-solo-bb",
    title: "Jazz waltz solo in B flat",
    kind: "solo",
    meter: "3/4",
    key: "Bb",
    tempo: 168,
    swing: true,
    body: `z B c d f g | a f (3ded c B | A G F D E G | F4 z2 | z2 (3fgf e d | c A F =E G B | A F D C D F |
B,4 z2 | z d e f g a | b2 a g (3fgf | e c A F G A | B4 z2 |]`,
  },
  {
    id: "rock-bass-e-pickup",
    title: "Rock bass in E, eighth-note pickup",
    kind: "bass",
    meter: "4/4",
    key: "E clef=bass",
    tempo: 132,
    body: `B,, | E,,2 E,,E,, E,,2 G,,A,, | B,,2 B,,B,, A,,2 G,,E,, | E,,2 E,,E,, E,,2 G,,A,, | B,,2 =D,,2 E,,3 B,,, |
A,,2 A,,A,, A,,2 C,D, | E,2 D,C, B,,2 A,,G,, | E,,2 E,,E,, B,,2 B,,B,, | E,,6 z2 |]`,
  },
  {
    id: "folk-68-a",
    title: "6/8 tune in A, three-eighth pickup",
    kind: "tune",
    meter: "6/8",
    key: "A",
    tempo: 168,
    body: `E F G | A3 A B c | B2 A F2 E | A3 c B A | B3 E F G | A3 A B c | d2 c B2 A | G2 B A2 F | A3 z3 |
c3 c d e | f2 e d2 c | B3 B c d | e3 E F G | A3 A B c | d2 c B2 G | A2 F E2 G | A3 z3 |]`,
  },
  {
    id: "solo-68-dm",
    title: "6/8 solo in D minor, sixteenth runs",
    kind: "solo",
    meter: "6/8",
    unit: "1/16",
    key: "Dm",
    tempo: 132,
    body: `D2 F2 A2 d2 c2 A2 | B A G F E D ^C2 E2 G2 | F2 A2 d2 f2 e2 d2 | ^c d e c A4 z4 | B2 d2 f2 B2 A2 G2 |
A G F E D E F2 A2 d2 | e d ^c B A G F2 E2 ^C2 | D6 z6 |]`,
  },
];

const header = (s: Spec) =>
  `X:1\nT:${s.title}\nM:${s.meter}\nL:${s.unit ?? "1/8"}\nQ:1/4=${s.tempo}\nK:${s.key}\n`;

export const TUNES: Tune[] = RAW.map((s, i) => ({
  id: s.id,
  title: s.title,
  kind: s.kind,
  tempo: s.tempo,
  ...(s.swing ? { swing: true } : {}),
  abc: header(s) + s.body,
  heldOut: i % 3 === 2,
}));
