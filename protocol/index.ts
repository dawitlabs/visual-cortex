import { Ajv2020 } from "ajv/dist/2020.js";
import { schema, type Visual } from "./schema.ts";
export { schema, type Visual };
const validate = new Ajv2020({ ownProperties: true }).compile<Visual>(schema);
export function parse(input: unknown): Visual {
  if (!validate(input))
    throw Error("Invalid VRP " + JSON.stringify(validate.errors));
  const metrics = new Set<string>();
  const ticks = input.metrics[0].expected.length;
  for (const m of input.metrics) {
    if (metrics.has(m.id) || m.expected.length !== ticks)
      throw Error("Duplicate metric or mismatched timeline " + m.id);
    metrics.add(m.id);
  }
  const events = new Set<string>();
  let last = -1;
  for (const e of input.events) {
    if (
      e.tick < last ||
      e.tick >= ticks ||
      events.has(e.id) ||
      (e.cause && !events.has(e.cause))
    )
      throw Error("Invalid event order or cause " + e.id);
    events.add(e.id);
    last = e.tick;
  }
  last = -1;
  for (const f of input.frames) {
    if (f.tick <= last || f.tick >= ticks)
      throw Error("Invalid frame order or range");
    last = f.tick;
    const seen = new Set<string>();
    for (const o of f.observations) {
      const key = o.metric + "/" + o.source;
      if (!metrics.has(o.metric) || seen.has(key))
        throw Error("Unknown metric or duplicate source " + key);
      seen.add(key);
    }
  }
  return input;
}
export function evaluate(input: unknown) {
  const doc = parse(input);
  const frames = new Map(doc.frames.map((f) => [f.tick, f]));
  const checks = doc.metrics.flatMap((m) =>
    m.expected.map((expected, tick) => {
      const frame = frames.get(tick);
      const raw = frame?.observations.filter((o) => o.metric === m.id) ?? [];
      const trusted = raw.filter((o) => o.confidence >= m.minConfidence);
      const values = trusted.map((o) => o.value);
      const meets = (v: number) =>
        (m.operator === "eq" ? Math.abs(v - expected) : v - expected) <=
        m.tolerance;
      const conflict =
        values.length > 1 &&
        (Math.max(...values) - Math.min(...values) > m.tolerance ||
          values.some(meets) !== values.every(meets));
      const reason = !frame
        ? "missing-frame"
        : !raw.length
          ? "missing-observation"
          : !trusted.length
            ? "low-confidence"
            : conflict
              ? "conflict"
              : undefined;
      const ok = values.every(meets);
      return {
        metric: m.id,
        tick,
        expected,
        unit: m.unit,
        sha256: frame?.sha256,
        observations: raw,
        reason,
        verdict: reason ? "unknown" : ok ? "pass" : "fail",
      };
    }),
  );
  return {
    id: doc.id,
    verdict: checks.some((c) => c.verdict === "fail")
      ? "fail"
      : checks.some((c) => c.verdict === "unknown")
        ? "unknown"
        : "pass",
    checks,
  };
}
