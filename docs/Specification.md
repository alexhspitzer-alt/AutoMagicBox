# Local Box · Semantic routing specification v1.0

## Semantic routing for Local Box

How to give a small executive freedom to describe what it needs while keeping every downstream decision predictable.

> **Recommendation**
>
> Start with the original question. Match it against the capabilities of installed tools. Ask the general model for a description only when it can earn back the cost of another generation.

### What the system decides

One call answers a narrow question. Given a goal and a catalog, which registered capability should get the next attempt? It can return one ID, decline to choose, or report a technical failure. The caller decides whether the selected capability may run.

|Component|Responsibility|Output|
|---|---|---|
|Executive|Explain an unfamiliar need or propose a subgoal in ordinary language.|Short text|
|Router|Compare that need with capabilities. Measure how convincing the match is.|Ranked IDs|
|Controller|Bind inputs, check permissions, handle gaps, record outcomes and enforce limits.|Typed action or stop|
|Specialist|Perform the selected task, such as searching a catalog or extracting a value.|Evidence and fields|

### What success means

The first target is at least 90% correct first choices across 26 sources on unseen, answerable questions. Every abstention counts as a miss on this measure. Unsupported requests get their own test. Speed matters only among systems that pass the quality gates.

### What this release covers

This specification covers source routing in English on the Pixel 6a and desktop. It also defines how to reuse the router for other catalogs. The package includes the live source vocabulary, proposed descriptions, 70 labeled cases, the decision schema and a measured lexical baseline. Neural results remain unmeasured.

> Reading guide    2–4  Evidence and examples       5–9  Algorithm and decisions       10–15  Evaluation and rollout


## What the old trials establish

The earlier 1B experiments exposed a gap between producing a legal answer and choosing a useful one.

|Historical test|Observed result|Design consequence|
|---|---|---|
|26 choices, six questions|48 of 48 outputs were legal. Bare names gave 2 of 12 correct.|Continue validating format. Score correctness separately.|
|Word overlap on six questions|5 of 6 first choices correct. Top four still covered only 5 of 6.|A second model cannot recover a source omitted from its shortlist.|
|1B selecting from four|1 of 12 correct overall. 1 of 10 when the correct option appeared.|Keep a direct ranking baseline.|
|Eight economic questions|First displayed option chosen 30 of 32 times.|Score each pair independently and test order invariance.|

### Three different meanings of “keyword matching”

The historical method weighted overlap with source names and descriptions. Today's research worker first asks an LLM to name a source and then counts matching phrases. A cheaper control applies those same phrases directly to the user question. These methods deserve separate scores.

> **Measured here · raw question control A0**
>
> On 52 newly written, provisionally labeled questions, 16 first choices were correct, 1 was wrong and 35 abstained. This gives 30.8% accuracy and 94.1% precision on just 17 selections. All 12 abstention cases and all 6 historical replay questions produced no selection.

### Why the one miss matters

“Locate an American library catalog record for a WPA poster” matched Open Library through “library catalog.” The intended collection was the Library of Congress. A single positive match can be weak evidence even when the runner-up scores zero.

> Small exploratory sets. Reversed presentations are paired observations. A0 was evaluated offline on the supplied text. None of these numbers measures embedding performance.


## One decision at a time

A goal may take several actions. The router compares like alternatives at one decision point. The controller maintains the broader plan.

### The local loop

|Step|What happens|What can stop it|
|---|---|---|
|1   Frame|Preserve the original goal and identify one unresolved information need.|Ambiguous deliverable|
|2   Prepare|Choose the catalog, exclude disallowed operations and load the cached profiles.|No eligible tools|
|3   Rank|Score the question. Run the next specialist only if the chosen policy calls for it.|Budget or model fault|
|4   Decide|Apply the support and separation tests. Emit a fixed result.|Weak or conflicting match|
|5   Bind|Resolve arguments to actual source fields and validate the permitted operation.|Missing inputs or unsupported scope|
|6   Execute|Call the registered adapter. Preserve query, evidence and failure category.|Transport or coverage failure|
|7   Evaluate|Mark the subgoal satisfied, retry a specific gap, or request another proposal.|No progress or exhausted budget|

### Where the executive has discretion

For “Which two of these papers explain tactile feedback?” a known workflow can fetch both records directly. If one abstract is unavailable, the executive may propose finding an alternate copy or comparing the available evidence with a narrower claim. A new proposal must address a recorded gap. It cannot silently weaken the original goal.

