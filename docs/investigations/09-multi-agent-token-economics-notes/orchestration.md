# Orchestration topology, stopping rules, and token spend

Scope: published and official sources through 16 December 2026 on how workflow shape and stop rules change token use relative to quality. Model-router algorithms and prompt-cache price rules are out of scope. A topology is noted as hard to cache only when the prompt pattern makes a shared prefix unlikely. Numbers below are copied from the cited source. Chart readings are labeled as such. Formulas in Inferences are derivations, not published laws.

## What token-scaling behavior is reported or can be derived for each topology?

### Takeaway

Independent samples (one model, many draws, then a vote) scale about linearly in calls and tokens and sublinearly in accuracy. Social topologies that paste every peer’s last turn into every next prompt scale much worse than linear, which is why several papers switch to a summary once the agent count hits about five. A fixed pipeline or a hierarchy can cost more tokens than a single agent even when it writes better code, and a hierarchy can also cost more and score worse.

### Cited Findings

**Single agent with tools (ReAct-style).**

- On Gemini 2.5 Flash, a single ReAct trajectory averaged 3,720 tokens/task on GSM8K (75.7% accuracy), 3,508 on FEVER (62.2%), and 9,162 on HotPotQA (38.3%). Three seeds; GSM8K N=1,015 per seed; HotPotQA and FEVER N=500 per seed. — [What Moves the Pareto Frontier in Tool-Using Agents?](https://aclanthology.org/2026.acl-srw.82.pdf)
- Extra compute on a tool agent usually re-runs a whole thought–action–observation trajectory and re-encodes the growing observation history, so cost grows faster than in tool-free chain-of-thought. — [same paper](https://aclanthology.org/2026.acl-srw.82.pdf)
- In a June 2025 LangChain comparison, single-agent token use rose as distractor domains were added, while supervisor and swarm token use stayed flat. The post describes the direction and does not print a token table. — [Benchmarking Multi-Agent Architectures](https://www.langchain.com/blog/benchmarking-multi-agent-architectures)

**Sequential pipeline.**

- MetaGPT’s software-company SOP (product manager → architect → project manager → engineer → QA), with structured documents instead of chat, used 31,255 tokens on the SoftwareDev comparison versus 19,292 for ChatDev and 24,613 for MetaGPT without executable feedback. Productivity, defined as tokens per line of code, was 124.3 (MetaGPT), 126.5 (without feedback), and 248.9 (ChatDev). Executability was 3.75 out of 4 for MetaGPT. — [MetaGPT, ICLR 2024](https://proceedings.iclr.cc/paper_files/paper/2024/file/6507b115562bb0a305f1958ccc87355a-Paper-Conference.pdf)
- On automated unit-test generation (TestEval, Claude Sonnet 4, 30 tasks, 270 runs), a sequential multi-agent pattern had a 92.2% success rate at 0.089 USD/task. A single agent had 81.1% at 0.083 USD/task. The authors say this is one model, one benchmark, and prompts that were not tuned per architecture. — [Chalmers thesis, 2023–2026 review plus experiment](https://odr.chalmers.se/server/api/core/bitstreams/b34c2bd8-5032-4f7c-82c6-6d70ce7296de/content)

**Hierarchical manager–worker.**

- In that same unit-test experiment, the hierarchical pattern had the lowest success rate (54.4%), the highest median latency (142.37 s), and the highest mean cost (0.308 USD/task). Qualitative review attributed failing hierarchical tasks to a supervisor information bottleneck (100% of that architecture’s failing tasks). — [same thesis](https://odr.chalmers.se/server/api/core/bitstreams/b34c2bd8-5032-4f7c-82c6-6d70ce7296de/content)
- LangChain’s June 2025 benchmark found the supervisor used more tokens than the swarm on the same tasks, and scored slightly worse, because the supervisor rewrites sub-agent answers instead of letting them answer the user. No token counts are printed. — [LangChain blog](https://www.langchain.com/blog/benchmarking-multi-agent-architectures)
- Du et al. switched from concatenating peer answers to a ChatGPT summary once they used five or more debating agents, because concatenation hit the context limit. — [Multiagent Debate, ICML 2024 PDF](https://raw.githubusercontent.com/mlresearch/v235/main/assets/du24e/du24e.pdf); [arXiv HTML](https://arxiv.org/html/2305.14325)

**Parallel fan-out (independent samples, then a vote).**

- Agent Forest generates N answers from the same query and picks the one with the highest cumulative similarity (frequency for closed answers, BLEU for open-ended code). The authors state that token use rises in proportion to the number of agents. A single “Ours” sample used 235 ± 54 tokens on GSM8K (GPT-3.5-Turbo ablation table; mean ± reported spread). They scale N to 40, except when the inner method is debate, which they cap at N=10 “due to the significant computational overhead introduced by the communication architecture.” — [More Agents Is All You Need](https://arxiv.org/html/2402.05120v2)
- At N=40 versus one sample: Llama2-13B GSM8K 0.35 → 0.59, MATH 0.03 → 0.09; Llama2-70B GSM8K 0.54 → 0.74, MATH 0.05 → 0.11; GPT-3.5-Turbo GSM8K 0.73 → 0.85, MATH 0.29 → 0.39, HumanEval 0.67 → 0.73. Gains are larger on harder tasks and weaker models (relative GSM8K gain 69% for Llama2-13B vs 16% for GPT-3.5; relative MATH gain 200% vs 34%). Figure 1: an ensemble of about 15 Llama2-13B samples matches one Llama2-70B sample on GSM8K. — [same paper](https://arxiv.org/html/2402.05120v2)
- Self-consistency is the same shape restricted to chain-of-thought paths. PaLM-540B, 40 paths: GSM8K 56.5% → 74.4%, SVAMP 79.0% → 86.6%, AQuA 35.8% → 48.3%. The paper’s reported self-consistency numbers are means over 10 runs of 40 samples. — [Self-Consistency, ICLR 2023 PDF](https://sites.ualberta.ca/~daes/papers/iclr23b.pdf); [arXiv v2](https://arxiv.org/pdf/2203.11171v2)

**Debate (each agent reads the others).**

- Main published table, chatGPT, 3 agents, 2 rounds: arithmetic 81.8 ± 2.3% (debate) vs 67.0 ± 4.7% (single) vs 72.1 ± 4.5% (single-agent reflection) vs 75.0 ± 3.9% (majority). Grade-school math 85.0 ± 3.5 vs 77.0 ± 4.2 vs 75.0 ± 4.3 vs 81.0 ± 3.9. Chess pawn score 122.9 ± 7.6 vs 91.4 ± 10.6. — [ICML 2024 PDF, Table 1](https://raw.githubusercontent.com/mlresearch/v235/main/assets/du24e/du24e.pdf)
- The arXiv HTML of the same paper prints a different majority baseline on arithmetic (69.0 ± 4.6) and a slightly different chess majority (102.2 ± 6.2). Debate and single-agent cells match the ICML table. Treat the ICML PDF as the published table. — [arXiv HTML](https://arxiv.org/html/2305.14325)
- On arithmetic, accuracy rose with both agent count (debate length fixed at 2) and round count (agents fixed at 3). Rounds beyond four matched four rounds. The paper does not print a numeric table for that curve; the claim is in the text. They used 3 agents and 2 rounds for the main benchmarks because of cost. — [arXiv HTML](https://arxiv.org/html/2305.14325)
- At a matched budget (GPT-3.5, cap of 20 queries or 10k tokens), chain-of-thought self-consistency beat multi-agent debate (6 agents × 3 rounds = 18 queries) and Reflexion (up to 10 trials, 19 queries) on GSM8K, MATH, and the other sets in that study except HotpotQA, where self-consistency only matched them. After the first round, debate’s gain per extra query shrank, while tokens per round jumped because every agent reads the previous conversation. Answer entropy fell across debate rounds; independent samples did not. — [Reasoning in Token Economies](https://arxiv.org/html/2406.06461v3)
- A 30 July 2026 re-test on Qwen2.5 1.5B–7B (150 questions, GSM8K and MATH-500, budgets matched on realized tokens) found that the three methods which spend budget re-reading their own work — Self-Refine, forced Reflexion, and multi-agent debate — landed below the equal-cost sampling baseline in 16 of 16 comparisons. Debate lost less than the self-critique methods. — [Sample More, Reflect Less](https://arxiv.org/html/2607.28576v1)

**Voting versus debate as a communication tax.**

- Integrating Agent Forest with debate sometimes failed on Llama2-13B and Llama2-70B. The authors attribute that to noise from agents quoting each other. Standalone sampling (N=40) beat standalone debate on GSM8K for Llama2-13B (0.59 vs debate 0.38). — [More Agents Is All You Need, Table 3](https://arxiv.org/html/2402.05120v2)

**Generator–verifier and search (not a chat among roles).**

- Tree of Thoughts on Game of 24 (100 hard games, GPT-4, BFS, depth 3, beam b=5, 3 value samples per thought): success 74% at 5.5k completion / 1.4k prompt tokens and $0.74 per case. Best-of-100 chain-of-thought: 49% at 6.7k / 2.2k and $0.47. Best-of-100 direct IO: 33% at 1.8k / 1.0k and $0.13. CoT-SC with k=100 scored 9.0%; ToT with b=1 scored 45%. — [Tree of Thoughts](https://arxiv.org/html/2305.10601v2)
- On the same game, GPT-4 generation plus GPT-3.5 evaluation scored 64%; GPT-3.5 generation plus GPT-4 evaluation scored 31%; GPT-3.5 ToT scored 19%. The bottleneck was proposing thoughts, so a cheaper evaluator kept most of the score. — [same paper, Appendix B](https://arxiv.org/html/2305.10601v2)
- Creative writing ToT (b=5) used about 4k / 2.9k tokens and $0.32 per case versus about 0.9k / 0.4k and $0.06–$0.07 for IO or CoT, roughly 5× completion tokens. — [same appendix](https://arxiv.org/html/2305.10601v2)

**Fixed communication graphs (manuscript, not yet a journal version).**

- Gladstone and Brashears, manuscript under review at npj Complexity, stateless LLM agents, simple constraint tasks, round cap 5: wheel and tiered hierarchy averaged 3.7 rounds and 10,220 tokens; circle and all-channel averaged 5.0 rounds and 23,411 tokens (Welch t = 8.88, df = 24.2, p < 0.001, d = 2.81). Circle and all-channel hit the round cap on every simple trial, so the 1.3-round gap is descriptive. The chain also hit the cap and averaged 14,299 tokens. A three-node lattice finished in 3 rounds and about 1,900 tokens. The authors say these are system-level costs, not costs normalized by node count. Tiered hierarchy accuracy was 1.00 on the sampled simple trials; all-channel was correct on 1 of 10. On complex tasks, topology differences in quality were not statistically resolved. — [manuscript PDF](https://graystoneindustries.co/papers/communication-topology-shapes-collective-problem-solving-in-networks-of-machine-agents.pdf)

**Survey caveat.**

- Li, Xiong, and coauthors (NUS and others) argue that topology, runtime, and learned-workflow papers do not share a cost definition, so their savings percentages should not be pooled into one ranking. — [Efficiency in LLM Multi-Agent Systems: A Survey](https://lexiang-xiong.github.io/Awesome-Efficient-MAS/assets/Efficiency_LLM_MAS_Survey.pdf)

### Inferences

- **Independent vote (self-consistency, Agent Forest, best-of-N without a learned verifier).** Derivation. Assumptions: N independent calls; each call sends the same prompt of P tokens and returns about L output tokens; the vote itself is negligible. Total tokens ≈ N(P + L). Calls = N. Accuracy is concave in N on the tasks where authors plot it (see next section). The shared prefix is the same on every call, so this shape is the easiest of the set to cache. Debate is the opposite: round t’s prompt contains other agents’ round t−1 text, so prefixes diverge.
- **Full-transcript debate.** Derivation. Assumptions: n agents, r rounds; each message is L tokens; each agent is shown every other agent’s previous message and not a summary. Round 1 costs about n(P + L). Each later round costs about n(P + (n − 1)L + L) if only the last round is pasted, i.e. order n²L per round. If the full history is pasted, L grows with the round and the bill is worse than quadratic. This matches Du et al. hitting a context error at n ≥ 5 and switching to a summary. With a summary of S tokens instead of (n − 1) messages, later rounds fall back to about n(P + S + L), linear in n.
- **Sequential pipeline of m roles that each re-read upstream artifacts.** Derivation. Tokens ≈ Σ_i (P_i + A_i + L_i), where A_i is the artifact passed in. MetaGPT’s higher total tokens and lower tokens-per-line are what this predicts: each role re-reads a growing spec, and the spec causes more code, so the ratio can improve while the bill rises.
- **Hierarchical manager.** Derivation. Add one manager call per worker turn that reads worker outputs and writes a translation or plan. LangChain’s supervisor-versus-swarm gap is this term. It is avoided when workers write the user-facing answer (swarm) or write into a shared artifact the next role reads once (MetaGPT publish/subscribe).
- **Parallel fan-out with a shared artifact and no peer chat.** Derivation. Tokens ≈ Σ_workers (P_w + L_w) + one aggregator call. Google ADK’s ParallelAgent matches this: branches do not receive each other’s conversation, only session state. Cost is linear in workers and does not grow with rounds unless a loop wraps the fan-out.
- **When parallel samples beat another role.** On GSM8K-like tasks with a checkable answer, N independent samples beat a debate or a self-critique that spends the same tokens re-reading prior text (Wang et al. 2024 budget paper; the 2026 Qwen re-test). On Game of 24, a search with a proposal and a value step beat 100 independent chains (74% vs 49%) at similar completion-token count, so the “just sample more” rule fails when one greedy chain almost never solves the item (CoT-SC k=100 was 9%).

### Gaps

- No published formula of the form “tokens = f(agents, rounds)” is fitted across topologies. The expressions above are derivations from the communication pattern, checked against the papers’ qualitative cost comments.
- Intermediate self-consistency accuracies at k = 5, 10, 20 for PaLM-540B GSM8K are plotted, not tabulated. Secondary blogs digitize that figure; those digits are not used here.
- Du et al.’s agent-count and round-count curves are figures without a data table. The text says “monotonic” and “flat after four rounds” on arithmetic only.
- The Gladstone token counts are from an under-review manuscript with small per-cell samples (often 10 trials) and unequal node counts. They are not a settled benchmark.
- The efficiency survey PDF does not, in the sections read here, give one cross-paper token curve.

## What do papers say about the optimal number of debate rounds, vote samples, or revision passes before returns flatten?

### Takeaway

Authors who publish a curve tell you to stop early: about 5–10 self-consistency paths for most of the gain they measured, about 2 debate rounds as the cost/quality default and 4 as the point where arithmetic stopped improving, and one light revision rather than a long self-critique when the only signal is the model’s own opinion. Search beams help at small budgets on medium-hard math and then overfit the verifier.

### Cited Findings

**Vote samples k (self-consistency).**

- The self-consistency paper varies the number of paths over {1, 5, 10, 20, 40} and says a higher count keeps helping, but the conclusion tells practitioners to start at 5 or 10 paths “to realize most of the gains” because “in most cases the performance saturates quickly” (their Figure 2, LaMDA-137B). Headline operating point they actually report in tables is 40 paths. PaLM-540B GSM8K moves from 56.5% (greedy) to 74.4% (40 paths), +17.9 points. They do not print the 5/10/20-path PaLM numbers in the text. — [ICLR PDF, conclusion and Figure 2 caption](https://sites.ualberta.ca/~daes/papers/iclr23b.pdf)
- Agent Forest still reports its main table at N=40 “to ensure maximum gains,” and shows smaller models catching larger ones near N=15–20 on GSM8K (Figure 1 caption). Gains then taper when the task is made so hard the model’s answers are usually wrong: on synthetic arithmetic, relative gain rose with integer range I and fell again at I=400. Voting cannot repair a systematic error; it amplifies the most common answer. — [More Agents Is All You Need](https://arxiv.org/html/2402.05120v2)
- On a 500-problem MATH subset, majority vote over final answers leveled off near 69.6% by N=1860 (the table’s best-of-1860 cell). A process reward model kept rising, to 78.2% at the same N. An outcome reward model reached 72.4%. The figure’s chart readings (not a printed table) put majority near 63.5% at N=10, 69.2% at N=100, and 69.6% at N=1000. — [Let’s Verify Step by Step, ICLR 2024](https://proceedings.iclr.cc/paper_files/paper/2024/file/aca97732e30bcf1303bc22ac3924fd16-Paper-Conference.pdf); [arXiv HTML](https://arxiv.org/html/2305.20050v1)

**Debate rounds.**

- Arithmetic, 3 agents: performance rose with rounds and additional rounds above four matched four rounds. Main experiments use 2 rounds. — [arXiv HTML](https://arxiv.org/html/2305.14325)
- Per-token perplexity on arithmetic falls across four rounds (Figure A2). The figure is a chart; extracted readings are about 0.28, 0.26, 0.21, 0.21. The paper’s point is that later rounds make the model more confident, not that they keep adding correctness. The same appendix notes debates sometimes converge on the wrong answer. — [ICML PDF appendix](https://raw.githubusercontent.com/mlresearch/v235/main/assets/du24e/du24e.pdf)
- Longer prompts that slow agreement reached a higher GSM8K score by round 4 than short prompts (Figure 10 / Figure 12 depending on version). That is a quality effect of refusing early consensus, paid for with more tokens. — [ICML PDF](https://raw.githubusercontent.com/mlresearch/v235/main/assets/du24e/du24e.pdf)
- Matched-budget debate: with 6 agents, the first round is identical to sampling 6 times. From round 2, debate gained less per query than spending those queries on new independent samples, and each round cost more tokens because of the growing transcript. — [Reasoning in Token Economies, §5.1](https://arxiv.org/html/2406.06461v3)
- Summarizing the other agents instead of pasting them, at 3 agents and 2 rounds, raised GSM8K from 85.0 to 87.0 and MMLU from 71.1 to 73.0. — [ICML PDF appendix](https://raw.githubusercontent.com/mlresearch/v235/main/assets/du24e/du24e.pdf)

**Revision passes.**

- Snell et al. on MATH with PaLM 2-S* models finetuned to revise and to verify: the compute-optimal mix of sequential revisions versus parallel samples beat plain best-of-N while using about 4× less test-time compute on the revision plot in Figure 1. Easy items benefit more from revising a promising draft; hard items benefit more from new independent samples. On the hardest bin, extra test-time compute barely moved accuracy. — [Scaling LLM Test-Time Compute Optimally](https://arxiv.org/html/2408.03314)
- Beam search against a process reward model beat best-of-N at low generation budgets (they sweep up to 256). At higher budgets the beam’s advantage disappeared and often reversed. By difficulty, with budgets 4, 16, 64, and 256 and beam width 4: bins 1–2 (easy) showed beam over-optimization; bins 3–4 (medium) showed the beam ahead of best-of-N; bin 5 showed little progress for either. Lookahead search, costed as N×(k+1) generations, underperformed at the same generation budget. — [same paper, Figure 3](https://arxiv.org/html/2408.03314)
- The ICLR version states that querying the verifier adds a 2× overhead, which they include in the comparison. — [ICLR 2025 PDF](https://proceedings.iclr.cc/paper_files/paper/2025/file/1b623663fd9b874366f3ce019fdfdd44-Paper-Conference.pdf)
- On Qwen2.5 from 1.5B to 7B, Self-Refine and a forced Reflexion loop stayed below equal-token repeated sampling. At 7B the gaps that cleared their corrected tests were about 3.6 to 10.1 points (Self-Refine GSM8K −3.6, MATH-500 −6.3; forced Reflexion GSM8K −5.5, MATH-500 −10.1). Published Reflexion, which retries only when the model says it was wrong, never retried on the 1.5B model: it judged every answer correct and collapsed to one chain of thought. — [Sample More, Reflect Less](https://arxiv.org/html/2607.28576v1)
- Reflexion as used in the 2026 tool-agent study allows up to 7 trials. Token use correlated with trial count at r = 0.939 and correlated negatively with correctness. The expensive tail is mostly wrong answers that hit the cap. The study stops retries with ground truth, so both accuracy and token counts are optimistic relative to deployment. — [Pareto frontier paper, §3.7](https://aclanthology.org/2026.acl-srw.82.pdf)
- Wang et al. (token economies) also found Plan-and-Solve and Least-to-Most mostly inherit their gains from the extra budget; once self-consistency is given the same budget, it matches or beats them, except HotpotQA where Plan-and-Solve plus self-consistency wins. Progressive-hint prompting, which feeds the last answer in as a hint, was the worst of that set. — [Reasoning in Token Economies, §4.2](https://arxiv.org/html/2406.06461v3)

**Where the curve bends, by task.**

| Knob | Task and model | Bend reported by the authors | Source |
| --- | --- | --- | --- |
| Self-consistency paths | Arithmetic and commonsense, LaMDA-137B; advice also given generally | Start at 5 or 10; tables use 40; “saturates quickly” | [Self-Consistency](https://sites.ualberta.ca/~daes/papers/iclr23b.pdf) |
| Majority vote N | 500 MATH problems, their generator | Majority near its ceiling by N=100 (~69%) and flat by N=1860 at 69.6%; PRM still rising | [Let’s Verify Step by Step](https://arxiv.org/html/2305.20050v1) |
| Ensemble N | GSM8K, Llama2 and GPT-3.5 | Smaller model catches the next model size near N=15–20; they still tabulate N=40 | [More Agents Is All You Need](https://arxiv.org/html/2402.05120v2) |
| Debate rounds | Arithmetic, 3 chatGPT agents | Flat after 4 rounds; main results use 2 | [Multiagent Debate](https://arxiv.org/html/2305.14325) |
| Debate vs new samples | GSM8K and MATH, GPT-3.5, 6 agents | Gain per query drops at round 2 relative to self-consistency | [Token Economies](https://arxiv.org/html/2406.06461v3) |
| PRM beam vs best-of-N | MATH, PaLM 2-S* | Beam ahead at small budgets and on bins 3–4; best-of-N ahead on easy items once the budget is large (4, 16, 64, 256) | [Snell et al.](https://arxiv.org/html/2408.03314) |
| ToT beam b | Game of 24, GPT-4 | b=1 already 45%; b=5 is 74%; best-of-100 CoT is 49%. No b>5 curve | [Tree of Thoughts](https://arxiv.org/html/2305.10601v2) |
| Reflexion trials | FEVER, HotPotQA, GSM8K, Gemini 2.5 Flash | Up to 7; cost tracks trials; wrong items exhaust the cap | [ACL 2026 SRW](https://aclanthology.org/2026.acl-srw.82.pdf) |
| Self-Refine rounds | GSM8K and MATH-500, Qwen 1.5B–7B | Three criticism rounds (seven model calls in their description of the method) lose to sampling at the same token cost | [Sample More, Reflect Less](https://arxiv.org/html/2607.28576v1) |

### Inferences

- A practical stop for a checkable short-answer task is: draw 5–10 independent samples, vote, and spend further budget on a verifier or a new sample rather than a third debate round. That is the overlap of Wang et al. 2023 (start at 5–10), Du et al. (flat after 4 rounds, and they themselves ship 2), and the 2024 budget paper (round 2 already loses to more samples).
- Add a critic when the critic has a signal the generator does not already have: a process reward model (Lightman: +8.6 points over majority at N=1860), generated unit tests (next section), or tool evidence (FEVER). Do not add a critic that is the same weak model asked “are you sure?” (1.5B Reflexion never fired; self-refine loses at equal tokens through 7B).
- Parallel samples beat another agent role when the base rate of a correct sample is high enough that the mode is often right (Agent Forest’s difficulty analysis) and the alternative role would condition on the other samples, which reduces diversity (debate entropy drop). They lose when one sample is almost never correct and intermediate states can be pruned (Game of 24).

### Gaps

- No paper in this set states a universal optimal k. The bend depends on task difficulty and on whether the most common answer is correct.
- Du et al. do not give the arithmetic accuracy at round 4 as a printed number, only that further rounds match it.
- Snell’s 4× compute claim is for finetuned PaLM 2-S* revision and PRM models on MATH, not for an off-the-shelf chat model judging itself.
- The 2024 token-economies paper uses 100 questions per dataset and no confidence intervals. The 2026 re-test says differences under about 5–6 points would not have been distinguishable there. Both are cited; the later paper is the one with intervals.

## When does a verifier or unit-test loop cost less per correct answer than another full agent?

### Takeaway

Separate two mechanisms. Test-time compute ranks completed samples with a verifier, a process reward model, or executed tests, and does not require agents to talk. Social multi-agent chat spends tokens on messages about the work. A cheap check that reuses one trajectory (one revision, or generated tests that filter a pool) often beats launching another full agent. A critique loop that re-runs the whole trajectory, especially without a real pass/fail signal, often costs more per correct answer than the single agent it is trying to beat.

### Cited Findings

**Test-time compute, not a conversation.**

- Lightman et al. score finished solutions. Best-of-1860 on 500 MATH problems: process reward model 78.2%, outcome reward model 72.4%, majority vote 69.6%. The PRM is one forward pass over the solution; the score is the product of per-step correctness probabilities. Weighted voting on top of the PRM did not noticeably help. This is selection among samples, not agents debating. — [Let’s Verify Step by Step](https://arxiv.org/html/2305.20050v1)
- Snell et al. treat best-of-N, sequential revision, beam search, and lookahead as ways to spend a generation budget against a verifier. Beam search wins at small budgets on medium MATH items and then overfits the process reward model. They are explicit that this is inference-time search, not a multi-agent system. — [Snell et al.](https://arxiv.org/html/2408.03314)
- Ma et al. generate N=200 code solutions and M=100 unit tests (HumanEval Plus, bootstrap over subsets). More unit tests improved the reward signal. With GPT-4o writing tests, they report gains of 11% for Llama3-8B and 5% for Llama3-70B in that scaling plot. One subplot got worse as test-time compute grew, which they align with Cobbe et al.: extra samples can include adversarial programs that pass a weak verifier. Their trained 8B test generator (CodeRM-8B) later matched a 70B test generator and, on HumanEval Plus, added 18.43 points for Llama3-8B, 4.95 for Llama3-70B, and 3.42 for GPT-4o-mini under unit-test majority voting. Dynamic allocation of tests by predicted difficulty added up to about 0.5 points on MBPP Plus at a fixed budget. — [Dynamic Scaling of Unit Tests for Code Reward Modeling](https://arxiv.org/html/2501.01054)

**Social or single-agent critique versus another full trajectory.**

- Gemini 2.5 Flash, tokens per correct instance (their definition: average tokens per correct instance, so failures’ tokens are in the numerator). GSM8K: ReAct 4,914 tokens/correct at 75.7% and 3,720 tokens/task; TCAR (post-hoc revision of the existing trajectory) 5,531 tokens/correct at 85.9% and 4,752 tokens/task (+10.2 points); Reflexion 6,702 at 84.7% and 5,676 tokens/task; majority vote 14,443 at 79.2% and 11,434 tokens/task; CoT-SC 15,909 at 87.7% and 13,945 tokens/task (3.75× ReAct tokens/task for +12.0 points). So on this math set, one revision pass bought most of the accuracy of many extra trajectories at a fraction of the tokens per correct answer. — [Pareto frontier paper, Table 1](https://aclanthology.org/2026.acl-srw.82.pdf)
- Same paper, FEVER (tool-heavy evidence): ReAct 5,676 tokens/correct at 62.2% and 3,508 tokens/task; TCAR 9,455 at 63.7% and 5,996 tokens/task; CoT-SC 22,550 at 66.7% and 15,037 tokens/task (+4.5 points at a similar multiplier to its GSM8K multiplier); Reflexion 23,972 at 78.4% and 18,715 tokens/task. Reflexion is the accuracy leader and a worse cost-per-correct than ReAct, even with ground-truth early stop. The authors’ low-budget regime is “stay with one pass”; a few thousand extra tokens is where a light revision sits; repeating tool trajectories is dominated over a wide budget range. — [same paper](https://aclanthology.org/2026.acl-srw.82.pdf)
- HotPotQA: ReAct 23,974 tokens/correct (38.3%, 9,162/task); Reflexion 101,310 (46.0%, 46,567/task); CoT-SC 83,453 (42.8%, 35,398/task). Multi-sample aggregation multiplies tool trajectories for a few points. — [same table](https://aclanthology.org/2026.acl-srw.82.pdf)
- Equal-token comparison on small models: asking the model to pick the best of eight samples lost to counting those same eight answers, by 8.0 and 11.3 points at 1.5B and by 2.0 and 1.3 points at 7B (the 7B gap is not distinguishable from zero). Best-of-N also re-reads the samples, at 1.25–1.42 input tokens per output token, versus 0.22–0.37 for the vote, which only sends the question. — [Sample More, Reflect Less](https://arxiv.org/html/2607.28576v1)
- Tree of Thoughts’ own cost table is the clearest case of a verifier-guided search beating another full sample: 74% at 5.5k completion tokens versus 49% for 100 independent CoT samples at 6.7k completion tokens, on Game of 24. — [Tree of Thoughts, Table 7](https://arxiv.org/html/2305.10601v2)
- A survey of process reward models notes that scoring every step costs multiple passes per candidate, which is why outcome reward models are preferred when the goal is throughput. — [A Survey of Process Reward Models](https://arxiv.org/pdf/2510.08049v3)
- Staged code verification (cheap filters, then an outcome reward model, full tests only for survivors) is reported to move the accuracy–throughput frontier: one result in that paper is 11.64× throughput at a cost of 8.26% accuracy versus running the full test suite on every candidate. The authors drop process reward models from that comparison because step labels are expensive and step scoring needs multiple forward passes. — [the staged-verification paper, arXiv HTML 2506.10056](https://arxiv.org/html/2506.10056v2)

**MAST’s evidence that a verifier role is not automatically cheap or sufficient.**

- Adding a high-level task-objective check to ChatDev raised ProgramDev success by 15.6 points. Tightening role prompts alone raised ChatDev success by 9.4 points, same user prompt, GPT-4o. Systems that already had a verifier (MetaGPT, ChatDev) showed fewer total failures, but a chess program could pass “does it compile?” and still violate the rules of chess. — [Why Do Multi-Agent LLM Systems Fail?, arXiv v3](https://arxiv.org/abs/2503.13657v3)

### Inferences

- A verifier costs less per correct answer than another full agent when (1) it reuses a trajectory already paid for (TCAR on GSM8K: +10.2 points for about 1,000 extra tokens/task, versus CoT-SC’s +12.0 points for about 10,000 extra tokens/task), or (2) the check is execution rather than another long generation (unit tests; staged filters), or (3) the generator’s single-sample success is near zero and intermediate states are prunable (Game of 24).
- It costs more per correct answer when each retry restarts a tool trajectory (HotPotQA Reflexion: 101k tokens/correct vs 24k for one ReAct pass) or when the “verifier” is another chat turn with no external oracle (self-refine at equal tokens).
- Social debate is not a verifier. It spends tokens to change the next sample’s distribution, and that change reduces diversity. A process reward model or a unit test spends tokens (or CPU) to rank samples that were drawn independently.

### Gaps

- Lightman et al. do not report tokens or dollars for the PRM pass versus the cost of one more sample, so “PRM beats majority” is an accuracy result, not a cost-per-correct result.
- TCAR’s exact prompt length is not restated in the extracted table; only the resulting token totals are.
- CodeRM reports accuracy gains from more tests, not tokens per correct program.
- No head-to-head in this set prices “one more specialized agent role” against “one unit-test generation” on the same software task with the same accounting. The Chalmers thesis compares architectures in USD per task, not USD per passing test.

## Which communication protocols cut chatter, and what quality effect was measured?

### Takeaway

Three protocols have measured savings: do not paste every peer message (summarize, or publish a structured artifact and subscribe), let a coordinator decide who speaks, and delete low-value edges from the message graph. All three cut input tokens sharply. Quality went up or held in the studies that measured it, with the caveat that the biggest savings are versus a deliberately dense graph, not versus a one-shot sample.

### Cited Findings

**Structured handoffs and a shared artifact.**

- MetaGPT replaces dialogue with schema-constrained documents (PRD, interface design, sequence diagrams) and a shared message pool. Agents publish into the pool and subscribe by role, and an action waits until its prerequisites are present. The paper’s stated aim is to stop “idle chatter” of the form “Hi, hello and how are you?”. Quality effect on SoftwareDev: higher executability (3.75 vs ChatDev) and about half the tokens per line (124.3 vs 248.9), at a higher total token count (31,255 vs 19,292). — [MetaGPT, ICLR 2024](https://proceedings.iclr.cc/paper_files/paper/2024/file/6507b115562bb0a305f1958ccc87355a-Paper-Conference.pdf)
- Passing only the final answer of other debaters, and dropping their reasoning, “substantially” hurt debate in Du et al.’s Table A7. The useful content is the reasoning chain; the waste is unconstrained social text and repeated full transcripts. — [ICML PDF appendix](https://raw.githubusercontent.com/mlresearch/v235/main/assets/du24e/du24e.pdf)

**Hierarchical summarization of worker outputs.**

- Du et al.: for five or more agents, a ChatGPT summary of the other answers replaced concatenation. On the 3-agent, 2-round setting, summarization scored 87.0 vs 85.0 on GSM8K and 73.0 vs 71.1 on MMLU. So the compression did not tax quality in that comparison; it slightly raised it. — [ICML PDF appendix](https://raw.githubusercontent.com/mlresearch/v235/main/assets/du24e/du24e.pdf)
- Qian et al., ACL 2025, compare governance, who speaks, interaction order, and how history is stored. Instructor-curated summary (their C3) against a full last-round log (C1) and against each agent’s own running summary (C2). On the evidence-based fact-checking task, C2 and C3 were over 16 points more accurate than C1, and C2 cost more tokens than C3. The configuration they highlight, centralized governance, instructor-chosen speakers, and instructor summary (G2-P3-I1-C3), scored 86.9% with 2,111 input and 490 output tokens. A decentralized selective-talk configuration (G1-P2-I4-C2) scored 86.4% with 30,085 input and 6,125 output tokens, which they describe as 11.5× the output tokens. The abstract’s “up to 93.0%” token reduction matches the input-token drop between those two rows, (30085 − 2111) / 30085 = 93.0%, at equal or better accuracy. Their Token-Accuracy Ratio is accuracy / (1 · input tokens + 4 · output tokens), with 4 taken from a GPT-4o output/input price ratio. On the clinical disposition task, the best normalized ratio was G2-P3-I2-C3 at 58.8% accuracy, 4,867 input, 841 output; a decentralized full-participation run reached 59.8% at 15,057 input and 3,046 output (normalized ratio 0.31). — [Beyond Frameworks, ACL 2025](https://aclanthology.org/2025.acl-long.1037.pdf)

**Speak only when selected, which is the closest measured stand-in for “speak only on disagreement.”**

- In the same ACL paper, instructor-led participation (P3) avoids having every agent talk every round. On the fact-checking task, where only some agents hold the relevant evidence, selective or instructor-chosen speakers beat full participation and were more stable. On the clinical task, which needs every context slice, full participation and instructor-chosen speakers had a higher accuracy ceiling than agents choosing for themselves (gap up to 9 points), because self-selection dropped vital signs. — [same paper](https://aclanthology.org/2025.acl-long.1037.pdf)
- No paper in this set evaluates a literal rule “emit a message only if you disagree with the current answer,” with a before/after quality number.

**Pruning edges (“cut the crap”).**

- AgentPrune (ICLR 2025) learns a spatial-temporal mask and one-shot prunes low-magnitude edges. Abstract: comparable accuracy at $5.6 versus $43.7 for the dense topologies they compare, a 28.1% to 72.8% token reduction when dropped onto existing frameworks, and a 3.5% to 10.8% lift under two agent-level attacks. Body text: on MMLU, AgentPrune at $5.6 versus GPTSwarm at $43.56; on GSM8K, AgentPrune at $65.9 versus DyLAN at $357.47 (full-benchmark totals, not per question). Table 5, three GPT-4 agents, prompt tokens after pruning as a percent of the unpruned run: AutoGen MMLU 79.4% of prompt tokens (accuracy 81.94 → 82.20), HumanEval 72.2% (83.66 → 85.04), GSM8K 63.9% (87.23 → 88.51); GPTSwarm MMLU 35.8% (83.32 → 83.66), HumanEval 29.2% (83.62 → 84.74), GSM8K 47.9% (87.85 → 88.30). Training the mask is a few percent of later GSM8K prompt tokens (about 2.8% to 4.2% in Table 6). — [Cut the Crap, ICLR 2025 PDF](https://proceedings.iclr.cc/paper_files/paper/2025/file/bbc461518c59a2a8d64e70e2c38c4a0e-Paper-Conference.pdf)

**Not talking at all.**

- Independent sampling has no inter-agent messages. Its quality versus debate, at equal budget, is the finding in the token-economies paper and the 2026 re-test: the samples win. The communication protocol with the lowest chatter is no channel, plus a vote. — [Token Economies](https://arxiv.org/html/2406.06461v3); [Sample More, Reflect Less](https://arxiv.org/html/2607.28576v1)

**Cache note, not a price note.**

- Parallel identical prompts share a prefix. Debate rounds, supervisor translations, and any handoff that appends a unique history do not. That is a structural observation from the message patterns above, not a claim about cache billing.

### Inferences

- If agents must share information, the measured order of thrift is: one structured artifact or a short summary, then a coordinator choosing speakers, then a pruned graph, then full broadcast. Quality held or rose when the deleted text was redundant or off-role. Quality fell when the deleted text was the reasoning chain (Du et al. answer-only ablation) or a context slice the task actually needed (ACL clinical task, self-selection).
- “Speak only on disagreement” is a reasonable special case of instructor-led participation and of edge pruning, but it is not itself a measured condition here. A risk, from Du et al.’s wrong-answer convergences and from RLHF-aligned models reaching 100% consensus on MMLU in their Llama appendix, is that agreement shuts the channel before the answer is right.

### Gaps

- No controlled measurement of a disagreement-only speaking rule.
- MetaGPT’s token totals are for seven SoftwareDev tasks in the main comparison table; the appendix also averages a 70-task set. The 31,255 vs 19,292 figures are the main-table comparison, not a per-line HumanEval cost.
- AgentPrune’s $5.6 and $65.9 figures are benchmark-total API costs in their accounting, and the abstract’s 28.1–72.8% band is wider than the six prompt-token ratios in Table 5. Both are reported; they are not the same statistic.
- The ACL 93% figure is the gap between two of their own configurations, not a reduction versus a single-agent baseline. Several of their multi-agent runs use tens of thousands of tokens to do a task one well-informed agent might do in one call. Their Table 1 compares single agents, but the 93% claim should not be read as “93% off the single-agent bill.”

## What failure modes does MAST attribute to over-coordination, and which of those waste tokens?

### Takeaway

MAST has no mode named over-coordination. The modes that describe too much coordination, or coordination that fails to stop, are step repetition, not noticing the task is done, resetting the conversation, derailing, and withholding information that other agents then recompute. Together those are a large share of 1,642 traces. Verification failures are common even on runs that “succeed,” so a critic role can spend tokens without catching the real bug.

### Cited Findings

- MAST (Cemri et al., arXiv 2503.13657, also a NeurIPS 2025 datasets-and-benchmarks paper) labels 14 modes on 1,642 traces from seven frameworks, GPT-4-series and Claude-series models, coding, math, and general agent tasks. An LLM judge (o1) matched human experts at 94% accuracy and Cohen’s κ 0.77 on a held-out set. Prevalence in the paper’s body text: — [arXiv v3](https://arxiv.org/abs/2503.13657v3); [NeurIPS PDF](https://proceedings.neurips.cc/paper_files/paper/2025/file/b1041e52d3be19f0a9bc491657488e4a-Paper-Datasets_and_Benchmarks_Track.pdf)

| Mode | Share | What it does to tokens |
| --- | --- | --- |
| FM-1.3 Step repetition | 15.7% | Repeats a finished step. Direct waste. OpenManus and HyperAgent were called out for this. |
| FM-1.5 Not recognizing completion | 12.4% | Keeps going after the task is done. Direct waste. |
| FM-2.6 Reasoning–action mismatch | 13.2% | The stated plan and the tool call diverge. Wastes the tool round and the following repair. |
| FM-1.1 Disobey task specification | 11.8% | Work that does not meet the spec. Often discarded or redone. |
| FM-3.3 Incorrect verification | 9.10% | A check runs and gives the wrong verdict. Can cause a needless retry or a false stop. |
| FM-3.2 No or incomplete verification | 8.20% | Little or no check. Saves verifier tokens and ships errors. Appears in successful runs too. |
| FM-2.3 Task derailment | 7.40% | Coordination pulls the team off the task. Those turns are waste. |
| FM-2.2 Proceeds on a wrong assumption instead of asking | 6.80% | Skips a short clarification and spends a long wrong trajectory. |
| FM-3.1 Premature termination | 6.20% | Stops too early. Saves tokens, loses the task. AppWorld’s star topology was linked to this. |
| FM-1.4 Context loss | 2.80% | Later agents redo work the context already contained. |
| FM-2.1 Conversation reset | 2.20% | The dialogue starts over. Direct waste. |
| FM-2.5 Ignores another agent’s input | 1.90% | The ignored message was already paid for, and the work is repeated. |
| FM-1.2 Disobeys role | 1.5% | The wrong role speaks or a role ends the chat early (ChatDev CPO ending without the CEO). |
| FM-2.4 Withholds information | 0.85% | The definition written for this mode says the consequence includes “unnecessary redundant processing.” |

- The project site describes inter-agent misalignment as able to “derail the entire process, wasting valuable computational resources,” without a token measurement. — [MAST site](https://sites.google.com/berkeley.edu/mast/)
- Interventions, same base model: role-specification fixes +9.4 success points on ChatDev; a high-level objective check +15.6 points on ProgramDev; changing topology (DAG to a cycle that stops only when a condition is met, and only a superior agent may close the chat) reduced more failure mass than prompt edits in their AG2 and ChatDev case studies. They do not publish the token delta of those interventions. — [arXiv v3, Appendix H](https://arxiv.org/abs/2503.13657v3)
- FM-2.4’s own definition lists redundant processing as a consequence of not sharing a fact another agent already has. That is the over-coordination twin of under-communication: either too many messages, or one missing message that causes a second agent to recompute. — [MAST definitions](https://github.com/multi-agent-systems-failure-taxonomy/MAST/blob/main/taxonomy_definitions_examples/definitions.txt)
- Incorrect verification example: a ChatDev chess program passes compilation and leftover-TODO checks and still breaks the rules of the game. The review rounds were spent. — [arXiv v3](https://arxiv.org/abs/2503.13657v3)

### Inferences

- The modes that waste tokens by doing extra model work are, in order of prevalence: step repetition (15.7%), failure to stop (12.4%), reasoning/action mismatch (13.2%, the wasted tool round), task derailment (7.4%), context loss (2.8%), conversation reset (2.2%), ignored input (1.9%), and withholding (0.85%, via redundant recomputation). A stop rule aimed at FM-1.3 and FM-1.5 — halt on a repeated action signature, or on an explicit “task complete” artifact — targets the two largest pure-waste modes.
- Premature termination (6.2%) wastes quality, not tokens. A recursion limit that is only a counter, which is what the frameworks in the next section actually ship, catches both the wasteful loops and the runs that should have continued.
- Over-coordination in the ordinary sense (everyone talks, the transcript balloons, the team agrees on the wrong answer) shows up in MAST as derailment, reset, and repetition, and outside MAST as Du et al.’s confident wrong consensus and the token-economies entropy collapse. MAST does not quantify the tokens those traces burned.
- No later taxonomy located in this pass replaces MAST or adds an “over-coordination” bin with a token cost. The 2026 tool-agent paper’s Reflexion tail (cost correlated 0.94 with trial count, anti-correlated with being correct) is a measured version of FM-1.3 plus FM-3.3: the critic says “again” and the loop spends the budget on failures.

### Gaps

- MAST reports failure prevalence, not tokens per mode. “This mode wastes tokens” is an inference from the mode definition, except where the authors or the mode definition say “redundant” or “delays.”
- No post-MAST taxonomy with new coordination modes was found in this pass.
- Intervention gains (+9.4, +15.6) are task success, not a before/after token bill.

## How do framework defaults differ on loops, recursion, and token risk?

### Takeaway

Defaults differ by orders of magnitude, and almost none of them cap tokens. OpenAI’s SDK stops a run at 10 model calls unless you raise it. Mastra stops at 5 steps and does not throw. CrewAI’s docs say 20 iterations and the current source says 25. LangGraph’s library default is 10,007 super-steps, which will not save a stuck agent before the context window does. AutoGen group chats default to no turn cap except Magentic-One, which caps at 20 and still pays an orchestrator. Claude’s Agent SDK defaults to no turn cap and no dollar cap; the dollar cap, if you set one, includes subagents. Google’s ADK loop runs until some child escalates, unless you set max iterations.

Checked against official docs and source as fetched in December 2026. A 12 July 2026 secondary source is used only for the OpenAI constant’s integer, which the official reference page does not print.

### Cited Findings

**OpenAI Agents SDK.**

- `Runner.run` takes `max_turns`, default `DEFAULT_MAX_TURNS`. A turn is one model invocation, including tool calls. Exceeding it raises `MaxTurnsExceeded` unless handled. Pass `None` to remove the cap. A handoff runs the loop again with the new agent, under the same run, so the cap is for the whole run. — [Runner reference](https://openai.github.io/openai-agents-python/ref/run/)
- The official page does not print the integer behind `DEFAULT_MAX_TURNS`. A 12 July 2026 source reading of Python SDK 0.18 reports that constant as 10. — [LeanOps, 12 July 2026](https://leanopstech.com/blog/ai-agent-max-turns/)
- On a handoff, the next agent sees the entire previous history unless an `input_filter` trims it. `RunConfig.nest_handoff_history` is an opt-in beta, off by default, that compacts history into summary segments. Leaving the default on means every handoff re-sends the growing transcript. — [Handoffs](https://openai.github.io/openai-agents-python/handoffs/)

**Claude Agent SDK.**

- `max_turns` / `maxTurns` defaults to no limit. `max_budget_usd` / `maxBudgetUsd` defaults to no limit. Hitting either returns a result whose subtype is `error_max_turns` or `error_max_budget_usd`. The budget includes subagents: once spend hits the cap, spawning another subagent fails with “Budget limit reached,” and background subagents are stopped. The cap-enforcement behavior described there needs Claude Code v2.1.217 or later. With streaming input, a queued message that arrives as a turn hits the turn cap starts a new turn whose turn count resets; the budget does not reset. `/clear` resets the budget. — [How the agent loop works](https://code.claude.com/docs/en/agent-sdk/agent-loop)

**LangGraph.**

- Recursion limit is a cap on super-steps, not on model calls. From version 1.1.4 the library default is 10,007. From 1.0.6 through 1.1.3 it was 10,000. Override with `LANGGRAPH_DEFAULT_RECURSION_LIMIT` or pass `recursion_limit` as a top-level config key, not under `configurable`. Exceeding it raises `GraphRecursionError`. — [Graph API overview](https://docs.langchain.com/oss/python/langgraph/graph-api)
- LangSmith Cloud Agent Server and self-hosted Agent Server document the same environment variable with a default of 10,011. A per-run `recursion_limit` overrides it. — [Cloud env vars](https://docs.langchain.com/langsmith/env-var-cloud); [Self-hosted env vars](https://docs.langchain.com/langsmith/env-var-self-hosted)
- The recommended stop is a conditional edge to END. `RemainingSteps` (Python) can route to a completion node before the error. There is no built-in token or dollar cap in these pages. — [Control flow](https://docs.langchain.com/oss/python/langgraph/graph-api-control-flow)
- Because the default is thousands of super-steps, a cycle burns tokens until the context window fails. The limit is a backstop, not a budget.

**AutoGen (AgentChat, stable docs).**

- `RoundRobinGroupChat`, `SelectorGroupChat`, and `Swarm` default `max_turns` to `None` (no limit). Without a termination condition the docs say the group chat runs without a turn cap. — [stable teams reference](https://microsoft.github.io/autogen/stable/reference/python/autogen_agentchat.teams.html)
- `MagenticOneGroupChat` defaults `max_turns` to 20 and `max_stalls` to 3. It also takes a model client for the orchestrator and a `final_answer_prompt` that produces the team’s answer from the transcript. That is an extra model over the full transcript on every run, plus a replan after stalls. — [same reference](https://microsoft.github.io/autogen/stable/reference/python/autogen_agentchat.teams.html)
- `SelectorGroupChat` defaults to an extra model call per turn. The default selector prompt includes the conversation history and asks for the next role. `max_selector_attempts` defaults to 3. Each turn therefore pays a selector call whose prompt grows with the transcript, and then a speaker call. — [same reference](https://microsoft.github.io/autogen/stable/reference/python/autogen_agentchat.teams.html)
- `TokenUsageTermination` stops on prompt or completion tokens, but only if agents attach usage to their messages. `MaxMessageTermination` stops on a message count. These are opt-in. — [Termination](https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/tutorial/termination.html)

**CrewAI.**

- The v1.15.39 docs say `max_iter` defaults to 20, and that on the cap the agent must give its best answer. `max_execution_time` is optional, in seconds. `max_rpm` is optional. — [CrewAI agents docs](https://docs.crewai.com/v1.15.39/en/concepts/agents)
- `BaseAgent` on the main branch, as fetched December 2026, sets `max_iter` default to 25. Docs and source disagree. Set it explicitly. — [base_agent.py on main](https://raw.githubusercontent.com/crewAIInc/crewAI/main/lib/crewai/src/crewai/agents/agent_builder/base_agent.py)
- The cap is per agent. A crew of several agents multiplies it. The docs page fetched here does not describe a token budget.

**Google ADK.**

- `LoopAgent.max_iterations` defaults to `None`, which loops until a sub-agent escalates (`actions.escalate` or the built-in `exit_loop` tool). A value of zero or less runs the children no times. The loop body is deterministic; the model does not choose whether to continue unless you put that choice in a child. — [Loop agents](https://adk.dev/agents/workflow-agents/loop-agents/index.md); [loop_agent.py](https://github.com/google/adk-python/blob/main/src/google/adk/agents/loop_agent.py)
- `SequentialAgent`, `ParallelAgent`, and `LoopAgent` are deprecated in favor of graph `Workflow` in Python, TypeScript, Go, and Kotlin. They remain the path when a workflow must itself be a sub-agent of an `LlmAgent`, which `Workflow` cannot yet be. — [ADK multi-agent skill note](https://github.com/google/adk-python/blob/main/.agents/skills/adk-agent-builder/references/multi-agent.md)
- `ParallelAgent` runs children concurrently and does not share conversation history across branches. Session state is shared, so an `output_key` is the intended handoff. That avoids an all-to-all transcript. It still pays one full prompt per branch. Event order is not deterministic. — [Parallel agents](https://github.com/google/adk-docs/blob/main/docs/agents/workflow-agents/parallel-agents.md)
- A December 2026 issue comment says `Workflow` nodes default to `mode="single_turn"` and `include_contents="none"`, so history is not replayed unless you set `include_contents="default"`. That is an issue thread, not the concept doc. — [adk-python issue 5780](https://github.com/google/adk-python/issues/5780)

**Mastra.**

- `agent.generate` `maxSteps` defaults to 5. The docs say the default stops the tool loop, and that you raise it for longer tool use. `stopWhen` can stop on step count or a token limit. The page does not say the default throws; a run that hits 5 steps returns the text it has. — [Agent.generate](https://mastra.ai/reference/agents/generate)

**What the defaults imply for spend.**

- Only Claude’s SDK, among these seven, documents a money cap, and it is off by default. Only AutoGen documents a token termination condition, and it is opt-in and depends on usage being reported. Everyone else caps steps, turns, or super-steps. A step that sends 200,000 tokens of history counts as one step.
- The dangerous defaults are the unbounded ones: AutoGen round-robin, swarm, and selector (`max_turns=None`), Claude (no turn limit), ADK `LoopAgent` (`max_iterations=None`), and LangGraph at 10,007 super-steps. The tight defaults (OpenAI 10 turns if the secondary source is right, Mastra 5 steps) fail closed by cutting the task off.
- Selector-style routing and handoffs that forward the full transcript are the framework features that reproduce the debate cost curve: each extra hop re-sends history.

### Inferences

- Set an explicit turn cap and a token or dollar cap even when the framework has a recursion limit. The recursion limit’s unit is not tokens.
- Prefer a handoff filter, a shared artifact, or ADK-style `output_key` over the default “next agent sees the whole chat.” That is the framework version of MetaGPT’s pool and of Du et al.’s summary.
- A manager pattern (Magentic-One orchestrator, CrewAI hierarchical manager, LangGraph supervisor, AutoGen selector) adds at least one extra model call per hop whose input is the transcript. That is the hierarchical term in the first section’s derivation. Magentic-One’s default of 20 turns with an orchestrator is a bounded but still transcript-heavy loop. A selector with `max_turns=None` is unbounded and transcript-heavy.

### Gaps

- The integer 10 for OpenAI `DEFAULT_MAX_TURNS` is from a July 2026 source reading, not from the official reference page, which only names the constant. It was not re-read from the SDK repository in this pass.
- CrewAI docs (20) and source (25) disagree as of the pages fetched in December 2026. Neither page, in the portion read, states what the hierarchical process’s manager costs by default.
- ADK `Workflow` history defaults are from a GitHub issue comment. The official loop and parallel pages were read; a dedicated Workflow reference confirming `include_contents="none"` was not.
- No official page among these seven publishes a measured token cost for its recommended multi-agent pattern. The LangChain architecture blog is the closest vendor measurement, and it does not print token counts.
- Microsoft’s newer Agent Framework, mentioned in a secondary August 2026 comparison as having `max_iterations` default 100, was not confirmed against that framework’s own docs in this pass and is not one of the seven requested.
