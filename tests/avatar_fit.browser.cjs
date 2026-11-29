/* Pixel seam check against real SVG assets; use an isolated localhost server. */
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = process.env.MOSPHYSICS_BROWSER_URL;
if (!base || !["127.0.0.1", "localhost", "[::1]"].includes(new URL(base).hostname)) throw Error("Use isolated localhost");
(async () => {
  const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH } : {}), args: ["--disable-gpu"] });
  try {
    const page = await browser.newPage();
    await page.goto(base + "/");
    const result = await page.evaluate(async () => {
      const checks = [];
      for (const name of ["winter_hat", "santa_hat"]) {
        const image = new Image(); image.src = `/assets/avatar/${name}.svg`;
        await image.decode();
        const canvas = document.createElement("canvas"); canvas.width = canvas.height = 1000;
        const ctx = canvas.getContext("2d"); ctx.drawImage(image, 0, 0);
        const pixels = ctx.getImageData(0, 0, 1000, 1000).data;
        for (const x of [355, 375, 400, 450, 500, 550, 600, 625, 645]) {
          let brim = 0;
          for (let y = 100; y < 450; y += 1) if (pixels[(y * 1000 + x) * 4 + 3] > 127) brim = y;
          const head = 490 - Math.sqrt(180 ** 2 - (x - 500) ** 2);
          checks.push({ name, x, brim, head, overlap: brim - head });
        }
      }
      const scarf = new Image(); scarf.src = "/assets/avatar/winter_scarf.svg"; await scarf.decode();
      const canvas = document.createElement("canvas"); canvas.width = canvas.height = 1000;
      const ctx = canvas.getContext("2d"); ctx.drawImage(scarf, 0, 0);
      const pixels = ctx.getImageData(0, 0, 1000, 1000).data;
      const scarfGaps = [];
      for (let x = 330; x <= 670; x += 1) {
        let top = null;
        for (let y = 500; y < 650; y += 1) if (pixels[(y * 1000 + x) * 4 + 3] > 127) { top = y; break; }
        if (top !== null && top > 490 + Math.sqrt(180 ** 2 - (x - 500) ** 2)) scarfGaps.push(x);
      }
      if (scarfGaps.length) throw Error("Scarf collar floats outside the sphere at x=" + scarfGaps.join(","));
      const sweater = new Image(); sweater.src = "/assets/avatar/winter_sweater.svg"; await sweater.decode();
      ctx.clearRect(0, 0, 1000, 1000); ctx.drawImage(sweater, 0, 0);
      const knit = ctx.getImageData(0, 0, 1000, 1000).data;
      let knitPixels = 0;
      for (let y = 0; y < 1000; y += 1) for (let x = 0; x < 1000; x += 1) {
        if (knit[(y * 1000 + x) * 4 + 3] <= 127) continue;
        knitPixels += 1;
        if (Math.hypot(x - 500, y - 490) > 182) throw Error(`Sweater protrudes from round body at ${x},${y}`);
      }
      if (knitPixels < 10000) throw Error("Sweater artwork missing");
      return checks;
    });
    console.log(JSON.stringify(result, null, 2));
    assert(result.every(c => c.overlap >= 4), "Hat must overlap the head at both temples: no floating brim");
    assert(result.every(c => c.brim < 450), "Hat must leave the eyes unobscured");
    const original = page.locator('.hero__mascot img');
    assert.equal(await original.getAttribute('src'), '/assets/brand/mas.svg');
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      const body = await original.boundingBox();
      const hat = await page.locator('.hero__hat').boundingBox();
      assert(Math.abs(body.x - hat.x) < 1 && Math.abs(body.y - hat.y) < 1 && Math.abs(body.width - hat.width) < 1 && Math.abs(body.height - hat.height) < 1, 'Homepage hat must share the original image coordinates');
    }
    console.log("Hat/head contact, round sweater, scarf and responsive homepage overlay passed");
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
