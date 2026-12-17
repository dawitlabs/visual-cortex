export const families = [
  "chart",
  "graph",
  "simulation",
  "motion",
  "layout",
  "interaction",
  "state",
  "performance",
  "design",
  "evidence",
] as const;
export type Family = (typeof families)[number];
export function fixture(kind: Family, i: number, fault: boolean) {
  const delta = fault ? 2 + (i % 6) : 0;
  const n = 10 + i;
  const spec = (
    rule: string,
    units: string,
    expected: number[],
    frames: string[],
  ) => ({ rule, units, expected, frames });
  const label = (text: string) => "<strong>" + text + "</strong>";
  switch (kind) {
    case "chart": {
      const value = 40 + i;
      return spec(
        "Bar height must encode " +
          value +
          " users at 2 SVG units per user from zero.",
        "SVG height",
        [2 * value],
        [
          `<svg width="280" height="180"><path d="M40 160H270 M40 60H270" stroke="#abc"/><text x="8" y="64">50</text><text x="8" y="164">0</text><rect x="122" y="${160 - 2 * (value + delta)}" width="56" height="${2 * (value + delta)}" fill="#148377"/></svg>`,
        ],
      );
    }
    case "graph": {
      const right = i % 2 === 0;
      const from = "A" + n,
        to = "B" + n;
      return spec(
        "Follow the arrow from " +
          (right ? from : to) +
          " to " +
          (right ? to : from) +
          ".",
        "Arrow tip x. Left endpoint 70, right 230.",
        [right ? 230 : 70],
        [
          `<svg width="300" height="100"><text x="6" y="55">${from}</text><text x="245" y="55">${to}</text><path stroke="#1d3655" stroke-width="3" d="M70 50H230"/><polygon points="${right !== fault ? "230,50 211,40 211,60" : "70,50 89,40 89,60"}"/></svg>`,
        ],
      );
    }
    case "simulation":
      return spec(
        "Account for " +
          n +
          " packets at all three ticks, with no duplication or loss.",
        "Sum of queued, in flight and delivered packets",
        [n, n, n],
        [0, 1, 2].map(
          (t) =>
            label("Queued " + (n - t - (t === 1 && fault ? 1 : 0))) +
            "In flight " +
            (t % 2) +
            " · Delivered " +
            (t === 2 ? 2 : 0),
        ),
      );
    case "motion": {
      const coords = [32, 90 + i, 148 + 2 * i];
      return spec(
        "The canvas dot must advance by " +
          (58 + i) +
          " pixels each tick from x=32.",
        "Painted center x, canvas pixels",
        coords,
        coords.map(
          (x, t) =>
            `<canvas width="240" height="90" data-x="${x - (t === 1 ? delta : 0)}"></canvas>`,
        ),
      );
    }
    case "layout": {
      const width = 258 + i;
      return spec(
        "The entire input must fit inside the panel, width " +
          width +
          " CSS px.",
        "Right overflow in CSS px",
        [0],
        [
          `<section style="width:${width}px;overflow:hidden;outline:1px solid #888"><input style="width:${width + delta}px" value="Example ${n}"></section>`,
        ],
      );
    }
    case "interaction":
      return spec(
        "At slider positions 1, 2 and 3, count must equal position times " +
          n +
          ".",
        "Displayed count after keyboard input",
        [n, 2 * n, 3 * n],
        [
          `<input type="range" min="1" max="3" value="1" aria-label="Factor"><strong>${n}</strong>`,
        ],
      );
    case "state":
      return spec(
        "Message " +
          n +
          " arrives in step 1 and must survive the stale refresh in step 2.",
        "Presence of message " + n + " as 0 or 1",
        [0, 1, 1],
        ["Inbox", "Incoming", "Refresh"].map(
          (s, t) =>
            s +
            label("Message " + (n - 1)) +
            (t && !(t === 2 && fault) ? label("Message " + n) : ""),
        ),
      );
    case "performance": {
      const budget = 16 + i;
      return spec(
        "No frame may exceed " + budget + " ms in this recorded trace.",
        "Frame duration in ms",
        [budget, budget, budget],
        [budget - 4, budget + delta, budget - 2].map((k) => label(k + " ms")),
      );
    }
    case "design":
      return spec(
        "The gap between tiles must be " + n + " CSS pixels.",
        "Measured horizontal gap in CSS px",
        [n],
        [
          `<section style="display:flex;gap:${n + delta}px"><b>One</b><b>Two</b></section>`,
        ],
      );
    case "evidence":
      return spec(
        "The reported check count must equal the number of unique run IDs.",
        "Reported minus unique count",
        [0],
        [
          label("Checks " + (n + (fault ? 1 : 0))) +
            "<section>" +
            Array.from(
              { length: n },
              (_, k) => "<small>" + String(k + 1).padStart(2, "0") + "</small>",
            ).join(" ") +
            "</section>",
        ],
      );
  }
}
export function verify(kind: Family, expected: number[], observed: number[]) {
  if (
    !expected.length ||
    expected.length !== observed.length ||
    !observed.every(Number.isFinite)
  )
    return "unknown";
  return observed.every((x, t) =>
    kind === "performance" ? x <= expected[t] : x === expected[t],
  )
    ? "pass"
    : "fail";
}