### How to avoid an endless research loop

Start with two source attempts and one reformulation per missing item, subject to eight total actions, three general-model calls and 120 seconds of active local work per routine goal. Treat these as initial budgets. Stop on a repeated action with the same bound inputs and unchanged evidence. Preserve the work for review.

> **Principle**
>
> The router identifies what a tool can help with. A separate policy decides whether using it is worthwhile, permitted and sufficient to complete the goal.


## Three paths through the same router

These are expected behaviors to test. They illustrate routing decisions without inventing model scores.

### A direct question

“What was the strongest earthquake worldwide on February 27, 2010 UTC?” The original text becomes one query vector. The router compares it with all 26 source descriptions. If the USGS profile clears the calibrated thresholds, it returns the ID usgs. No source-selection prompt is needed.

The request builder still needs a time interval, a magnitude policy and a defined search scope. The retrieved event still needs review. A correct source choice earns one routing success even if a later step chooses the wrong day.

### A close call

“A paper cites a glacier dataset. I want the DOI for the measurements themselves.” A publication index and a dataset index both look plausible. The reranker compares the whole request with each shortlisted description. If DataCite wins convincingly, the controller attempts dataset metadata retrieval. If the question omits which paper or dataset, it can request the missing identifier first.

### A tempting but unsupported request

“Which tornado warnings are active for Durham County?” The nearest source might be the National Weather Service. The current integration returns forecast periods. It cannot deliver active warning records. The dispatcher must decline that operation or mark the coverage gap for review.

> **How this respects the earlier experiment**
>
> Let the model make its own judgments. In evaluation, rank the full permitted catalog before checking coverage or executing anything. Evaluate historical date choices afterward. No rule can replace a wrong date with the expected answer and then count that as a model success.

### When the user names a source

Preserve the request as written. A name may influence normal scores. If a caller explicitly restricts a search to one source, log it as a directed lookup and exclude it from free-choice accuracy. Track incidental mentions separately.


## Describe the installed capability

The catalog is the common vocabulary shared by the search models, the controller and the test harness.

|Field in catalog.json|Purpose|
|---|---|
|id|Stable dispatch key. Each key must resolve to exactly one installed adapter.|
|profile|Original research profile, preserved for historical comparisons.|
|description|Short positive description of the evidence returned by the current integration.|
|inputs|Required slot names in adapter order. The implementation owns types, ranges, units, encoding and validators.|
|limitations|Human-readable coverage boundary. Keep this text out of the embedding so unsupported topics do not attract matches.|
|keywords|Twenty existing phrases per source, 520 total. Match whole normalized phrases and count each entry once.|

### Profile design

Use one vector per source initially. Embed the description field exactly as stored. Supply the same text to the reranker. Do not append the keyword list, limitations, gold examples, menu letters or mock scores. Test the historical profile as a separate ablation. With equal text across modes a change in score has a clearer interpretation.

### A practical coverage check

A weather question needs current conditions, forecast periods or alerts. Treat these as distinct operations. Declare supported operations in the adapter registry, with an input schema and a return schema. Match only trusted typed requirements automatically. If scope is unclear, surface a gap. Avoid using a free-form limitations string as a decision engine.

### Versioning

Hash the exact catalog file. Bind each vector to source ID, description digest, model revision, weights digest, tokenizer, pooling, numeric precision and backend. Rebuild changed entries only. Publish a new index atomically after verifying unique keys, dimensions and finite values. Never compare embeddings from different model spaces.

> Catalog snapshot    26 adapters · 7 general reference, 6 scholarly, 4 books and archives, 4 official statistics, 3 earth science and 2 biodiversity.


## Two small models to test

They serve different purposes. One stores searchable representations. The other reads a question and a candidate together.

|Property|Embedding model|Reranker|
|---|---|---|
|Candidate|Xenova/all-MiniLM-L6-v2|Xenova/ms-marco-MiniLM-L-6-v2|
|Quantized ONNX file|About 23 MB|About 23.1 MB|
|Input|One text at a time or a batch|Pairs of question and profile|
|Output|384 normalized numbers|One raw relevance score per pair|
|Reuse|Cache all source vectors|Score only the shortlist per request|
|Primary risk|Topical similarity can hide a mismatch in the requested operation.|Trained for passage ranking. Tool selection needs local validation.|

### Browser settings

