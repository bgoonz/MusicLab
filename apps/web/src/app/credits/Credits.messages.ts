import { msg, t } from "../../i18n";
/**
 * The words of Settings › Plan & billing (Credits.tsx). Markup inside strings is described in
 * rich-text.ts. Text that depends on a number is a function; amounts arrive already formatted.
 * No dollar values of AI here: credits are shown as credits (see docs/features/app/credits.md).
 */
export const BILLING = {
  title: msg("Plan & billing"),
  intro: msg(
    "What you have, what's left, and what you can buy. Questions about a payment? [Contact us](/feedback).",
  ),

  guest: {
    body: msg("Your plan and credits belong to your account."),
    signIn: msg("Sign in with Google"),
  },

  returned: {
    bought: msg(
      "Thanks for your purchase. Your credits appear below as soon as Stripe confirms the payment, usually within a few seconds. Reload if they don't.",
    ),
    cancelled: msg("Checkout was cancelled. You weren't charged."),
  },

  plan: {
    label: msg("Your plan"),
    name: msg("Free"),
    ownKey: msg(
      "You've added your own OpenRouter key, so AI requests use it and OpenRouter bills you directly. Your free allowance and credits aren't used.",
    ),
    builds: msg("Tool builds"),
    assists: msg("Lesson notes and planner requests"),
    fallback: msg(
      "Includes free tool builds and AI requests to get you started.",
    ),
    details: msg("What the free plan includes"),
    left: (left: number, total: number) =>
      t("{left} of {total} left", { left, total }),
  },

  credits: {
    label: msg("Credits"),
    loading: "…",
    balance: (builds: number) =>
      t(
        "About {builds} tool builds on Claude Opus 5.5 at medium effort. Credits never expire.",
        { builds },
      ),
    one: msg(
      "About 1 tool build on Claude Opus 5.5 at medium effort. Credits never expire.",
    ),
    tooFew: (needed: string, enoughForHelp: boolean) =>
      enoughForHelp
        ? t(
            "Too few to start a request: {needed} are set aside while one runs. They pay for page help, and never expire.",
            { needed },
          )
        : t(
            "Too few to start a request: {needed} are set aside while one runs. Credits never expire.",
            { needed },
          ),
    none: msg(
      "Credits pay for AI once your free allowance is used. They never expire.",
    ),
    out: msg("You're out of credits."),
  },

  buy: {
    title: msg("Buy"),
    pack: (credits: string) => t("{credits} credits", { credits }),
    packBuilds: (builds: number) => t("About {builds} tool builds", { builds }),
    button: msg("Buy"),
    opening: msg("Opening checkout…"),
    closedTitle: msg("Credit packs"),
    closed: msg("Buying credits isn't open yet."),
    taxIncluded: msg("Includes applicable tax"),
    plusTax: msg("Plus applicable tax"),
    checkout: msg(
      "Review your total in Stripe before paying. Stripe handles your card details.",
    ),
    failed: (status: number) => t("The server answered {status}", { status }),
  },

  uses: {
    title: msg("How credits are used"),
    steps: [
      msg(
        "**Your own OpenRouter key comes first.** With one added, AI uses it and OpenRouter bills you; credits aren't touched.",
      ),
      msg("**Then your plan's free allowance.**"),
      msg(
        "**Then credits**, for building and changing tools and drawing their pictures, lesson notes and the planner, page help (also with your own key), and the live-lesson relay when a direct call can't connect. Each request uses credits according to the model and how much work it does, and a request that fails uses none. If your credits run out part-way through a build, you pay for the part that was done, and our free AI budget finishes your tool. When it has no room left, you can add credits to carry on.",
      ),
    ],
  },

  activity: {
    title: msg("Activity"),
    columns: { date: msg("Date"), what: msg("What"), credits: msg("Credits") },
    empty: msg(
      "Nothing yet. Purchases and the credits each request uses appear here.",
    ),
    loading: msg("Loading…"),
    kinds: {
      purchase: msg("Credit pack"),
      usage: msg("AI request"),
      relay: msg("Live-lesson relay, 1 hour"),
      help: msg("Page help question"),
      refundFailed: msg("Refund didn't go through; credits restored"),
      // Written before the card refund is made, so it can't say that it was.
      refund: msg("Refund to your card"),
      grant: msg("Added by Practice Lab"),
      other: msg("Adjustment"),
    },
  },

  refunds: {
    title: msg("Refunds and cancellations"),
    policy: [
      msg(
        "**Credits:** refund the credits you haven't used whenever you like. It happens straight away, with nothing to approve: the money (including the sales tax you paid on it) goes back to the card you paid with, and banks usually show it within 5–10 business days. Credits you've used, and credits Practice Lab added for you, aren't refundable.",
      ),
      msg(
        "**Deleting your account** refunds your unused credits automatically.",
      ),
    ],
    unused: (credits: string) => t("{credits} unused credits", { credits }),
    unusedValue: (money: string) =>
      t("About {money}, based on what you originally paid", { money }),
    button: msg("Refund unused credits"),
    busy: msg("Refunding…"),
    refunded: (money: string) =>
      t(
        "Refunded {money} to your card. Banks usually show it within 5–10 business days. ",
        { money },
      ),
    pending: (credits: string) =>
      t(
        "We couldn't refund {credits} credits automatically, so we'll refund them to your card by hand within 10 days.",
        { credits },
      ),
    unknown: msg(
      "We couldn't confirm the refund. Look at Activity in Plan & billing in a minute, before you ask again.",
    ),
    failed: msg(
      "Couldn't refund your credits. Try again, or use the contact form on the About page.",
    ),
    confirm: {
      title: (credits: string) =>
        t("Refund {credits} unused credits?", { credits }),
      body: (credits: string, money: string) => [
        t(
          "Your {credits} unused credits are removed from your balance, and about {money} goes back to the card you paid with. The refund is based on your original charge, including any sales tax you paid.",
          { credits, money },
        ),
        t(
          "Credits you've already used, and credits Practice Lab added for you, can't be refunded. You can buy credits again any time.",
        ),
      ],
      action: msg("Refund now"),
    },
  },
} as const;
