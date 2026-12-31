# Live lessons (beta)

A one-to-one video lesson inside Practice Lab, live on the website as a beta (Settings › Beta features). Anyone signed in can start a lesson, and anyone signed in with its link can join. Direct calls are free; the relay is paid with credits.

## What it does

- **Video call with music-quality sound.** Peer to peer over WebRTC, so audio and video go straight between the two browsers and there's no media server to pay for. **Music mode** (on by default) turns off the browser's echo cancellation, noise suppression and automatic gain, and asks for stereo Opus at 256 kbps instead of the usual ~32 kbps for speech. Both people need headphones in music mode, and the app [notices when somebody's speakers leak](#when-speakers-leak). The status line shows round-trip time, jitter buffer, audio bitrate and whether the route is direct.
- **Live transcript.** Each person's browser transcribes their own microphone with the built-in speech recognizer (Chrome, Edge, Safari), so every phrase is already labelled with who said it. Phrases are stored in Firestore and appear on both screens. Copy it, or download it as `.txt` or as captions (`.vtt`).
- **Transcript into Lessons, automatically.** When the lesson ends, the transcript is saved as a lesson. That automatic save never uses AI. **Save to Lessons with AI** does, when you press it: it writes notes and a practice plan (the lesson page can do it later too). A room is one lesson (`lesson-live-<room id>`), whichever device saves it: only a browser that was in the call saves by itself, and another one opens the lesson that is there. **Edit first** opens it in *Add a lesson* instead. The transcript uses the same `Speaker: text` format as pasted transcripts, so anything that reads a lesson transcript (lesson cleanup, the planner via lessons) works with it.
- **Recording.** Records both people into one 1280×720 video (the other person large, you in the corner) with both microphones mixed in stereo. A new piece is saved every 4 seconds while recording, so a crash or closed tab loses at most a few seconds.
  - **Record to a folder** (Chrome and Edge on a computer): you pick a folder, and a subfolder for the lesson receives `part-00000.webm`, `part-00001.webm`, …. When recording stops, the parts are joined into one video and removed. If the browser closes first, the parts stay on disk; they're consecutive pieces of one stream, so joining them in order (for example `cat part-*.webm > lesson.webm`) gives the whole video.
  - **Record in the browser** (everywhere else, including phones): pieces go into IndexedDB and download as one file when you stop. An unfinished recording can be downloaded from the room page later.
  - The other person sees a "… is recording this lesson" banner. Recording starts only once the server has it (4 seconds at most), and the banner goes when nothing is being recorded: after a closed folder picker, an error, a reload, or when that person has left. The room has one line for it, so when both record and one stops, the other's page writes its name again. Recording laws differ by place, and some require everyone's consent.

- **Anyone can run a lesson.** Any signed-in account can start one (and is its host in the code) or join one from a link. Teacher and student are equals: either can start, either can pay for the relay, and only one of them needs to. Keep it that way when plans arrive ([monetization plan](../../plans/reaching-musicians/competition-and-monetization.md)).

- **Full screen.** **Full screen** under the video shows the call (video, your picture and the call's controls:
  mute, camera, music mode, transcript, full screen, leave or end, and the shared metronome) on the whole screen.
  **Exit full screen** at the top left or Esc leaves it, and so does the lesson ending. The button announces its
  state (`aria-pressed`; the buttons whose words change, such as **Mute** and **Unmute**, don't). Computers and iPad use the browser's Fullscreen API (with the webkit prefix). iPhone Safari
  can only make a single video full screen, in its own player, which would hide the controls, your picture and the
  recording notice, so there the call fills the window with CSS instead (the address bar may stay). The other
  person's recording notice is shown in full screen too. `live/call/useFullScreen.ts`.

## Where things live

| Path | What |
|---|---|
| `apps/web/src/live/LivePage.tsx` | `/live`: start a lesson, join from a link, past lessons; the sign-in gate |
| `apps/web/src/live/LiveRoomPage.tsx` | `/live/:roomId`: the call, transcript, saving, recording |
| `apps/web/src/app/frame/live-dock.tsx` | Holds the lesson outside the routes, so it keeps going on other pages |
| `apps/web/src/live/call/FloatingCall.tsx` | The small movable window the call shows in away from its page |
| `apps/web/src/live/call/Stage.tsx` | The call's picture (theirs large, yours in the corner), on the page and in the window |
| `apps/web/src/live/call/useCall.ts` | Camera and mic, music mode, the peer connection, stats |
| `apps/web/src/live/call/peer-media.ts` | Sending and receiving the picture, also when somebody has no camera or gets one later |
| `apps/web/src/live/mic-and-camera/camera-page.ts` | Loads the page once more when the browser refuses it the camera |
| `apps/web/src/live/metronome/click-track.ts` | The shared metronome's clicks on the audio clock |
| `apps/web/src/live/recording/useTranscriber.ts` | Browser speech recognition, restarted when the browser ends a session |
| `apps/web/src/live/recording/useRecorder.ts` | Compositing, mixing, `MediaRecorder`, writing pieces |
| `apps/web/src/live/echo/useEchoWatch.ts`, `EchoNotice.tsx` | Notices this side's speakers in this side's microphone, and says so |
| `apps/web/src/live/echo/echo-match.ts` | The check itself and its limits; `echo-listen.ts` records the few seconds, `echo-worker.ts` runs it |
| `apps/web/src/services/lessons/live.ts` | Firestore rooms, signaling, transcript; transcript formatting; Opus SDP tuning |
| `apps/web/src/services/lessons/recordings.ts` | Recordings kept in IndexedDB |
| `firestore.rules` | `liveLessons/{roomId}` and its `signals` and `transcript` subcollections |
| `firebase.json` | Hosting rewrites for `/live` and `/live/**` |

### When speakers leak

In music mode nothing takes the echo out, so if your speakers reach your microphone, the *other* person hears themselves back and you
hear nothing wrong. The app tells you, on this device only: no sound is sent, stored or logged.

- **Before the lesson,** in music mode, **Play a test sound** also listens, and says whether the sound came through the speakers,
  didn't, or can't be told. The sound is four soft bells with a touch of brush (`test-sound.ts`).
- **During the lesson,** in music mode with your microphone on, about every 24 seconds it compares 4 seconds of what the other person sent with your
  microphone. After five checks that agree, one notice says what the other person hears and to put on headphones, or
  **Turn music mode off**. It never switches by itself. It goes when the leak stops, and once dismissed it stays away for that
  lesson. The small floating window shows it too.
- **It doesn't look** while you're muted, alone, in speech mode, on a hidden page, or when the other person is silent.
- **It would rather miss a leak than invent one.** A loud leak is usually noticed within a minute; one far under your own playing often isn't. Two people
  playing the same recording in step look like a leak and would be told so.

The Looper's match is imported, not copied. Numbers, limits and why the echo isn't removed live: [the investigation](../../investigations/lesson-echo.md).

### Connecting and reconnecting

Each open page writes a random session id for its side of the room. A connection is identified by `hostSession:guestSession`. The host offers whenever a guest session is present, and the guest answers the offer made for its own session. Reloading either page, or **Use it here instead** from another tab, writes a new session id, and the other side reconnects on its own.

**Leaving.** Leave gives the seat back (`hostSession` or `guestSession` becomes null), so nobody is told that person is
still here. A page that was only closed can't do that, so an unanswered call says "Connecting…" for 12 seconds and
then that it is waiting. When a call has given up, **Reconnect** (on the page and in the small window) takes a new
session id, which connects afresh; it ends a recording that was running.

**No camera.** The host's offer always has a place for video, so a host without a camera still sees the guest. A camera
that comes later (**Camera on**, or plugged in and chosen) needs a new offer: the host makes one on the same
connection, and the guest asks for it with `{t:"offer"}` on the data channel. Without a picture the page says
"… has no camera on". A host whose page is from before 30 December still leaves no place for the guest's picture until it reloads.

**The camera and the page's address.** The site allows the camera on `/live` pages only, and Chrome and Edge go by the
page they loaded, not by the address the app has moved to since. So `LiveGate` checks once and, if the camera isn't
allowed, loads the same address again (`camera-page.ts`): once per tab at most, and never while a call is going. A
lesson opened from another page while a call floats in the small window therefore has no camera until a reload.

**The same account on two devices.** Opening the link signed in to the host's own account makes that page the host,
not the guest. So when a page opens a room and its account's side is already held by another page (another device,
or another tab: each tab remembers its own last session id in `sessionStorage`, so a reload doesn't count), it asks
first: **Use this device**, or **Sign out to join as someone else**. The host's waiting line names the account
it's signed in with and says the other person joins with their own. (On 4 December a phone signed in to the host's
account took the host side this way, and both screens waited for the other person.)

**When the room listener goes quiet.** A phone pauses a page in the background (to send the link from another app,
say), and the page can come back with a Firestore connection that looks open but delivers nothing: the host never
sees the guest arrive, or the guest never sees the offer. `useStaleSync` in `LiveRoomPage.tsx` restarts Firestore's
connection (`restartSync`: disable, then enable the network) when the page comes back into view, is restored from the
back-forward cache or goes back online. Until the call connects it also reads the room from the server every 4 seconds
(`fetchRoom`); a read that takes over 6 seconds, or a server copy whose handshake (`handshakeState`) differs from the
page's twice running, restarts the connection, and the server copy is used straight away.

## Trying it

1. Deploy the rules: `npx firebase deploy --only firestore:rules --project practice-lab-dev-9d0aa3`. Without them, starting a lesson fails with a permissions error.
2. `npm run dev`, sign in, open **Live** in the header (or **Start a live lesson** on the Lessons page) and start a lesson.
3. Open the link in a second browser profile signed into another Google account (or on another device). Camera and microphone need `localhost` or HTTPS, so test across devices on the deployed site or through an HTTPS tunnel.

## Not checked by a test

- [ ] A call across two networks
- [ ] The transcript in Chrome and Safari; saving to Lessons with and without an AI key
- [ ] Recording to a folder (Chrome), in the browser on Safari, and recovering after closing the tab mid-recording
- [ ] Anything that depends on the live site's headers (the camera above): the automated test runs without them

## Automated test

`npm run test:e2e:live` (`playwright.live.config.ts`, `tests/live/`) runs a real call between two browser contexts,
signed in as two made-up accounts on the Firebase emulators (Auth and Firestore with the real `firestore.rules`), with
each browser's fake camera and microphone, in Chromium, Firefox and WebKit (Safari's engine): start, join from the link signed out and sign in there, *Connected* on both
sides with the other person's video playing, the shared metronome's clocks lined up, reconnecting after a reload, a host whose Firestore connection went silent while the guest joined (and coming back to the page), and
ending for both. It also checks that a third account is turned away, that the same account in a second browser is asked
before taking over (and can sign out and join as the guest), that moving the lesson on purpose works, and full screen on a computer (Fullscreen API) and on a
390-pixel phone without element full screen (fills the window), with the controls on screen. It needs Java (`brew install openjdk@21`, then put
`/opt/homebrew/opt/openjdk@21/bin` on `PATH`), the three browsers (`npx playwright install chromium firefox webkit`),
and ports 8080, 9099 and 5363 (`E2E_LIVE_PORT`). Three mixed pairs (Chromium→WebKit, WebKit→Firefox,
Firefox→Chromium) check that video and music-mode audio cross between browsers; they run once, under the Chromium
project. `--project chromium` runs one browser only.

