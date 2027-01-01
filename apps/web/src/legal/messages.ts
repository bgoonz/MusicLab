import type { Block } from "../app/text/rich-text";

/**
 * The words of the terms of use and the privacy policy. Markup inside strings is described in
 * app/text/rich-text.ts. Section numbers are added when the page is drawn, so sections can be added or
 * moved without renumbering.
 */

/** Last changed date for a legal page that doesn't set its own. */
export const LEGAL_UPDATED = "11 December 2026";

/** The line under a legal page's title. A page passes its own date when only it changed. */
export function legalIntro(updated = LEGAL_UPDATED): string {
  return `Last updated ${updated}. Plain-language summary: this is a music practice app. Your work stays yours, and we keep only what the app needs to work.`;
}

export interface LegalSection {
  heading: string;
  body: readonly Block[];
}

export interface LegalDocument {
  meta: { title: string; description: string };
  title: string;
  sections: readonly LegalSection[];
  /** The small link to the other legal page at the bottom. */
  footer: string;
  /** When this page's text last changed, if that is later than LEGAL_UPDATED. */
  updated?: string;
}

export const LEGAL_INTRO = legalIntro();

export const TERMS: LegalDocument = {
  meta: {
    title: "Terms of use | Practice Lab",
    description:
      "The terms for using Practice Lab, the free music practice app: your tools, lessons and routines, sharing in the community, and AI-built tools.",
  },
  title: "Terms of use",
  updated: "31 December 2026",
  sections: [
    {
      heading: "About Practice Lab",
      body: [
        "Practice Lab is a music practice service: a website and an iPhone and iPad app. You can build small practice tools (with AI or by hand, on the website), keep lesson notes and practice routines, track your practice on a calendar, and optionally share tools with other people in the Community. By using the app you agree to these terms. If you don't agree, please don't use it.",
        "Practice Lab is still being developed. Features may change, and parts of the service may be unavailable from time to time.",
      ],
    },
    {
      heading: "Accounts",
      body: [
        "You can use Practice Lab without an account; your data then stays in your browser, or in the app on your device. Signing in with Apple or Google saves your data to your account so it follows you across devices. You are responsible for keeping your Apple or Google account secure. You can delete your account and all its data at any time in Settings, on the website or in the app; tools you published to the Community, and comments you wrote on other people's posts, stay up without your name (see The Community).",
      ],
    },
    {
      heading: "Your content",
      body: [
        "The tools, lessons, notes, routines and other content you create belong to you. We need permission to store and show it to you, so you give us a licence to host, process and display it for the purpose of running the service. If you publish a tool to the Community, you also allow other people to open, use, copy and review it, and you allow us to keep showing it in the Community after you delete your account, credited to a “Former member” instead of your name. To take a tool down, unpublish it before deleting your account; after that, only we can remove it.",
        "Only add content you have the right to use. Lesson transcripts and notes may be private to you and your teacher; check before you share them.",
      ],
    },
    {
      heading: "AI features",
      body: [
        "Practice Lab uses AI models (through OpenRouter) to write tools, clean up lessons and plan practice. AI output can be wrong, incomplete or unsafe to rely on. Check tools and plans before relying on them, and don't use them for anything where a mistake could cause harm. Practice Lab is not a substitute for a qualified teacher.",
        "If you use your own OpenRouter key, you are responsible for that account and for any charges it makes. If the server runs with a shared key, use it reasonably; we may limit or switch off generation to keep the service running.",
        "**Credits.** Where you can buy credits, they pay for AI requests after your free allowance, and for the live-lesson relay. If you have added your own OpenRouter key, it is used first by default and credits aren't; you can choose otherwise in the **Options** beside each AI request. Each request uses credits according to the model and how much work it does, and a failed request uses none. If your credits can't cover the rest of a tool that is being built, you pay for the part that was done, and we finish the tool from our free AI budget at no charge to you, while that budget and its limits have room; this counts as one of your free builds. If there is no room, the build stops there and you can add credits to carry on. Stripe calculates any applicable sales tax and shows the total before you pay. Credits don't expire.",
        "**Refunds and cancellations.** You can refund your unused credits at any time from Settings › Plan & billing. The refund is made straight away, without needing anyone's approval, to the card that paid, including the sales tax paid on those credits; banks usually show it within 5–10 business days. Credits you have used, and credits we added for you at no charge, aren't refundable. Unused credits are refunded automatically when you delete your account. Where memberships are offered, you can cancel one at any time and won't be charged again; the period you have already paid for isn't refunded, and the membership keeps working until that period ends.",
        "When you publish a tool to the Community, a low-cost AI model checks its title, description and text first. It may stop a tool from being published or ask an admin to look at it. (With No AI on, this AI check is skipped. The tool still runs only in the sandbox, the same size limits apply, and an admin can still remove it.)",
      ],
    },
    {
      heading: "Tools and the sandbox",
      body: [
        "Tools run in a restricted sandbox that cannot reach the network, your account or the rest of the app. That reduces risk but does not make every tool safe or correct. Only open or import tools you trust, and be especially careful with tool files shared by others.",
      ],
    },
    {
      heading: "The Community",
      body: [
        "When you publish a tool or leave a rating or review, you agree that:",
        {
          ul: [
            "the content is yours to share, and doesn't infringe anyone's rights;",
            "it isn't illegal, hateful, harassing, sexually explicit, or designed to harm people or devices (for example, malware or code that tries to get around the sandbox);",
            "it suits everyone aged 13 and up. The Community is rated 13+, and nothing beyond that may be published;",
            "ratings and reviews are honest, and you don't rate your own tools.",
          ],
        },
        "We may remove content or restrict accounts that break these rules. Anyone can report a published tool, and we look at reports. Published tools and reviews are public; your first name is shown beside them. A tool you published stays in the Community if you delete your account, without your name, and copies other people added to their own accounts stay theirs. Comments you wrote on other people's posts stay too, shown as by a “Deleted user”. Your ratings, reviews and posts are deleted with the account.",
      ],
    },
    {
      heading: "Acceptable use",
      body: [
        "Please don't:",
        {
          ul: [
            "try to break, overload or probe the service, the sandbox or other people's accounts;",
            "scrape the site or the app or use automated tools to collect data from it, beyond what a normal browser does;",
            "use the AI features to produce content that is illegal or that targets a private person;",
            "interfere with other people's use of the Community.",
          ],
        },
      ],
    },
    {
      heading: "Ending your use",
      body: [
        "You can stop using Practice Lab at any time, and delete your account in Settings. We may suspend or end access for people who break these terms or put the service at risk.",
      ],
    },
    {
      heading: "The iPhone and iPad app",
      body: [
        "If you got Practice Lab from Apple's App Store:",
        {
          ul: [
            "These terms are between you and us, not Apple. We, not Apple, are responsible for the app and its content.",
            "You may use the app on Apple devices you own or control, as Apple's App Store terms allow.",
            "Apple has no duty to provide maintenance or support for the app. Contact us through the [feedback form](/feedback).",
            "The app is provided as is, as the rest of these terms say. If the app fails to meet a warranty that applies by law, you may tell Apple, and Apple may refund the price you paid for it (the app is free, so there is nothing to refund). Apple has no other warranty obligation for the app.",
            "We, not Apple, handle any claims about the app, including product liability, failing to meet legal or regulatory requirements, consumer protection, privacy, and claims that the app infringes someone else's intellectual property.",
            "You confirm you are not in a country under a US government embargo or designated as supporting terrorism, and you are not on a US government list of prohibited or restricted parties.",
            "Apple and its subsidiaries are third-party beneficiaries of these terms and may enforce them against you.",
          ],
        },
      ],
    },
    {
      heading: "No warranty and limits of liability",
      body: [
        `Practice Lab is provided "as is" and "as available", without warranties of any kind, to the extent the law allows. We are not liable for lost practice data, lost progress, or any indirect or consequential loss arising from your use of the service. Please keep your own backups; use Settings → Your data to export your tools, lessons, routines and practice history, and to download the files you've kept.`,
      ],
    },
    {
      heading: "Changes",
      body: [
        "We may update these terms. The date at the top shows when they last changed. If a change is significant, we will say so in the app. Continuing to use Practice Lab after a change means you accept it.",
      ],
    },
    {
      heading: "Contact",
      body: [
        "Questions about these terms, or reports of content you think breaks them, can be sent through the [feedback form](/feedback).",
      ],
    },
  ],
  footer: "[Read the privacy policy](/privacy)",
};

