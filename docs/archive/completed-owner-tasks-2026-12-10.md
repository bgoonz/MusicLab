# Completed owner tasks through 10 December 2026

These entries preserve the setup instructions and decisions attached to completed checklist items. For remaining checks and new decisions use [Bryan’s active list](../human-tasks.md).

## A1. Admin alert delivery enabled

- [x] **A1. Turn on the alert email** (done 9 December: Email Routing on, address verified, ALERT_TO and ALERT_FROM set, Worker `05cd0619` has the binding).
  - Steps:
    1. Cloudflare › practicelabmusic.com › Email › Email Routing: enable it.
    2. Add your address and click the link in Cloudflare's verification email.
    3. Run `wrangler secret put ALERT_TO` and `ALERT_FROM`.
    4. Tell a session. It adds the `[[send_email]]` binding and redeploys the Worker.
  - Why: until then, refund requests, card disputes, low OpenRouter credit and key-expiry warnings reach no one. The check only writes to the logs.
  - Source: [admin-alerts.md](../features/operations/admin-alerts.md).

## A8. OpenRouter balance reporting configured

- [x] **A8. `OPENROUTER_MANAGEMENT_KEY`** (done 9 December 2026: Bryan set the secret) (~10 min): create a management key at openrouter.ai → Settings → Management keys, then in your own terminal run `cd apps/worker && npx wrangler secret put OPENROUTER_MANAGEMENT_KEY` (it isn't set today).
  - Why: without it the Worker can't see the shared account balance, only the paid key's own limit. On 8 December the account fell to $2.82 and paid requests failed instead of pausing. Until it's set, admin Home and the daily alert warn "account balance not visible".
  - Sources: [credits.md](../features/app/credits.md#money-limit-or-moderation-refusal-8-december-2026), [admin-panel.md](../proposals/operations/admin-panel.md), [bug-hunt](../plans/code/bug-hunt-2026-12-06.md).

## A15. December worktree cleanup completed

- [x] **A15. Approve worktree and branch housekeeping** (done 9 December: the 10 worktrees removed, their branches kept; backup in `~/Documents/Music-Tool-backups/worktrees-2026-12-09`) (~2 min). These worktrees hold only work that is merged into `main` and live, and no open chat uses them (checked 9 December ~21:00): `ai-auto-model-progress-a899f9`, `app-review-ugc`, `e2e-three`, `fretboard-two-octaves`, `music-gen-34b074`, `paid-hold`, `randomizer-musical`, `template-competitors`, `tool-memory`, `tools-page-polish`. Say "OK to clean up" and a session removes them with their branches.
  - A session backs them up to a bundle first, as on 6 and 7 December.

## A16. Welcome email delivery verified

- [x] **A16. Turn on the welcome email** (~20 min, free). Done 9 December: Resend set up, domain verified, both secrets on the Worker, and Bryan's test sign-up got the email.
  - Steps (details in [welcome-email.md](../features/app/welcome-email.md#bryans-setup-once-20-minutes)):
    1. Make a free Resend account (resend.com). Don't add a card: the free plan stops at 100 a day instead of charging.
    2. Resend › Domains › add `practicelabmusic.com`, and add the DNS records it shows in Cloudflare DNS (or use its Cloudflare auto-configure). Wait for **Verified**.
    3. Resend › API Keys › create one with **Sending access** for that domain.
    4. In your own terminal: `cd apps/worker && npx wrangler secret put RESEND_API_KEY`, then `npx wrangler secret put WELCOME_REPLY_TO` (the address replies should go to).
    5. Sign up with a test Google account and check the email arrives; Admin › Home › Welcome email counts it.
  - Why: new accounts get a short welcome with the Library, Templates, Community and their 2 free AI builds.

## A17. Apple provider key entered in Firebase

- [x] **A17. Register the Sign in with Apple key** (done 9 December: Bryan entered it in Firebase). Apple sign-in in the iPhone app already works without it (Bryan tested it, 9 December). The key is what lets Practice Lab cancel someone's Apple sign-in when they delete their account (App Review 5.1.1); without it that step quietly fails. Needed before App Store submission, and for Apple sign-in on the website later.
  1. On developer.apple.com › Keys, the form is already filled in ("Practice Lab Sign in with Apple", primary App ID `com.practicelabmusic.app`): click **Continue**, **Register**, then **Download**. The `.p8` file downloads only once, so keep an offline copy.
  2. Firebase console › Authentication › Sign-in method › Apple › OAuth code flow configuration: enter team ID `9DN5X6UGGU`, the **Key ID** and the `.p8` contents, then **Save**.
  - Details: [capacitor-app.md](../plans/phone-apps/capacitor-app.md#sign-in-with-apple-required-and-on-the-website-too).

## A18. Google consent branding published

- [x] **A18. Name the app on Google's sign-in page** (done 9 December: "Practice Lab" and the metronome logo, verified and published) (~5 min, free). Google's sign-in screen in the app says "to continue to project-138237056136" because the OAuth consent screen has no app name. Google Cloud console (project practice-lab-dev-9d0aa3, your second Google account) › APIs & Services › OAuth consent screen › Branding: set the app name to **Practice Lab** (and optionally the logo and practicelabmusic.com links), then Save. Or tell the mobile app session it may do it.

## A20. App Store copy, display name and live-lesson scope decided

- [x] **A20. Three App Store choices** (~10 min, free; details in `docs/plans/app-store-listing.md#before-submitting-whats-left`, on branch `claude/app-store-prep` until it's merged). (1) Approve or change the draft listing text and the Terms/Privacy draft (`docs/history/plans/app-store-legal-draft.md`). (2) The name under the app's icon: "Practice Lab Music" is too long there; keep it, or use "Practice Lab" under the icon and "Practice Lab Music" in the store. (3) Live lessons in the store build: keep them under Beta features (the age rating then counts video chat) or leave them out. (4) ~~Age labels for Community tools (App Review 4.7.5)~~ **decided 9 December: option A** (`docs/plans/app-store-age-labels.md`), built on branch `claude/age-labels`. **Decided 10 December:** listing text as drafted; "Practice Lab" under the icon, "Practice Lab Music" in the store; Live lessons left out of the apps (all in code and the listing doc); Terms/Privacy draft approved and published in `messages.ts` 10 December ("Yes, publish it"); goes live with the next app deploy.

## A21. Welcome email sender registered for Apple relay

- [x] **A21. Let Apple's hidden-email addresses get the welcome email** (done 9 December: domain and welcome@ registered, both pass SPF) (~10 min, free). People who choose "Hide My Email" in Sign in with Apple get a relay address; Apple only forwards mail from domains registered with it. developer.apple.com › Certificates, Identifiers & Profiles › Services › Sign in with Apple for Email Communication › add practicelabmusic.com and the address the welcome email is sent from (Resend), then follow Apple's SPF/DKIM check. Without it, only that welcome email bounces.

## A22. Universal links configured

- [x] **A22. Turn on universal links in the iPhone app** (done 10 December by a session at Bryan's request: `applinks:practicelabmusic.com` in `App.entitlements`; a device build with `-allowProvisioningUpdates` turned the capability on for the App ID, and the new profile allows it; Apple's CDN serves the file) (~5 min, free; after branch `claude/app-review-ugc` is deployed, so the website serves the file first). Xcode › open `apps/mobile/ios/App/App.xcworkspace` › target App › Signing & Capabilities › **+ Capability** › Associated Domains › add `applinks:practicelabmusic.com`. Xcode then turns the capability on for the App ID on developer.apple.com, which is why a session didn't do it. After that, a link to a Community tool or template opens in the app. Check: https://practicelabmusic.com/.well-known/apple-app-site-association shows the app's ID (it showed Firebase's empty file until `appAssociation: "NONE"` went into `firebase.json`, 10 December).

## E17. Daily cap on uncharged paid runs chosen

- [x] **E17. Cancelled paid builds** (decided 9 December: (b), a daily limit, 3 uncharged cancelled or failed paid builds per account; **built 10 December** on `claude/e17-cancelled-build-cap-980dc2`, goes live with the next Worker and app deploy) (security audit, 9 December). Cancelling or dropping a paid build charges
  the user nothing, but the paid OpenRouter key has paid for the tokens used. Someone can repeat that to spend the
  key. Pick one:
  - (a) charge what a cancelled run cost, capped at the hold, and say so on the cancel button;
  - (b, suggested) allow a few uncharged failed or cancelled paid runs per account a day, then refuse until
    tomorrow. Normal use doesn't change.
  - Source: [audit finding 2](../security/audit-2026-12-09.md#2-medium-fixed-a-cancelled-paid-build-is-free-for-the-user-not-for-us).

## E19. Paid prompt pilot completed

- [x] **E19. Token-spend pilot: ran 10 December** with Bryan's OK ("$15 cap, lighter models"): Sonnet 5.5 and Haiku 5.5 at medium effort, full prompt vs `curated-v1`, 12 fixtures each, on a separate OpenRouter key with a $15 total limit. **Spent $8.22** (OpenRouter's count; $8.30 by reported call costs) of $15. All 48 tools built; the smaller prompt cost about half on both models. Results and blind rating: Admin → System → Prompt comparison ([proposal](plans/ai-builds/reduce-ai-token-spend.md#pilot-results-10-december)). Bryan rated all 24 pairs blind: smaller prompt better in 5, full in 6, the same in 13 (all 10 edits and repairs the same). **Still Bryan's:** which tools, if any, to publish (Publish… on each tool), and whether to run the next step (a larger comparison or an internal canary). Original ask, kept for reference: **E19. Token-spend pilot** (Investigation 07, 10 December). A smaller builder prompt (13 examples instead of 50, 61% less text) against today's, on 12 synthetic tools, same model. Estimate about $14, proposed hard cap **$40** (the runner stops before passing it), on the **paid** OpenRouter key ($300 total, expires 31 May 2027), never the free one ($15/month). Then about 45 minutes of blind review of 24 tools. Say yes with a cap, and a session runs `npm run bench -- --cap-usd <cap>`.
  - Also decide: may per-build call records (model, tokens, cost; no prompts or code) be stored for hosted builds, and for how long?
  - Source: [pilot plan](plans/ai-builds/reduce-ai-token-spend.md#pilot-results-10-december).