The emulators are used only when the build has `VITE_FIREBASE_EMULATORS` *and* the page is on `localhost` or
`127.0.0.1` (`emulatorHost()` in `services/firebase.ts`); the test signs in with `window.__testSignIn(email)`, which
exists only then. Still for a person: a real iPhone or iPad, desktop Safari with a real camera, and calls across two
real networks (which may need the relay).

## Added in the follow-up

- **TURN relay (paid).** Calls try a direct connection first, with STUN only, which costs nothing. If it fails, the room offers the relay: `POST /free/turn` charges $1 of credit and returns a one-hour Cloudflare Realtime TURN credential (at most 4 a day per account; see [credits](credits.md)). The page keeps the credential for that room in the tab and reloads to reconnect through it. `GET /free/turn` only reports the price. It needs the `TURN_KEY_ID` and `TURN_KEY_API_TOKEN` secrets and the credit ledger; without them the room suggests trying another network.
- **Signal cleanup.** The host deletes candidates from earlier connections when it offers a new one, and all of them when the lesson ends.
- **Shared metronome.** A data channel beside the call lines up the two clocks (NTP-style pings, best half of the samples) and agrees a start time in the host's clock; each side plays its own click at the same moment. Both people hear the beat together, though each still hears the other's playing late by the network delay.

