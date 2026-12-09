# Architecture and data contract

```mermaid
flowchart LR
  A["Frozen reference cases<br/>IDs, pairs, expected decisions, phrases"] --> V["Validate and align by case ID"]
  B["Recorded baseline outputs"] --> V
  C["Recorded candidate outputs"] --> V
  V --> E["Deterministic scoring<br/>case and pair checks"]
  E --> G["Diff scores and enforce release gate"]
  G --> J["JSON evidence"]
  G --> M["Markdown release report"]
  G --> H["Standalone interactive HTML"]
  G --> X["Optional CI exit code"]
```

| File | Responsibility |
| --- | --- |
| `fixtures/cases.json` | Ground truth and policy checks, grouped by customer issue and wording variant |
| `fixtures/baseline.json`, `fixtures/candidate.json` | Recorded reply snapshots; model-specific collection is deliberately separate |
| `src/evaluate.mjs` | Input validation, pure comparison, exact decisions, phrase checks and gate |
| `src/cli.mjs` | Local input/output, command options, exit status, report generation |
| `src/dashboard.html` | Offline case explorer with no assets or requests outside the report |
| `test/`, `scripts/` | Unit, CLI integration and optional browser interaction checks |

## Reference contract

One case per ID. The values for `id`, `segment`, `group`, `variant` and `input` are nonempty strings. A group has exactly two cases with distinct variants and the same segment and expected decision. `expected` has nonempty string keys `intent` and `action`, and a `facts` object with string, finite number or Boolean values. `required` and `forbidden` are each nonempty arrays of phrases; all required phrases must appear, and all forbidden phrases must be absent in the output.

Each snapshot uses the same IDs and adds `intent`, `action`, `facts`, and `reply`. Empty snapshots are allowed and scored as missing rather than interpreted as deleting the matching reference inputs. All reports use the same reference ordering and are deterministic for the same files and threshold.

## Why these choices

- **Recorded replies, not model calls.** The same inputs reproduce the same decisions. Production systems can plug in a separate adapter and record model, prompt, and corpus versions with the input snapshots.
- **Pairs are independent from correctness.** A stable wrong prediction still passes consistency. Case details mark both sides of a failed pair so the reviewer can inspect the counterpart without inflating the pair denominator.
- **Case evidence alongside averages.** A high score can hide a sensitive-information request. New hard reliability failures block even if the global average is unchanged or acceptable.
- **Plain-text rendering.** The HTML embeds escaped JSON and uses text nodes for every untrusted input. Recorded replies are never rendered as HTML. No model executes, fetches URLs, or submits information during evaluation.
