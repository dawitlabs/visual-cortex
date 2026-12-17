// An SVG's local geometry and visible geometry can disagree.
const { PNG } = require("pngjs");
const fs = require("node:fs");
const assert = require("node:assert/strict");
async function run() {
  const c = (await import("@sparticuz/chromium")).default;
  const b = await require("playwright-core").chromium.launch({
    executablePath: await c.executablePath(),
    args: c.args,
  });
  try {
    const page = await b.newPage({ viewport: { width: 200, height: 200 } });
    fs.mkdirSync("transforms", { recursive: true });
    const rows = [];
    for (const expected of [60, 90, 120]) {
      for (const [scenario, local, visible] of [
        ["clean", expected, expected],
        ["wrong-local", expected - 12, expected - 12],
        ["stretched", expected, expected + 12],
        ["compensated", expected - 12, expected],
        ["occluded", expected, expected - 12],
      ] as const) {
        const scale = scenario === "occluded" ? 1 : visible / local;
        const file = "transforms/" + expected + "-" + scenario + ".png";
        await page.setContent(
          `<style>body{margin:0}</style><svg width="200" height="200" style="background:white"><g transform="translate(0 170) scale(1 ${scale})"><rect fill="#127d79" x="70" y="${-local}" height="${local}" width="60"/></g>${scenario === "occluded" ? '<rect x="70" y="' + (170 - expected) + '" width="60" height="12" fill="white"/>' : ""}</svg>`,
        );
        const geometry = await page
          .locator("rect")
          .first()
          .evaluate((el: any) => ({
            svg: el.getBBox().height,
            screen: el.getBoundingClientRect().height,
          }));
        const png = PNG.sync.read(await page.screenshot({ path: file }));
        let painted = 0;
        for (let y = 0; y < 200; y++)
          if (png.data[(y * 200 + 100) * 4] === 18) painted++;
        assert.equal(painted, visible);
        rows.push({ scenario, expected, visible, file, ...geometry, painted });
      }
    }
    const stats: any = {};
    for (const method of ["svg", "screen", "painted"]) {
      let misses = 0,
        falseAlarms = 0;
      for (const row of rows) {
        const flag = Math.abs(row[method] - row.expected) > 0.5;
        if (flag && row.visible === row.expected) falseAlarms++;
        if (!flag && row.visible !== row.expected) misses++;
      }
      stats[method] = { misses, falseAlarms };
    }
    assert.deepEqual(stats, {
      svg: { misses: 6, falseAlarms: 3 },
      screen: { misses: 3, falseAlarms: 0 },
      painted: { misses: 0, falseAlarms: 0 },
    });
    fs.writeFileSync(
      "transforms.json",
      JSON.stringify({ stats, rows }, null, 2),
    );
    console.log(stats);
  } finally {
    await b.close();
  }
}
run();