Use the existing Transformers.js dependency in a separate worker. Start with quantized q8 weights and CPU/WASM. Keep WebGPU available for the existing instruction model. Resolve immutable revisions before benchmarking and record files actually loaded. Confirm tokenization, mean pooling with padding masked, L2 normalization and pair scores against fixed fixtures.

### Memory policy for the phone

Warm the encoder once. Load the reranker lazily and measure peak memory during both cold load and coexistence with Hermes. If memory is tight, dispose of the reranker between batches or test a single specialist configuration. Never silently substitute another mode during a benchmark. Cache weights separately from profile vectors.

> **Index size**
>
> At 384 float32 values per source, 26 profiles need 39 KiB, 100 need 150 KiB and 10,000 need about 14.6 MiB. These are vector bytes only. Model downloads, running memory and index metadata are separate costs.

> Use exact dot products at 26 and 100 sources. Introduce an approximate index only after measured search time becomes material and recall is checked against exact search.


## Six comparisons and a cheap control

Freeze the question, catalog, labels, model revisions and inputs before scoring. Every arm returns the same result type.

|Arm|Input and scoring rule|Question answered|
|---|---|---|
|A|Existing free source suggestion, then existing keyword counts. Stop before forced-choice fallback.|How well does the current keyword stage work alone?|
|B|Embed the original question. Compare it with every profile.|Can we skip general generation?|
|C|Generate a short evidence description. Embed that description.|Does rewriting clarify intent?|
|D|Fuse raw question keywords and B by rank.|Do exact terms save semantic misses?|
|E|Rerank the top four from D against the original question.|Does a second reading help?|
|F|Rerank the top four from C against the generated description.|Does a fully rewritten path help?|
|A0|Apply the 520 phrases directly to the original question.|How far can we get without a model?|

### Use two distinct prompts

A follows the existing prompt “What source would answer this question?” C and F share “Describe the evidence needed in one short sentence. Keep scope and constraints. Omit source names.” No menu is passed. Use the same pinned executive, system prompt, 96-token ceiling and temperature zero. Save the first 300 characters after trimming. Record any truncation. Use UTF-8 hashes of the original question.

### Fair comparisons

A keeps a truncated suggestion. In C and F an empty or length-limited description yields invalid_description. Retain it for analysis. Compare B with C, B with D, D with E, and C with F on paired cases. E versus F changes two factors. Include an optional rerank-B control if attribution matters.

> Quality runs may reuse identical intermediate results. Time each arm independently for cost. Replay the full legacy 1B flow separately when a same-device comparison is needed.


## How candidates earn a place

Keep native measurements in separate columns. A keyword hit, a cosine and a neural logit use different scales.

### 1   Keyword ranking

For A and A0, lowercase English text, replace runs outside a–z and 0–9 with one space, trim and pad both ends with spaces. Apply the same function to each keyword. Count each matching list entry once. Drop zero-hit candidates. A resolves equal counts by shortest adapter label, then registry order as in the worker. A0 abstains on a tied lead. Order remaining ties by ID for reproducible logs.

### 2   Semantic ranking

For B and C, mean-pool with an attention mask and normalize every vector. Reject a zero-length or nonfinite vector. Compare all profiles with the query using a dot product. Sort descending. Clamp floating-point overshoot to the interval from minus one to one. A similarity of 0.9 is not a 90% success probability.

### 3   Hybrid ranking

For D, each list supplies a rank starting at one. Within either list assign tied candidates their average occupied rank. Missing entries contribute zero. Use the following initial reciprocal rank fusion rule with k = 10.

`score(i) = 1 / (10 + lexicalRank(i)) + 1 / (10 + semanticRank(i))`

Only include the lexical term for positive hits. If all keywords miss, D preserves B's order. This rule can give a single weak word match too much influence. Compare B and D and test lower lexical weight only on development data.

### 4   Pairwise scoring

For E and F take up to four distinct leaders. Encode each query and candidate as a tokenizer pair. Read the scalar output logit for each, sorted high to low. Append untouched remaining candidates in original order. Reranking can never recover an excluded source. Log shortlist recall before interpreting the result.

> Use unrounded scores for decisions. Differences within 0.000001 of the leading score count as ties for semantic, fused and reranked leaders. Stable ID resolves display order only.


## When the router should decline

A nearest neighbor exists even for a request that no installed tool can handle. Selecting the best candidate and authorizing its use are separate decisions.

### Measure before applying thresholds

