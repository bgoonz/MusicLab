/**
 * What a tool's picture may show. A text model picks from this list by name (picture.ts), so a stranger's title and
 * description never reach the image model. Whole objects only: it can't count, so fretboards, keys, staves, dials and
 * anything else where the number of lines matters stay off the list. Each names its one marigold part.
 */
export const SUBJECTS: Record<string, string> = {
  metronome:
    "a wooden pyramid metronome with its pendulum swinging; the sliding weight on the pendulum is marigold",
  "tuning fork":
    "a tuning fork standing upright on a small wooden box, still ringing; the box is marigold",
  "grand piano":
    "a grand piano with its lid open, seen from the side; the inside of the lid is marigold",
  "upright piano":
    "an old upright piano seen from the front at a slight angle; its front panel is marigold",
  "acoustic guitar":
    "a whole acoustic guitar seen from the front, leaning at an angle, from its head and tuning pegs down its solid black neck to its round black sound hole and bridge; its body is marigold",
  "electric guitar":
    "a whole electric guitar leaning at an angle; its body is marigold",
  "bass guitar":
    "a whole electric bass guitar leaning at an angle; its body is marigold",
  ukulele: "a small whole ukulele leaning at an angle; its body is marigold",
  banjo: "a whole banjo leaning at an angle; its round drum head is marigold",
  mandolin: "a whole mandolin leaning at an angle; its body is marigold",
  violin:
    "a whole violin with its bow lying beside it; the violin's body is marigold",
  cello:
    "a whole cello standing upright with its bow leaning on it; the cello's body is marigold",
  "double bass": "a whole double bass standing upright; its body is marigold",
  harp: "a concert harp standing upright; its curved wooden frame is marigold",
  trumpet: "a trumpet seen from the side; the bell is marigold",
  trombone: "a trombone with its slide extended; the bell is marigold",
  "french horn":
    "a french horn seen from the front; the inside of the bell is marigold",
  saxophone: "an alto saxophone standing at an angle; the bell is marigold",
  clarinet:
    "a clarinet lying at an angle beside its round reed box; the box is marigold",
  flute: "a flute lying across its open case; the case lining is marigold",
  harmonica: "a harmonica seen at an angle; its top plate is marigold",
  accordion: "an accordion with its bellows open; the bellows are marigold",
  "drum kit":
    "a small drum kit seen from the front; the front of the bass drum is marigold",
  "snare drum":
    "a snare drum with two sticks resting on it; the drum head is marigold",
  "hand drum": "a pair of bongo drums side by side; one drum head is marigold",
  tambourine: "a tambourine held at an angle; its skin is marigold",
  cymbal: "a cymbal tilted on its stand; the cymbal is marigold",
  maracas: "a pair of crossed maracas; one maraca is marigold",
  woodblock:
    "a hollow woodblock with its beater resting across it; the woodblock is marigold",
  cowbell: "a cowbell with a drumstick striking it; the cowbell is marigold",
  triangle: "a hanging metal triangle with its beater; the beater is marigold",
  "hand bells":
    "two hand bells, one larger than the other; the smaller bell is marigold",
  microphone:
    "an old round-headed studio microphone on a short stand; the microphone's head is marigold",
  headphones:
    "a pair of large headphones resting on a table; the ear cushions are marigold",
  ear: "a human ear, with a small bell hanging beside it; the bell is marigold",
  gramophone:
    "a wind-up gramophone with a large horn; the inside of the horn is marigold",
  "record player":
    "a portable record player with its lid open and a record on it; the record's label is marigold",
  "cassette tape":
    "a cassette tape seen at a slight angle with a loose loop of tape coming out; the label is marigold",
  "tape recorder":
    "a reel-to-reel tape recorder with two reels; one reel is marigold",
  "loop pedal":
    "a guitar effects pedal with its cable curled into one big circle around it; the footswitch is marigold",
  amplifier:
    "a small guitar amplifier with a cable plugged in; the speaker cloth is marigold",
  radio: "an old table radio; the speaker cloth is marigold",
  "music box":
    "a small open music box with its crank; the inside of the lid is marigold",
  "music stand":
    "an empty folding music stand; the desk of the stand is marigold",
  "conductor's baton":
    "a conductor's baton lying across its open case; the case lining is marigold",
  stopwatch: "a stopwatch with a blank face and one hand; the face is marigold",
  hourglass: "an hourglass with sand running; the sand is marigold",
  songbird: "a songbird singing on a branch; the bird's breast is marigold",
  compass: "a pair of drawing compasses standing open; the hinge is marigold",
  dice: "two dice tumbling; one die is marigold",
  ladder: "a short wooden stepladder; the top step is marigold",
};
