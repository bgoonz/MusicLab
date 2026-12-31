# UX decisions, 7 December 2026

Six questions from UX batch 3, answered by Bryan in a form on 7 December 2026. Merged in `c7dce57a` and released on 7 December. See the [release record](../../../rollback.md).

| Question                    | Bryan's answer                           | What was built                                                                                                                                                                                                                                                                                                                                                                                                                             |
| --------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Scores on public tool pages | Ask to sign in                           | See [1](#1-scores-on-public-tool-pages).                                                                                                                                                                                                                                                                                                                                                                                                   |
| One tool name               | Short name in tool, keep search titles   | The `/practice/:slug` H1 is the tool's own name (`manifest.title`), the same as its bar and full screen. `<title>`, the meta description, Open Graph and JSON-LD still use the longer search phrase. Pre-rendered pages pick up the new H1 at the next app build.                                                                                                                                                                          |
| Allow-microphone screen     | No                                       | No screen before the browser's prompt. The note beside the prompt (`MIC_PURPOSE` in `ToolFrame.tsx`) now names the prompt and the button: "Your browser is asking to use the microphone. Choose Allow so this tool can hear…". The host dialog proposed in the UX research (ear-mic finding 2) is closed. Its other parts (plain words for every mic error, steps per browser after a refusal) are still open.                             |
| Mic sign on phones          | Sit over the frame                       | At 520 px and below, the Listening (and recording) sign floats over the top right of the tool, just under the bar, instead of adding a line to the bar. The bar keeps one row and the tool doesn't move when you press Start. Above 520 px it stays in the bar's row.                                                                                                                                                                      |
| YouTube link forms          | Accept them                              | `youtubeVideoId` (`packages/protocol/src/youtube.ts`) also accepts `music.youtube.com`, `/v/` links, `http://` and links pasted without `https://`, besides `youtu.be`, `/shorts/`, `/live/`, `/embed/`, `m.youtube.com` and nocookie embeds, with any extra query parameters. Community posts (`youtubeId` in `public-profiles.ts`) use the same function, so a post no longer accepts an address that only contains "youtube.com/watch". |
| Rhythm dash after a rest    | Extend the rest (after a template check) | See [6](#6-a-dash-after-a-rest).                                                                                                                                                                                                                                                                                                                                                                                                           |

**Later decision, 10 December 2026 (Bryan, about the Looper's quiet recordings):** "Something like a level meter or mixing features should always be in settings. They shouldn't just be on the screen by default." Level meters, input gain or trim, and mixing controls (layer volumes, pan, effects) go in a tool's settings panel, never on its main screen. It goes with the row above (buttons stay put when you press Start): the main screen keeps only what you play with. What a tool can do automatically, it does by default; the Looper raises a quiet recording by itself (`services/makeup-gain.ts`) instead of showing a gain control.

## 1. Scores on public tool pages

On `/practice/:slug` and `/community/:id`, a signed-out visitor whose tool reports a score (`lab.result` with
answers, reps or a measurement) sees a small card at the bottom of the screen once the tool has been quiet for
2 seconds: **Sign in to keep your score.** "Signed out, it stays only in this browser." with **Sign in** and
**Not now**.

- It floats (fixed position), so the page doesn't move and the tool stays playable.
- **Not now** puts it away for the rest of the visit (sessionStorage).
- **Sign in** remembers this tool's progress key; after signing in, the page moves that one entry from the
  device into the account (`moveDeviceProgress(…, only)`, the Library's move flow) before the tool opens again.
  An entry the account already has is kept as the account has it. Anything else on the device still waits for
  the Library's "move to your account" offer.
- The tool still saves to the browser while a visitor plays; it needs that to work. The change is that the
  visitor is told and asked.
- Code: `apps/web/src/tool/KeepScore.tsx` and `keep-score.ts`.
- Tests: `keep-score.test.ts` (what counts as a score), `move.test.ts` (the one-entry move) and
  `tests/e2e/ux-decisions.spec.ts`. The card shows only where Firebase sign-in is set up, so in a worktree
  without `.env.local` that spec only checks that nothing is asked; in the main checkout it checks the card,
  that the tool doesn't move, and Not now. Sign-in and the move itself weren't run in a browser. Check on the
  live site after the deploy: signed out, play a Gap Click Ramp run, sign in from the card, and see what the
  tool saved (its `lab.save` data: best tempo, streaks, settings) still there. "Score" here is that saved
  progress; public pages don't keep a session history of `lab.result` reports, signed in or not.

## 6. A dash after a rest

`lab.patterns.rhythm()` used to add a `-` after a rest to the note before the rest (`"x.-"` made the first note
longer even though a rest came between). Now `-` holds whatever came before it: a note, or the rest. A leading
`-` is a rest too.

**Template check, before the change.** Nothing relied on the old meaning:

- No grid string in `templates/`, the SDK tests or `tests/` has a `-` after a `.` (spaces and `|` ignored) or
  a leading `-`.
- `lab.patterns.rhythm` is called by two templates: Trade Fours builds grids from cells made only of `x` and `.`;
  Practice Randomizer uses `lab.randomizer` grids, which write a rest as `.` repeated, never `.-`.
- `drums()` drops lengths, so drum grids never depended on it.
- Tools built with AI or published to the community could use `.-`; they now hear a longer rest there instead of
  a longer earlier note. None are in the repository to check.

Tests: `packages/sdk/src/patterns.test.ts`. The SDK reference line was updated for the AI builder.