## Holistic pass (7 December 2026)

What changed after reading the source of Jitsi (lib-jitsi-meet), Galène, MiroTalk, SonoBus and Jamulus, and auditing ours.

**Reliability**
- **ICE restart instead of a dead call** (as Galène and Jitsi do). When the connection drops for 4 s, or fails, the host
  sends a fresh offer (`createOffer({ iceRestart: true })`) on the same connection. It uses the same key, so the
  Firestore rules are unchanged. The guest answers any new offer for its key. The tracks keep playing, and nobody
  reloads. After 4 tries the call says it failed.
- **Leaving says goodbye.** **Leave**, closing the tab or reloading sends `{t:"bye"}` on the data channel. The other side shows
  "*Name* left. The call comes back when they return." and goes back to waiting. Before, it showed "Couldn't connect"
  after about 30 s and offered the paid relay. A connection that drops after it had connected now says "Lost the
  connection" rather than blaming a network that blocks direct calls.
- **Unplugged devices.** A headset or camera that is unplugged ends its track; the call opens the default device and
  swaps it in (`replaceTrack`, no renegotiation), and goes back to the chosen microphone when it returns.
- Fixed: turning music mode on or off while toggling mute could lose the switch (the effect was cancelled midway).

**Audio first when things are tight** (`useCall.ts`)
- The video sender is capped at 1.5 Mbps with low priority. Audio stays at 256 kbps with high priority.
- When the browser reports that the network or CPU is limiting the video (`qualityLimitationReason`), or the loss
  of the audio you send goes above 5 %, for 6 s, the video is sent at half size, then quarter size (`scaleResolutionDownBy`). It goes back
  up after 30 s of calm. The page says "Your video is being sent smaller for now, so the sound stays clear."
