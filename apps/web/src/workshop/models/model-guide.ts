import { msg } from "../../i18n";
/**
 * Guidance shown in the model picker. "tested" numbers come from our own comparison
 * (4 practice-tool prompts, run 2026-11-30, `npm run bench`): average time and cost per tool,
 * and how many of the 4 tools ran without errors. Prices are not kept here; the picker shows
 * OpenRouter's live prices.
 */
export interface ModelGuideEntry {
  id: string;
  name: string;
  /** A two-or-three-word label for what it's good at. */
  tag: string;
  bestFor: string;
  watchOut?: string;
  tested?: {
    effort: string;
    seconds: number;
    costPerTool: number;
    clean: string;
  };
}

export const MODEL_GUIDE: ModelGuideEntry[] = [
  {
    id: "anthropic/claude-opus-5.5",
    name: "Claude Opus 5.5",
    tag: msg("Best quality"),
    bestFor:
      "The most complete, polished tools. Led the independent coding benchmarks we checked in November.",
    watchOut: "Slowest and most expensive of the tested models.",
    tested: { effort: "medium", seconds: 67, costPerTool: 0.17, clean: "4/4" },
  },
  {
    id: "openai/gpt-6.2-sol",
    name: "GPT-6.2 Sol",
    tag: msg("Fastest"),
    bestFor:
      "Quick drafts and small changes. Fastest in our test, at about a third of Opus's cost.",
    watchOut:
      "Wrote the shortest tools, so check that nothing you asked for is missing.",
    tested: { effort: "medium", seconds: 26, costPerTool: 0.05, clean: "4/4" },
  },
  {
    id: "moonshotai/kimi-k3",
    name: "Kimi K3",
    tag: msg("Strong all-rounder"),
    bestFor:
      "Good-looking interfaces; ranks near the top on frontend coding tests. Faster than Opus in our test.",
    watchOut: "Output tokens cost almost as much as Opus.",
    tested: { effort: "medium", seconds: 40, costPerTool: 0.13, clean: "4/4" },
  },
  {
    id: "deepseek/deepseek-v4.1-flash",
    name: "DeepSeek V4.1 Flash",
    tag: msg("Cheapest"),
    bestFor:
      "Trying lots of ideas for about a cent each, roughly 1/14 the cost of Opus.",
    watchOut:
      "The only tested model with a tool that logged an error. Reviewers found its results can look right but not work.",
    tested: { effort: "medium", seconds: 67, costPerTool: 0.01, clean: "3/4" },
  },
  {
    id: "anthropic/claude-sonnet-5.5",
    name: "Claude Sonnet 5.5",
    tag: msg("Balanced"),
    bestFor: "Near-Opus quality at half the price. A good everyday choice.",
    watchOut:
      "Built all 12 test tools in our 10 December check, in 25 to 50 seconds each; not yet compared side by side with Opus.",
  },
  {
    id: "anthropic/claude-haiku-5.5",
    name: "Claude Haiku 5.5",
    tag: msg("Small and cheap"),
    bestFor:
      "Simple tools and quick fixes. The calendar planner uses it when Auto can't choose.",
    watchOut:
      "Not in our comparison yet; may struggle with large or tricky tools.",
  },
  {
    id: "anthropic/claude-opus-5.6",
    name: "Claude Opus 5.6",
    tag: msg("Newest Opus"),
    bestFor:
      "Hard tools, at the same price per token as Opus 5.5. Auto may choose it for a hard new tool.",
    watchOut:
      "Not in our comparison yet. Anthropic keeps what is sent to it for 30 days, as it does for Fable.",
  },
  {
    id: "anthropic/claude-fable-5.2",
    name: "Claude Fable 5.2",
    tag: msg("Premium"),
    bestFor: "The hardest requests, when cost doesn't matter.",
    watchOut: "Not in our comparison yet; about twice Opus's price.",
  },
  {
    id: "google/gemini-4-carbon",
    name: "Gemini 4 Carbon",
    tag: msg("Alternative"),
    bestFor: "A second opinion from Google.",
    watchOut:
      "Not in our comparison yet; early reviews of its frontend work are mixed.",
  },
  // Added 2 December 2026 from published reports; none of these is in our comparison yet.
  {
    id: "amazon/ergo-1.0",
    name: "Amazon Ergo",
    tag: msg("New · open weights"),
    bestFor:
      "Amazon's new coding model (released 1 December 2026). Amazon reports it leads U.S. open-weight models on its coding benchmarks, at a quarter of Opus's input price.",
    watchOut:
      "Brand new and not in our comparison yet. The benchmark results are Amazon's own, and Amazon says it still trails the best closed models on first attempts.",
  },
  {
    id: "moonshotai/kimi-k3.1-pro",
    name: "Kimi K3.1 Pro",
    tag: msg("Strong, cheap input"),
    bestFor:
      "The newer Kimi. Reported to beat Amazon Ergo on some coding benchmarks, with very cheap input tokens.",
    watchOut:
      "Not in our comparison yet. Output tokens cost about as much as Kimi K3's.",
  },
  {
    id: "z-ai/glm-5.3-prime",
    name: "GLM 5.3 Prime",
    tag: msg("Lower cost"),
    bestFor:
      "Recommended in recent guides as a lower-cost model for coding work.",
    watchOut: "Not in our comparison yet.",
  },
  {
    id: "x-ai/grok-4.7",
    name: "Grok 4.7",
    tag: msg("Alternative"),
    bestFor:
      "Named in recent guides among the strongest models for multi-file coding work.",
    watchOut: "Not in our comparison yet.",
  },
  {
    id: "google/gemini-4-argon",
    name: "Gemini 4 Argon",
    tag: msg("Alternative"),
    bestFor:
      "Named in recent guides among the strongest models for harder coding work.",
    watchOut: "Not in our comparison yet; priced like Opus.",
  },
];

export const EFFORT_GUIDE = [
  {
    effort: "low",
    text: "Fastest and cheapest. Fine for small tools and changes. Opus took 33 s and about $0.10 per tool.",
  },
  {
    effort: "medium",
    text: "The default, and the best balance for most tools. Opus took 67 s and about $0.17.",
  },
  {
    effort: "high",
    text: "The model thinks longer before writing. Only worth it for complex tools. Opus took 106 s and about $0.26.",
  },
] as const;

export const guideFor = (id: string) => MODEL_GUIDE.find((m) => m.id === id);
