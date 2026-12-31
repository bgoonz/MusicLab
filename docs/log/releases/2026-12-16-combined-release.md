# 16 December 2026: the combined release was already live

Grok 4.7, in the main checkout at `~/Developer/Music Tool`. `~/Documents/Music Tool` is a symlink to that
folder (D10). The chat that was deploying this release stopped on a rate limit after writing the rollback
row at `1963ad52` and passing typecheck, lint, unit and Worker tests. Its resume file still said "deploy".

**Already live when this session looked.** `1963ad52` is an ancestor of the current markers. Sandbox, Worker
and app are `bfd14b52` (template quality, deployed by that session; golden path 21/21 at 18:45 UTC). The
release itself went out at `bb250fd6`, with golden path 21/21 at 16:41 UTC and again at 17:40 UTC on
`45f226ce`. This session did not deploy.

**Checked.** `POST /handoff/create` (origin `capacitor://localhost`) and `POST /handoff/redeem` (origin
`https://practicelabmusic.com`) both return `{"status":"off"}`. Migration 0020 went out with that Worker
deploy; the new table stays empty while the switch is off. Bryan's [A29](../../human-tasks.md#a29) turns it on.

**Closed.** [docs/resume/done/release-2026-12-16.md](../../archive/resume/done/releases/release-2026-12-16.md) and
[docs/resume/done/template-first-use.md](../../archive/resume/done/tools-and-templates/template-first-use.md). A done copy of template first
use also stays in `docs/resume/` because the i18n worktree still has the older paused file, and that
worktree is claimed. Older "deploy" copies were removed from the human-tasks worktree, the
youthful-robinson worktree, and the scratchpad release checkout.

**Not done here.** Nothing new to ship for this release. Still live, and left for its own fix: Loop a
Passage's own-file Play can get "Too many requests" when pressed within a second of opening the file
(the host allows 10 tool requests a second, and a save burst plus the speed trainer exceeds that).
Template quality's own log is [2026-12-16-template-quality.md](../tools/2026-12-16-template-quality.md).