- Track hints: `contentHint` is `music` on the microphone in music mode, so Chrome and Safari skip speech tuning.
  On the camera it is `motion` by default and `detail` in **Show detail** mode or while sharing the screen. Sharp
  modes also set `degradationPreference: maintain-resolution`, as Galène's "blackboard mode" and Jitsi's screen share do.
- The Opus SDP also asks for `maxplaybackrate=48000`.

**Several things at once** (call + transcript + recording + metronome)
- **One AudioContext** (`live/mic-and-camera/audio.ts`) instead of three. The metronome, the recording mix and the level meter
  share it. Each context runs its own audio thread.
- **The room page re-renders less.** Stats only update state when a number changes, and are skipped while the tab is
  hidden. The transcript text is memoized. The status line, video stage and transcript are `memo` components, so the
  speech recognizer's interim results (several a second) no longer re-render the video.
- **The transcript scrolls its own box**, and only while you're reading the end. Before, `scrollIntoView` could scroll
  the whole page on every interim word.
- **Recording draws only new frames.** `requestVideoFrameCallback` marks when either video has a new frame. Hidden tabs
  and browsers without it always redraw. A 2D canvas without alpha, and a frame clock in a Worker, keep the pace in a
  background tab, where page timers are slowed to about once a second.
- **The metronome runs on the audio clock.** The start is turned into an audio-clock time once, and every beat is
  counted from there, so clicks don't jitter when the main thread is busy. Clicks play early by the output latency
  (`baseLatency + outputLatency`; Bluetooth adds 150 ms or more), so both people hear the beat at the agreed moment.
  The scheduling window widens in a hidden tab. Clicks not yet heard are taken back on a stop or a tempo change, and
  the clicks line up again after the sound was interrupted (a phone call, a sleeping laptop).

