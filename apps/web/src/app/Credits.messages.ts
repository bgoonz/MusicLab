/**
 * The words of Settings › Plan & billing (Credits.tsx). Markup inside strings is described in
 * rich-text.ts. Text that depends on a number is a function; amounts arrive already formatted.
 * No dollar values of AI here: credits are shown as credits (see docs/features/credits.md).
 */
export const BILLING = {
  title: "Plan & billing",
  intro:
    "What you have, what's left, and what you can buy. Questions about a payment? [Contact us](/feedback).",

  guest: {
    body: "Your plan and credits belong to your account.",
    signIn: "Sign in with Google",
  },

  returned: {
    bought:
      "Thanks for your purchase. Your credits appear below as soon as Stripe confirms the payment, usually within a few seconds. Reload if they don't.",
    cancelled: "Checkout was cancelled. You weren't charged.",
  },

  plan: {
    label: "Your plan",
    name: "Free",
    ownKey:
      "You've added your own OpenRouter key, so AI requests use it and OpenRouter bills you directly. Your free allowance and credits aren't used.",
    builds: "Tool builds",
    assists: "Lesson notes and planner requests",
    fallback: "Includes free tool builds and AI requests to get you started.",
    details: "What the free plan includes",
    left: (left: number, total: number) => `${left} of ${total} left`,
  },

  credits: {
    label: "Credits",
    loading: "…",
    balance: (builds: number) =>
      `About ${builds} tool builds on Claude Opus 5.5 at medium effort. Credits never expire.`,
    none: "Credits pay for AI once your free allowance is used. They never expire.",
    out: "You're out of credits.",
  },

  buy: {
    title: "Buy",
    pack: (credits: string) => `${credits} credits`,
    packBuilds: (builds: number) => `About ${builds} tool builds`,
    button: "Buy",
    opening: "Opening checkout…",
    closedTitle: "Credit packs",
    closed: "Buying credits isn't open yet.",
    membershipTitle: "Membership",
    membership:
      "A monthly plan with more included. Coming later; cancel any time.",
    soon: "Coming soon",
    taxIncluded: "Includes applicable tax",
    plusTax: "Plus applicable tax",
    checkout:
      "Review your total in Stripe before paying. Stripe handles your card details.",
    failed: (status: number) => `The server answered ${status}`,
  },

  uses: {
    title: "How credits are used",
    steps: [
      "**Your own OpenRouter key comes first.** With one added, AI uses it and OpenRouter bills you; credits aren't touched.",
      "**Then your plan's free allowance.**",
      "**Then credits**, for building and changing tools, lesson notes and the planner, and the live-lesson relay when a direct call can't connect. Each request uses credits according to the model and how much work it does, and a request that fails uses none.",
    ],
  },

  activity: {
    title: "Activity",
    columns: { date: "Date", what: "What", credits: "Credits" },
    empty:
      "Nothing yet. Purchases and the credits each request uses appear here.",
    loading: "Loading…",
    kinds: {
      purchase: "Credit pack",
      usage: "AI request",
      relay: "Live-lesson relay, 1 hour",
      help: "Page help question",
      refundFailed: "Refund didn't go through; credits restored",
      refund: "Refunded to your card",
      grant: "Added by Practice Lab",
      other: "Adjustment",
    },
  },

  refunds: {
    title: "Refunds and cancellations",
    policy: [
      "**Credits:** refund the credits you haven't used whenever you like. It happens straight away, with nothing to approve: the money (including the sales tax you paid on it) goes back to the card you paid with, and banks usually show it within 5–10 business days. Credits you've used, and credits Practice Lab added for you, aren't refundable.",
      "**Memberships** (coming later): cancel any time and you won't be charged again. The month you've already paid for isn't refunded; your membership keeps working until that month ends.",
      "**Deleting your account** refunds your unused credits automatically.",
    ],
    unused: (credits: string) => `${credits} unused credits`,
    unusedValue: (money: string) =>
      `About ${money}, based on what you originally paid`,
    button: "Refund unused credits",
    busy: "Refunding…",
    refunded: (money: string) =>
      `Refunded ${money} to your card. Banks usually show it within 5–10 business days. `,
    pending: (credits: string) =>
      `We couldn't refund ${credits} credits automatically, so we'll refund them to your card by hand within 10 days.`,
    failed:
      "Couldn't refund your credits. Try again, or use the contact form on the About page.",
    confirm: {
      title: (credits: string) => `Refund ${credits} unused credits?`,
      body: (credits: string, money: string) => [
        `Your ${credits} unused credits are removed from your balance, and about ${money} goes back to the card you paid with. The refund is based on your original charge, including any sales tax you paid.`,
        "Credits you've already used, and credits Practice Lab added for you, can't be refunded. You can buy credits again any time.",
      ],
      action: "Refund now",
    },
  },
} as const;
