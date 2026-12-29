# Unsettled controls and the OpenAI long-context rate

Retrieval date for every page and source file in this pass: **16 December 2026**. Dollars are USD per 1 million tokens. Arithmetic in **Inferences** is derived from the cited cells and is not a vendor or author quote. This note checks five items only. It does not replace the 16 December pricing survey or the orchestration survey.

## What is the OpenAI Agents SDK default for max turns on 16 December 2026?

### Takeaway

On the `main` branch of openai-agents-python, fetched 16 December 2026, `DEFAULT_MAX_TURNS` is **10**. The official Runner reference names that constant as the default of `max_turns` and does not print the integer. The JavaScript SDK was not opened.

### Cited Findings

- In `src/agents/run_config.py` on `main`, the assignment is `DEFAULT_MAX_TURNS = 10`. The same file exports the name in `__all__`. — [raw `run_config.py` on main](https://raw.githubusercontent.com/openai/openai-agents-python/main/src/agents/run_config.py); [blob](https://github.com/openai/openai-agents-python/blob/main/src/agents/run_config.py)
- `Runner.run`, `Runner.run_sync`, and the streamed runner take `max_turns: int | None = DEFAULT_MAX_TURNS`. The docstring says a turn is one AI invocation, including tool calls, and that `None` disables the limit. Exceeding it raises `MaxTurnsExceeded` unless handled. — [Runner reference](https://openai.github.io/openai-agents-python/ref/run/); [src/agents/run.py on main](https://github.com/openai/openai-agents-python/blob/main/src/agents/run.py)
- The reference page’s parameter table lists the default as the symbol `DEFAULT_MAX_TURNS`, not as the digit 10. — [Runner reference](https://openai.github.io/openai-agents-python/ref/run/)
- Merged pull request 3132 (6 May 2026) says it preserves the existing default of `DEFAULT_MAX_TURNS` (`10`) when `max_turns` is omitted, and adds `None` to disable it. That is a historical confirmation of the same integer, not a substitute for the 16 December source read. — [openai-agents-python#3132](https://github.com/openai/openai-agents-python/pull/3132)

### Inferences

- The July and October 2026 secondary readings of the constant as 10 still match `main` on 16 December 2026. A strategy that treats 10 model calls as the stock Python cap is using the current source, not a stale blog.
- Passing `max_turns=None` is the documented way to remove that cap. A workflow that does so has no turn backstop from this constant.

### Gaps

- No release tag or commit SHA was resolved for the file. The read is whatever `main` served on 16 December 2026.
- The OpenAI Agents JavaScript SDK was not opened, so a different JS default is neither confirmed nor ruled out.

## What is LangGraph’s recursion-limit default on 16 December 2026?

### Takeaway

The Python library default is **10,007** super-steps, from the string `"10007"` in `DEFAULT_RECURSION_LIMIT` on `main`, and the current graph-API docs say the same number starting in version 1.1.4. LangSmith Cloud and self-hosted Agent Server document a different default, **10011**, for the same environment variable. The older default of 25 is not restated on the pages read today.

### Cited Findings

- `libs/langgraph/langgraph/_internal/_config.py` on `main` sets `DEFAULT_RECURSION_LIMIT = _DefaultRecursionLimit(getenv("LANGGRAPH_DEFAULT_RECURSION_LIMIT", "10007"))`. `ensure_config` fills `recursion_limit` with that value when no config supplies one. — [raw `_config.py` on main](https://raw.githubusercontent.com/langchain-ai/langgraph/main/libs/langgraph/langgraph/_internal/_config.py); [blob](https://github.com/langchain-ai/langgraph/blob/main/libs/langgraph/langgraph/_internal/_config.py)
- Graph API docs: “The recursion limit caps how many super-steps one run may execute. When the limit is exceeded, LangGraph raises `GraphRecursionError`. Starting in version 1.1.4, the default is 10,007 super-steps. Between 1.0.6 and 1.1.3, the default is 10,000 steps.” Override with `LANGGRAPH_DEFAULT_RECURSION_LIMIT` or a top-level `recursion_limit` key, not under `configurable`. — [Graph API overview](https://docs.langchain.com/oss/python/langgraph/graph-api)
- LangSmith Cloud Agent Server: `LANGGRAPH_DEFAULT_RECURSION_LIMIT` “Defaults to `10011`.” A per-run `recursion_limit` overrides it. — [Cloud Agent Server environment variables](https://docs.langchain.com/langsmith/env-var-cloud)
- Self-hosted Agent Server uses the same sentence and the same default, `10011`. — [Self-hosted Agent Server environment variables](https://docs.langchain.com/langsmith/env-var-self-hosted)
- Exceeding the configured limit raises `GraphRecursionError` with the message “Recursion limit of {recursion_limit} reached without hitting a stop condition.” — [pregel/main.py on main](https://github.com/langchain-ai/langgraph/blob/main/libs/langgraph/langgraph/pregel/main.py)

### Inferences

- The note’s current figure of 10,007 is the Python library default on 16 December 2026. It is not a spend cap. At one model call per super-step it still allows on the order of ten thousand model calls; a graph that packs several nodes into a super-step allows fewer model calls than that, and a graph that takes several super-steps per tool round allows fewer tool rounds.
- A deployment that only sets the library default and one that runs on Agent Server are not the same backstop: 10,007 versus 10,011. Both are large enough that a stuck loop bills until the context window or another cap stops it.
- The docs still record 10,000 as the default for versions 1.0.6 through 1.1.3. Anything older than 1.0.6 is not described on the page read today.

### Gaps

- The “previously 25” history was not re-read from a changelog or an old tag in this pass. Only the current 10,007 default, and the docs’ 10,000 window for 1.0.6–1.1.3, were checked.
- `langgraphjs` was not opened. An October 2026 docs issue claimed the JavaScript default was still 25; that file was not fetched on 16 December 2026, so the JS default is unverified.
- No line number is cited for the Python assignment. The fetched file shows the `getenv(..., "10007")` call; the blob’s line numbers were not copied out.

## What does the OpenAI pricing page show for long context on gpt-6.2-sol?

### Takeaway

The live page, read 16 December 2026, has a Context length control whose default is **Short** (up to 272,000 input tokens). The dollar cells in the server-rendered Short table are not doubled. **Long** (`context-length=long`) substitutes a rate card from the page’s own `pricing-data` script: for gpt-6.2-sol on Standard, input, cached input, and the 30-minute write are **2×** Short, and output is **1.5×** Short ($4 / $15 / $0.20 / $5, with the 12-hour write computed as 2.5× the input rate in force, so $10). The unlabeled 2× block in a flat extract of the HTML is the **Fast** speed tier at Short context, which doubles output as well. It is not the Long card.

### Cited Findings

Page: [OpenAI API pricing](https://developers.openai.com/api/docs/pricing). HTTP 200, `https://developers.openai.com/api/docs/pricing`, 624,338 bytes of HTML. No “last updated” line. Assets below were loaded from that HTML with deployment id `dpl_2q9prrip3aK8xkXWVieLAYTohHYg`.

The flagship footnote in the HTML: “Use **Short** for up to 272,000 input tokens. Above that, use **Long** where available. For GPT‑6.3 Astra, Long rates apply to the entire request.” The Context length control is a radio group. On the fetched HTML, Short is `aria-checked="true"` with `aria-label="Short: ≤272K input tokens"`, and Long is `aria-checked="false"` with `aria-label="Long: >272K input tokens"`. The selector script returns `long` only when the query parameter (default name `context-length`) equals `long`; otherwise it returns `short`. — [pricing page](https://developers.openai.com/api/docs/pricing); [PricingContextSelector.react.D8SDumBY.js](https://developers.openai.com/_astro/PricingContextSelector.react.D8SDumBY.js?dpl=dpl_2q9prrip3aK8xkXWVieLAYTohHYg)

Speed panes in the same HTML, with the `hidden` attribute on every pane except Standard: Standard, Fast, Ultrafast, Batch. The visible Standard pane’s table, which is the Short card because Long is not selected, reads:

| Model | Input | Output | Cached input | 30m write | 12h write |
| --- | --- | --- | --- | --- | --- |
| gpt-6.3-astra | $8.00 | $40.00 | $0.40 | $10.00 | $20.00 |
| gpt-6.2-sol | $2.00 | $10.00 | $0.10 | $2.50 | $5.00 |
| gpt-6.1-terra | $1.00 | $5.00 | $0.05 | $1.25 | $2.50 |
| gpt-6-luna | $0.10 | $0.50 | $0.01 | $0.125 | $0.25 |

The component that draws those rows stores Short as `[input, cachedInput, cacheWrite, output]` and, when the context is not long, displays 12-hour write as `input * 2.5` when both input and the 30-minute write are numbers. That matches the Short column ($2.00 × 2.5 = $5.00 for sol). When the context is long, the same function replaces the row with `pricing-data[tier][model]`. — [pricing.DsyAjAtt.js](https://developers.openai.com/_astro/pricing.DsyAjAtt.js?dpl=dpl_2q9prrip3aK8xkXWVieLAYTohHYg), function that sets `y=(contextLength ?? query)===long` and `a=y ? longMap[model] : {input, cachedInput, cacheWrite, output}` from the row.

Long map for Standard in that data module, gpt-6.2-sol: `input: 4`, `cachedInput: 0.2`, `cacheWrite: 5`, `output: 15`. gpt-6.3-astra: `input: 16`, `cachedInput: 0.8`, `cacheWrite: 20`, `output: 60`. gpt-6.1-terra: `input: 2`, `output: 7.5`, `cachedInput: 0.1`, `cacheWrite: 2.5`. gpt-6-luna: `input: 0.2`, `output: 0.75`, `cachedInput: 0.02`, `cacheWrite: 0.25`. — [pricing-data.Y2R97SI_.js](https://developers.openai.com/_astro/pricing-data.Y2R97SI_.js?dpl=dpl_2q9prrip3aK8xkXWVieLAYTohHYg)

Applying the component’s 12-hour formula to those long inputs gives 12-hour writes of $10 (sol), $40 (astra), $5 (terra), and $0.50 (luna).

The same data module’s other tiers for gpt-6.2-sol, which the component selects by the speed pane’s `tier` prop:

| Tier | Long input | Long output | Long cached input | Long 30m write | Long 12h write (input × 2.5) |
| --- | --- | --- | --- | --- | --- |
| standard | 4 | 15 | 0.2 | 5 | 10 |
| fast | 8 | 30 | 0.4 | 10 | 20 |
| batch | 2 | 7.5 | 0.1 | 2.5 | 5 |
| ultrafast | 12 | 45 | 0.6 | 15 | 30 |

Short Batch pane (hidden unless Batch is selected), gpt-6.2-sol: input $1.00, output $5.00, cached input $0.05, 30m write $1.25, 12h write $2.50. Short Fast pane: input $4.00, output $20.00, cached input $0.20, 30m write $5.00, 12h write $10.00. Short Ultrafast pane: input $6.00, output $30.00, cached input $0.30, 30m write $7.50, 12h write $15.00. The Fast and Ultrafast panes are `hidden` in the fetched HTML. — same pricing page HTML.

Copy strings in the context-length script: “12-hour cache writes cost 2.5× the input token price. The cache-write rate replaces the input rate for those tokens.” And: “The cache-write prices shown use the default 30-minute lifetime. Input tokens are either Input, Cached Input, or Cache Write and writes are not an additive fee.” — [PricingContextSelector.react.D8SDumBY.js](https://developers.openai.com/_astro/PricingContextSelector.react.D8SDumBY.js?dpl=dpl_2q9prrip3aK8xkXWVieLAYTohHYg)

Ultrafast footnote on the page, separate from the Long control: “Promotional Ultrafast pricing for GPT-6.2 Astra and Sol ends February 28, 2027 (Pacific time). Starting March 1, Ultrafast costs 6× the Standard rate for these models.” — [pricing page](https://developers.openai.com/api/docs/pricing)

Background sentence, still in the Standard pane, with no second price table: eligible background requests on the named models “are 30% below Standard for the 2-hour completion window and 40% below Standard for the 8-hour completion window.” — same page.

A specialized healthcare group on the same page has its own `longContextPrices`. For `gpt-6.2-sol-healthcare` in the group whose columns are input, output, and cached input, the short row is 4 / 20 / 0.2 and the long row is 8 / 30 / 0.4. That is a different SKU from `gpt-6.2-sol`. — props of `GroupedPricingTable` in the pricing HTML.

### Inferences

- For gpt-6.2-sol Standard, Long divided by the rendered Short row is input 4/2 = **2**, cached input 0.20/0.10 = **2**, 30-minute write 5/2.50 = **2**, output 15/10 = **1.5**, and 12-hour write 10/5 = **2** because 12-hour write is defined as 2.5× the input rate of the card being displayed. The same 2× input and 1.5× output pattern is what the data module stores for astra, terra, and luna on Standard, and for sol on Fast, Batch, and Ultrafast. Derived from the rows above.
- The 2× table that a markdown extract placed after the background sentence is the Fast pane: sol $4 / $20 / $0.20 / $5 / $10, which is 2× the Short Standard row on **output as well as input**. Treating that pane as Long overstates long-context output by a third ($20 instead of $15 on sol) and mislabels a speed tier as a context tier.
- Short Batch sol is half of Short Standard ($1 / $5 / $0.05 / $1.25 / $2.50). Long Batch sol is half of Long Standard ($2 / $7.50 / $0.10 / $2.50 / $5). Batch does not change the 2× / 1.5× long-context shape. Derived.
- The 15 December 2026 secondary claim of “2× input and cache rates and 1.5× output” matches this page’s Long map. The conflicting reading, that Long output is also 2×, does not match the data module. It matches the Fast Short table.
- The Astra footnote is the only sentence that says Long rates apply to the **entire request**. The price script still swaps the whole displayed row for sol when Long is selected. That is how the table is drawn. It is not, by itself, a billing rule that sol’s overflow tokens are the only ones repriced.

### Gaps

- The Long tab was not clicked in a browser. The Long dollars are what the page’s script substitutes when `context-length=long`. A client bug that ignored that map would not have been visible in the static Short HTML.
- The page does not say, for gpt-6.2-sol specifically, whether crossing 272,000 input tokens reprices the entire request or only the tokens above the threshold. It says “entire request” only for GPT-6.3 Astra.
- Background 30% and 40% discounts remain a sentence without a price table. Flex has a map in `pricing-data` for some older and smaller models; the Batch footnote says GPT-6.3 Astra, GPT-6.2 Astra, and GPT-6.2 Sol do not support Flex, and the flex object has no `gpt-6.2-sol` key.
- The March 2027 “6× Standard” Ultrafast sentence is a future promotional change. It was not applied to the Long map. Current Ultrafast Short sol is $6 / $30, which is 3× Short Standard, not 6×.

## Does the AgentTaxo PDF say that 86% of tokens are duplicated across at least two calls?

### Takeaway

**Unverified.** The PDF was not opened. OpenReview returned 403, the anthology has no local PDF, and arXiv has no paper titled AgentTaxo. The 86% sentence appears in secondary articles and was not accepted from them. The workshop abstract does not contain the figure.

### Cited Findings

- ML Anthology lists “AgentTaxo: Dissecting and Benchmarking Token Distribution of LLM Multi-Agent Systems,” Qian Wang, Zhenheng Tang, Zichen Jiang, Nuo Chen, Tianyu Wang, and Bingsheng He, as ICLR 2025 Workshops: FM-Wild. The abstract says duplicated tokens are a major contributor to multi-agent cost, called a “communication tax,” and that the taxonomy splits roles into Planner, Reasoner, and Verifier. The abstract text on that page does not contain “86” or “eighty-six.” The page links a PDF via OpenReview forum `0iLbiYYIpC`. — [ML Anthology](https://mlanthology.org/iclrw/2025/wang2025iclrw-agenttaxo/)
- `https://openreview.net/pdf?id=0iLbiYYIpC` and `https://openreview.net/pdf/00155ef7217ede460f86b584a584d95fc6669b75.pdf` (the anthology `citation_pdf_url`) both returned **HTTP 403**. `https://api2.openreview.net/notes?id=0iLbiYYIpC` and `https://api.openreview.net/notes?forum=0iLbiYYIpC` also returned 403. The forum HTML fetch was refused with 403. A guessed anthology path `.../wang2025iclrw-agenttaxo.pdf` returned **404**.
- arXiv API query `ti:AgentTaxo` on 16 December 2026 returned `totalResults` 0. — [arXiv API](https://export.arxiv.org/api/query?search_query=ti:AgentTaxo&max_results=3)
- Semantic Scholar’s paper search returned **HTTP 429**.
- Two secondary pages state the 86% figure and cite the workshop paper. They are not the PDF. HackerNoon, 7 August 2026: “the share of tokens repeated across at least two model calls reaches 86%.” Fastio, 29 July 2026: “inter-agent communication protocols consume up to 86% of the total token budget on redundant conversation history.” Those two wordings are not the same claim (a share of tokens that appear in at least two calls, versus up to 86% of the budget spent on redundant history). — [HackerNoon](https://hackernoon.com/token-debt-is-the-new-technical-debt); [Fastio](https://fast.io/resources/multi-agent-autogen/)
- The author’s homepage links the title to OpenReview `0iLbiYYIpC` and, in the snippet retrieved, places the work at the ICML 2025 Multi-Agent Systems workshop. Google Scholar’s snippet says “ICML 2025 MAS Workshop, 2025.” The ICML 2025 workshop page lists the same title. — [Qian Wang homepage](https://persdre.github.io/); [ICML 2025 workshop 39955](https://icml.cc/virtual/2025/workshop/39955)

### Inferences

- Nothing in the sources that were actually opened confirms or rejects “86% of tokens duplicated across at least two calls.” Using the figure in a token-spend strategy would be relying on HackerNoon or Fastio, and those two already paraphrase it differently.
- The venue label is also unsettled without the PDF: the anthology record says ICLR 2025 FM-Wild, and the author page plus the ICML workshop index say ICML 2025 MAS. Both point at the same OpenReview id. That does not identify which PDF a blog quoted.

### Gaps

- The PDF itself. OpenReview blocked the download. No arXiv copy was found. Until a PDF is read, the 86% claim stays unverified, and so does which workshop version it would have come from.

## Is there a measured “speak only on disagreement” result other than Zhang et al. 2612.20577 and AgentPrune?

### Takeaway

Yes, with a narrow reading. One search found **S²-MAD** (Zeng et al., arXiv:2502.04790), whose conditional-participation rule is: debate when viewpoints diverge, and **remain silent when outputs align**. Against full multi-agent debate, the paper’s Table 1 shows large token cuts. The headline 94.5% is the whole S²-MAD system versus MAD, not an ablation of the silence rule alone, and the abstract’s “degradation below 2%” does not hold for every accuracy cell in that table. The same search’s other close hit, Diversity-Aware Retention, keeps disagreeing messages and does not publish a token-reduction percentage in the sections read.

### Cited Findings

- S²-MAD, Yuting Zeng and coauthors, arXiv HTML of 2502.04790. Section 3.2, Conditional Participation Module: “Agents actively engage in debate when divergent viewpoints exist within or among groups… Conversely, if all outputs align consistently without variation, agents will opt to remain silent rather than contribute redundant information.” The decision uses a similarity check (main results: regular-expression answer match; alternative: embedding cosine), a redundancy filter, and that participation rule, inside grouped debate with a forgetting mechanism that keeps the previous round. — [arXiv HTML](https://arxiv.org/html/2502.04790)
- Abstract: “compared to MAD, our approach achieves an impressive reduction of up to 94.5% in token costs while maintaining performance degradation below 2.0%.” Section 4.2 repeats “94.5%, 84.2%, 92.4%, 83.6% and 88.7% on the five datasets respectively compared to MAD,” and “up to 90.2%” versus S-MAD and “up to 87.0%” versus Group Debate. — [same HTML](https://arxiv.org/html/2502.04790)
- Table 1, GPT-4-0613, setting (5, 4) meaning 5 agents and 4 rounds. Columns are accuracy (%) and tokens (thousands):

| Dataset | MAD accuracy | MAD tokens (k) | S²-MAD accuracy | S²-MAD tokens (k) |
| --- | --- | --- | --- | --- |
| GSM8K | 93.3 ± 0.01 | 50.4 ± 0.19 | 94.2 ± 0.00 | 2.78 ± 0.16 |
| MATH | 78.7 ± 0.00 | 70.9 ± 0.20 | 77.3 ± 0.01 | 11.2 ± 0.79 |
| MMLU | 90.8 ± 0.00 | 61.7 ± 0.09 | 88.1 ± 0.01 | 4.71 ± 0.35 |
| GPQA | 59.7 ± 0.01 | 109.6 ± 5.22 | 60.8 ± 0.04 | 27.1 ± 9.5 |

Arithmetic is blank for GPT-4 because a single GPT-4 pass already scored 100%, as the setup section says. — [Table 1](https://arxiv.org/html/2502.04790)

- This paper is arXiv:2502.04790. It is not Zhang et al. arXiv:2612.20577, and it is not AgentPrune. S-MAD (Li et al., arXiv:2406.11776) is one of its baselines, a sparse topology, not the silence rule.
- The same search returned Diversity-Aware Retention (DAR), arXiv:2603.20640. At each round it selects responses that maximally disagree with each other and with the majority vote, and broadcasts that subset. If there is no meaningful disagreement, “the system falls back to standard debate without filtering” and retains all responses. The abstract and the sections read describe accuracy gains and do not state a token-reduction percentage. — [arXiv abstract](https://arxiv.org/abs/2603.20640); [arXiv HTML](https://arxiv.org/html/2603.20640)

### Inferences

- Derived from Table 1, GPT-4-0613, (5, 4), not from the prose percentages: GSM8K token cut (50.4 − 2.78) / 50.4 = **94.5%**, accuracy 93.3 to 94.2. MATH (70.9 − 11.2) / 70.9 = **84.2%**, accuracy 78.7 to 77.3 (−1.4 points). MMLU (61.7 − 4.71) / 61.7 = **92.4%**, accuracy 90.8 to 88.1 (−2.7 points). GPQA (109.6 − 27.1) / 109.6 = **75.3%**, accuracy 59.7 to 60.8. The first three prose percentages match this GPT-4 row. The prose “83.6%” does not match this GPQA cell. Llama-3.1-8B GPQA in the same table is 117.5k to 19.3k, (117.5 − 19.3) / 117.5 = **83.6%**, and GPT-3.5 Arithmetic is 20.3k to 2.29k = **88.7%**. The “respectively” sentence is therefore not one model’s five cells.
- The abstract’s “degradation below 2.0%” is the authors’ summary. It is false for the GPT-4 MMLU cell, which drops 2.7 points. A strategy that cites “94.5% fewer tokens and less than 2% quality loss” is using the abstract, not every row of Table 1. The GSM8K GPT-4 cell is the one where both parts of that summary hold.
- The token cut cannot be booked to the silence rule by itself. Table 1 compares the full system (grouping, redundancy filter, conditional silence, and previous-round memory) with full debate. No row read here turns only the silence module on and off.
- DAR is a different mechanism: agents still speak, and a filter decides which prior messages the next round hears. It is not a measured speak-only-on-disagreement cost result in the pages read.

### Gaps

- No ablation in the sections read isolates “remain silent if you agree” from grouping and from the redundancy filter.
- DAR’s HTML was not searched end to end for a token table. The abstract and the method and conclusion sections that were read do not give one. A token number may exist in a figure that was not extracted.
- Think-Before-Speak (arXiv:2606.03137), also in the search, models willingness to speak in a social simulation. It was not used. It does not report a token cost against a debate baseline in the abstract that was returned.
- One search was run, as asked. A second query was not run, so a closer paper under a different title can still exist. Zhang et al. arXiv:2612.20577 was not opened and was not used.
