# Focus and parked work

What we are putting live, and every unfinished branch, so any of it can be picked up later. **28 December 2026.**

## The rule (Bryan, 28 December)

**At most three things in focus at once.** Focus means Bryan's attention and going live. Other work may keep being
built on its own branch while there is AI usage to spend; it stays on its branch, listed below, until it moves into focus.

- Before something new comes into focus, something leaves: it is live, or it goes back to the table with its next step.
- Finished work outside the focus waits on its branch. Merge `main` into it before landing, as `main` will have moved.
- Security fixes, broken live features and the group of landings already agreed on 28 December go live regardless.
- Building ahead has a cost: branches drift, and each adds to what Bryan must try. Prefer work that needs no new
  testing by Bryan (measuring, bug hunts, audits), and land the oldest finished branch first.

## In focus, in order

| #   | What Bryan wants                            | The work                                                                |
| --- | ------------------------------------------- | ----------------------------------------------------------------------- |
| 1   | Musicians find it intuitive and easy to use | Phone interface (E12), bug hunt fixes, the Looper working with AirPods  |
| 2   | It costs less to run                        | Cheaper AI builds on the website                                        |
| 3   | It looks right on the iPhone                | The look half of the phone interface work, then the drawn tool pictures |

## Unfinished branches

Keep this table true: whoever starts, parks or lands a branch changes its row in the same commit. Newest state is in
the branch's own `HANDOFF.md`. Start with `git log --oneline main..<branch>`.

