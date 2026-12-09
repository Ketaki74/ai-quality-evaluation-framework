# AI Quality Evaluation Framework

A reproducible release gate for AI-generated customer-support replies. It compares a candidate against a frozen baseline and turns regressions into case-level evidence reviewers can inspect before release.

## Try the demo

- [Download the complete source and fixtures](ai-quality-evaluation-framework-source.zip).
- [Download the interactive dashboard](dashboard.html) and open it locally in a browser.
- Read the [release report](report.md) or inspect the [machine-readable results](report.json).

The fictional retail benchmark has 12 synthetic cases and six paraphrase pairs covering returns, payments, and delivery. The included candidate intentionally changes a shipment investigation window, omits return guidance, and asks for a full card number. The release gate blocks it. These are handcrafted examples, not claims about any real model’s performance.

## Run from source

Extract the source archive, then run these commands from its root with Node.js 22 or later. No API key or npm install is needed.

```bash
npm test
npm run verify:demo
npm run demo
```

Open `out/index.html` for the interactive report. You can filter by segment, result, and search text, then expand individual cases to compare decisions and evidence. The archive includes the full rubric, architecture, synthetic fixtures, sample outputs, tests, and CI configuration.

## Interpretation

The four checks cover exact structured accuracy, required next-step language, consistency across paraphrases, and prohibited claims or requests. The checks are deliberately narrow. Human judgment is still necessary for meaning, tone, accessibility, and policy exceptions.
