import { chromium } from "playwright-core";
import chrome from "@sparticuz/chromium";
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { families, fixture, verify, type Family } from "./fixtures.ts";
const hash = (s: string | Buffer) =>
  createHash("sha256").update(s).digest("hex");
const save = (file: string, data: unknown) =>
  writeFileSync(file, JSON.stringify(data, null, 2) + "\n");
const browser = await chromium.launch({
  args: chrome.args,
  executablePath: await chrome.executablePath(),
});
try {
  const page = await browser.newPage({ viewport: { width: 360, height: 300 } });
  const rows = [];
  for (const name of families) {
    for (let i = 0; i < 25; i++) {
      let reference: string[] = [];
      for (const broken of [false, true]) {
        const { rule, units, expected, frames } = fixture(name, i, broken);
        const id = hash(["r012", name, i, broken].join("/")).slice(0, 16);
        const dir = "cases/" + id;
        mkdirSync(dir, { recursive: true });
        const trace: number[] = [],
          images: string[] = [];
        for (let t = 0; t < expected.length; t++) {
          if (frames[t] !== undefined) {
            await page.setContent(
              `<!doctype html><style>*{box-sizing:border-box}body{margin:0;padding:24px;font:18px Arial;color:#19324a;background:#f4f7fa}header{font:bold 13px monospace;text-transform:uppercase;letter-spacing:2px;margin-bottom:24px}strong{display:block;margin:12px 0;font-size:24px}small{display:inline-block;width:25px;font:14px/22px monospace}b,input{padding:12px;background:#d4eee9;border:1px solid #148377}input{font-size:18px}</style><header>${name}</header><main>${frames[t]}</main>`,
            );
            if (name === "interaction")
              await page.evaluate(
                ({ broken, n }) => {
                  const input = document.querySelector("input")!;
                  input.oninput = () => {
                    if (!broken || input.value !== "2")
                      document.querySelector("strong")!.textContent = String(
                        +input.value * n,
                      );
                  };
                },
                { broken, n: i + 10 },
              );
          } else {
            await page.locator("input").press("ArrowRight");
            assert.equal(
              await page.locator("input").inputValue(),
              String(t + 1),
            );
          }
          const observed = await page.evaluate(
            ({ name, n }: { name: Family; n: number }) => {
              const main = document.querySelector("main")!;
              const numbers = () => main.innerText.match(/\d+/g)!.map(Number);
              switch (name) {
                case "chart":
                  return document.querySelector("rect")!.getBBox().height;
                case "graph":
                  return document.querySelector("polygon")!.points[0].x;
                case "simulation":
                  return numbers().reduce((a, b) => a + b, 0);
                case "motion": {
                  const canvas = document.querySelector("canvas")!,
                    ctx = canvas.getContext("2d")!;
                  ctx.fillStyle = "#148377";
                  ctx.beginPath();
                  ctx.arc(Number(canvas.dataset.x), 45, 10, 0, 2 * Math.PI);
                  ctx.fill();
                  const pixels = ctx.getImageData(0, 45, 240, 1).data;
                  const ink = Array.from({ length: 240 }, (_, k) => k).filter(
                    (k) => pixels[4 * k + 3] > 127,
                  );
                  return (ink[0] + ink.at(-1)! + 1) / 2;
                }
                case "layout":
                  return Math.max(
                    0,
                    document.querySelector("input")!.getBoundingClientRect()
                      .right -
                      document.querySelector("section")!.getBoundingClientRect()
                        .right,
                  );
                case "interaction":
                case "performance":
                  return numbers()[0];
                case "state":
                  return Number(numbers().includes(n));
                case "design": {
                  const [a, b] = Array.from(
                    document.querySelectorAll("b"),
                    (el) => el.getBoundingClientRect(),
                  );
                  return b.left - a.right;
                }
                case "evidence":
                  return (
                    numbers()[0] -
                    new Set(
                      Array.from(
                        document.querySelectorAll("small"),
                        (el) => el.textContent,
                      ),
                    ).size
                  );
              }
            },
            { name, n: i + 10 },
          );
          trace.push(observed);
          images.push(
            hash(await page.screenshot({ path: dir + "/" + t + ".png" })),
          );
        }
        assert.equal(
          verify(name, expected, trace),
          broken ? "fail" : "pass",
          dir,
        );
        if (!broken) reference = images;
        else assert.notDeepEqual(images, reference, dir);
        save(dir + "/input.json", { rule, units, trace });
        rows.push({ id, name, variant: i, broken, frames: images });
      }
    }
    console.log(name, 50);
  }
  save("key.json", rows);
  console.log(browser.version(), rows.length, "cases");
} finally {
  await browser.close();
}
