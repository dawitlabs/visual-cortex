import { fixture, type Family } from "../fixtures.ts";
import { parse, type Visual } from "./index.ts";
type RecordRow = {
  id: string;
  name: Family;
  variant: number;
  frames: string[];
};
const map: Record<Family, [string, string, string, string, string]> = {
  chart: ["height", "svg-unit", "svg-local", "svg", "rect.getBBox().height"],
  graph: ["tipX", "svg-unit", "svg-local", "svg", "polygon first vertex x"],
  simulation: [
    "total",
    "packets",
    "data",
    "dom",
    "sum displayed packet counts",
  ],
  motion: [
    "centerX",
    "px",
    "canvas",
    "pixels",
    "midpoint of occupied alpha scanline",
  ],
  layout: [
    "overflow",
    "css-px",
    "viewport",
    "dom",
    "clamp right edge overflow to zero minimum",
  ],
  interaction: ["count", "items", "data", "dom", "read output after input"],
  state: ["present", "boolean01", "data", "dom", "find incoming message ID"],
  performance: ["duration", "ms", "data", "dom", "read supplied duration"],
  design: ["gap", "css-px", "viewport", "dom", "second left minus first right"],
  evidence: [
    "difference",
    "checks",
    "data",
    "dom",
    "reported minus distinct IDs",
  ],
};
export function fromCase(row: RecordRow, trace: number[]): Visual {
  const { id, name, variant, frames } = row;
  const [metric, unit, space, source, method] = map[name];
  const { expected, rule } = fixture(name, variant, false);
  if (frames.length !== trace.length) throw Error("Unaligned observations");
  const actions =
    name === "interaction"
      ? ["initial", "ArrowRight", "ArrowRight"]
      : name === "state"
        ? ["initial", "receive", "refresh"]
        : ["initial", "step", "step"];
  return parse({
    version: "0.1.0",
    id: "case-" + id,
    kind: name,
    intent: rule,
    replay: {
      adapter: "r012",
      scenario: "case-" + id,
      variant,
      clock: "logical",
    },
    metrics: [
      {
        id: metric,
        unit,
        space,
        expected,
        operator: name === "performance" ? "lte" : "eq",
        minConfidence: 1,
        tolerance: 0,
      },
    ],
    events: expected.map((_, tick) => ({
      tick,
      id: "e" + tick,
      action: actions[tick],
      ...(tick ? { cause: "e" + (tick - 1) } : {}),
    })),
    frames: frames.map((sha256, tick) => ({
      tick,
      sha256,
      observations: [
        { metric, source, method, value: trace[tick], confidence: 1 },
      ],
    })),
  });
}
