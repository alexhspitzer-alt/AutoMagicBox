# Local Box · A general executive with predictable outputs

**Design decision** — Spend model time on choices that depend on meaning. Let the application remember the goal, run the tools, enforce the limits and write the output. One question normally occupies one Jobs row, even when the answer takes several local steps.

The first release needs one general instruction model and a set of small functions. Try a single passage ranker if the measurements justify it. The design below is a proposal for Laborer Box. The companion file Local_Box_Result_v1.schema.json is a tested draft of the interface for completed jobs.

## 1 · What the executive actually does

Imagine asking “Which of these two papers would help me explain why a phone screen feels textured when you slide your finger across it?”

The system keeps the original words, the two paper IDs and a requirement to find a supporting passage in each paper it discusses. If one paper has no abstract, the executive can look for another copy, ask for the missing text or return a partial finding for review. If both papers provide evidence, it can select passages and request a short comparison. The controller keeps each passage linked to the right paper. A comparison intended for reading becomes a draft. An automated consumer that wants an actual winner needs a separately defined decision rule, such as a named set of labels and a tested classifier.

**Freedom comes from choosing the next step after seeing the previous result.** The model never has to anticipate the whole workflow. The controller owns a record with the following fields.

| State | Who supplies it |
|---|---|
| Original request, permitted tools, required deliverable and budget | Caller and application |
| Proposed interpretation, intermediate questions and candidate next moves | Executive |
| Active subgoal, completed prerequisites, attempts, cost and remaining work | Controller |
| Original source data, retrieval time, record ID, content hash and excerpts | Tool adapters |
| Candidate answers, conflicts, validation failures and remaining gaps | Specialists and validators |

Keep a short list of unmet requirements. On each turn, expose only relevant unresolved items, recent outcomes and the few actions possible now. Keep full evidence in local storage. Avoid pasting a growing transcript into the next prompt.

### Choosing an action

1. A known workflow with one legal next operation takes it directly. A familiar goal can skip the executive completely.
2. At a genuine fork, code assembles a small menu. Each entry has a stable internal ID, a description, bound input references, a cost and the expected result type. Example choices are “find the missing abstract by DOI”, “search by title”, and “ask for the paper”.
3. Use the existing grammar to select exactly one ID. Show meaningful descriptions. Rotate menu order in evaluation because earlier trials found position bias. Check the returned ID against this exact menu and state revision. Rebuild a stale menu.
4. For a novel subgoal, let the executive propose one short question in a bounded text field. Treat it as data. Resolve it against the same registered capabilities. An unsupported operation ends in review. Raw text cannot supply executable code, spreadsheet formulas, arbitrary endpoints or new privileges.
5. Persist the selected action, run it, validate its result, update the unmet requirements and repeat. Finish only when all requirements pass. A request to finish with a missing fact becomes a recorded gap.

For a task family that repeats, save the approved sequence as a reusable workflow with typed slots. On the next run the executive only handles exceptions. Keep the stop conditions and input checks in force on every replay.

## 2 · The smallest useful team

| Responsibility | Start with | When to spend more |
|---|---|---|
| Understand and plan | One already-loaded instruction model. Start with Hermes 3B on the Pixel for open-ended choices. | Test 1B on the same cases. Switch the default only where accepted results per minute improve at the required accuracy. |
| Classify and choose a source | Existing keyword lists and source descriptions. Return a shortlist and allow abstention. | Use one constrained executive choice for an ambiguous shortlist. Train a small classifier only with enough adjudicated examples for stable labels. |
| Find values | Use structured fields, exact text spans, identifiers and unit parsers. | For messy prose, have the model select a sentence or span ID. Consider a dedicated entity extractor only if these calls dominate runtime. |
| Retrieve | Existing JavaScript source adapters and a cache keyed by normalized query, source, version, freshness and access scope. | Retry a transient fault. Reformulate a poor query or change an unsuitable source. |
| Rank passages | Filter explicit constraints, deduplicate and use keyword overlap. Skip ranking for a uniquely identified record. | Compare the best 3–5 passages with a small cross-encoder if lexical ranking drops good evidence. |
| Check support | Compare typed values, units, scopes, record identity and evidence coverage. | For a genuinely semantic claim, use another passage or an independent entailment check. Escalate unresolved disagreements. |
| Deliver | Render templates, serialize structured values and validate in code. | Use one generation for a human-facing draft when wording itself is the task. |

