/* Run only against an isolated localhost/canary DB; creates a disposable user. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { chromium } = require("playwright");
const base = process.env.MOSPHYSICS_BROWSER_URL;
if (!base || !["127.0.0.1", "localhost"].includes(new URL(base).hostname)) throw Error("Use isolated localhost");
const output = process.env.MOSPHYSICS_SCREENSHOTS || "/tmp/mosphysics-avatar-colors";
fs.mkdirSync(output, { recursive: true });
(async () => {
  const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH } : {}) });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: "reduce" });
    const errors = []; page.on("pageerror", e => errors.push(e.message));
    const name = "color_" + Date.now();
    assert.equal((await page.request.post(base + "/api/register", { data: { username: name, email: name + "@example.org", password: "avatar-colors2026", accepted_personal_data_processing: true } })).status(), 201);
    await page.goto(base + "/account");
    const preview = page.locator(".avatar-editor__image");
    await page.locator("#avatar-color").waitFor();
    await page.getByRole("button", { name: "Снежный Симплик", exact: true }).click();
    async function checkColor(color) {
      const result = await preview.evaluate(host => {
        const body = host.querySelector("svg > circle");
        const stops = selector => [...host.querySelectorAll(selector + " stop")].map(n => n.getAttribute("stop-color"));
        return { bodyTint: body.getAttribute("style"), backTint: host.querySelector("[data-orbits]").getAttribute("style"), frontTint: host.querySelector("[data-orbits-front]").getAttribute("style"), skin: stops('radialGradient:not([id$="-bead"])'), tube: stops('[id$="-orbit-tube"]'), bead: stops('[id$="-orbit-bead"]') };
      });
      assert.equal(result.bodyTint, result.backTint, color);
      assert.equal(result.bodyTint, result.frontTint, color);
      if (color === "snow") {
        assert(result.tube.includes(result.skin[1])); assert(result.bead.includes(result.skin[1]));
        assert(!result.tube.includes("#AD7AC1"));
      } else assert(result.tube.includes("#AD7AC1"), "Keep existing base palette for " + color);
    }
    for (const color of ["purple", "blue", "mint", "pink", "gold", "snow"]) {
      await page.locator("#avatar-color").selectOption(color); await checkColor(color);
    }
    await page.getByRole("button", { name: "Сохранить аватар", exact: true }).click();
    await page.getByText("Аватар сохранён", { exact: true }).waitFor();
    await page.reload(); await page.locator("#avatar-color").waitFor();
    assert.equal(await page.locator("#avatar-color").inputValue(), "snow"); await checkColor("snow");
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 1000 });
      for (const theme of ["dark", "light"]) {
        await page.evaluate(t => document.documentElement.dataset.theme = t, theme);
        assert(!await page.evaluate(() => document.documentElement.scrollWidth > innerWidth));
        await preview.screenshot({ path: `${output}/snow-${width}-${theme}.png` });
      }
    }
    const user = await (await page.request.get(base + "/api/user/me")).json();
    assert.equal(user.avatar.color, "snow");
    assert.deepEqual(errors, []);
    console.log("Avatar color checks passed: all six colors, snow body/orbits/electrons, save/reload, both themes, desktop/mobile");
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
