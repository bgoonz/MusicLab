import type { Block } from "../app/rich-text";

/**
 * The words of the terms of use and the privacy policy. Markup inside strings is described in
 * app/rich-text.ts. Section numbers are added when the page is drawn, so sections can be added or
 * moved without renumbering.
 */

/** Last changed date shown on both pages. Update it when the text changes. */
export const LEGAL_UPDATED = "9 December 2026";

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
}

/**
 * DRAFT, waiting for the person's approval (task 33, docs/plans/page-help-chat.md): the privacy policy's
 * sentence about page help. It isn't in the policy yet. Once approved, add it to PRIVACY's "AI requests"
 * section after its first paragraph, update LEGAL_UPDATED, and delete this note; then it can be deployed
 * (page help itself stays behind its `help` feature flag until it's switched on).
 */
export const PAGE_HELP_PRIVACY_DRAFT =
  "When you ask page help (the **Ask about this page** box under a page's **?**) a question, your question, the earlier questions and answers in that conversation, and a text outline of the page you're on go to the Practice Lab server, which forwards them to OpenRouter like other AI requests. The outline is the page's visible text, such as its headings, buttons and messages. It leaves out what you've typed into fields, keys, email addresses, and private parts of the app such as lesson notes and transcripts, live lessons and billing details.";

export const LEGAL_INTRO = `Last updated ${LEGAL_UPDATED}. Plain-language summary: this is a music practice app. Your work stays yours, and we keep only what the app needs to work.`;

