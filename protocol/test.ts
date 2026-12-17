import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";
import { schema, evaluate, parse, type Visual } from "./index.ts";
const load = (f: string) => JSON.parse(readFileSync(f, "utf8"));
const example = () => parse(load("examples/interaction.json"));
const clean = () => {
  const x = example();
  x.frames[1].observations[0].value = 20;
  return x;
};
test("schema file matches runtime", () =>
  assert.deepEqual(
    load("protocol/vrp.schema.json"),
    JSON.parse(JSON.stringify(schema)),
  ));
test("fault at tick 1, intact final frame", () => {
  const r = evaluate(example());
  assert.equal(r.verdict, "fail");
  assert.deepEqual(
    r.checks.map((c) => c.verdict),
    ["pass", "fail", "pass"],
  );
  assert.equal(evaluate(clean()).verdict, "pass");
});
test("all published examples demonstrate a violation", () => {
  for (const kind of ["chart", "graph", "simulation", "interaction"])
    assert.equal(evaluate(load("examples/" + kind + ".json")).verdict, "fail");
});
test("missing history cannot certify a pass", () => {
  const x = example();
  x.frames = x.frames.slice(-1);
  const r = evaluate(x);
  assert.equal(r.verdict, "unknown");
  assert.equal(r.checks[0].reason, "missing-frame");
});
test("known violation survives incomplete evidence", () => {
  const x = example();
  x.frames.pop();
  assert.equal(evaluate(x).verdict, "fail");
});
test("low confidence and absent readings", () => {
  const x = clean();
  x.frames[1].observations[0].confidence = 0.2;
  assert.equal(evaluate(x).checks[1].reason, "low-confidence");
  x.frames[1].observations = [];
  assert.equal(evaluate(x).checks[1].reason, "missing-observation");
});
test("conflict between sources including tolerance boundary", () => {
  const x = clean();
  const obs = x.frames[1].observations;
  obs.push({ ...obs[0], source: "ocr", value: 22 });
  assert.equal(evaluate(x).checks[1].reason, "conflict");
  x.metrics[0].tolerance = 1;
  obs[0].value = 21;
  assert.equal(evaluate(x).verdict, "unknown");
  obs[1].confidence = 0.5;
  assert.equal(evaluate(x).verdict, "pass");
});
test("upper bound supports tolerance", () => {
  const x = example();
  x.metrics[0].operator = "lte";
  x.metrics[0].tolerance = 1;
  x.frames[0].observations[0].value = 11;
  assert.equal(evaluate(x).verdict, "pass");
  x.frames[0].observations[0].value = 12;
  assert.equal(evaluate(x).verdict, "fail");
});
const invalid: Record<string, (d: Visual) => void> = {
  "bad version": (d) => Object.assign(d, { version: "next" }),
  "extra property": (d) => Object.assign(d, { broken: true }),
  "invalid confidence": (d) => (d.frames[0].observations[0].confidence = 2),
  nonfinite: (d) => (d.metrics[0].expected[0] = NaN),
  "missing hash": (d) => (d.frames[0].sha256 = ""),
  "duplicate metric": (d) => d.metrics.push(d.metrics[0]),
  "orphan reading": (d) => (d.frames[0].observations[0].metric = "other"),
  "duplicate reading": (d) =>
    d.frames[0].observations.push(d.frames[0].observations[0]),
  "frame order": (d) => d.frames.reverse(),
  "out of bounds": (d) => (d.frames[2].tick = 3),
  "circular cause": (d) => (d.events[0].cause = "e2"),
  "reused event": (d) => (d.events[1].id = "e0"),
  "timeline mismatch": (d) =>
    d.metrics.push({ ...d.metrics[0], id: "new", expected: [1] }),
};
for (const [name, mutate] of Object.entries(invalid))
  test("reject " + name, () => {
    const x = example();
    mutate(x);
    assert.throws(() => parse(x));
  });

import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";

test("CLI verifies supplied frame bytes and distinguishes all verdicts", () => {
  const dir = mkdtempSync(join(tmpdir(), "vrp-"));
  try {
    const file = join(dir, "input.json");
    const run = (x: Visual) => {
      writeFileSync(file, JSON.stringify(x));
      return spawnSync(process.execPath, ["protocol/cli.ts", file, dir], {
        encoding: "utf8",
      });
    };
    const doc = clean();
    for (const frame of doc.frames) {
      const data = Buffer.from("frame" + frame.tick);
      writeFileSync(join(dir, frame.tick + ".png"), data);
      frame.sha256 = createHash("sha256").update(data).digest("hex");
    }
    const ok = run(doc);
    assert.equal(ok.status, 0);
    assert.equal(JSON.parse(ok.stdout).verifiedFrameHashes, 3);
    doc.frames[1].observations[0].value = 10;
    assert.equal(run(doc).status, 1);
    doc.frames.splice(1, 1);
    assert.equal(run(doc).status, 2);
    writeFileSync(join(dir, "0.png"), "changed");
    assert.equal(run(doc).status, 3);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