export const PRIVACY: LegalDocument = {
  updated: "31 December 2026",
  meta: {
    title: "Privacy policy | Practice Lab",
    description:
      "What Practice Lab stores, where it lives and who can see it, with or without an account. No ads and no selling of data.",
  },
  title: "Privacy policy",
  sections: [
    {
      heading: "What Practice Lab stores",
      body: [
        "Where your data lives depends on whether you sign in.",
        {
          ul: [
            "**Without an account (guest):** tools, lessons, routines, practice sessions, calendar, planner chats and settings are stored only on your device: in your browser on the website (IndexedDB and local storage), or inside the app in the app. They are not sent to us. Clearing your browser's site data, or deleting the app, deletes them.",
            `**With an Apple or Google account:** your data is saved to our cloud database (Google Firestore), under your account. That includes your tools and their versions, lessons and their transcripts or notes, routines, practice sessions and results, your calendar and planner conversations, and your settings (instrument, the "about me" note, and your chosen AI model).`,
            "**Tools built by our AI service:** When you're signed in and build with our AI, you can close the page while a tool is being built. The finished tool then waits on our server, under your account, until you next open Practice Lab, which saves it to your tools. Our copy is then deleted within two days; one you never come back for is deleted after 30 days. Deleting your account deletes them all.",
            "**Your profile:** when you sign in, Google gives us your name, email address and photo; Apple gives us your email address and, the first time only and if you choose to share it, your name. With Apple you can hide your email: we then get a private relay address that Apple forwards to you. The app keeps a small profile record (your account id, your name and a few timestamps: when you first joined, were last active, and last practiced). It doesn't keep a separate copy of your email address; Google Firebase Authentication holds the sign-in details it needs.",
            "**Welcome email:** when you create an account, we send one welcome email to the address Apple or Google gave us (an Apple relay address if you chose to hide your email), through our email service (Resend). We record that it was sent, not your address. We don't send newsletters or marketing email.",
            "**Community:** if you publish a tool, its code, title and description, and your first name are public. Ratings and reviews are public too. If you delete your account, tools you published, and comments you wrote on other people's posts, stay public, but your name and account ID are removed from them.",
            "**Feedback:** if you use the feedback form, your message and any email address you type are sent to our form service (Formspree) so we can reply. Messages from the Send feedback page (not your email) are also posted as public issues on Practice Lab's GitHub repository so requests can be tracked. A message that looks like a key or token is not posted there. Security reports belong on the [About page form](/about#contact), which is emailed and is not posted on GitHub. Pictures you add to feedback are emailed privately to the person who runs Practice Lab, with your message. They are never posted on GitHub or kept in our database, and we delete them once we've dealt with your feedback. Your browser makes them smaller first, which also removes details such as where a photo was taken. If you press the microphone to speak your message, your browser turns the sound into text, and Chrome sends it to Google to do that; we never receive it.",
            "**Usage counts:** the live site records anonymous daily totals, such as how many visits came from search, how many tools were opened, how many practice sessions were finished, how often a tool shows an error, a sound doesn't start or the microphone can't be opened, and how many people come back to practice in the days and weeks after their first practice. To count people coming back, your browser keeps two dates on your device (the day you first practiced and the last day it counted you); they are not sent to us and are not tied to an account. These counts have no account ids, email addresses or text.",
            "**Google Analytics:** the live web app uses Google Analytics for site measurement. It collects usage data such as pages viewed, referral information, and browser and device information. For the public silent-bar metronome, we also measure whether the drill starts and whether it completes a cycle with an audible and a silent part. When you buy a credit pack, we record that a pack was bought and its price, without your name, email or payment details. Google Analytics is linked to our Google Ads account so we can see which of our ads lead to practice or a purchase; we don't use it for personalized advertising. The iPhone and iPad app doesn't use Google Analytics or our daily usage counts.",
            "**Cloudflare Web Analytics:** the live website also counts page views with Cloudflare Web Analytics. It does not use cookies and does not tie a visit to an account. It sees the page address, the referring page, and browser and device information. The iPhone and iPad app doesn't load it.",
            "**Microphone and recordings:** tools that listen to you (a tuner, tap-along timing, takes) process the sound on your device. Recordings you make are saved only on your device, unless you connect Google Drive or Dropbox. Neither is sent to us, unless you ask Song Studio to work on a recording (next point).",
            "**Google Drive (only if you connect it):** My files can keep a copy of what you save in your own Google Drive. The files go directly between your device and Google; we don't receive or store them. Practice Lab can see only the files it puts there. So you don't have to connect again each time, our server keeps an encrypted key for the connection. With it we keep your account ID, scrambled codes that stand for the connection and your Google account, when you connected, and when and how often it was last used. We don't keep your Google email address or your files' names there. A note of each time you press Connect is deleted within two days. We use all this only to run the connection, and we don't share it. If you haven't picked a folder on your computer, your browser also keeps a copy of the files; signing out removes the ones that are safely in your Drive. You can disconnect at any time in My files: we delete the key and ask Google to cancel it, and your files stay where they are. Deleting your account also deletes the key, and leaves the files in your Drive. A key nobody has used for six months is deleted too.",
            "**Dropbox (only if you connect it):** My files can keep a copy of what you save in your own Dropbox. The files go directly between your device and Dropbox; we don't receive or store them. Practice Lab can see only its own folder there (Apps › Practice Lab), with everything in it, also files you put there yourself. So you don't have to connect again each time, our server keeps an encrypted key for the connection. With it we keep your account ID, scrambled codes that stand for the connection and your Dropbox account, when you connected, and when and how often it was last used. We don't keep your Dropbox email address or your files' names there. A note of each time you press Connect is deleted within two days. We use all this only to run the connection, and we don't share it. If you haven't picked a folder on your computer, your browser also keeps a copy of the files; signing out removes the ones that are safely in your Dropbox. You can disconnect at any time in My files: we delete the key and ask Dropbox to cancel it, and your files stay where they are. Deleting your account also deletes the key, and leaves the files in your Dropbox. A key nobody has used for six months is deleted too.",
            "**Song Studio:** a song you open in Song Studio is played and analysed on your device. If you ask it to separate the instruments, to write each instrument apart (Notes by MuScriptor), or to write a piano more accurately, that recording is sent to our processing service (Modal) for that one job. Our service deletes the recording when the job is done, and the written notes about 10 minutes after they are finished. Modal, the company whose computers it runs on, can hold a copy of what was sent and what came back for up to 7 days, and then deletes it. To count free songs, our server records when each song was sent, with your account ID or, without an account, scrambled IDs for your browser and your network; nothing about the song itself.",
            "**Live lessons (beta, on the website only):** a live lesson's room (who is in it, and the details needed to connect the call) and its transcript are stored in the database so both people can see them. The call itself goes directly between the two browsers where it can, and otherwise through a Cloudflare relay that passes it along without storing it. If you turn on the transcript in Chrome, your browser sends the audio to Google's speech recognition service to turn it into text. Recordings you make stay on your device, unless you connect Google Drive or Dropbox.",
          ],
        },
      ],
    },
    {
      heading: "AI requests",
      body: [
        "When you ask the AI to build a tool, clean up a lesson, or plan your practice, what it needs is sent to OpenRouter, which passes it on to the model provider you chose. That can include your prompt, pictures you attach, lesson text, the code of a tool, and a summary of your routines, sessions and calendar.",
        {
          ul: [
            "If you add your own OpenRouter key, your browser sends requests straight to OpenRouter. The key is encrypted in your browser and is sent only to OpenRouter.",
            "If the server has a shared key, requests pass through the Practice Lab server, which forwards them to OpenRouter.",
            "Some free tool builds go from the Practice Lab server straight to Anthropic, which makes the Claude models, instead of through OpenRouter.",
          ],
        },
        "When you are signed in and use our AI rather than your own OpenRouter key, our server keeps the result under your account for up to two days after sending it to you, in case your connection breaks before it arrives.",
        "When free tool builds are offered without an account, you can use some without signing in. To share them fairly, we keep scrambled codes made from your browser's random ID (or your account) and your network address for up to 35 days. We don't keep the address itself.",
        "When you ask page help (the **Ask about this page** box under a page's **?**) a question, your question, the earlier questions and answers in that conversation, and a text outline of the page you're on go to the Practice Lab server, which forwards them to OpenRouter like other AI requests. The outline is the page's visible text, such as its headings, buttons and messages. It leaves out what you've typed into fields, keys, email addresses, and private parts of the app such as lesson notes and transcripts, live lessons and billing details.",
        "When you are signed in and build or publish a tool, or ask for a new picture of it, its title, category and description are sent to OpenRouter, which returns a drawing for the tool's card. Turning on **No AI** stops this.",
        "How OpenRouter, Anthropic and the other model providers keep or use data is governed by their own policies. Please check them before sending anything sensitive.",
      ],
    },
    {
      heading: "How we use it",
      body: [
        "We use your data to run the app: to sync it across your devices, to show you your practice, to answer your feedback, to keep the service secure, and to understand usage in aggregate. We don't sell your data, and we don't show advertising.",
      ],
    },
    {
      heading: "Who else sees it",
      body: [
        "Some services process data for us, only to run Practice Lab:",
        {
          ul: [
            "**Google:** sign-in with Google, the database, hosting, website analytics, and reCAPTCHA (Firebase App Check), which checks that purchases and AI requests come from the app in a real browser.",
            "**Apple:** Sign in with Apple, and App Store distribution of the iPhone and iPad app. When you delete your account, we ask Apple to end the app's access to your Apple ID.",
            "**Stripe:** payments for credit packs. Stripe collects your card details and billing address directly; we never see your card number.",
            "**Cloudflare:** runs the server that handles free AI, credits, payments and the key for a Google Drive or Dropbox you connect, the relay for live-lesson calls, and cookie-free page counts on the website (Cloudflare Web Analytics). It also emails us the pictures you add to feedback.",
            "**OpenRouter** and the AI model providers it routes to: AI requests, as described above.",
            "**Anthropic:** some free tool builds, as described above.",
            "**Modal:** runs the processing service that separates a song's instruments and writes each instrument apart, or a piano more accurately, in Song Studio, on the recording you ask it to work on, as described above.",
            "**Formspree:** feedback messages.",
            "**Resend:** sends the one welcome email to a new account's address.",
            "**GitHub:** feedback messages, without your email, as public issues.",
            "**YouTube, TikTok, Instagram and Facebook:** when you load a video in a tool or in your YouTube library, the video plays from that company's own player inside the page. That company sees your internet address and browser details and may set its own cookies, under its own privacy policy. Nothing is loaded from them until you load a video, except the preview pictures of YouTube videos you've saved, which come from YouTube's image server.",
          ],
        },
        "The person who runs Practice Lab can open account data in the database. This is used for operating the service (for example, the admin dashboard shows counts and lets the operator look at accounts). It is limited to people listed as admins, and we don't use it for anything else. We may also share information if the law requires it.",
      ],
    },
    {
      heading: "How long we keep it",
      body: [
        "We keep your account data while your account exists. Deleting your account in Settings deletes your account and everything in it, including your ratings and reviews, your public profile and posts, the routines you shared, the practice recaps you sent to a teacher, and the live lessons you hosted. In a live lesson someone else hosted, what you said and your name are deleted. If you signed in with Apple, it also ends Practice Lab's access to your Apple ID; you can also do that yourself in your Apple ID settings under Sign in with Apple. Tools you published to the Community stay published, shown as by a “Former member”, with your name and account ID removed (their web address keeps the short code it was published under, made from part of your old account ID); unpublish them first if you want them gone. Copies of your tools that other people added to their own accounts stay theirs. Comments you wrote on other people's posts stay, shown as by a “Deleted user”, with your name and account ID removed; delete them first if you want them gone. Feedback you sent to earn credits is kept, without your account ID, your account's name or any email address in it. Copies may remain for a short time in provider backups, and anonymous usage counts are kept.",
        "Live lessons and their transcripts are deleted after 30 days. Save a transcript to Lessons to keep it. Recordings you make are saved only on your own device, unless you connect Google Drive or Dropbox.",
      ],
    },
    {
      heading: "Your choices",
      body: [
        {
          ul: [
            "**Export:** Settings → Your data downloads your tools, lessons, routines, scores and practice history as one JSON file, and the files you've kept as a zip.",
            "**Delete:** remove tools, lessons or routines in bulk, clear guest data, or delete your account.",
            "**Access and correction:** the app shows and lets you edit your data. For anything else, contact us through the feedback form.",
            "**Local-only use:** you can skip signing in and keep everything on your device.",
          ],
        },
        "Depending on where you live, you may have further rights under local privacy law, such as asking for a copy of your data or for it to be deleted. Contact us to use them.",
      ],
    },
    {
      heading: "Cookies and on-device storage",
      body: [
        "The website uses browser storage for your sign-in state, theme, settings and guest data; the app keeps the same things in its own storage on your device, which is deleted when you delete the app. If you choose a language, the website also saves that choice on this device and in a cookie (firebase-language-override) for up to a year, so pages open in that language; choosing Same as my device clears the cookie. The iPhone and iPad app does not set it. On the website, Google Analytics may set cookies to measure site usage, and Google sign-in, reCAPTCHA and Stripe Checkout may set cookies of their own. So may the video players (YouTube, TikTok, Instagram, Facebook) when you play a video. Cloudflare Web Analytics, also on the website, counts page views and does not set a cookie. In the app, YouTube, TikTok and Instagram links open in those apps if you have them installed, and otherwise in your browser; links to other websites open in an in-app browser view (Safari on iPhone and iPad). Those sites' own policies and cookies apply there, the browser view keeps its cookies apart from the app, and the app can't see what you do on them.",
      ],
    },
    {
      heading: "Security",
      body: [
        "Data is sent over encrypted connections. Each account can only read and write its own data, enforced by database rules. Tools run in a sandbox that cannot reach your account. In the app, tools also can't reach the phone's features: only the app itself can ask for the microphone. No system is perfectly secure, so please keep your Apple or Google account secure and keep your browser or the app up to date.",
      ],
    },
    {
      heading: "Where data is processed",
      body: [
        "Google, Cloudflare, OpenRouter and Modal (in the United States) may process data in countries other than your own. Their own terms describe how they protect it.",
      ],
    },
    {
      heading: "Children",
      body: [
        "Practice Lab isn't aimed at children under 13. If you think a child has given us personal information, contact us and we will delete it.",
      ],
    },
    {
      heading: "Changes",
      body: [
        "We may update this policy. The date at the top shows when it last changed, and significant changes will be announced in the app.",
      ],
    },
    {
      heading: "Contact",
      body: [
        "For privacy questions or requests, use the [feedback form](/feedback).",
      ],
    },
  ],
  footer: "[Read the terms of use](/terms)",
};
