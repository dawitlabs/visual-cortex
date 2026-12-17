import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { families, fixture, verify, type Family } from "./fixtures.ts";

type Row = {
  id: string;
  name: Family;
  variant: number;
  broken: boolean;
  frames: string[];
};
const rows: Row[] = JSON.parse(readFileSync("key.json", "utf8"));
test("complete, unique sample", () => {
  assert.equal(rows.length, 500);
  assert.equal(new Set(rows.map((r) => r.id)).size, 500);
});
test("check boundaries and absent observations", () => {
  assert.equal(verify("performance", [16], [16]), "pass");
  assert.equal(verify("performance", [16], [17]), "fail");
  assert.equal(verify("state", [0, 1, 1], [0, 1]), "unknown");
  assert.equal(verify("chart", [1], [NaN]), "unknown");
  assert.equal(verify("motion", [], []), "unknown");
});
for (const name of families)
  test(name, () => {
    for (let i = 0; i < 25; i++) {
      const pair = rows.filter((r) => r.name === name && r.variant === i);
      assert.deepEqual(
        pair.map((r) => r.broken),
        [false, true],
      );
      const reference = fixture(name, i, false);
      for (const row of pair) {
        const dir = "cases/" + row.id;
        const obj = JSON.parse(readFileSync(dir + "/input.json", "utf8"));
        assert.equal(obj.rule, reference.rule);
        assert.deepEqual(Object.keys(obj).sort(), ["rule", "trace", "units"]);
        assert.equal(
          verify(name, reference.expected, obj.trace),
          row.broken ? "fail" : "pass",
        );
        assert.equal(row.frames.length, reference.expected.length);
        row.frames.forEach((digest, t) =>
          assert.equal(
            createHash("sha256")
              .update(readFileSync(dir + "/" + t + ".png"))
              .digest("hex"),
            digest,
          ),
        );
      }
      assert.notDeepEqual(pair[0].frames, pair[1].frames);
      if (
        [
          "state",
          "interaction",
          "motion",
          "simulation",
          "performance",
        ].includes(name)
      ) {
        assert.equal(pair[0].frames[0], pair[1].frames[0]);
        assert.notEqual(
          pair[0].frames.at(-1) === pair[1].frames.at(-1),
          name === "state",
        );
      }
    }
  });
