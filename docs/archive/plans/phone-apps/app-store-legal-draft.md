# Terms and Privacy changes for the iOS app

**Published 10 December 2026.** Bryan approved this wording ("Yes, publish it", 10 December) and it is now in
`apps/web/src/legal/messages.ts`, with three adjustments for facts that changed after the draft: see
[Adjustments when published](#adjustments-when-published) at the end. The rest of this file is the draft as approved.

Drafted 9 December 2026. **Not legal text yet:** nothing here is in `apps/web/src/legal/messages.ts`. The
orchestrator shows it to Bryan; once he approves, a session copies the approved wording into
`messages.ts`, updates `LEGAL_UPDATED`, and deploys the website **before** the privacy policy URL goes into
App Store Connect. The listing and the App Privacy answers these must match are in
[app-store-listing.md](../../../plans/phone-apps/app-store-listing.md).

Why changes are needed: the policy and terms describe a web app with Google sign-in only. The app adds
**Sign in with Apple**, keeps guest data **inside the app** rather than "in your browser", opens other
sites in an **in-app Safari view** (Capacitor Browser), has **no analytics**, and is distributed through
the **App Store**, whose rules ask for a few lines in the terms.

Each change shows the current sentence, then the proposed one. Wording stays plain, like the rest of the
pages. One set of pages serves both the website and the app.

## Terms of use

### About Practice Lab

- **Now:** "Practice Lab is a web app for music practice. You can build small practice tools (with AI or by
  hand), …"
- **Proposed:** "Practice Lab is a music practice service: a website and an iPhone and iPad app. You can
  build small practice tools (with AI or by hand, on the website), …" (rest unchanged)

### Accounts

- **Now:** "You can use Practice Lab without an account; your data then stays in your browser. Signing in
  with Google saves your data to your account so it follows you across devices. You are responsible for
  keeping your Google account secure. …"
- **Proposed:** "You can use Practice Lab without an account; your data then stays in your browser, or in
  the app on your device. Signing in with Apple or Google saves your data to your account so it follows you
  across devices. You are responsible for keeping your Apple or Google account secure. You can delete your
  account and all its data at any time in Settings, on the website or in the app; tools you published to
  the Community stay up without your name (see The Community)."

### Acceptable use

- "scrape the site or use automated tools …": add "or the app" after "the site". No other change.

### New section: "The iPhone and iPad app" (after "Ending your use")

Apple asks apps with their own terms to include these points (the "minimum terms" of Apple's licensed
application end-user licence agreement). If the listing uses **Apple's standard EULA** instead, this section
is still harmless and makes the app's terms complete.

> If you got Practice Lab from Apple's App Store:
>
> - These terms are between you and us, not Apple. We, not Apple, are responsible for the app and its
>   content.
> - You may use the app on Apple devices you own or control, as Apple's App Store terms allow.
> - Apple has no duty to provide maintenance or support for the app. Contact us through the
>   [feedback form](/feedback).
> - The app is provided as is, as the rest of these terms say. If the app fails to meet a warranty that
>   applies by law, you may tell Apple, and Apple may refund the price you paid for it (the app is free, so
>   there is nothing to refund). Apple has no other warranty obligation for the app.
> - We, not Apple, handle any claims about the app, including product liability, failing to meet legal
>   or regulatory requirements, consumer protection, privacy, and claims that the app infringes someone
>   else's intellectual property.
> - You confirm you are not in a country under a US government embargo or designated as supporting
>   terrorism, and you are not on a US government list of prohibited or restricted parties.
> - Apple and its subsidiaries are third-party beneficiaries of these terms and may enforce them against you.

### Contact

- No change. (The feedback form is reachable in the app from Settings → About.)

## Privacy policy

### What Practice Lab stores

- **Guest bullet, now:** "**Without an account (guest):** tools, lessons, routines, practice sessions,
  calendar, planner chats and settings are stored only in your browser (IndexedDB and local storage). They
  are not sent to us. Clearing your browser's site data deletes them."
- **Proposed:** "**Without an account (guest):** tools, lessons, routines, practice sessions, calendar,
  planner chats and settings are stored only on your device: in your browser on the website (IndexedDB and
  local storage), or inside the app in the app. They are not sent to us. Clearing your browser's site data,
  or deleting the app, deletes them."

- **Account bullet, now:** "**With a Google account:** your data is saved to our cloud database (Google
  Firestore), …"
- **Proposed:** "**With an Apple or Google account:** your data is saved to our cloud database (Google
  Firestore), …" (rest unchanged)

- **Profile bullet, now:** "**Your profile:** Google gives us your name and photo. The app keeps a small
  profile record (…). It doesn't keep a separate copy of your email address; Google Firebase Authentication
  holds the sign-in details it needs."
