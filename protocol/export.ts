import { readFileSync, writeFileSync } from "node:fs";
import { fromCase } from "./benchmark.ts";
import { evaluate, schema } from "./index.ts";
import assert from "node:assert/strict";
const save = (file: string, obj: unknown) =>
  writeFileSync(file, JSON.stringify(obj, null, 2) + "\n");
if (process.argv.includes("--schema")) save("protocol/vrp.schema.json", schema);
const rows = JSON.parse(readFileSync("key.json", "utf8"));
assert.equal(rows.length, 500);
for (const row of rows) {
  const dir = "cases/" + row.id;
  const { trace } = JSON.parse(readFileSync(dir + "/input.json", "utf8"));
  const doc = fromCase(row, trace);
  assert.equal(evaluate(doc).verdict, row.broken ? "fail" : "pass");
  save(dir + "/vrp.json", doc);
  if (
    process.argv.includes("--examples") &&
    row.variant === 0 &&
    row.broken &&
    ["chart", "graph", "simulation", "interaction"].includes(row.name)
  )
    save("examples/" + row.name + ".json", doc);
}
console.log("Checked and exported", rows.length, "VRP documents");
