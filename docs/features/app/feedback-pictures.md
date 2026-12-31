# Pictures and speaking in the feedback form

Bryan, 29 December 2026: "make it so that the feedback form could take images", and "just like in our builder chat",
the picture and microphone icons. On **Send feedback** (`/feedback`), not yet live.

**The rule: a person's picture never becomes public.** The issue on GitHub only says how many were added.

## What happens

1. The form uses the home builder's own parts: `MicButton` (`ui/Dictation.tsx`), and `usePromptImages`, `PictureCamera`
   and `PromptPictureList` (`workshop/request/PromptPictures.tsx`). Up to three pictures: chosen, pasted or dropped.
2. The browser redraws each as a JPEG of at most about 160 KB, long side 1280 px. That leaves out the location and
   everything else a photo file carries. An iPhone's picker hands over HEIC photos as JPEG; a browser that can't read a HEIC file says so.
3. The message goes first, exactly as without pictures: Formspree's email, and `POST /feedback` for the issue, which gets only their number.
4. Then, whatever became of the message, `POST /feedback/pictures` takes the pictures and the message text
   (`apps/worker/src/feedback/pictures.ts`). It refuses a request without 1 to 5,000 characters of text and 1 to 3 pictures of at most 220,000
   characters each. Every character must be base64, and the first bytes must be a JPEG, PNG or WebP.
5. The Worker emails them to the owner as attachments through `ALERT_EMAIL` ([admin alerts](../operations/admin-alerts.md)). Nothing goes into D1, a log or
   a public address. The reply address is only in the Formspree email.
6. The limits are the messages' numbers, counted apart (`feedback_sends`, sender `pictures:<key>`), so neither uses up the other's.

The issue is written before anyone knows whether the pictures arrived, so it says "The sender added 2 pictures. They are never posted
here." A message that looks like a key gets no issue; its pictures still go. If the pictures can't go, the form says so and keeps
them; **Send the pictures again** sends only the pictures.

**Why two requests:** the free plan gives a request about 10 ms of processor time, and three full pictures come near it
([measured](#processor-time)). Going over can then lose only the pictures, never the message.

**Speaking** only fills in the box, to read and correct before sending. We don't receive or record sound. The browser
turns it into text, and Chrome sends the sound to Google for that. No icon where the browser can't (Firefox).

## Why email

| Way | For | Against |
| --- | --- | --- |
| **Email attachments (chosen)** | Binding and address exist; nothing stored by us; no migration, setting or cost | Kept in Bryan's inbox until deleted |
| D1 and a staff page | Seen next to other feedback | A migration, a page, a cleanup job; pictures of people in our database |
| Formspree's file upload | One email | A paid plan, and another company keeps the files |
| R2 or Firebase Storage | Made for files | A new storage product |

## Processor time

Measured 30 December 2026 for three pictures of about 220,000 characters each, in Cloudflare's local runtime: the processor time Linux counted
for the process that runs the Worker, on a 2.1 GHz machine, with email, D1 and GitHub answering at once. Median (range):

| | Message only | Its pictures |
| --- | --- | --- |
| First request after a start (3 runs) | 15.2 ms (10.0–16.6) | 17.1 ms (15.8–25.1) |
| Later requests (20 runs) | 4.3 ms (3.1–6.6) | 9.4 ms (7.3–12.2) |

A trivial request costs 3.1 ms in the same setup, so the runtime's own work is in these numbers. The real calls to email, D1 and GitHub are
not. Compare them with each other, not with the limit: the live figure is in Cloudflare's dashboard. If that is too high, send one
picture per request.

## Not covered

- **The iPhone and Android apps** have neither icon. The microphone is already left out there. For pictures, the camera permission's words say it
  is only for videos in tools, and Apple's privacy answers don't list photos. Both must change first
  (`PICTURES_OK` in `ContactForm.tsx`, `Info.plist`, `PrivacyInfo.xcprivacy`, App Store Connect).
- **The About page form and the feedback-for-credits form** are unchanged.

## Privacy page

Bryan approved the words on 29 December 2026 (passed on by the orchestrator chat), without the 90 days first drafted. They are in
`apps/web/src/legal/messages.ts`: the end of **Feedback** under What Practice Lab stores, and **Cloudflare** under Who else sees it.

They say "we delete them once we've dealt with your feedback". **Nothing does that by itself:** Bryan deletes the emails, whose
subjects start with "Practice Lab feedback:". Left to do once it is live: [E36](../../human-tasks.md#e36).
