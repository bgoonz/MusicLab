# Hosted builds that outlive their page

**31 December 2026. Built, and on for everyone who is signed in** from the landing that sets the Worker setting `BACKGROUND_BUILDS` to
`"everyone"` ([rollback](../../rollback.md) has what is live). Next: [the try](../../human-tasks.md#a37-try).

A hosted build (free, or paid with credits) now runs to its end when the person closes the page, the tab or the phone's browser
right after pressing Build, and the tool lands in Your tools on whichever device they open next.

## What happened before

Going to another page of the app was fine: the page still waits for the build. Closing it was not:

- The build ran inside the browser's own request. Once the browser goes, Cloudflare gives it
  [up to 30 seconds more](https://developers.cloudflare.com/workers/runtime-apis/context/). Most builds take minutes, so most were stopped.
- Its slot or its hold on credits stayed for up to 15 minutes. `GET /free/run/:id` said it had stopped, at no charge.
- A build that did finish was saved only when the Workshop opened again in the same browser within a day.

## Where the build runs

Compared from Cloudflare's documentation on 31 December, read through a search tool because this machine couldn't open the site itself.
We are on the Workers **free** plan.

|                          | Durable Object (chosen)                                                                                                                                                | Workflows                                                                                                                             | Queues                                                                  |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Longest run              | [15 minutes](https://developers.cloudflare.com/changelog/post/2026-10-01-pending-io-keep-alive/) for each thing it waits on, with nobody connected; ours stop after 12 | No limit on waiting; [10 ms of processor time a step](https://developers.cloudflare.com/workflows/reference/limits/) on the free plan | [15 minutes](https://developers.cloudflare.com/queues/platform/limits/) |
| Progress on an open page | The same stream as today, passed on by the Worker                                                                                                                      | None found in the docs: we would store progress and ask for it                                                                        | None: the same                                                          |
| Cancel                   | Told at once                                                                                                                                                           | Can be ended, from outside                                                                                                            | Only by asking D1                                                       |
| Retries                  | None of its own; the alarm repeats, but it only releases holds                                                                                                         | A failed step is repeated unless told not to: a second AI bill                                                                        | A failed message is repeated unless told not to: the same               |
| A deploy during a build  | Waits [up to the time we set](https://developers.cloudflare.com/durable-objects/deployments/durable-objects-code-updates/) (15 minutes here), as far as it can         | Goes on from its last finished step: the whole AI call again                                                                          | Not found in the docs                                                   |
| Size of a request        | As now (up to 2 MB with pictures)                                                                                                                                      | 1 MB a step                                                                                                                           | 128 KB: pictures would need storing first                               |
| Cost now                 | $0                                                                                                                                                                     | $0                                                                                                                                    | $0                                                                      |

**A Durable Object is also the smallest change:** it runs the very same code, so prices, limits, moderation and the tool checks are in one place.
Workflows or Queues would mean taking the run engine apart and building a second way to show progress.

**Monthly cost: $0.** The [free plan](https://developers.cloudflare.com/durable-objects/platform/pricing/) includes 13,000 GB-seconds and 100,000
requests a day. A 4-minute build uses about 30 GB-seconds, so about 430 builds a day fit. Past that, builds run the old way until midnight UTC; nothing is billed.
On the $5 Workers Paid plan, about 13,000 such builds a month are included.

## How it works

1. The Worker hands the request to a Durable Object named after the account and the run id (`apps/worker/src/ai/build-host.ts`), and passes its stream on to the page.
2. The object says `hosted` first. Only then does the app say "You can close this page".
3. The result goes into `run_results` with how to save it (`keep`: the version's label, whether it waits for Keep or Undo). It waits there until an app says it has it.
4. The next app to open, on any page and any device signed in to the account, saves it and says so (`apps/web/src/workshop/build/collect-builds.ts`).

**Paid for or counted once.** One run id is one Durable Object, and a second request with the same id is refused, during the build and for a day after. Nothing starts a build again.

**A run that dies half-way.** The object looks at itself every 30 seconds by alarm. If it was restarted and the run is no longer in its memory, it releases the slot or
the hold, records the build as interrupted, and the person is told that nothing was charged.

**The monthly pool** ([free builds for anyone](monthly-build-pool.md)) pays for these builds first, as for any other: the choice is made inside the object. If the pool can't finish one, the account's own
rules do, still with nobody watching, and only one of them is paid. A pool build that dies half-way releases nothing: it goes on counting in full, as the pool counts any run that never reported back.
**Only signed-in people's builds are handed over.** A build made without an account runs in its request as before, is never listed for collecting, and the app never says its page may be closed.

**If it can't be handed over** (the day's free use is up), the build runs in the request as before, and the app doesn't say the page may be closed.

## How the tool reaches the person

|                      | Saved by the server when the build ends                                                                 | Kept under the account, saved by the next app to open (chosen) |
| -------------------- | ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Needs                | A service-account key that may write any account's data past the Firestore rules: a new secret to guard | Nothing new                                                    |
| Code                 | A second copy of the version rules (Keep or Undo, one version a tool) in the Worker                     | The app's own                                                  |
| When it is there     | At once                                                                                                 | A moment after Practice Lab opens                              |
| If nobody comes back | Saved all the same                                                                                      | Kept 30 days, then deleted                                     |

The difference shows only while no app is open, when nobody is looking. A new all-powerful secret wasn't worth that.

**Never saved twice.** Every device saves a build as the same version, `run-<run id>`. The Firestore rules let a version be written once, so when two devices save at the same
moment the second is refused and takes the first one's. Once an app has it, the Worker says so (`saved`), so a device that comes later never puts an old build over what was changed since.
No Firestore rule changes.

## What it doesn't do

- **A build on the person's own key** runs in the page, because the key never leaves it. Closing the page stops it. The build bar says so while it runs.
- **Automatic fixes** need the tool to run, so they need a page. A tool collected later that shows an error offers "Fix with AI" as usual.
- **Continue after running short of credits** works on the device the build was started on, which has the request. Other devices say so.
- **A tool built for a lesson's plan item** is saved, but not linked to the item, when it is collected on another page.
- **Closing the page before "You can close this page" shows** (usually the first second or two) can still lose the request.
- **Lesson notes and the planner** still run in their request.

## Tested

- Worker tests on a stand-in for Durable Objects (`build-host.test.ts`): closed early, the same request twice, cancelled after closing, short of credits after closing, dying half-way, a second build while one runs, the setting off; and the same for builds the monthly pool pays for, with the pool failing half-way, and without an account.
- App tests: another device, two devices at once, changed since, deleted meanwhile, failures told once (`collect-builds.test.ts`), and the same version saved by two devices in Firestore (`firestore-tools.test.ts`).
- The whole journey in a browser with a pretend Worker: Build, close, open another page, the tool is there once (`tests/e2e/ai/closed-page-builds.spec.ts`; needs `E2E_FREE_API`, so releases run it with the other hosted tests).
- Once by hand in Cloudflare's own runtime on the cloud machine, with a pretend AI: a 45-second build finished after its browser left; Cancel took effect at once; killed half-way, it released its hold 26 seconds after the restart and didn't call the AI again.
- **Not tested:** the live service. The local runtime doesn't apply the 30-second limit, so only the live try shows that a build of several minutes survives, and what a real deploy does to one.
