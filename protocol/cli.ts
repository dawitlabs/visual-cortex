import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { evaluate, parse } from "./index.ts";
try {
  const [file, dir, ...extra] = process.argv.slice(2);
  if (!file || extra.length)
    throw Error("Usage: npm run vrp -- document.json [frame-directory]");
  const doc = parse(JSON.parse(readFileSync(file, "utf8")));
  if (dir)
    for (const frame of doc.frames) {
      const bytes = readFileSync(join(dir, frame.tick + ".png"));
      if (createHash("sha256").update(bytes).digest("hex") !== frame.sha256)
        throw Error("Frame hash mismatch at tick " + frame.tick);
    }
  const report = evaluate(doc);
  console.log(
    JSON.stringify(
      { ...report, verifiedFrameHashes: dir ? doc.frames.length : 0 },
      null,
      2,
    ),
  );
  process.exitCode =
    report.verdict === "pass" ? 0 : report.verdict === "fail" ? 1 : 2;
} catch (e) {
  console.error(
    JSON.stringify({
      error: e instanceof Error ? e.message : "Invalid document",
    }),
  );
  process.exitCode = 3;
}
