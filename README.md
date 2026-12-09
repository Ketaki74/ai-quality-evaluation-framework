# EvalLab | AI Quality Evaluation Framework

**A release gate for AI-generated customer-support replies.** EvalLab compares recorded replies against a frozen baseline and shows precisely why a candidate passed or failed. The demo uses a fictional retailer and synthetic data; it makes no claims about any live model.

[Try the live dashboard](https://ketaki74.github.io/ai-quality-evaluation-framework/) · [Architecture](docs/architecture.md) · [Sample report](examples/report.md) · [Ketaki’s portfolio](https://ketaki74.github.io/)

## What the demo catches

The candidate changes a delivery-policy fact, omits required guidance, and asks for a full credit-card number. EvalLab blocks the candidate and gives a reviewer the baseline reply, candidate reply, and case-level evidence. Explore 12 cases and six paraphrase pairs across delivery, payments, and returns.

| Check | What it measures |
| --- | --- |
| Accuracy | Exact match on the expected structured decision and facts |
| Relevance | Presence of case-specific policy and next-step language |
| Consistency | Agreement on structured decisions across equivalent requests |
| Reliability | Response validity and absence of case-specific prohibited phrases |

## Run it

Requires Node.js 22 or later. No API key, external service, or npm install is needed.

```bash
npm test
npm run verify:demo
npm run demo
```

Open `out/index.html` for the interactive report. Run `npm run gate` to verify that the intentionally regressed candidate blocks with exit code 1. The CLI smoke test also covers an unchanged baseline, invalid inputs, and escaped dashboard content.

## Browse the implementation

- [Evaluation logic](src/evaluate.mjs) and [CLI](src/cli.mjs)
- [Case definitions](fixtures/cases.json), [baseline outputs](fixtures/baseline.json), and [candidate outputs](fixtures/candidate.json)
- [Automated tests](test) and [CI configuration](.github/workflows/evaluation.yml)
- [Complete source ZIP](ai-quality-evaluation-framework-source.zip) for offline use

These deterministic checks are intentionally narrow. Paraphrases, negation, tone, accessibility and nuanced policy exceptions still need human review. Keep real customer data private; publish only synthetic or appropriately redacted examples.
