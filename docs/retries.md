# Retries: every service we call, and what happens when it fails

Bryan, 29 December 2026: every call that may fail gets a retry that makes sense for it, through one shared piece.

**The rules**

- One shared retry: [`packages/protocol/src/retry.ts`](../packages/protocol/src/retry.ts). `apiFetch(policy, url, …)` sends a
  request; `withRetry(policy, attempt, …)` is for anything else. `scripts/one-retry.test.ts` fails on a `fetch` outside it.
- Never repeated by itself: anything that could charge, spend, send or publish twice, unless the service knows a repeat by
  the id sent with it. The person presses again instead.
- Tried again: no answer, a timeout, 408, 429 and the server's own failures (5xx but 501). Any other 4xx is an answer.
- A service's `Retry-After` is honoured up to 30 seconds; a longer one ends the trying.
- It stops when the person leaves or cancels (the `signal`), and at once when the device is offline, except for saving.
- One layer only. Where a library or a loop already asks again, the call inside it is `never`.
- When the tries run out on something a person waits for, one small notice floats at the bottom of the screen with the reason and
  **Try again**: `<RetryNotice>` (`apps/web/src/app/interaction/undo-and-retry/RetryNotice.tsx`). Nothing on the page moves. One press does it, and a read is also
  tried again when the connection returns. Several failures at once share one notice. Closed, it stays as a line in its place.
- It isn't used where it wouldn't help: quiet retries show nothing, a whole page that didn't load says so itself, and a failed Save
  or Send says why beside the button that was pressed, which is still there to press.

## The policies

| Policy | Tries again after | No new try after | For |
|---|---|---|---|
| `never` | – | – | It could happen twice, or something above it already asks again |
| `quiet` | 2 s | 10 s | Nobody is waiting, and a failure shows nothing |
| `once` | 0.5 s | 6 s | Another way, or the person's own press, comes next |
| `read` | 0.4 s, 1.2 s | 8 s | Reading something a person waits for |
| `keyed` | 0.75 s | 16 s | A change the service recognises when sent again |
| `model` | 1.5 s, 4 s | – | An AI model that is busy; the person sees "trying again…" |
| `save` | 1 s, 3 s | – | Keeping or deleting a person's own work |
| `order` | 2, 4, 8, 16 s | 60 s | An order just paid for, while Stripe's message is on its way |
| `busy`, `busySave` | 0.25, 0.5, 1 s (and 2 s) | – | A tool that asked the app too often in one second |

"No new try after" is counted from the first try, so a failure that was already slow isn't made twice as slow. Most waits vary a little
at random (not `save`, `order` and `busy`), so many devices don't all ask again at the same moment.

## AI models (OpenRouter)

| Call | Policy | Why |
|---|---|---|
| Building or changing a tool | `model`, then once on the backup model after 8 s | As before. The Worker's cost limit counts every try |
| Page help, planner, lesson notes, admin chat | `model`, only when refused before it began | Being refused is free. A call that broke off may have been billed, so the person decides |
| Publish check | `once`, only when refused before it began | Publishing waits for it with no way to cancel, and goes on "unchecked" without it |
| Picking the model, the build brief | `never` | They fall back at once |
| Drawing a tool's picture | `never` | May have been billed; the card keeps its category's drawing |
| Model list, checking a person's own key, credit left | `read`, `read`, `once` | Free reads |

## The Worker's other services

| Call | Policy | Why |
|---|---|---|
| Stripe: start a checkout | `keyed` | New: each press sends its own idempotency key, so a repeat gets the same checkout page. Nothing is charged before the person pays there |
| Stripe: refund | `keyed` | As before: same key, one refund. Still unsure after two tries: a person checks |
| Stripe: read a payment | `once` | Fits with the refund inside the payment's 60-second lock |
| Stripe's messages to us | – | Stripe sends them again itself |
| Welcome email (Resend) | `keyed` | Its key makes a repeat the same email |
| Admin alert and report emails | `never` | No key: a repeat is a second email |
| Feedback as a GitHub issue | `never` | A repeat is a second issue |
| Lesson relay (Cloudflare TURN) | `once` | The hour is paid for once, whichever try answers |
| Firestore: lesson room, community picture | `once` | Reads |
| Firestore: hidden templates | `never` | 2 seconds in all; the last copy stands in |
| IndexNow and the sitemap | `once` | The same list twice changes nothing |
| Google Drive: swap the one-time code for a key | `never` | The code works once; the person presses Connect again |
| Google Drive: a one-hour token, which account it is, cancelling a key | `once` | A repeat changes nothing |
| Dropbox: swap the one-time code for a key | `never` | The code works once; the person presses Connect again |
| Dropbox: a four-hour token, cancelling a key | `once` | A repeat changes nothing |
| Firebase's public keys, D1 | – | Their own libraries look after it |

