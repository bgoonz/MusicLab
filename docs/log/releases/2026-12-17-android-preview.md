# Android guest preview, 17 December

Commit `2a16e80e` on `codex/android-start` builds the shared native bundle with the keyboard plugin. A new install starts
in Library as a guest. My files saves recordings and exports in private storage and opens the system
share sheet. Practice holds the screen on while a tool plays or listens. The app denies camera and
microphone requests from other origins and blocks WebView's legacy all-frame bridge.

The debug APK installed on a muted Android API 37 emulator. Timing Trainer ran in airplane mode
and released the screen after Stop. The app handled declining microphone access. A two-piece file
read back correctly, and the Android share sheet opened and canceled. Three Android unit tests and two
instrumented tests passed, including denial of sandbox access. Android lint completed with warnings
and zero errors. The unsigned release APK built. The 39 iPhone and iPad browser checks passed.

The 28 affected web tests passed. An expanded run including offline mode, recording and exports
passed 38 of 39. The Community offline test timed out, then passed twice by itself. Typecheck,
lint and Worker tests passed. Default unit runs timed out in existing looper and tuner tests.

With a 30-second timeout, all 3,341 active unit tests passed and 45 skipped. The standard checks
on the reviewed commit still hit the five-second limit in tuner.test.ts and looper-echo.test.ts.
The branch remains local and unmerged. The debug APK in Downloads is the emulator-tested snapshot
built before the commit, based on c11c8453. Its signature was verified with apksigner.

No upload or live deploy. [Next steps](../../archive/resume/android.md) include Google sign-in, hardware and Play setup.
