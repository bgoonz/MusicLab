/**
 * The Worker's fixed settings: names and numbers nobody changes in a hurry. They are here and not in wrangler.toml
 * because Cloudflare allows 64 settings per Worker, secrets included, and refuses the deploy past that (29 December
 * 2026; scripts/release/worker-settings.mjs counts them). Nothing here is secret. A setting of the same name in wrangler.toml,
 * `.dev.vars` or a test wins.
 */
export const FIXED_SETTINGS = {
  // Messages from the feedback form become issues here, labelled "feedback".
  FEEDBACK_REPO: "bgoonz/MusicLab",
  // The Firebase project's number (Project settings > General), for checking App Check tokens. With APP_CHECK
  // off, tokens are not required.
  APP_CHECK_PROJECT_NUMBER: "138237056136",
  // Google's id for My files with Google Drive (files/cloud.ts). It does nothing while CLOUD_SYNC is "".
  GOOGLE_DRIVE_CLIENT_ID:
    "138237056136-mo5pgcoda28sfdjvos29ffhqmbkpnv57.apps.googleusercontent.com",
  // The "App key" of Bryan's Dropbox app, for My files with Dropbox (A35 in docs/human-tasks.md). Not secret; the app
  // secret never goes in a file. It does nothing while CLOUD_SYNC_DROPBOX is "".
  DROPBOX_APP_KEY: "7f1suqe2jvesoub",
  // IndexNow key, public by design: the site serves it at /<key>.txt (apps/web/public). scripts/release/indexnow-changes.mjs
  // reads this line.
  INDEXNOW_KEY: "fa1fd02abd93888cd65b992868737663",

  // With a model for each part (NOTES_PARTS), how many of NOTES_MONTHLY_MAX's and NOTES_DAILY_MAX's songs each song counts as:
  // 12 is 166 a month and 16 a day. From Modal's bills of 31 December 2026 the dearest song (6.5 minutes, every part) is about
  // 10.7 cents, and the guitar's check adds about 0.3, so 166 of them stay under $20 (docs/plans/songs-and-scores/song-studio-transcription.md).
  NOTES_PARTS_COST: "12",
  // The same for a piano playing alone (NOTES_PIANO), which Dettato writes by itself. Twelve recordings,
  // 18 minutes in all, were billed 6.8 cents on 31 December 2026: about 2 cents for 5 minutes, and under 3 for the longest.
  NOTES_PIANO_COST: "3",

  // Held from the free budget while a build runs; the real cost is charged when it ends. A first Opus build
  // measured $0.66 on 2026-11-30, so this holds a little more than that.
  RESERVE_USD: "1",
  ASSIST_RESERVE_USD: "0.05",

  // id:priceCents:creditMicro (credit in millionths of a dollar of model cost). A 40% markup on model cost
  // (decision 11): price = credit x 1.4. Credits never expire. Stripe's fee comes out of the markup (about 9% of a
  // $5 pack, 3% of a $25 one).
  CREDIT_PACKS: "small:500:3571429,medium:1000:7142857,large:2500:17857143",
  PAID_HOLD_USD: "1",
  // A build whose credits run out is finished by our free budget (ai/finish-free.ts). "false": it stops and asks for
  // credits, as before 31 December 2026 (docs/rollback.md#finish-free).
  FINISH_FREE: "true",
  // A paid tool build or fix holds up to this (or the buyer's available credit if less, but at least PAID_HOLD_USD),
  // so an Opus build ($0.60-0.85 a call) has room to retry. Unused hold goes back.
  PAID_BUILD_HOLD_USD: "2",
  // Live-lesson TURN relay: credit per one-hour credential.
  TURN_HOUR_USD: "1",

  // The monthly pool of free builds (docs/plans/ai-and-money/monthly-build-pool.md; POOL_LIVE and POOL_RENEWS_DAY are in
  // wrangler.toml). A little under the $100 of credits, then the brakes: a day's share, builds for one person (an
  // account or a browser) and for one network, a day and a month.
  POOL_CAP_USD: "95",
  POOL_DAILY_USD: "8",
  POOL_PERSON: "2:6",
  POOL_NETWORK: "4:15",
  // Dollars a month for one network, fixes included (Bryan, 31 December). A run starts only while the $2 it sets
  // aside still fits, so about a dozen builds.
  POOL_NETWORK_USD: "10",
  // The most one build can cost, set aside while it runs: a cold Opus build is about $0.65, and a second try fits.
  POOL_RESERVE_USD: "2",
  POOL_MODEL: "anthropic/claude-opus-5.5:medium",

  // While a tool is built, show the person some of what the AI is thinking (docs/plans/ai-and-money/live-thinking.md). "off" stops
  // it everywhere, builds on a person's own key included; anything but "on" is off.
  SHOW_THINKING: "on",

  // Page help, the "?" chat (docs/plans/product/page-help-chat.md): credits only, one fixed model, a hold of 10 credits per
  // question (credits are 140 per dollar of model cost, so $0.0714: at $0.0715 exactly 10 credits fell just short), and short answers. HELP_DAILY_MAX is in
  // wrangler.toml.
  HELP_MODEL: "anthropic/claude-haiku-5.5",
  HELP_EFFORT: "low",
  HELP_HOLD_USD: "0.0714",
  HELP_MAX_TOKENS: "1500",

  // The admin chat (staff only): the models its picker offers, the first being the default. ADMIN_CHAT_MONTHLY_USD
  // is in wrangler.toml.
  ADMIN_CHAT_MODELS:
    "anthropic/claude-sonnet-5.5,anthropic/claude-haiku-5.5,anthropic/claude-opus-5.5,openai/gpt-6.2-sol,google/gemini-4-carbon",
  ADMIN_CHAT_EFFORT: "low",
  ADMIN_CHAT_MAX_TOKENS: "4000",
} as const satisfies Record<string, string>;

/** Everything the Worker is set to: the fixed settings, and over them what its environment says. */
export function withSettings<T extends object>(env: T): T {
  return { ...FIXED_SETTINGS, ...env };
}
