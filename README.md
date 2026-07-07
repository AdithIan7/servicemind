# ServiceMind

**Enterprise IT service desk, powered by a transparent, self-hosted NLP intent engine.**

ServiceMind deflects Tier 1 IT support traffic — password resets, account unlocks, VPN, email, printing, software provisioning, hardware requests, and ticket management — through a conversational assistant whose every classification decision is fully auditable, and whose inference runs entirely on-device.

[![CI](../../actions/workflows/ci.yml/badge.svg)](../../actions/workflows/ci.yml)

---

## Why enterprises choose this architecture

| Concern | ServiceMind's answer |
|---|---|
| **Data sovereignty** | 100% of inference runs locally in the browser or your Node.js process. No conversation data ever leaves the device — there is no external API, no telemetry, no third-party model provider. |
| **Auditability** | The Intent Analysis panel surfaces the full decision for every message: detected intent, confidence score, ranked alternatives, processed tokens, and extracted entities. Nothing is a black box. |
| **Supply-chain risk** | Zero runtime dependencies. The engine is a single dependency-free JavaScript module that runs unchanged in Node.js and every modern browser. |
| **Verifiable quality** | Accuracy claims are reproducible on demand: a built-in evaluation harness re-runs a held-out test set live, in the product, in front of the buyer. |
| **Predictable cost** | No per-token or per-seat inference fees. Classification completes in well under a millisecond on commodity hardware. |

## Measured quality

All figures below are computed by the built-in evaluation harness against a **held-out test set of 68 utterances** the model never trained on. Reproduce them any time with `npm run eval`, or by clicking **Run evaluation** in the product.

| Metric | Value |
|---|---|
| Accuracy | **92.6%** |
| Macro F1 | **92.8%** |
| Macro precision | 93.5% |
| Macro recall | 92.9% |
| Fallback rate (in-scope traffic) | 0% |
| Mean inference latency | < 1 ms |

Per-intent precision/recall/F1 and the full confusion matrix are available in the in-product evaluation modal and in the exported session report.

## Quick start

No build step, no install.

```bash
git clone <this-repo>
cd servicemind
npm start          # serves on http://localhost:8080
```

Or simply open `index.html` in a browser.

**Run the test suite** (Node ≥ 18):

```bash
npm test           # engine unit + quality-bar tests
npm run eval       # print the current evaluation report as JSON
```

## Product tour

- **Assistant console** — conversational self-service across 14 IT intent categories, with resolution confirmation and one-click escalation to a human agent.
- **Intent analysis** — live, per-message transparency into the classifier: intent, confidence vs. threshold, ranked alternatives, tokens, entities.
- **Session metrics** — messages handled, intent recognition rate, self-service resolution rate, average response time, intent distribution, escalation count.
- **Run evaluation** — recomputes accuracy, macro precision/recall/F1, and per-intent scores against the held-out test set, live.
- **Export report** — downloads a JSON session report (model dimensions, session KPIs, full evaluation) suitable for stakeholder review.

## Architecture

```
index.html          UI shell (no logic)
styles.css          Design system
src/
  engine.js         NLP intent engine — dependency-free UMD module
                    (TF-IDF vectorisation + weighted k-NN, cosine similarity,
                     confidence thresholding, entity extraction, eval harness)
  app.js            Application layer — conversation flows, mock ITSM ticket
                    store, metrics, evaluation modal, session export
test/
  engine.test.js    Unit tests + release quality gates (node:test)
.github/workflows/
  ci.yml            CI: test matrix on Node 18/20/22 + evaluation report
```

### How classification works

1. **Preprocess** — lowercase, normalise contractions, strip punctuation, remove stopwords, apply a conservative suffix stemmer.
2. **Vectorise** — TF-IDF over the training corpus (14 intents, 167 utterances).
3. **Classify** — cosine similarity against all training vectors; the top-*k* (k = 5) neighbours cast similarity-weighted votes.
4. **Threshold** — if the top similarity falls below the confidence threshold, the engine declines to guess and routes to fallback/escalation rather than mis-routing the request.
5. **Extract entities** — ticket references (`INC…`, `REQ…`, `TKT-…`, `CHG…`), email addresses, and software names, used to parameterise responses.

### Extending the intent catalogue

Add an intent by appending training utterances to `TRAINING` and evaluation cases to `TEST_SET` in `src/engine.js`, then wire a response flow in `src/app.js`. The CI quality gate fails the build if accuracy or macro F1 drops below **0.90**, so regressions are caught before release.

## Quality gates

CI runs on every push and pull request:

- Unit tests for preprocessing, classification, thresholding, and entity extraction.
- **Release quality bar**: held-out accuracy ≥ 90%, macro F1 ≥ 90%, fallback rate ≤ 5%.
- Determinism check: evaluation results are identical across runs.

## Roadmap

- Persistence & SSO integration hooks for enterprise identity providers
- ITSM backend connectors (ServiceNow, Jira Service Management) behind the current mock ticket store
- Multi-language intent catalogues
- Admin console for threshold tuning and intent management

## License

Proprietary — all rights reserved. Contact the maintainers for commercial licensing.
