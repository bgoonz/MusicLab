# Live lessons (prototype)

A one-to-one video lesson inside Practice Lab, on the `feature/live-lessons` branch. Sign-up and billing are out of scope: anyone signed in can start a lesson, and anyone signed in with its link can join.

## What it does

- **Video call with music-quality sound.** Peer to peer over WebRTC, so audio and video go straight between the two browsers and there's no media server to pay for. **Music mode** (on by default) turns off the browser's echo cancellation, noise suppression and automatic gain, and asks for stereo Opus at 256 kbps instead of the usual ~32 kbps for speech. Both people need headphones in music mode. The status line shows round-trip time, jitter buffer, audio bitrate and whether the route is direct.
- **Live transcript.** Each person's browser transcribes their own microphone with the built-in speech recognizer (Chrome, Edge, Safari), so every phrase is already labelled with who said it. Phrases are stored in Firestore and appear on both screens. Copy it, or download it as `.txt` or as captions (`.vtt`).
- **Transcript into Lessons, automatically.** When the lesson ends, the transcript is saved as a lesson. It's cleaned up with AI into notes and a practice plan when an OpenRouter key or free assists are available, and saved as is otherwise (it can be cleaned up from the lesson page later). **Edit first** opens it in *Add a lesson* instead. The transcript uses the same `Speaker: text` format as pasted transcripts, so anything that reads a lesson transcript (lesson cleanup, the planner via lessons) works with it.
- **Recording.** Records both people into one 1280×720 video (the other person large, you in the corner) with both microphones mixed in stereo. A new piece is saved every 4 seconds while recording, so a crash or closed tab loses at most a few seconds.
  - **Record to a folder** (Chrome and Edge on a computer): you pick a folder, and a subfolder for the lesson receives `part-00000.webm`, `part-00001.webm`, …. When recording stops, the parts are joined into one video and removed. If the browser closes first, the parts stay on disk; they're consecutive pieces of one stream, so joining them in order (for example `cat part-*.webm > lesson.webm`) gives the whole video.
  - **Record in the browser** (everywhere else, including phones): pieces go into IndexedDB and download as one file when you stop. An unfinished recording can be downloaded from the room page later.
  - The other person sees a "… is recording this lesson" banner. Recording laws differ by place, and some require everyone's consent.

- **Anyone can run a lesson.** Any signed-in account can start one (and is its host in the code) or join one from a link. Teacher and student are equals: either can start, either can pay for the relay, and only one of them needs to. Keep it that way when plans arrive ([monetization plan](../plans/competition-and-monetization.md)).

- **Full screen.** **Full screen** under the video shows the call (video, your picture and the call's controls:
  mute, camera, music mode, transcript, full screen, leave or end, and the shared metronome) on the whole screen.
  **Exit full screen** at the top left or Esc leaves it, and so does the lesson ending. The button announces its
  state (`aria-pressed`). Computers and iPad use the browser's Fullscreen API (with the webkit prefix). iPhone Safari
  can only make a single video full screen, in its own player, which would hide the controls, your picture and the
  recording notice, so there the call fills the window with CSS instead (the address bar may stay). The other
  person's recording notice is shown in full screen too. `live/useFullScreen.ts`.

## Where things live

| Path | What |
|---|---|
| `apps/web/src/live/LivePage.tsx` | `/live`: start a lesson, join from a link, past lessons; the sign-in gate |
| `apps/web/src/live/LiveRoomPage.tsx` | `/live/:roomId`: the call, transcript, saving, recording |
| `apps/web/src/live/useCall.ts` | Camera and mic, music mode, the peer connection, stats |
| `apps/web/src/live/useTranscriber.ts` | Browser speech recognition, restarted when the browser ends a session |
| `apps/web/src/live/useRecorder.ts` | Compositing, mixing, `MediaRecorder`, writing pieces |
| `apps/web/src/services/live.ts` | Firestore rooms, signaling, transcript; transcript formatting; Opus SDP tuning |
| `apps/web/src/services/recordings.ts` | Recordings kept in IndexedDB |
| `firestore.rules` | `liveLessons/{roomId}` and its `signals` and `transcript` subcollections |
| `firebase.json` | Hosting rewrites for `/live` and `/live/**` |

### Connecting and reconnecting

Each open page writes a random session id for its side of the room. A connection is identified by `hostSession:guestSession`. The host offers whenever a guest session is present, and the guest answers the offer made for its own session. Reloading either page, or **Use it here instead** from another tab, writes a new session id, and the other side reconnects on its own.

**The same account on two devices.** Opening the link signed in to the host's own account makes that page the host,
not the guest. So when a page opens a room and its account's side is already held by another page (another device,
or another tab: each tab remembers its own last session id in `sessionStorage`, so a reload doesn't count), it asks
first: **Sign out to join as someone else**, or **Use this device instead**. The host's waiting line names the account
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

## Not checked yet

This was written in a workspace without the project's dependencies installed, so it hasn't been type-checked, built or run. The pure functions in `services/live.ts` were tested separately (`services/live.test.ts`: 6 passing). Before merging:

- [ ] `npm run typecheck`, `npm test`, `npm run build`
- [ ] Call between two accounts on one machine, then across two networks
- [ ] Reload each side mid-call; open the room in a second tab
- [ ] Transcript in Chrome and Safari; save to Lessons with and without an AI key
- [ ] Record to a folder (Chrome), record in the browser (Safari), stop, and recover after closing the tab mid-recording
- [x] Add Playwright coverage for `/live` (see **Automated test** below)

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

## Known gaps

- **Latency is a browser call's.** Talking and playing in turns works well, and the shared metronome gives both a common pulse; tight ensemble playing still won't line up.
- **One-to-one only.** Group lessons need a media server (SFU) such as Cloudflare Realtime SFU.
- **The transcript is speech-only and not perfect.** Recognition also picks up some sung or played sounds, which AI cleanup mostly drops. Firefox has no built-in recognizer. Chrome sends the audio to Google's speech service.
- **Recording in a background tab.** Browsers slow timers in hidden tabs, so the video frame rate can drop while the tab isn't visible (audio is unaffected).
- **Housekeeping.** Old `signals` documents aren't deleted, and rooms stay listed forever.
