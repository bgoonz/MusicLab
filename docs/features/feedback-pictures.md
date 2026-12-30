# Pictures and speaking in the feedback form

Bryan, 29 December 2026: "make it so that the feedback form could take images", and "just like in our builder chat",
the picture and microphone icons. On **Send feedback** (`/feedback`), not yet live.

**The rule: a person's picture never becomes public.** The issue on GitHub says only "2 pictures, sent privately".

## What happens

1. The form uses the home builder's own parts: `MicButton` (`ui/Dictation.tsx`), and `usePromptImages`, `PictureCamera`
   and `PromptPictureList` (`workshop/PromptPictures.tsx`). Up to three pictures: chosen, pasted or dropped.
2. The browser redraws each as a JPEG of at most about 160 KB, long side 1280 px. That leaves out the location and
   everything else a photo file carries. An iPhone's picker hands over HEIC photos as JPEG; a browser that can't read a HEIC file says so.
3. `POST /feedback` takes them with the message (`apps/worker/src/feedback/pictures.ts`). The Worker checks the first bytes (JPEG, PNG or
   WebP), at most 3 and 220,000 characters each, under the same sending limits as before.
4. It emails them to the owner as attachments through `ALERT_EMAIL` ([admin alerts](admin-alerts.md)), with the message, and then files the
   issue. Nothing goes into D1, a log or a public address. A message that looks like a key gets the email and no issue.
5. The Formspree email is as before and says how many pictures come in the separate email. The reply address is only in that one.

If the pictures can't go, the message still does; the form says so and keeps them for another try. A message without
pictures sends exactly what it sent before.

**Speaking** only fills in the box, to read and correct before sending. We don't receive or record sound. The browser
turns it into text, and Chrome sends the sound to Google for that. No icon where the browser can't (Firefox).

## Why email

| Way | For | Against |
| --- | --- | --- |
| **Email attachments (chosen)** | Binding and address exist; nothing stored by us; no migration, setting or cost | Kept in Bryan's inbox until deleted |
| D1 and a staff page | Seen next to other feedback | A migration, a page, a cleanup job; pictures of people in our database |
| Formspree's file upload | One email | A paid plan, and another company keeps the files |
| R2 or Firebase Storage | Made for files | A new storage product |

## Not covered

- **The iPhone and Android apps** have neither icon. The microphone is already left out there. For pictures, the camera permission's words say it
  is only for videos in tools, and Apple's privacy answers don't list photos. Both must change first
  (`PICTURES_OK` in `ContactForm.tsx`, `Info.plist`, `PrivacyInfo.xcprivacy`, App Store Connect).
- **The About page form and the feedback-for-credits form** are unchanged.

## Privacy page

Bryan approved the words on 29 December 2026 (passed on by the orchestrator chat), without the 90 days first drafted. They are in
`apps/web/src/legal/messages.ts`: the end of **Feedback** under What Practice Lab stores, and **Cloudflare** under Who else sees it.

They say "we delete them once we've dealt with your feedback". **Nothing does that by itself:** Bryan deletes the emails, whose
subjects start with "Practice Lab feedback:". Left to do once it is live: [E36](../human-tasks.md#e36).