Record the ordered list and any unresolved tie for every case. For raw accuracy, count an unresolved first-place tie or an empty list as a miss. For production, make a second decision using a calibrated minimum support score and a minimum lead over the runner-up. A precise score can still be a poor answer.

|Mode|Support measurement|Separation measurement|
|---|---|---|
|A and A0|Largest positive keyword count|First count minus second, or zero hits for a missing second|
|B and C|Winning cosine|First cosine minus second|
|D|Cosine of the fused winner|First fused score minus second|
|E and F|Winning pair logit|First pair logit minus second|

### Fit the thresholds

On calibration data, sweep distinct observed values of support and separation, including a reject-all setting. Accept only if support and lead each meet their own cutoffs and the winner is unique. With fewer than two semantic candidates, abstain. Treat exact keyword ties as ambiguous for dispatch even when A reports a historical tiebreak.

Select the highest coverage setting meeting the precision and unsupported-request gates on page 11. Resolve equal coverage by fewer wrong accepts, then stricter support. If none qualifies, keep that mode in observation. Break any remaining tie by stricter separation. Store thresholds per model, precision, profile set, catalog and mode. Recalibrate after relevant changes.

> **Economical runtime policy to test**
>
> Try B or D first, whichever wins development. If the lead is convincing, stop. If two credible candidates are close, try the reranker. If evidence is weak, allow one rewrite or abstain. Leave all switches off for automatic dispatch until the complete policy passes independent evaluation.

> Measure rescue performance specifically on the cases sent to each fallback. E and F run unconditionally during their controlled comparisons. The routing cascade is a separate test.


## What software is allowed to read

The controller serializes box.route.v1. The executive contributes text only. No consumer needs to parse the executive's prose or its explanation.

|Required fields|Meaning|
|---|---|
|version, job_id, run_id, mode|Pin the protocol, logical job, exact attempt group and experimental arm.|
|catalog_sha256, policy_sha256, input_sha256|Bind the record to the exact catalog, run settings and original question bytes. Use lowercase SHA-256 hex.|
|status, source_id, reason|Only selected may carry a source ID. Abstain and error require a reason and a null ID.|
|ranking|Up to 26 unique candidate IDs with keywords, cosine, rrf and logit. Unused values are null. Preserve rank order.|
|ms, trace_id|Milliseconds for claim, load, generation, embedding, ranking and local total. Null means unmeasured. Trace links to detailed timings.|

### Validation at both boundaries

Reject oversized, incomplete or duplicate-key JSON before parsing into ordinary objects. Validate the closed schema with strict types. Reject nonfinite numbers, duplicate candidates, unknown IDs, stale catalog or policy digests, mismatched job or input, impossible scores and an ID that differs from the winning row. Recompute the winner from the stored scores and policy. Validate permission and required arguments again before executing.

### A selection is an intermediate result

A0 replay selections record unique raw winners before calibration. All experimental modes operate in observation only. Only a production policy with auto_dispatch enabled can send an accepted choice to a registered, eligible read-only adapter. Abstention returns to the executive or caller. A runtime error has no source. A malformed record cannot be converted into an affirmative route.

> **Integration with the existing design**
>
> The older box.result.v1 contract covers completed goals. This smaller contract covers one routing decision. A workflow may contain several routes before it can claim a single completed result. Neither evidence nor downstream success follows from a high routing score.

> At 100+ sources generate a new catalog-bound schema, update the enum and array limit, and store the full ranking locally if the Sheets payload approaches its limit.


## How a method earns automatic use

The supplied 70 prompts support development and regression checks. They are visible to the designer and must stay outside the final blind test.

### Build a fresh comparison

Use a separate calibration set of at least four answerable families per source plus 40 abstention cases. Freeze the deployable policy. For the locked test, collect ten new answerable questions per source and 60 additional requests requiring abstention. Keep all paraphrases, dates from the same template and variants of one underlying question together.

Label before scoring. Record acceptable first sources, requested fields, possible missing arguments and whether the installed action can deliver them. Have a second reviewer resolve ambiguous labels before looking at predictions. Include terse, indirect, noisy and lexically misleading requests. Report directed queries separately.

|Proposed gate|Definition on the locked set|
|---|---|
|First-choice accuracy ≥90%|Correct top ID across all 260 answerable cases after policy, including abstentions as misses. At least 234 correct.|
|Top-three recall ≥97%|At least one acceptable source among the first three on 253 or more of 260. Report this before abstention.|
|Accepted precision ≥98%|Correct source selections divided by all selections, including guesses on unsupported prompts. Zero selections cannot pass.|
|False routing ≤5%|At most 3 selections among 60 abstention cases. Also report performance on hard near misses.|
|Reliable interface|Zero invalid records acted upon. No automatic dispatch on stale, unsupported or incomplete requests.|