## Song separation and notes (Modal)

| Call | Policy | Why |
|---|---|---|
| Ticket for a song | `never` | Each takes one of the day's songs |
| Sending the song | `never` | See below |
| Asking whether the notes are ready | its own loop, every 2 to 4 s for 8 minutes | The loop is the retry |
| Fetching notes again whose answer was lost | the same loop, 3 to 10 s apart; at most 5 asks the Worker answers with `app_check` | A pass from `/free/notes/again` counts as no new song |
| Songs left today | `read` | Changes nothing |
| The service's report to the Worker | twice, in the service's own Python | A repeat is recognised by the ticket. Unchanged |

**"Separating took too long" (29 December: 136 s, no GPU free; worked in 58 s a few minutes later).** No automatic retry: it would
send up to 60 MB again, hold a second GPU job and add two more minutes to a wait that a few minutes' pause fixes. Instead the app
now says that the service is busy, that this try didn't use one of today's songs, and to try again in a few minutes; the
notice and the button say **Try again**. In Song Studio the tool itself shows the words, with its own button.

## The website and the phone apps

| Call | Policy | What the person sees when it still fails |
|---|---|---|
| Any read from the Worker (`workerFetch` without a body) | `read` | The notice, with why; optional parts stay away |
| Any change through the Worker (with a body) | `never` | The reason; they press again |
| – practice codes: start, finish, check | `read` | No code. The Worker only signs, and keeps nothing |
| – buying a relay hour | `once` with its request id | "You weren't charged", and the button. The id makes a repeat the same hour |
| – asking for the welcome email | `quiet` | Nothing. The Worker sends one at most |
| Free builds left, the free offer | `read` | Why it couldn't be read; asked again when the connection returns |
| A build, lesson, plan or help stream | `never` | "Reconnecting…": the run goes on and its result is fetched by its id (`run-recovery.ts`) |
| Stopping a run | `quiet` | Nothing |
| Checkout, refund, rewards, admin changes | `never` | The reason; they press again |
| The order after paying | `order` | Nothing; looked up again on a later visit |
| Contact form (Formspree), feedback | `never` | The reason; the message stays in the box |
| Saving a finished build | `save` | It is kept on the device, with Save again |
| Deleting an account, each step (its refund too: the Worker only refunds what is still unused) | `save` | What is left, and that deleting again finishes it |
| Sign-in token, App Check token | `once` | The reason from the request that needed it |
| Signing in on the website from the app | `once` | The website opens signed out |
| Community cards and drawings (Firestore over HTTP) | `once` | Falls back to the Firestore library, then Try again |
| Banners, flags, hidden templates, signed out (Firestore over HTTP) | `quiet` | Nothing; read again every 5 minutes and on coming back |
| Visit counters, signed out (Firestore over HTTP) | `never` | Nothing. A repeat would count twice. One made offline is lost; signed in, the database client can still send it later |
| My files in Google Drive or Dropbox | `never` | The sync asks again itself in its next round, 30 seconds later at first |
| Everything else in Firestore; signing in | – | Firebase tries again itself. Then Try again |
| Export player, score library, sound samples | `read` | The reason; the next press asks again |
| New version, phone app version | `never` | Nothing; checked again within minutes |
| Whether the site answers again, for a page that couldn't load offline | `never` | It still says it needs a connection; asked again 2 seconds later |
| Admin health checks | `never` | "Not responding": they show how things are right now |
| Analytics | – | Nothing, ever |
| Whether this device's clock is wrong, after a refused post or profile (`public-write.ts`) | `once` | Without an answer the refusal is worded without the clock |

## Tools (the sandbox and `lab`)

| Call | Policy | What happens when it still fails |
|---|---|---|
| Sounds, grooves, phrases, comping | `once` | A synthesised sound plays, and the tool says so once |
| Score library | `once` | The list is empty; asked again next time |
| `lab.memory`, `<lab-sheet>` MIDI, looper requests | `busy` | The tool gets the error |
| `lab.save` | `busySave` | Said once. Newer data always replaces older |

Not covered on purpose, because they aren't calls to a service: calls reconnecting (`live/call/useCall.ts`), speech recognition, the looper's
microphone, page code after a deploy (`chunk-recovery.ts`), and the development-only servers.

## Adding a call

Use `workerFetch` for our Worker, `apiFetch` for anything else, and `useLoad` with `<LoadFailed>` or `<RetryNotice>` for a page's read. Choose the policy with one
question: **what if it happens twice?** Nothing: `read` or `once`. Something, and the service takes a key: `keyed`. Otherwise `never`. Add its
row here.
