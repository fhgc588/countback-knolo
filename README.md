# Countback

**Can one failed check hide behind 100% passed and 0% failed?** Yes at 201 checks. At 200, the tie rule decides. At 199, no.

Open [index.html](index.html) from a downloaded copy, with [countback.js](countback.js) beside it. No server, analytics, model, or account. Toggle 200 / 201, then switch rounding. The two grids show complete runs with exactly the same displayed pass and failure rates.

This [Knolo Lane 3 example](https://github.com/HiveForensics-AI/knolo-core/issues/294) pairs an open V5 knowledge image with an exact integer solver. It makes two questions independently testable. Did the agent retrieve the right method? Do the counts it proposed actually work?

## Run

Use Node.js 22+ and npm. The demo and the arithmetic tests need only Node. The Knolo replay requires the locked dependencies. Once installed, all checks run locally.

```sh
node explain.mjs report.json
node --test oracle.test.mjs
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run verify
npm run cite
```

The example counts **passed, failed, skipped**, in that order. The focus is the combined number that did not pass. All inputs are synthetic.

| Assumptions | Fewest non-passes | Most non-passes |
| --- | --- | --- |
| 201 checks, 100 / 0 / 0, half up | 201 / 0 / 0 | 200 / 1 / 0 |
| 200 checks, 100 / 0 / 0, half up | 200 / 0 / 0 | 200 / 0 / 0 |
| 200 checks, 100 / 0 / 0, half even | 200 / 0 / 0 | 199 / 1 / 0 |
| 201 checks, 100.0 / 0.0 / 0.0, half up | 201 / 0 / 0 | 201 / 0 / 0 |

At 201, a single failed check is about 0.4975%. A single skip is possible too. Adding those individual upper bounds gives two, yet only one fits the displayed pass rate. Ask for the raw non-pass count before reporting a clean run.

## Reuse with another snapshot

Copy [report.json](report.json), edit it, then run `node explain.mjs my-report.json`. Or pass the parsed object to `solve` from [countback.js](countback.js).

- `total` is a positive integer string with at most 30 digits.
- `labels` is an exhaustive list of one to 200 non-overlapping percentages, all with the same denominator. Use unsigned strings without percent symbols and up to six decimal places. Preserve printed zeros. Each label carries its own precision.
- `focus` is a nonempty set of zero-based column indices written as an array.
- `rule` is `half-up`, `half-even`, or `either`. The latter tests both rules on the whole report. It never picks a different rule for each cell.
- Read `min` and `max` for the two complete witness tables and their rules. Counts are decimal strings. The status `forced` refers only to the group sum. For `inconsistent`, inspect each trial for an unattainable label, excess or shortfall. Invalid input is a separate error.

Use a single snapshot. If the denominator is unknown, the categories overlap, or the renderer truncates, weights runs or reallocates rounded remainders, request raw data. The solver cannot identify those conventions from a screenshot.

## Inspect the evidence

[Five short cards](playbook.json) cover scope, rounding endpoints, partition feasibility, witness construction and handoff. They can be used without the demo. To mount the shared image in an existing Knolo MCP config, use the absolute path to [countback.v5](countback.v5), [policy.json](policy.json) as policyPath, an empty writable audit directory and these fields. Replace both example paths. Use agent ID `box`.

```json
{
  "id": "files",
  "path": "/absolute/path/countback.v5",
  "policyPath": "/absolute/path/policy.json",
  "agents": ["box"],
  "principal": "box:reader",
  "sha256": "ab8718c07935939d5ea7a71c682a4eb70cdd0c7f4fedfb8896f02364975fcdf4",
  "stateRoot": "sha256-1af12f7f8ebaf2ed457ae4f307cadcf4fbe5891a3fd87cc9e96788b118b1a5ec"
}
```

Ask `knolo_search` for `hidden failures rounded reports` with limit 1. The expected card is `cards/witness.md`. The [bundle](receipt.json), [verification](verification.json) and [citation](citation.json) are committed as emitted by Knolo CLI 6.2.11.

[Replay](replay.mjs) builds the five public cards with knolo-box 0.1.2 in a fresh temporary directory. Skills, memory and transcripts have empty roots. It exports under Apache-2.0 without overrides, compares image bytes, mounts the build with @knolo/mcp 0.2.4 over stdio and runs two searches. It exports, verifies and cites both results, then checks that the original receipt agrees with the fresh query on the pin, plan, result, object and byte range. Receipt identifiers and timestamps may change.

**Negative control.** The second query retrieves the partition card. Its receipt verifies against the same image. Countback still refuses to use it for the first explanation. This check is specific to the expected query and card. A verified receipt establishes retrieval integrity. It cannot certify the report, arithmetic or real-world outcome.

## Why the bounds are sharp

For any label, integer counts that round to it form an interval. Find the endpoints with BigInt inequalities. Each tie is included or excluded according to the whole-report rule. Start at the lower endpoints and distribute the remaining units among available capacities. Filling the focus last minimizes its count. Filling it first maximizes it. Each unit can be placed independently, so the two extremes are attainable. This takes linear passes over the buckets regardless of the total.

[The independent oracle](oracle.test.mjs) enumerates all triples at 12 denominators and rounds forward by quotient and remainder. It compares 130,800 report and rule combinations, including impossible displays, and checks both witness tables. Other tests exercise mixed precision, missing values, 30-digit totals and exact ties. The exhaustive test covers these finite fixtures only.

## License and authorship

Apache-2.0, including the cards, code and synthetic example. See [LICENSE](LICENSE). OpenAI ChatGPT / Codex generated the concept, text, implementation, tests and demo and executed the local checks. Knolo produced the image and receipt artifacts. No private histories or customer data were used.
