# Retired pages

App pages taken out of Practice Lab. The code is kept here as it last was; nothing builds or tests it.

## Your audio (`/audio`, flag `audio`)

Retired 25 December 2026 (Bryan's decision of 20 December, [E7](../../human-tasks.md)): Song Studio and
My files replace it. It opened a recording from the device, looped a passage, slowed it at the same pitch,
saved named sections and recorded takes over it. It was public for part of 1 December, then behind its flag.

- **Old links:** `/audio` goes to My files (`firebase.json` redirect, and a route in `App.tsx` for links
  inside the site).
- **What people saved** stays in their browser's IndexedDB (`practice-lab-takes`), untouched:
  - takes are listed in the media player's **Your saved recordings**;
  - **Settings → Your data** downloads the takes, what the page showed beside each (`About the takes.json`:
    song, place, speed, note) and the saved sections (`Saved sections.json`).
- The files opened on the page were never stored or uploaded.

The code is in [your-audio/](your-audio/): the page, its recorder and tests, the header picture
(`audio-scene.ts`, from `art/pages.ts`) and `takes.ts` with the storage and alignment functions as the page
used them. To bring it back, move the files to `apps/web/src/audio/`, take the functions missing from
`services/takes.ts`, and restore the route, the sidebar entry, the flag and the page help from the commit
that added this file.