- **Proposed:** "**Your profile:** when you sign in, Google gives us your name, email address and photo;
  Apple gives us your email address and, the first time only and if you choose to share it, your name. With
  Apple you can hide your email: we then get a private relay address that Apple forwards to you. The app
  keeps a small profile record (your account id, your name and a few timestamps: when you first joined,
  were last active, and last practiced). It doesn't keep a separate copy of your email address; Google
  Firebase Authentication holds the sign-in details it needs."

- **Welcome email bullet, now:** "… we send one welcome email to your Google account's address, …"
- **Proposed:** "… we send one welcome email to the address Apple or Google gave us (an Apple relay address
  if you chose to hide your email), …" (rest unchanged)

- **Google Analytics bullet:** add at the end: "The iPhone and iPad app doesn't use Google Analytics or our
  daily usage counts."

- **New bullet, recordings and the microphone:** "**Microphone and recordings:** tools that listen to you
  (a tuner, tap-along timing, takes) process the sound on your device. Recordings you make are saved only on
  your device. Neither is sent to us." (The policy already says this for recordings under How long we keep
  it; this makes it clear for the app's microphone permission.)

### Who else sees it

- **Google bullet, now:** "**Google:** sign-in, the database, hosting, site analytics, and reCAPTCHA
  (Firebase App Check), …"
- **Proposed:** "**Google:** sign-in with Google, the database, hosting, website analytics, and reCAPTCHA
  (Firebase App Check), …" (rest unchanged)
- **New bullet:** "**Apple:** Sign in with Apple, and App Store distribution of the iPhone and iPad app.
  When you delete your account, we ask Apple to end the app's access to your Apple ID."

### How long we keep it

- After "Deleting your account in Settings deletes your account and everything in it, including your
  ratings and reviews.", add: "If you signed in with Apple, it also ends Practice Lab's access to your Apple
  ID; you can also do that yourself in your Apple ID settings under Sign in with Apple."

### Your choices

- **Local-only use, now:** "you can skip signing in and keep everything on your device."
- No change needed: it is already true in the app.

### Cookies and browser storage → "Cookies and on-device storage"

- **Now:** "The app uses browser storage for your sign-in state, theme, settings and guest data. Google
  Analytics may set cookies to measure site usage. Google sign-in, reCAPTCHA and Stripe Checkout may set
  cookies of their own."
- **Proposed:** "The website uses browser storage for your sign-in state, theme, settings and guest data;
  the app keeps the same things in its own storage on your device, which is deleted when you delete the
  app. On the website, Google Analytics may set cookies to measure site usage, and Google sign-in,
  reCAPTCHA and Stripe Checkout may set cookies of their own. In the app, links to other websites (for
  example YouTube) open in an in-app Safari view. Those sites' own policies and cookies apply there, the
  Safari view keeps its cookies apart from the app, and the app can't see what you do on them."

### Security

- **Now:** "… please use a strong Google account password and keep your browser up to date."
- **Proposed:** "… please keep your Apple or Google account secure and keep your browser or the app up to
  date." Also add after "Tools run in a sandbox that cannot reach your account.": "In the app, tools also
  can't reach the phone's features: only the app itself can ask for the microphone."

### Children

- No change: "Practice Lab isn't aimed at children under 13." This matches the 13+ age rating proposed in
  the listing.

## After approval

Two sentences describe things that only become true with other work: "we ask Apple to end the app's
access" needs Bryan's A17 (the Apple key in Firebase), and "tools can't reach the phone's features" needs
branch `claude/app-store-prep` (MainFrameGuard) in the app build. Publish them once both are in.

1. Copy the approved wording into `apps/web/src/legal/messages.ts` and set `LEGAL_UPDATED`.
2. Check the pages at `/terms` and `/privacy` on the website and in the app (Settings → About links).
3. Deploy the website through the usual rules (rollback row first).
4. Only then put `https://practicelabmusic.com/privacy` in App Store Connect.

## Adjustments when published

Made on 10 December 2026 when copying into `messages.ts`, for facts that changed after the draft:

1. **Cookies and on-device storage:** the draft said links "(for example YouTube) open in an in-app Safari
   view". The apps now open YouTube, TikTok and Instagram links in those apps when installed, otherwise the
   browser (`apps/web/src/native/video-link.ts`); other sites open in an in-app browser view. Published:
   "In the app, YouTube, TikTok and Instagram links open in those apps if you have them installed, and
   otherwise in your browser; links to other websites open in an in-app browser view (Safari on iPhone and
   iPad). Those sites' own policies and cookies apply there, the browser view keeps its cookies apart from
   the app, …". "Safari view" became "browser view" because the Android app opens Chrome Custom Tabs.
2. **Live lessons are website-only in the apps:** checked; no app-specific sentence mentions video calls or
   chat, so nothing changed. (The general Credits and How long we keep it lines about live lessons stay,
   as they describe the website.)
3. **Android build:** "iPhone and iPad app" wording kept everywhere (no sentence becomes false: the Android
   app also has no Google Analytics or usage counts, since its origin is `https://localhost`). Only the
   Safari sentence in item 1 changed.
