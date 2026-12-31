# Fix Bryan's tools with Claude Code (no AI credits)

"Change with AI" spends paid credits on every try. For Bryan's own tools (and other staff accounts'),
a Claude Code session can instead pull the tool's file, fix it by hand, and save it back as a new
version with `scripts/tool.ts`. No AI credits are used.

## Before you start

- **Every push is a live data change.** Push only with Bryan's OK in this session naming the tool,
  e.g. "fix my Open String Ear Test". An OK for one tool doesn't cover another, or a later push.
  `list`, `pull` and `diff` only read and need no OK.
- **Sign-in:** the script uses the `firebase login` that deploys already use. If it says you're not
  signed in, ask Bryan to run this once in his own terminal (never run it yourself, never handle
  tokens):

  ```bash
  npx firebase login
  ```

- Only tools owned by staff (the admins in `firestore.rules`: the owner and `admin/config.adminEmails`)
  can be listed, pulled or pushed.

## Steps

```bash
npm run tool -- list
```

```bash
npm run tool -- pull "open string ear"
```

This writes `.tool-edits/<tool id>.html` (git-ignored): the tool's manifest block, then its HTML.
Edit that file. Check the SDK in [REFERENCE.md](../../../packages/sdk/REFERENCE.md); don't change the
manifest `id`.

```bash
npm run tool -- diff "open string ear"
```

```bash
npm run tool -- push "open string ear" -m "Fix the low E string's pitch"
npm run tool -- publish "open string ear"   # Community copy to the current version, no new edit
```

A tool can be named by its id or any unique part of its id or title.

## What a push does

- Re-checks the file with `parseToolFile` (the same check as an imported tool file).
- **Refuses** if the tool changed in the app since the pull (pull again and redo the edit), if the file
  is unchanged, if the manifest id changed, or if the tool is in Recently deleted.
- Saves a new version the way the app saves an AI change: the old version stays, and the Workshop
  (`/t/<id>/edit`) shows **Keep change / Undo**. Pushing again before Bryan decides joins the same
  change. The label reads "Edited with Claude Code: …".
- **Community copy:** if the published version was the current one, it moves to the new version
  (title, description and code; the publisher name, instrument, level, picture and publish date stay).
  If an older version is published it's left alone; `--publish` moves it anyway, `--no-publish` never
  does.
- Adds an entry to the admin audit log ("Edited a tool with Claude Code").
- All of that is one atomic write.

## Undoing

In the Workshop, **Undo**. If the push moved the Community copy, the Publish panel then offers
"Publish version N instead": use it to put the Community copy back too.

## How it works

`scripts/tool.ts` loads firebase-tools' stored login inside its own modules (the script never sees the
token) and calls Firestore's REST API. Google-account (IAM) requests aren't checked by
`firestore.rules`, so the script enforces its own limits (staff owners only; the tool document's
`updateTime` is a precondition of the write). Tests run against the emulators:

```bash
export PATH="/opt/homebrew/opt/openjdk@21/bin:$PATH"; scripts/heavy.sh npm run test:tool-edit
```