### Pick the least expensive passing system

Report paired wins, losses, coverage, per-source errors, macro accuracy, active seconds per correct route, warm and cold p50/p95, download size and peak memory when measurable. Use grouped bootstrap intervals by question family. A borderline pilot is provisional. For comparable accuracy prefer fewer model loads and lower tail latency.

> Keep a separate end-to-end score for accepted answers with supporting evidence. A good route may still produce the wrong query, an empty response or an incorrect conclusion.


## Measure the actual cost on the phone

Run one evaluation case as one local assignment. Keep the network out of the ranking loop and save intermediate work locally.

### Queue integration

Introduce an opt-in router-eval-v1 job format. The input carries case ID, question, requested modes and manifest digest. Keep expected labels in a separate evaluator. Use the same worker and lease across all requested arms for that case. Keep labels, adapter answers and previous scores out of the executive prompt. Enforce the 128-token question and 96-token profile limits before inference using each specialist tokenizer. Abstain on overflow. Reject a catalog with oversized profiles.

### Checkpoints and transport

Save every completed arm in IndexedDB under the run ID, exact question hash, catalog hash, mode and policy hash. On a restart, validate ownership and settings before continuing. Use the existing durable outbox and idempotent completion. A retry reuses the serialized result. Save a fresh run ID for deliberate repetitions.

Use one compact upload per assignment. Keep the full input, ranking, timing and tool traces locally. Before upload, measure serialized length against the current 45,000-character cell ceiling. Split assignments by arm in advance if necessary. Reject oversize messages without clipping. A local trace ID needs an export before analysis on another device.

### Timing boundaries

|Measure|Start and stop|
|---|---|
|Claim and load|Time claim request to receipt. Separately record weight fetch, cache status, model load, warm-up and index build.|
|Local work|Use a monotonic clock from first processing to validated route. Split executive generation, query embedding, scoring and cross-encoder inference.|
|Completion|Time bridge initialization, upload attempts and acknowledgment separately. Store acknowledgment latency locally after the reply.|

### Fair runs

On the same device, rotate mode order, log browser visibility, power mode, model ID and overrides, and flag interrupted samples. Repeat a fixed 20-case subset three times warm and after a cold start. Separate cached weights with a fresh session from a first download. Keep accuracy and timing replays separate.

> Use cache hits in real workload reports. For the arm-to-arm timing comparison, charge every arm its required generation and inference. Never count a model output reused from another arm as zero-cost inference.


## From a local replay to 100 sources

Each stage has a stopping point. Build the next component only if the previous result identifies a problem it could solve.

|Stage|Implementation and exit test|
|---|---|
|1   Lock the baseline|Import catalog.json and cases.json. Match A0.replay.json exactly for rankings and decisions. Verify profile and adapter IDs resolve one-to-one.|
|2   Run A0, A and B|Compare keyword coverage, the existing suggestion path and original-question embeddings. Verify order invariance by shuffling candidates. Resolve model revisions and check cache invalidation.|
|3   Test C and D|Measure rewrite gains versus added startup time. Log lost names, dates and constraints. Count keyword wins and cases where lexical overlap hurts.|
|4   Test E and F|Measure how often the right candidate reaches the shortlist. Test reranking where the candidate is present. Keep the ranker only if it improves qualified results per minute or is needed to pass the quality gates.|
|5   Observe the cascade|Tune on calibration data, then freeze it. Run the locked set and check the gates. Replay false accepts with live adapter data before enabling any automatic lookup.|
|6   Expand in batches|Grow from 26 to 50 to 100+ sources. Add near-duplicate capabilities and new unsupported examples. Run the original regression set plus a fresh sample for every added source.|

### Code boundaries

Move shared source definitions to a versioned registry. Keep the 26 adapters in research-sources.ts and current keyword data in source-keywords.ts. Give scoring a pure function over text, candidates and settings. Keep models in a worker. Use main.ts to invoke the new evaluation mode and laborer.ts for claim, retry and completion.

Register the new format with both queue and bridge validation before exposing it in the task builder. Preserve older job formats. A disabled feature or invalid manifest leaves the existing workflow available. Roll back by restoring the previous validated policy and catalog together.