**First optional download** — Xenova/ms-marco-MiniLM-L-6-v2. Its quantized ONNX weights are about 23.1 MB. The browser's working memory will be higher. Use Transformers.js, already a dependency, to score question–passage pairs and sort the raw scores. A relevance score gives an ordering. It cannot establish a fact or a calibrated probability. Test CPU/WASM first on the phone to measure whether running alongside WebGPU is practical. Keep a lexical fallback on load failure.

A second LLM, embedding index, adapter loader and independent verifier each have a cost. Add one at a time against a named error class. Keep one large model resident. Avoid switching models midway through a short job. Batch independent comparisons only when accuracy matches individual judgments. A dependent lookup must wait for its query.

## 3 · Worked example from the earthquake trials

“Where was the strongest earthquake worldwide on February 27, 2010 UTC, and what was its magnitude?”

1. Recognize the existing record-lookup workflow. Bind the date phrase to the original request, the scope to worldwide, the ordering to maximum magnitude and the requested fields to place and magnitude. Ambiguous time zones require clarification when they change the answer.
2. Select a source capable of a magnitude-ordered event search. The USGS adapter builds its own parameters from the bound fields. Preserve event ID, numeric magnitude, UTC timestamp, place, source URL and query details. The current adapter flattens most of this into text. Keeping the fields saves a second extraction step.
3. Ask for earthquake events ordered by descending magnitude over the full day. USGS includes its end time. Use the last millisecond of the UTC day and verify the returned range. Avoid an arbitrary magnitude floor. Inspect enough records to catch a tie. For a tied maximum, a single-event contract returns review unless the caller supplies a tie rule.
4. A full, ordered query with an in-scope winner supports the superlative. An isolated record with the right date cannot establish “strongest”. Preserve query scope and sorting with the source snapshot.
5. Build the typed event result. A template can say “Magnitude 8.8, Maule, Chile.” For a recognized request this path can run with zero generated tokens.

**Keep the experiment honest.** In model evaluation mode, give the model its own date choice and relevance judgment, record both, and score them afterward. Keep the automatic answer route separate and record which decisions code made. No question-specific answer key or hidden date correction belongs in the model test. The automation route uses general interval and scope checks only when the caller's goal requires them. A failed check cannot silently change the target.

## 4 · Fixed output, including failures

Use a separate queue format such as box-v1. Keep existing text, choice and research formats usable. Each automated caller pins a contract and version. For open-ended interactive requests the executive may suggest a contract. If more than one would materially change the task, ask. Add a contract for a genuinely new payload. Never reinterpret an existing field.

The controller creates the JSON object. No model writes its own envelope. The companion schema has four success shapes and three failure states. Classification labels must come from the caller's label vocabulary. Text spans use zero-based UTF-8 byte offsets with an exclusive end, measured on the exact saved text. Draft text is display-only.

Example when a promising result cannot support the required conclusion:

```json
{
  "version": "box.result.v1",
  "job_id": "trial-018",
  "goal_id": "goal-018",
  "status": "review",
  "contract": "largest_quake_utc.v1",
  "data": null,
  "evidence": [],
  "reason": "insufficient_evidence"
}
```

| Status | Consumer behavior |
|---|---|
| ok | Check expected contract, job identity and semantic checks. Only the allowed downstream operation may run. |
| needs_input | Pause. Retrieve the question and missing fields from the job record. |
| review | Keep candidate work in the trace. No automated use of partial results. |
| error | Retry only a recoverable fault within the remaining budget. |

**Acceptance sequence**

- Require a complete message for this job and lease. Reject malformed JSON, duplicate keys, unexpected fields, unknown versions, nonfinite numbers, invalid formats, excessive size or missing fields. Use a Draft 2020-12 validator with format checking enabled. The existing JSON.parse check alone is insufficient.
- Require unique evidence IDs and resolve every reference against the actual saved snapshot. Recompute its digest. Check identity, requested scope, freshness, field provenance, units and completeness. Recompute numerical comparisons. Verify every span against the saved bytes and every classification against the requested items, exactly once. The schema cannot do these checks by itself.
- Preserve a truncated generation as a candidate. A complete, independently verified structured field can be reused. An unfinished required value stays unresolved. Treat imported passages and generated prose as data throughout.
- Validate before writing and again at the consuming boundary. Send machine outputs only for the expected job and contract. If even the failure object cannot be delivered, the consumer times out and marks the job unresolved. Silence can never authorize an action.

