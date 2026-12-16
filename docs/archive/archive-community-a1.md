> Archived 16 December 2026. Merged at `38b1baa1` and live in the 15 December release (`079cd60c`). What is still open is in [the plan](../plans/community-a1.md). This file is the finished part, not a task list.

# Community A1: the Community path and the keyboard (pass 3)

Package A1 of [professionalization pass 3](../plans/professionalization-pass-3.md#the-blank-community-page-on-build-34):
the blank Community page on the iPhone app (builds 34 and 35), and the hardening that is right whatever its
cause. Branch `claude/community-a1-21a6f4`. Status: **merged at `38b1baa1` and live** in the 15 December release (`079cd60c`), including TestFlight 36 and later. The signed-in phone check is in [the plan](../plans/community-a1.md).

## The report

Bryan's phone: Community → a tool → ← gives a fully blank dark page for 30 s or more, then recovers.
Afterwards every tab is blank for a while. Rotating redraws the page, but the tab bar is then gone until a
restart. The status-bar strip is light over the dark page.

New on 15 December: **it happens only signed in.** Signed out, the same path is fine. The orchestrator's
Simulator runs were all signed out, which is why they never saw it.

## Cause: ranked, the first now much more likely

Not confirmed on the phone (that needs the cable checks below), but the signed-in finding points at one
cause, and the code and the live data agree with it.

1. **C2, signed-in only: the orphan clean-up read the whole library from the server on the way into
   Community.** `sweepOrphansOnce` (Community, the library and Your tools) and `unpublishOrphans` (your own
   Community tool page) called `listAllFromServer`: every tool record in the account, from the server,
   never the cache. Each record carries its card picture, a JPEG data URL of up to 400 KB
   (`THUMBNAIL_MAX_CHARS`). The live Community has 16 entries, and 13 come from one account, very likely
   Bryan's; so signed in, his first Library visit and his first Community visit each pulled his whole
   library and his 13 full entries (about 0.8 MB of HTML and pictures) through the one Firestore client. With
   a few dozen tools that is several to tens of MB, written into Firestore's IndexedDB cache on WebKit, where
   IndexedDB is slow. The Firestore client does its work in one queue, so every other read waits behind it:
   the Community tool page's own read (which showed an empty `<main>` while it waited, C5) and every other
   tab's ("every tab blank for a while"). Signed out, the library is on the device and none of this runs,
   which is what Bryan saw. On top: the Community tool page read the whole library again to find your copy
   (`tools.list()`), and the list read it again to know which of your cards could offer Delete.
2. **C1: `keyboard-open` stuck** explains the missing tab bar after rotating, and can come with any page.
   Fixed regardless.
3. **C3: iOS killed the web content process.** A big cache write can push WKWebView's memory up; Capacitor
   then reloads silently. Now shown and counted, so the next report tells us.
4. C4 (the bar's layer) and C6 (status-bar colour) are unchanged; C6 is separate (the app's theme against
   the phone's mode).

## What changed

| #   | Fix                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Where                                                                                                                                                                                                                  | Test                                                                                                                                                                                                                                 |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | `keyboard-open` also clears on `keyboardDidHide`, when the app comes back to the front (`resume`) and when the phone turns; a keyboard still up after turning sends `keyboardWillShow` again and sets it back.                                                                                                                                                                                                                                                                                                                                                                            | `native/shell.ts` (`followKeyboard`, now testable)                                                                                                                                                                     | `native/shell.test.ts`                                                                                                                                                                                                               |
| 2   | The Community tool page never shows an empty `<main>`: while it loads, the tool page's layout (the way back, a sketch of the heading card and of the tool, "Loading the tool…"); after 10 s, "taking a long time" with Retry. A failed read says why with Retry, where it used to say "isn't published any more".                                                                                                                                                                                                                                                                         | `community/CommunityToolPage.tsx` (`CommunityToolLoading`, `LOAD_LIMIT_MS`), its CSS                                                                                                                                   | `tests/e2e/community.spec.ts`: the 10 s limit (Playwright's clock) and a failed read                                                                                                                                                 |
| 3   | The list reads **cards**: the card fields only (no tool HTML, no picture), through Firestore's REST API with a field mask (`fetchCards`), the way the Worker already reads pictures. Live today that is 7.4 KB for 16 cards instead of 1.06 MB of whole entries. It shows 24 cards at a time ("Show more"); the pictures are read for the cards on screen only (`fetchImages`, one `batchGet` with an `image` mask), the first page's with it so cards don't jump; ratings are counted for the cards on screen (all of them only when sorting by rating). Search still covers every card. | `services/community.ts` (`CommunityCard`, `cards()`, `images()`, `fetchCards`, `fetchImages`), `community/CommunityPage.tsx` (data loading; `PAGE_SIZE`), `app/services.tsx` (REST settings), `prerender-snapshots.ts` | `services/community.test.ts` (request shape, decoding, bad cards dropped, emulator address, fallback), e2e "24 cards at a time"                                                                                                      |
| 4   | The orphan clean-up **never reads the library**: it reads your own entries (most people have none and it stops there), then each of those tools by id from the server (`getFromServer`), **at most once a day per person on a device**, started only once the page is on screen and idle (`afterStartup`). Your own Community tool page checks just that one tool (`unpublishIfGone`). Finding your copy of a Community tool reads only copies (`listBasedOn`, a `basedOn ==` query); your cards' Delete looks up each of your tools by id.                                               | `services/community.ts`, `services/firestore.ts`, `services/tools.ts`, both Community pages                                                                                                                            | `services/community.test.ts`: reads only published tools; a 300-tool library with 300 KB pictures reads one picture's worth; once a day; never cleans a shared community from a device library; one entry on its own page            |
| 5   | A web content process kill puts the splash back up before Capacitor's reload, and is counted on the phone (never sent: the app counts nothing, privacy policy). `<html data-web-restarts data-web-restarted-at>` shows the count in Safari's Web Inspector, and the device log has "Web content process terminated (n on this phone)". The app uses Firestore's **single-tab** cache with `forceOwnership`.                                                                                                                                                                               | iOS `CapacitorView.swift` (`WebContentRestartGuard`, a navigation delegate in front of Capacitor's), `services/firebase.ts` (`localCacheFor`)                                                                          | `apps/mobile/ios-project.test.ts` (order of steps, Capacitor's method name still there, nothing sent); `services/firebase.test.ts`. The Swift was typechecked against the build 34 archive's modules (the handoff's one-file check). |

### Decisions, with reasons

- **Card data by REST, not a new card collection.** A small `communityCards/{id}` document per entry (the
  plan's first idea) needs a rules change, a write on every publish, and a backfill of live data; and iPhone
  1.0 (29), which can never update, would keep publishing without writing it, so cards would go stale. The
  REST API's field mask returns the same card from the existing documents, needs no rules or data change,
  and never touches the Firestore client the rest of the app waits on. `community` is world-readable
  (`allow read: if true`) and the Worker already reads it this way without credentials. If REST fails (a
  refusal, a timeout), the list falls back to the old whole-document read, so it never breaks.
- **Card pictures from `batchGet` with a mask, not the Worker's `/community-image/{id}.jpg`.** The Worker
  answers 404 for entries without a picture, and the list can't know which those are without reading the
  field; a card that drew a picture box and then lost it would jump. Reading the pictures of the 24 cards
  on screen costs what showing them costs anyway.
- **The whole list's cards, shown 24 at a time.** Paging the query itself would break search and filters,
  which run over the list; 200 cards are a few tens of KB, so the cost that mattered (tool HTML and
  pictures for every entry) is gone without that.
- **The clean-up once a day.** Deleting a tool unpublishes it directly (`unpublishTool`) since
  `2200850d`; the sweep only catches entries left from before that. Even cheap, it doesn't need to run on
  every app load. Its old guard ("an empty library is never trusted") is replaced by a stronger one: a
  shared community is only cleaned up from the server's answer for each tool, never a device library.
- **The kill count stays on the phone.** The app counts nothing (`app/services.tsx`, privacy policy), and
  sending app errors is M14's decision. The count is where Web Inspector and the device log can see it.

## Compatibility

No host↔sandbox message, Worker, rules or stored-data change. iPhone 1.0 (29) keeps working: the list's
REST read is a public read of the same documents. The native change ships only in a new build (36).

## Not checked

- **Not reproduced signed in on a device or the Simulator.** The Firebase emulators need Java, which this Mac
  doesn't have, and there is no test account to sign in with. The reproduction is the large fake library in
  `community.test.ts`, which measures what the old and new clean-ups read.
- The five cable checks (plan, "Five checks that separate them") are still the way to confirm. The new
  `data-web-restarts` attribute answers check 4 without the device log.
- Bryan's open answers (does Safari, signed in, do it too; how many tools in his Library) would firm up
  the ranking; they don't change the fixes.
- Capacitor's Keyboard plugin frame bugs (`Keyboard.m:226-228`, `:309-311`, `:337`) are native and in
  `node_modules`; not changed. The class fix covers what the page can see.

## Next

Merged and live. Bryan's signed-in check is in [the plan](../plans/community-a1.md).