| Work                                               | Branch                                     | State on 28 December                                                                                        | Next step                                                                                 | Focus           |
| -------------------------------------------------- | ------------------------------------------ | ----------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | --------------- |
| Hosted builds that finish after the page is closed | `claude/brave-hypatia-pncnoy`              | 31 December: built, switched off, Bryan's OK to land it so ([plan](plans/ai-and-money/builds-outlive-the-page.md))       | Land `worker,app`, then [A37](human-tasks.md#a37)                                         |                 |
| What the AI is thinking, shown while it builds | `claude/upbeat-newton-ufm20x` | 31 December: built and tested with stand-in answers, not live ([plan](plans/ai-and-money/live-thinking.md)) | Land `worker,app`, then watch real builds |
| Looper: AirPods microphone and count-in            | `claude/looper-airpods-mic-countin*`       | Live 29 December, passed on Bryan's iPhone                                                                  | None                                                                                      | 1               |
| Phone interface, nine items                        | `claude/phone-interface-nine-items-bf4833` | Built, tests cleared, not live                                                                              | Bryan's yes to it going live, then land; then his C32                                     | 1, 3            |
| Cheaper AI builds                                  | `claude/ai-call-savings-326e94`            | Live 29 December; paid check done ($2.05)                                                                   | None; `lean-v2` stays off by default                                                      | 2               |
| Drawn tool pictures                                | `claude/community-engravings`              | Live 29 December, confirmed by Bryan                                                                        | None                                                                                      | 3               |
| Published tools' pictures replaced                 | `community-picture-swap`                   | Live 29 December; one-picture fix not live                                                                  | Land: `app`                                                                               | 3               |
| Sheet music, first wave                            | `claude/sheet-music-mac-a11f71`            | Ready                                                                                                       | Land (already agreed)                                                                     | –               |
| Retire Your audio                                  | `claude/retire-audio-mac-f0644d`           | Ready                                                                                                       | Land: `sandbox,worker,app`                                                                | –               |
| Security and accounts                              | `claude/security-accounts-mac-419cf4`      | Landed 29 December with Bryan's OK                                                                          | Stems redeploy, Stripe event, Admin check (E2)                                            | Goes regardless |
| Enforced content policy                            | `claude/csp-enforce-419cf4`                | Ready, with Bryan's yes of 29 December                                                                      | Lands alone (`app`), after the retries                                                    | –               |
| Owner email out of the code                        | `claude/owner-email-419cf4`                | On hold                                                                                                     | Only after Bryan is in `admin/config.adminEmails`, and a yes                              | –               |
| My files sync (Drive)                              | `claude/drive-for-everyone`                | Live for everyone on the website, 30 December                                                               | "Open in", then upload progress and the offer when saving                                 | In focus        |
| My files sync: Dropbox, iPhone app                 | `claude/dropbox-for-everyone`              | Dropbox live for staff on the website, approved for everyone 31 December; iPhone app off                    | My files browser tests, then the main chat lands it: `worker,app`                         | In focus        |
| My files: move between Drive and Dropbox | `claude/move-between-clouds-grouped` | Steps 1 to 5 built and tested with pretend services, switched off | Land: `worker,app`, migration 0029; then step 6 with Bryan. [Plan](plans/product/move-between-clouds.md#as-built) | In focus |
| My files in the phones' navigation                 | `claude/funny-mccarthy-1ctrcm`             | Ready, not live                                                                                             | Land: `app`; the tab needs a new app build                                                | –               |
| List of things to test later                       | `claude/test-later-list*`                  | Live 29 December, with the Looper                                                                           | None                                                                                      | –               |
| Faster first visit                                 | `claude/faster-first-visit-8bab11`         | Review fixes made, browser tests on GitHub next                                                             | The Handoff chat's review, then lands alone: `sandbox,worker,app`                         | –               |
| Faster practice startup                            | `claude/performance-startup-cc93f8`        | Its aim is met by the row above; kept for [repeat visits in Chrome](plans/code/performance-next.md#what-is-left) | Take the hand-over idea, not the branch                                                   | Parked          |
| Song Studio beat and guitar experiments            | `claude/song-studio-experiments-2aaa42`    | Test harness done, no results                                                                               | Run it on a quiet Mac                                                                     | Parked          |
| A transcriber for each separated part              | `claude/dettato-notes`                     | Bryan's go-ahead 31 December; built and tested, off                                                         | Deploy the notes service, land, then `NOTES_PARTS`                                        | –               |
| Chord Play-Along chart, an earlier fix             | `claude/chord-chart-overflow`              | Uncommitted; another fix went live instead                                                                  | Bryan's OK to delete it and worktree `agent-a42b47b5449dbe75d`                            | –               |
| One retry for every service call                   | `claude/api-retries-8ac4a4`                | Built and tested, not live                                                                                  | The browser specs, then land: `sandbox,worker,app` (Bryan said yes)                       | –               |
| Reaching musicians                                 | `claude/adoption-plan`                     | [Plan](plans/reaching-musicians/adoption-plan.md) written, Part A steps 1 to 10 live                                           | Bryan's [Part B](plans/reaching-musicians/adoption-plan.md#part-b-steps-that-need-bryan)                     | –               |
| Lesson notes from a picture             | `claude/affectionate-babbage-5tpkma`    | Step 1 built, plan changed 31 December (plain text, diagrams); nothing uses it yet | Land: `none`. Then [step 2](investigations/lesson-notes-from-a-picture.md#build-plan), with Bryan's notes and go | – |
| Free builds for anyone, a monthly pool             | `claude/free-builds-grouped`               | Built and tested; not landed, and on when it lands                                                          | Bryan said yes on 31 December; land: `sandbox,worker,app`; then [A36](human-tasks.md#a36) | –               |
| Security audit                                     | none yet                                   | Planned                                                                                                     | Start after the security work is live                                                     | Reports only    |

**Live, rows still to remove** (29 December): sheet music's first wave and Your audio retired. The rows beside them are being
changed on branches about to land.

`*` the app adds a suffix to the name; `git branch --list '<name>*'` finds it.

The older copies `claude/phone-ui-7b4cb6`, `claude/bug-hunt-wide-e9730c`, `claude/sheet-music-cca09f`, `claude/retire-your-audio-3fdd2d`,
`claude/security-accounts-5f59cf` and `claude/windows-release-setup-2e7296` came from the Windows PC. The
`-mac-` branches and the phone branch above replace them.

Ideas with no branch are ranked in [proposals](proposals/README.md).