**Experience**
- **Microphone, camera and sound** settings under the call:
  - Microphone and camera pickers, remembered on this device. An audio interface often isn't the default.
  - **Their volume**, to balance the other person against your own instrument.
  - **Show detail**.
- **Share screen** (sheet music, a score, a DAW) in place of the camera, and back. The shared screen isn't mirrored in
  your self-view. Needs a camera track to replace (computers only; iOS has no screen capture).
- **Level meter** along your picture: proof the other side can hear you, and a guide to setting an interface's gain.
  It turns red when clipping. It updates the DOM directly, not React state.
- **Connection quality** in the status line: *Good*, *Fair: some glitches* or *Poor: expect gaps*. It's based on audio
  loss, concealed (made-up) audio and round trip, with Jitsi's thresholds. It also shows the incoming video size and
  frame rate, and "relayed" when either end uses TURN. The route is read from the transport's selected pair.
- **Shared metronome:**
  - Changing the tempo while it runs lands on the next beat, for both people.
  - A beat light, timed by CSS.
  - A click volume control.
  - The click is in the recording.
- **The screen stays on** during the call (Wake Lock).
- **M** mutes and unmutes, **V** turns the camera off and on.
- The invite link button says **Copied**, and on phones offers the share sheet.
- Camera and microphone errors say what to do: blocked, not found, or busy in another app (a DAW, Zoom).

**Tests:** `call-stats.test.ts`, more metronome and `tuneOpus` cases, and four new live e2e tests: leaving and
rejoining, the ICE restart path (a simulated failure; the host sends new ICE credentials and the guest answers on the
same connection), devices with the mute key and a tempo change, and recording in the browser. Not tested by automation:
a real network drop, a real unplugged device, screen share (it needs a person to pick a screen), and Safari/iOS
playing early by `outputLatency`.

**Left for later:**
- Turning video off automatically on very poor networks.
- Compositing the recording in a worker (`MediaStreamTrackProcessor`, Chromium only).

## Follow-on (7 December 2026)

- **Pre-call check** (`PreCallCheck.tsx`). The first time a page opens an open lesson, it shows:
  - your picture and a level meter;
  - the microphone and camera pickers (the same saved choice the call uses);
  - music mode;
  - **Play a test sound**: in music mode it should be heard in the headphones, not the room;
  - whether the other person has already joined.

  The page claims its side of the room only on **Join the lesson**, so the other person isn't called while
  you're still checking. The preview stops its tracks before the call opens them, because some interfaces allow
  only one user. A reload, **Rejoin** or **Use it here instead** skips the check, since this tab's session id is
  already in `sessionStorage`. A new device taking the lesson over sees it.
- **"You're muted"** (`MicLevel.tsx`). The level meter listens to a clone of the microphone track, which stays
  enabled. Muting only silences the track the call sends, so the meter still hears you. Sound above about
  -20 dBFS for 0.4 s while muted shows "You're muted" with an **Unmute** button ("(M)" only on the lesson's page with a mouse) over the call. It goes away
  4 s after the sound stops, or on unmute. While muted, the meter shows no level.
- **Smoother sound.** This is a checkbox under *Microphone, camera and sound*, off by default and remembered on
  this device. It sets `jitterBufferTarget` to 200 ms on both receivers, so the other person's audio and video are
  held back together. Browsers already choose the smallest buffer that copes, so this setting can only add delay;
  "lower delay" is already the default. It's shown where `RTCRtpReceiver` has `jitterBufferTarget` (Chrome, Edge,
  Firefox; not Safari). When more than 2 % of their audio is being made up, a tip under the header points to the
  setting.
