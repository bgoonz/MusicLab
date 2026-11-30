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
  tested?: { effort: string; seconds: number; costPerTool: number; clean: string };
}

export const MODEL_GUIDE: ModelGuideEntry[] = [
  {
    id: "anthropic/claude-opus-5.5",
    name: "Claude Opus 5.5",
    tag: "Best quality",
    bestFor: "The most complete, polished tools. Leads the independent coding benchmarks we checked.",
    watchOut: "Slowest and most expensive of the tested models.",
    tested: { effort: "medium", seconds: 67, costPerTool: 0.17, clean: "4/4" },
  },
  {
    id: "openai/gpt-6.2-sol",
    name: "GPT-6.2 Sol",
    tag: "Fastest",
    bestFor: "Quick drafts and small changes. Fastest in our test, at about a third of Opus's cost.",
    watchOut: "Wrote the shortest tools, so check that nothing you asked for is missing.",
    tested: { effort: "medium", seconds: 26, costPerTool: 0.05, clean: "4/4" },
  },
  {
    id: "moonshotai/kimi-k3",
    name: "Kimi K3",
    tag: "Strong all-rounder",
    bestFor: "Good-looking interfaces; ranks near the top on frontend coding tests. Faster than Opus in our test.",
    watchOut: "Output tokens cost almost as much as Opus.",
    tested: { effort: "medium", seconds: 40, costPerTool: 0.13, clean: "4/4" },
  },
  {
    id: "deepseek/deepseek-v4.1-flash",
    name: "DeepSeek V4.1 Flash",
    tag: "Cheapest",
    bestFor: "Trying lots of ideas for about a cent each, roughly 1/14 the cost of Opus.",
    watchOut: "The only tested model with a tool that logged an error. Reviewers found its results can look right but not work.",
    tested: { effort: "medium", seconds: 67, costPerTool: 0.01, clean: "3/4" },
  },
  {
    id: "anthropic/claude-sonnet-5.5",
    name: "Claude Sonnet 5.5",
    tag: "Balanced",
    bestFor: "Near-Opus quality at half the price. A good everyday choice.",
    watchOut: "Not in our comparison yet.",
  },
  {
    id: "anthropic/claude-haiku-5.5",
    name: "Claude Haiku 5.5",
    tag: "Small and cheap",
    bestFor: "Simple tools and quick fixes. The calendar planner uses it by default.",
    watchOut: "Not in our comparison yet; may struggle with large or tricky tools.",
  },
  {
    id: "anthropic/claude-fable-5.2",
    name: "Claude Fable 5.2",
    tag: "Premium",
    bestFor: "The hardest requests, when cost doesn't matter.",
    watchOut: "Not in our comparison yet; about twice Opus's price.",
  },
  {
    id: "google/gemini-4-carbon",
    name: "Gemini 4 Carbon",
    tag: "Alternative",
    bestFor: "A second opinion from Google's newest model.",
    watchOut: "Not in our comparison yet; early reviews of its frontend work are mixed.",
  },
];

export const EFFORT_GUIDE = [
  { effort: "low", text: "Fastest and cheapest. Fine for small tools and changes. Opus took 33 s and about $0.10 per tool." },
  { effort: "medium", text: "The default, and the best balance for most tools. Opus took 67 s and about $0.17." },
  { effort: "high", text: "The model thinks longer before writing. Only worth it for complex tools. Opus took 106 s and about $0.26." },
] as const;

export const guideFor = (id: string) => MODEL_GUIDE.find((m) => m.id === id);