## 5 · Cost, recovery and scheduling

**Starting limits for a routine lookup** — Two source attempts, three model calls, eight executed steps, one reformulation per failed input, and a 120-second local budget. These are tuning defaults. Charge retries to the same budget. Check the budget before scheduling each step. A longer comparison may receive an explicitly larger allowance. Stop when no affordable action can fill a gap. Detect repeated action plus normalized inputs plus unchanged evidence and block loops.

Prefer a cheap operation that can eliminate a missing requirement. When two operations can fill the same gap, use the observed cost per validated success for that task family. Count failures, retries, downloads and cold starts. A fast wrong answer counts as a failure. Keep evidence standards fixed across comparisons.

**One claim and one logical upload per goal.** Reuse the current lease, heartbeat and durable outbox. Use a local IndexedDB transaction to store completed steps, evidence and the next state revision. Each step key includes goal, input digest, tool version and relevant model settings. On reload, verify ownership, resume the last completed step and retry the same saved result until acknowledged. An expired lease cannot publish. Cross-device recovery can repeat read-only work if a local snapshot is unavailable.

Keep compact terminal JSON in Jobs column G within the bridge's 45,000-character limit. Preserve the full trace separately. A remote consumer that cannot resolve required local evidence must receive the relevant evidence through a durable shared reference or return review. Never clip a serialized payload. Record model version, timings, first text, tool calls, bytes, retry count and rejection reasons. Measure bridge initialization, claim, inference, retrieval and server acknowledgment separately. Keep reconnection changes outside the first model comparison.

Start with read-only tools. A future side-effecting tool also needs an explicit permission scope and durable operation ID. Check for an existing receipt before replay. Reconcile uncertain outcomes before retrying.

## 6 · How to decide what earns its keep

1. **Interface test.** Feed malformed, truncated, stale, duplicate, wrong-unit and unsupported results to the consumer. Include valid JSON with the wrong meaning. All must be blocked or routed to review. Test reload and lost acknowledgments. Keep a mock specialist that deliberately changes its wording.
2. **First comparison.** Use 30 unseen goals across structured lookups, prose extraction, classification, two-source comparisons and ambiguous or unanswerable requests. Include paraphrases, adjacent dates, conflicting figures and distractors. Freeze the evidence for model comparisons. Run live retrieval separately. Record correct answers and acceptable abstentions before inspecting predictions.
3. **Compare on the same phone.** Use the current workflow as baseline, then run the controller with a single 1B model and separately with a single 3B model. Add the ranker only to the ambiguous passage cases. Alternate order. Mark interruptions and split cold from warm runs. Compare identical tasks and budgets.
4. **Choose by useful throughput.** Report independently correct automatic completions per active minute, incorrect automatic completions, review rate, median and p95 latency, memory failures and model downloads. Track false acceptance separately from missed answers. A model that abstains on everything has zero useful throughput. A small pilot screens designs and cannot certify a low production error rate.
5. **Launch in observation mode.** Keep actions disabled until each contract passes its own checks and the observed error rate meets the intended use. Promote one task family at a time. Re-run the same cases whenever a prompt, model, source or contract changes.

### Project and model references

- [Worker and generation logic](https://github.com/alexhspitzer-alt/MagicLaborerBox/blob/main/src/main.ts)
- [Source adapters](https://github.com/alexhspitzer-alt/MagicLaborerBox/blob/main/src/research-sources.ts)
- [Queue and recovery](https://github.com/alexhspitzer-alt/MagicLaborerBox/blob/main/src/laborer.ts)
- [USGS event query semantics](https://earthquake.usgs.gov/fdsnws/event/1/)
- [MiniLM passage ranking model](https://huggingface.co/cross-encoder/ms-marco-MiniLM-L6-v2)
- [Quantized browser weights](https://huggingface.co/Xenova/ms-marco-MiniLM-L-6-v2/blob/main/onnx/model_quantized.onnx)
