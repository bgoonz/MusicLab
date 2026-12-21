# Retired: the recorded clean electric guitar (21 December 2026)

Bryan didn't like it ("I really don't like our sound font for Clean Electric Guitar"), so Clean electric guitar
went back to MuseScore's MS Basic rendering (General MIDI program 27, `apps/sandbox/public/sounds/ms-basic/electric-guitar/`),
with the same sustain shaping (`scripts/shape-samples.ts`).

These are the recordings it played from 10 to 21 December: the plain samples (`*.mp3`, the loud first take) and
the soft layer (`soft/`, two takes). To bring them back, move them into the electric-guitar folder, restore the
`electric-guitar` entry in `scripts/render-band-samples.ts` and its manifest layers (see commit `24211ff0`), and
the credits below in `LICENSE.md`, the About page and `docs/features/band-sound.md`.

# Clean electric guitar: Black And Green Guitars

The clean electric guitar samples (electric-guitar/) are the green Gretsch Anniversary from **Black And
Green Guitars** by **Karoryfer Samples**, recorded by Brian Wood
(https://github.com/sfzinstruments/karoryfer.black-and-green-guitars), released under **CC0 1.0**
(public domain; no credit required, given anyway). Changes: two layers of every minor third (two takes
of the softer one), shortened with a fade, levelled, encoded as mono MP3.

-