> **Beyond source selection**
>
> Separate catalogs can later route tools, workflow templates or memory searches. Give each its own examples and acceptance thresholds. Semantic similarity alone cannot assign strategic priority, prove a claim or authorize a consequential action.


## How the executive chooses a next step

Source selection is the first test. The same approach can connect free-form planning to a fixed menu of actions, provided the controller builds that menu from the current state.

### Example of a genuine fork

The goal is to compare two papers. The first abstract is available. The second record contains only a title and a DOI. The sources tried so far have no abstract. The controller gives the executive the goal, the remaining gap and the last failure. It asks “What would you try next to close this gap? Describe one step in one sentence.”

> **Free proposal**
>
> “Look for another record of the second paper that includes its abstract.” The executive can use any wording. A small scorer compares that sentence with eligible action descriptions. It never reads a generated tool name as a command.

|Registered action|Eligibility and bound inputs|
|---|---|
|find_alternate_record|A verified identifier exists. Search an untried index using the stored DOI and require an identity match.|
|search_by_title|A title exists. Search for that title, then verify any candidate against the stored record before using its text.|
|request_missing_text|No available route can supply the text, or the caller has access to a private copy. Return a typed input request.|
|compare_abstracts|Excluded while an abstract is missing. A model cannot make this action eligible by suggesting it.|

### Binding the winner

For a novel fork, compare the proposal to eligible actions. Only after an accepted match may the controller bind the action to stored references. Record the goal ID, state revision, menu digest, chosen action ID, input references and remaining budget. Recheck the revision before execution. Invalid or stale references return to planning.

### Which decisions need a model?

Skip scoring if the workflow mandates one action. Use a trained classifier for a stable set of well-labeled distinctions if it beats the reusable scorer on held-out cases. Use an extractor for values, a passage ranker for evidence and typed checks for completion. Keep each decision separately measurable.

> Use a separate action schema and tests. The source IDs in box.route.v1 are deliberately invalid as action IDs. Measure completed goals, wasted actions and cost per supported result before replacing the old forced-choice action selector.


## Package and verification

The accompanying ZIP contains the editable specification, a catalog snapshot, experiment settings and machine-readable test records.

|File|How to use it|
|---|---|
|catalog.json|26 source IDs, repository blob hashes, original profile text, current keyword lists, proposed descriptions, input slots and limitations.|
|cases.json|52 answerable development questions, 12 abstention cases and 6 historical replays. Labels are provisional. Keep labels outside model input.|
|experiment.json|Modes, prompts, limits, hashes and proposed models. Revisions and thresholds are intentionally unset. Auto-dispatch is disabled.|
|route.schema.json|Draft 2020-12 JSON Schema for individual decisions. Application-level identity, score and evidence checks remain mandatory.|
|A0.replay.json|Actual offline raw-question keyword results for all 70 cases. Different implementations should match IDs and ordering. Timings are null.|
|replay.py|Run python replay.py from the unzipped folder with Python 3.9 or later. It verifies both inputs and reproduces all 70 A0 records offline.|
|Specification.md|Editable text of this document for future design revisions.|

### Evidence and sources

Historical results come from the Local Box forced-choice record dated December 9, 2026. Original question texts come from Jobs rows 2985–2996 in the December 15 archive. The six replay labels assess the intended institution. Several adapters cannot supply all requested fields. Do not pool those replays with new capability scores.

- [Magic Laborer Box · source code and worker](https://github.com/alexhspitzer-alt/MagicLaborerBox/tree/8753e4dcae38f9eb75f6d2979296eaf5d51d0eb6/src)

- [Transformers.js · quantization and dtype settings](https://huggingface.co/docs/transformers.js/en/guides/dtypes)

- [Xenova · embedding model and pooling example](https://huggingface.co/Xenova/all-MiniLM-L6-v2)

- [Xenova · quantized embedding weights](https://huggingface.co/Xenova/all-MiniLM-L6-v2/blob/main/onnx/model_quantized.onnx)

- [Cross-encoder · MS MARCO passage ranking](https://huggingface.co/cross-encoder/ms-marco-MiniLM-L6-v2)

- [Xenova · quantized reranker weights](https://huggingface.co/Xenova/ms-marco-MiniLM-L-6-v2/blob/main/onnx/model_quantized.onnx)

> Design version 1.0   /   15 December 2026   /   DDC 006.35   /   Natural language processing