export const TERMS: LegalDocument = {
  meta: {
    title: "Terms of use | Practice Lab",
    description:
      "The terms for using Practice Lab, the free music practice app: your tools, lessons and routines, sharing in the community, and AI-built tools.",
  },
  title: "Terms of use",
  sections: [
    {
      heading: "About Practice Lab",
      body: [
        "Practice Lab is a web app for music practice. You can build small practice tools (with AI or by hand), keep lesson notes and practice routines, track your practice on a calendar, and optionally share tools with other people in the Community. By using the app you agree to these terms. If you don't agree, please don't use it.",
        "Practice Lab is still being developed. Features may change, and parts of the service may be unavailable from time to time.",
      ],
    },
    {
      heading: "Accounts",
      body: [
        "You can use Practice Lab without an account; your data then stays in your browser. Signing in with Google saves your data to your account so it follows you across devices. You are responsible for keeping your Google account secure. You can delete your account and all its data at any time in Settings; tools you published to the Community stay up without your name (see The Community).",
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
        "**Credits.** Where you can buy credits, they pay for AI requests after your free allowance, and for the live-lesson relay. If you have added your own OpenRouter key, it is used first and credits aren't. Each request uses credits according to the model and how much work it does, and a failed request uses none. Stripe calculates any applicable sales tax and shows the total before you pay. Credits don't expire.",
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
        "We may remove content or restrict accounts that break these rules. Anyone can report a published tool, and we look at reports. Published tools and reviews are public; your first name is shown beside them. A tool you published stays in the Community if you delete your account, without your name; your ratings and reviews are deleted with the account.",
      ],
    },
    {
      heading: "Acceptable use",
      body: [
        "Please don't:",
        {
          ul: [
            "try to break, overload or probe the service, the sandbox or other people's accounts;",
            "scrape the site or use automated tools to collect data from it, beyond what a normal browser does;",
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
      heading: "No warranty and limits of liability",
      body: [
        `Practice Lab is provided "as is" and "as available", without warranties of any kind, to the extent the law allows. We are not liable for lost practice data, lost progress, or any indirect or consequential loss arising from your use of the service. Please keep your own backups; use Settings → Your data to export everything.`,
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
            "**Without an account (guest):** tools, lessons, routines, practice sessions, calendar, planner chats and settings are stored only in your browser (IndexedDB and local storage). They are not sent to us. Clearing your browser's site data deletes them.",
            `**With a Google account:** your data is saved to our cloud database (Google Firestore), under your account. That includes your tools and their versions, lessons and their transcripts or notes, routines, practice sessions and results, your calendar and planner conversations, and your settings (instrument, the "about me" note, and your chosen AI model).`,
            "**Your profile:** Google gives us your name and photo. The app keeps a small profile record (your account id, your name and a few timestamps: when you first joined, were last active, and last practiced). It doesn't keep a separate copy of your email address; Google Firebase Authentication holds the sign-in details it needs.",
            "**Welcome email:** when you create an account, we send one welcome email to your Google account's address, through our email service (Resend). We record that it was sent, not your address. We don't send newsletters or marketing email.",
            "**Community:** if you publish a tool, its code, title and description, and your first name are public. Ratings and reviews are public too. If you delete your account, tools you published stay public, but your name and account ID are removed from them.",
            "**Feedback:** if you use the feedback form, your message and any email address you type are sent to our form service (Formspree) so we can reply. Messages from the Send feedback page (not your email) are also posted as public issues on Practice Lab's GitHub repository so requests can be tracked. A message that looks like a key or token is not posted there. Security reports belong on the [About page form](/about#contact), which is emailed and is not posted on GitHub.",
            "**Usage counts:** the live site records anonymous daily totals, such as how many visits came from search, how many tools were opened, and how many practice sessions were finished. These counts have no account ids, email addresses or text.",
            "**Google Analytics:** the live web app uses Google Analytics for site measurement. It collects usage data such as pages viewed, referral information, and browser and device information. For the public silent-bar metronome, we also measure whether the drill starts and whether it completes a cycle with an audible and a silent part. When you buy a credit pack, we record that a pack was bought and its price, without your name, email or payment details. Google Analytics is linked to our Google Ads account so we can see which of our ads lead to practice or a purchase; we don't use it for personalized advertising.",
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
          ],
        },
        "How OpenRouter and the model providers keep or use data is governed by their own policies. Please check them before sending anything sensitive.",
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
            "**Google:** sign-in, the database, hosting, site analytics, and reCAPTCHA (Firebase App Check), which checks that purchases and AI requests come from the app in a real browser.",
            "**Stripe:** payments for credit packs. Stripe collects your card details and billing address directly; we never see your card number.",
            "**Cloudflare:** runs the server that handles free AI, credits and payments.",
            "**OpenRouter** and the AI model providers it routes to: AI requests, as described above.",
            "**Formspree:** feedback messages.",
            "**Resend:** sends the one welcome email to a new account's address.",
            "**GitHub:** feedback messages, without your email, as public issues.",
          ],
        },
        "The person who runs Practice Lab can open account data in the database. This is used for operating the service (for example, the admin dashboard shows counts and lets the operator look at accounts). It is limited to people listed as admins, and we don't use it for anything else. We may also share information if the law requires it.",
      ],
    },
    {
      heading: "How long we keep it",
      body: [
        "We keep your account data while your account exists. Deleting your account in Settings deletes your account and everything in it, including your ratings and reviews. Tools you published to the Community stay published, shown as by a “Former member”, with your name and account ID removed (their web address keeps the short code it was published under, made from part of your old account ID); unpublish them first if you want them gone. Copies may remain for a short time in provider backups, and anonymous usage counts are kept.",
        "Live lessons and their transcripts are deleted after 30 days. Save a transcript to Lessons to keep it. Recordings you make are saved only on your own device.",
      ],
    },
    {
      heading: "Your choices",
      body: [
        {
          ul: [
            "**Export:** Settings → Your data downloads everything as one JSON file.",
            "**Delete:** remove tools, lessons or routines in bulk, clear guest data, or delete your account.",
            "**Access and correction:** the app shows and lets you edit your data. For anything else, contact us through the feedback form.",
            "**Local-only use:** you can skip signing in and keep everything on your device.",
          ],
        },
        "Depending on where you live, you may have further rights under local privacy law, such as asking for a copy of your data or for it to be deleted. Contact us to use them.",
      ],
    },
    {
      heading: "Cookies and browser storage",
      body: [
        "The app uses browser storage for your sign-in state, theme, settings and guest data. Google Analytics may set cookies to measure site usage. Google sign-in, reCAPTCHA and Stripe Checkout may set cookies of their own.",
      ],
    },
    {
      heading: "Security",
      body: [
        "Data is sent over encrypted connections. Each account can only read and write its own data, enforced by database rules. Tools run in a sandbox that cannot reach your account. No system is perfectly secure, so please use a strong Google account password and keep your browser up to date.",
      ],
    },
    {
      heading: "Where data is processed",
      body: [
        "Google and OpenRouter may process data in countries other than your own. Their own terms describe how they protect it.",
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
