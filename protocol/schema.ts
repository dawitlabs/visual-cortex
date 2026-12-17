import { Type as T, type Static } from "@sinclair/typebox";
const closed = { additionalProperties: false };
const id = T.String({ pattern: "^[a-zA-Z][a-zA-Z0-9_.-]{0,79}$" });
const label = T.String({ minLength: 1, maxLength: 512, pattern: "\\S" });
const tick = T.Integer({ minimum: 0, maximum: 9999 });
const probability = T.Number({ minimum: 0, maximum: 1 });
const space = T.Union(
  ["svg-local", "viewport", "canvas", "data"].map((v) => T.Literal(v)),
);
const measure = T.Object(
  {
    id,
    unit: id,
    space,
    operator: T.Union([T.Literal("eq"), T.Literal("lte")]),
    expected: T.Array(T.Number(), { minItems: 1, maxItems: 10000 }),
    tolerance: T.Number({ minimum: 0 }),
    minConfidence: probability,
  },
  closed,
);
const observation = T.Object(
  {
    metric: id,
    source: id,
    method: label,
    value: T.Number(),
    confidence: probability,
  },
  closed,
);
const frame = T.Object(
  {
    tick,
    sha256: T.String({ pattern: "^[0-9a-f]{64}$" }),
    observations: T.Array(observation, { maxItems: 256 }),
  },
  closed,
);
const event = T.Object(
  { id, tick, action: label, cause: T.Optional(id) },
  closed,
);
export const schema = T.Object(
  {
    version: T.Literal("0.1.0"),
    id,
    kind: id,
    intent: label,
    replay: T.Object(
      { adapter: id, scenario: id, variant: tick, clock: T.Literal("logical") },
      closed,
    ),
    metrics: T.Array(measure, { minItems: 1, maxItems: 64 }),
    events: T.Array(event, { maxItems: 10000 }),
    frames: T.Array(frame, { maxItems: 10000 }),
  },
  {
    ...closed,
    $schema: "https://json-schema.org/draft/2020-12/schema",
    $id: "urn:visual-cortex:vrp:0.1.0",
    title: "Visual Representation Protocol",
  },
);
export type Visual = Static<typeof schema>;