- **Tests:** every live e2e test now passes through the check (`joinCall`, `startLesson`). Three new tests cover:
  - the check: the level, the devices, nobody called until you join, and a reload skipping it;
  - the muted hint, fed a steady tone;
  - smoother sound: the receivers' targets, remembered across a reload.

## The call follows you around the site (7 December 2026)

Bryan asked for this: with a lesson going, open another page (a tool, your Lessons, the calendar) and the call keeps
running in a small window you can move around.

- **How.** The lesson's page no longer owns the call. `RoomSlot` hands it to the live dock (`app/frame/live-dock.tsx`),
  which the app renders once, outside `<Routes>`. On the lesson's page the call draws itself into the page through
  a portal, as before. Anywhere else, `FloatingCall` shows it as a small window. The peer connection, data
  channel, transcript, recording, shared click and wake lock carry on as they were: nothing is torn down on
  navigation. The dock imports no live-lesson code; the room's chunk passes in how to draw it, so the first visit
  to the site loads nothing extra.
- **When it floats.** Only a lesson that has started (connected, or waiting for the other person) or is recording.
  Leaving during the sound check, the "already open elsewhere" question or a broken link closes it, camera and all,
  as before. If the call ends while you're away (you leave, the host ends it, or it moves to another device), the
  window says so, with **Open the lesson** (to save the transcript with AI) and **Close**.
- **The window.** It shows the other person, with their sound, and your picture with the level meter and the
  "you're muted" hint. Below that are **Mute**, **Camera**, **Back to lesson** and **End** (host, which asks first)
  or **Leave** (guest). It also shows a running shared click, with **Stop**, and who is recording. Drag it by its
  bar, or focus the bar and use the arrow keys (Shift for bigger steps). It stays on screen when the window
  resizes, and double-clicking the bar goes back to the lesson. The fold button hides the picture but keeps the
  `<video>` element, so their sound keeps playing. Where it sits and whether it's folded are remembered
  (`practice-lab:live-window`). It opens above the phone tab bar.
- **Changed on purpose.** The M and V keys work only on the lesson's page, so they don't fire while you type on
  another page. Full screen ends when you leave the page. The app's "newer version, reload on the next page
  change" (`ReloadOnNavigate`) waits while a lesson is in progress, because the reload would hang up. Signing out
  ends the lesson. Opening a different lesson's page ends the one before, since only one call at a time is
  supported. If the lesson crashes, it closes instead of taking down the app (`DockBoundary`), and its page offers **Open it again**. Without
  `LiveDockProvider` (a page rendered alone in a test), the room behaves as before.
- **Tests** (`tests/live/live-lesson.spec.ts`):
  - the call goes to another page and back on the same peer connection;
  - mute from the window, and M doing nothing there;
  - drag, kept on screen, and remembered on the next page;
  - folding keeps the sound playing;
  - **Back to lesson** returns still muted;
  - the guest leaves from the window and the host is told;
  - leaving during the sound check leaves no window.
- **Not checked:** a real phone (dragging with a finger is wired through pointer events and `touch-action: none`)
  and Safari's autoplay when the video element moves between the page and the window. If Safari blocks it, the
  existing "Click to hear" button appears.

## Known gaps

- **Latency is a browser call's.** Talking and playing in turns works well, and the shared metronome gives both a common pulse; tight ensemble playing still won't line up.
- **One-to-one only.** Group lessons need a media server (SFU) such as Cloudflare Realtime SFU.
- **The transcript is speech-only and not perfect.** Recognition also picks up some sung or played sounds, which AI cleanup mostly drops. Firefox has no built-in recognizer. Chrome sends the audio to Google's speech service.
- **Deleting after 30 days** needs the Firestore time-to-live policy in [human tasks](../../human-tasks.md) (A6); until it is
  set, old rooms and transcripts stay stored.
- **Share screen needs a camera.** The screen takes the camera's place, so without one the button is off.
- **Their volume** isn't shown on iPhone and iPad, where only the side buttons set it.
