# Visual Representation Protocol · 0.1.0

Experimental numeric evidence format. Each document describes one scenario on a logical clock. The public [JSON Schema](vrp.schema.json) defines the JSON shape. The [TypeScript validator](index.ts) also checks cross-references and time ordering. Other implementations must perform both stages.

## Read a case

Start with the [slider](../examples/interaction.json). The expected counts are 10, 20 and 30. The observed middle count stays at 10. The correct final frame cannot erase this earlier violation.

~~~sh
npm ci
npm run test:protocol
node protocol/cli.ts examples/interaction.json
~~~

The last command intentionally exits 1. JSON goes to stdout for valid records. Malformed documents and hash errors go to stderr.

| Exit | Meaning |
| --- | --- |
| 0 | Every required measurement passes |
| 1 | At least one unambiguous measurement violates a rule |
| 2 | No proven violation and at least one unresolved check |
| 3 | Invalid input, missing supplied file or mismatched hash |

## Contract

- **Intent** is a human-readable requirement. The evaluator uses numeric metrics only. The caller must establish that these metrics express the intent.
- **Metrics** have unique IDs. Every expected array uses the same timeline starting at tick 0. A metric declares one unit and coordinate space. Use separate metrics for SVG-local geometry, viewport geometry, canvas pixels and data. Convert observations into matching units before submitting them.
- **Rules** compare absolute error against tolerance for eq, or observed minus expected against tolerance for lte. Tolerance uses the metric's unit. Confidence is an adapter assertion between zero and one. It is not a calibrated model probability.
- **Events** have unique IDs and nondecreasing ticks. An optional cause must reference a previously listed event. These are producer assertions about ordering and causality.
- **Frames** occur in strictly increasing tick order. Each observation references a declared metric, identifies its source and describes how the value was obtained. A source can report once per metric per frame. Each SHA-256 digest covers the original PNG bytes.
- **Uncertainty** applies when a frame or reading is absent, all readings fall below the minimum confidence, or eligible sources disagree. A spread above the tolerance or a split between passing and failing readings counts as disagreement. Low-confidence observations remain in the report. A proven failure elsewhere takes priority over unknown.
- **Versioning** is exact. Unsupported versions and extra properties are rejected. This draft does not execute expressions, fetch remote assets, infer graph topology or simulate physics.

## Repeat and verify

Run `npm test` to render the pinned R01.2 fixtures and export one vrp.json per case. The replay adapter uses the case ID to look up a scenario in key.json, with its variant and ordered actions. The benchmark regenerates the entire suite. The replay metadata alone cannot rebuild an arbitrary application.

~~~sh
node protocol/cli.ts cases/37f3c0907243f553/vrp.json cases/37f3c0907243f553
~~~

The optional second argument checks each declared digest against the file named by its tick, such as 1.png. Without it no bytes are checked. A matching hash links supplied bytes to a record. It cannot prove the producer extracted the correct measurement. Fonts and rendering differences can change hashes between machines.

For agent trials keep the existing input.json and PNGs as the blinded inputs. The VRP document contains expectations and scenario identifiers. The trial runner does not send it to the model.

## Maintainers

After generating the corpus, run `node protocol/export.ts --schema --examples` to regenerate the schema and four illustrative failures. The runtime schema is defined in schema.ts. Run `npm run test:protocol` to compare the checked-in schema with the runtime definition and exercise malformed inputs and verdicts.
