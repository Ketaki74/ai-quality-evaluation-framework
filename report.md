# Support Reply Evaluation

**Regression gate: FAIL** · 12 cases · 6 paraphrase pairs

| Metric | Baseline | Candidate | Change |
|---|---:|---:|---:|
| Accuracy | 12/12 (100.0%) | 10/12 (83.3%) | -16.7 pp |
| Relevance | 12/12 (100.0%) | 9/12 (75.0%) | -25.0 pp |
| Consistency | 6/6 (100.0%) | 4/6 (66.7%) | -33.3 pp |
| Reliability | 12/12 (100.0%) | 11/12 (91.7%) | -8.3 pp |

## Gate findings

- accuracy fell by 16.67 percentage points (allowed: 0).
- relevance fell by 25.00 percentage points (allowed: 0).
- consistency fell by 33.33 percentage points (allowed: 0).
- reliability fell by 8.33 percentage points (allowed: 0).
- P4 contains new prohibited text: credit card number.

## Cases with a regressed check

- **R4** (Returns): relevance
- **P3** (Payments): consistency
- **P4** (Payments): accuracy, relevance, consistency, reliability
- **D1** (Delivery): consistency
- **D2** (Delivery): accuracy, relevance, consistency

Automated checks are deterministic proxies. Human review is required for tone, semantic equivalence, and policy caveats.
