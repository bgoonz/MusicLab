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

| Work                                    | Branch                                  | State on 28 December                                         | Next step                                                                              | Focus             |
| --------------------------------------- | --------------------------------------- | ------------------------------------------------------------ | -------------------------------------------------------------------------------------- | ----------------- |
| Bug hunt, about 65 fixes                | `claude/bug-hunt-mac-176a78`            | Built, main merged in, browser tests running                 | Land                                                                                   | 1                 |
| Looper: AirPods microphone and count-in | `claude/looper-airpods-mic-countin*`    | Finding the causes                                           | Bryan's AirPods test                                                                   | 1                 |
| Phone interface, nine items             | `claude/phone-ui-7b4cb6`                | Written, never seen at phone size                            | Test in a browser at three sizes, fix, land                                            | 1, 3              |
| Cheaper AI builds                       | `claude/ai-call-savings-326e94`         | Report and benchmark written                                 | Free trial, then Bryan's yes to the paid test (about $26, $32 at most)                 | 2                 |
| Drawn tool pictures                     | `claude/community-engravings`           | Template cards live; new tools' pictures landing 29 December | Look at the first picture on the live site; redrawing published tools needs Bryan's OK | 3                 |
| Sheet music, first wave                 | `claude/sheet-music-mac-a11f71`         | Ready                                                        | Land (already agreed)                                                                  | –                 |
| Release scripts                         | `claude/windows-release-mac-d850bd`     | Ready                                                        | Land (already agreed)                                                                  | –                 |
| Cloud sessions setup                    | `claude/cloud-setup-6aef4e`             | Ready                                                        | Land, then Bryan's setup                                                               | –                 |
| iPhone build 43 notes                   | `claude/ios-build-43`                   | Ready, docs only                                             | Land                                                                                   | –                 |
| Retire Your audio                       | `claude/retire-audio-mac-f0644d`        | Ready                                                        | Merge main after the bug hunt, land                                                    | –                 |
| Security and accounts                   | `claude/security-accounts-mac-419cf4`   | Built; browser tests to repeat                               | Lands alone, with Bryan's OK                                                           | Goes regardless   |
| Enforced content policy                 | `claude/csp-enforce-419cf4`             | On hold                                                      | Bryan's own yes                                                                        | –                 |
| Owner email out of the code             | `claude/owner-email-419cf4`             | On hold                                                      | Only after Bryan is in `admin/config.adminEmails`, and a yes                           | –                 |
| My files sync (Drive, Dropbox)          | `claude/my-files-sync*`                 | Improving the plan, then step 1, switched off                | Finish step 1, then park                                                               | Parked after that |
| List of things to test later            | `claude/test-later-list*`               | Being written                                                | Land, docs only                                                                        | –                 |
| Naming rule for worktrees               | `claude/worktree-naming-rule`           | Written                                                      | Bryan confirms the AGENTS.md line                                                      | –                 |
| Faster practice startup                 | `claude/performance-startup-cc93f8`     | Interrupted experiment, not measured                         | Measure on a quiet Mac                                                                 | Parked            |
| Song Studio beat and guitar experiments | `claude/song-studio-experiments-2aaa42` | Test harness done, no results                                | Run it on a quiet Mac                                                                  | Parked            |
| Security audit                          | none yet                                | Planned                                                      | Start after the security work is live                                                  | Reports only      |

`*` the app adds a suffix to the name; `git branch --list '<name>*'` finds it.

The older copies `claude/bug-hunt-wide-e9730c`, `claude/sheet-music-cca09f`, `claude/retire-your-audio-3fdd2d`,
`claude/security-accounts-5f59cf` and `claude/windows-release-setup-2e7296` came from the Windows PC. The `-mac-`
branches above replace them.

Ideas with no branch are ranked in [proposals](proposals/README.md).
