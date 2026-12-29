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

| Work                                    | Branch                                     | State on 28 December                                                                                               | Next step                                                              | Focus             |
| --------------------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------- | ----------------- |
| Looper: AirPods microphone and count-in | `claude/looper-airpods-mic-countin*`       | Live 29 December, passed on Bryan's iPhone                                                                         | None                                                                   | 1                 |
| Phone interface, nine items             | `claude/phone-interface-nine-items-bf4833` | Built, tests cleared, not live                                                                                     | Bryan's yes to it going live, then land; then his C32                  | 1, 3              |
| Cheaper AI builds                       | `claude/ai-call-savings-326e94`            | Report and benchmark written                                                                                       | Free trial, then Bryan's yes to the paid test (about $26, $32 at most) | 2                 |
| Drawn tool pictures                     | `claude/community-engravings`              | Cards live; new tools' pictures landing                                                                            | Look at the first one live; published tools need Bryan's OK            | 3                 |
| Sheet music, first wave                 | `claude/sheet-music-mac-a11f71`            | Ready                                                                                                              | Land (already agreed)                                                  | –                 |
| Retire Your audio                       | `claude/retire-audio-mac-f0644d`           | Ready                                                                                                              | Land: `sandbox,worker,app`                                             | –                 |
| Security and accounts                   | `claude/security-accounts-mac-419cf4`      | Landed 29 December with Bryan's OK                                                                                 | Stems redeploy, Stripe event, Admin check (E2)                         | Goes regardless   |
| Enforced content policy                 | `claude/csp-enforce-419cf4`                | On hold                                                                                                            | Bryan's own yes                                                        | –                 |
| Owner email out of the code             | `claude/owner-email-419cf4`                | On hold                                                                                                            | Only after Bryan is in `admin/config.adminEmails`, and a yes           | –                 |
| My files sync (Drive, Dropbox)          | `claude/my-files-sync*`                    | Improving the plan, then step 1, switched off                                                                      | Finish step 1, then park                                               | Parked after that |
| List of things to test later            | `claude/test-later-list*`                  | Live 29 December, with the Looper                                                                                  | None                                                                   | –                 |
| Faster practice startup                 | `claude/performance-startup-cc93f8`        | Its aim is met by `faster-first-visit`; kept for [repeat visits in Chrome](plans/performance-next.md#what-is-left) | Take the hand-over idea, not the branch                                | Parked            |
| Song Studio beat and guitar experiments | `claude/song-studio-experiments-2aaa42`    | Test harness done, no results                                                                                      | Run it on a quiet Mac                                                  | Parked            |
| Chord Play-Along chart, an earlier fix  | `claude/chord-chart-overflow`              | Uncommitted; another fix went live instead                                                                         | Bryan's OK to delete it and worktree `agent-a42b47b5449dbe75d`         | –                 |
| Security audit                          | none yet                                   | Planned                                                                                                            | Start after the security work is live                                  | Reports only      |

**Next to land,** through the "Musiclab handoff resume" chat, now that security and accounts is live: `claude/community-engravings`
and `claude/admin-docs-date` (Admin › Docs says how old its docs are).

**Live, rows still to remove** (29 December): sheet music's first wave and Your audio retired. The rows beside them are being
changed on branches about to land.

`*` the app adds a suffix to the name; `git branch --list '<name>*'` finds it.

The older copies `claude/phone-ui-7b4cb6`, `claude/bug-hunt-wide-e9730c`, `claude/sheet-music-cca09f`, `claude/retire-your-audio-3fdd2d`,
`claude/security-accounts-5f59cf` and `claude/windows-release-setup-2e7296` came from the Windows PC. The
`-mac-` branches and the phone branch above replace them.

Ideas with no branch are ranked in [proposals](proposals/README.md).
