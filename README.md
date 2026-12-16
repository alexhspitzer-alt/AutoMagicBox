# Auto Magic Box

Auto Magic Box is a local research source router. It compares a question with 26 source profiles, exposes the ranking and exports a validated `box.route.v1` decision. The benchmark measures whether the right source rises to the top before adding fetches or a planning loop.

## Run the browser app

Use Node.js 22.12 or later.

```sh
npm ci
npm run dev
```

Open the URL Vite prints. Start with **Keywords on the question** for an offline scoring run. **Embeddings on the question** downloads the pinned encoder on first use. The reranking methods also load the pinned pair scorer. The browser runs both models in a separate worker using WASM. Ranking runs locally. Research sends generated terms to public source APIs.

## General questions

Qwen2.5 0.5B Instruct describes the evidence needed in ordinary language. Mode F embeds that description and reranks the shortlist. Mode E handles an empty or unusable plan. Qwen then proposes a lookup per source. Extractors and the existing MiniLM reranker convert proposals to bounded search phrases or catalog entries. Code builds requests. After a successful lookup with budget left, Qwen reviews the top excerpt. The reranker maps its assessment to continue or finish. At most two ranked sources plus Wikipedia are attempted. The highest ranked excerpt stays visible with source links. Download JSON for the plan, candidate scores, conversions, reviews and evidence.

The first general run downloads about 500 MiB of additional model data. Low memory skips Qwen and uses original question terms. The exact earthquake and DOI paths stay separate. No new model downloads are required for conversion.

Structured coverage is limited. Country names use English browser region names and ISO 3166-1 code pairs. World Bank offers eight indicators with an optional year, Eurostat covers population by year, and BLS accepts explicit IDs or three common series. OECD requires explicit identifiers. Weather needs decimal coordinates and general USGS searches need two ISO dates (minimum magnitude defaults to zero). GBIF binomials are candidate names, without taxonomic verification. Missing inputs skip the source. Scores are uncalibrated. A valid format does not establish that a selected concept or excerpt answers the question.

## Run the command-line benchmark

```sh
npm run route -- --mode B "What was the strongest earthquake worldwide on February 27, 2010 UTC?"
node scripts/benchmark.mjs --modes A0,B,D,E > routing-results.jsonl
npm test
npm run build
```

The benchmark writes one validated record per case and method to stdout and prints aggregate counts to stderr. It rotates methods across cases. Use `--limit 5` for a smoke test. The Node runner uses the CPU backend and caches model weights locally. The 70 fixtures include 52 development questions, 12 cases where the router should abstain and six historical cases scored for institution fit. The fixtures reproduce the earlier keyword results and support development comparisons. Calibration requires fresh questions.

| Mode | Method |
|---|---|
| A0 | Keyword counts on the original question |
| A | Keyword counts on an executive’s source suggestion |
| B | Embeddings on the original question |
| C | Embeddings on an executive’s evidence description |
| D | Original question with keyword and embedding rank fusion |
| E | Method D followed by reranking the first four candidates |
| F | Method C followed by reranking the first four candidates |

Supply the executive text for A, C and F in the browser or via `--description` on the CLI. Mode A reproduces the keyword stage with observation-time tie abstention. B through F return raw rankings and an uncalibrated abstention when their scoring succeeds. A0 and A report a unique keyword match as a diagnostic selection. Every method runs in observation mode.

Use **Research question** for worldwide daily earthquake maxima in UTC or DOI lookup by exact title. Choose either example and edit its date or title. This runs method E, tries up to two compatible sources in ranked order and sends the requested date to USGS or the title to Crossref, DataCite or Europe PMC. The JSON download contains the question, ranking, attempts, evidence snapshot and a validated box.result.v1 result. DOI matches are display drafts. Queue integration and the executive loop are future work. Source descriptions summarize Laborer Box capabilities. Profiles should be rechecked against each adapter when dispatch is implemented.

## First benchmark

This CPU run used the 52 answerable development questions, with a provisional label set. Raw accuracy counts the first ranked candidate before the abstention policy.

| Method | Top one | Top three | Median warm local time |
|---|---:|---:|---:|
| A0 · Keywords | 16/52 | 16/52 | <1 ms |
| B · Embeddings | 45/52 | 50/52 | 4 ms |
| D · Keywords and embeddings | 46/52 | 50/52 | 4 ms |
| E · Add reranking | 47/52 | 50/52 | 29 ms |

Times are for the development machine across all 70 cases, excluding the first run per method. Phone latency and calibrated acceptance still need measurement. The six historical replays were 6/6 with B and D and 5/6 with E. These cases measure institution fit.

## Design and data

- [Semantic routing spec](docs/Specification.md) covers the experiments, quality gates, bridge integration and expansion plan.
- [Executive design](docs/Executive_Design.md) covers workflow state and the completed-result contract. The semantic routing spec supersedes its earlier forced-choice recommendation.
- [Routing schema](fixtures/route.schema.json) defines one routing decision. [Result schema](docs/Local_Box_Result_v1.schema.json) defines a completed job.
- [Catalog](fixtures/catalog.json) and [benchmark manifest](fixtures/experiment.json) pin the input snapshots. [Runtime settings](src/routing.mjs) pin the test model revisions and record the active backend in the policy hash.

Model sources are [Xenova/all-MiniLM-L6-v2](https://huggingface.co/Xenova/all-MiniLM-L6-v2) and [Xenova/ms-marco-MiniLM-L-6-v2](https://huggingface.co/Xenova/ms-marco-MiniLM-L-6-v2). Model weights download from Hugging Face and are excluded from Git.
