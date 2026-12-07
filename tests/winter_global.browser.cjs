/* Read-only page checks; use localhost, or explicitly request public verification. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const base = process.env.MOSPHYSICS_BROWSER_URL;
if (!base || (!["127.0.0.1", "localhost", "[::1]"].includes(new URL(base).hostname) && process.env.MOSPHYSICS_PUBLIC_READONLY !== "true")) throw Error("Use localhost or explicit read-only public mode");
const output = process.env.MOSPHYSICS_SCREENSHOTS || path.join(require("node:os").tmpdir(), "mosphysics-winter-global");
fs.mkdirSync(output, { recursive: true });
const routes = ["/", "/about", "/news", "/projects", "/video", "/calendar", "/novel", "/tests", "/test", "/ege", "/quotes", "/account", "/login", "/register", "/password-reset", "/password-reset/confirm", "/privacy-consent"];
(async () => {
  const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH } : {}), args: ["--disable-gpu"] });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: "reduce" });
    const errors = []; page.on("pageerror", e => errors.push(e.message));
    let checks = 0;
    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      for (const route of routes) {
        await page.goto(base + route, { waitUntil: "domcontentloaded" });
        await page.locator(".winter-garland").waitFor({ state: "attached" });
        for (const theme of ["dark", "light"]) {
          await page.evaluate(theme => { document.documentElement.dataset.theme = theme; }, theme);
          assert.equal(await page.locator(".winter-snowfall").count(), 1, route);
          assert.equal(await page.locator(".winter-garland").count(), 1, route);
          assert.equal(await page.locator(".footer > .winter-snowbank").count(), 1, "One footer snow contour");
          assert.equal(await page.locator(".winter-ground").evaluate(e => getComputedStyle(e, "::after").content), "none", "No duplicate snow under hare");
          assert.equal(await page.locator(".menu .winter-snowbank, .card .winter-snowbank, .home-tile .winter-snowbank").count(), 0, route);
          assert(await page.locator(".winter-snowfall").isHidden(), "Reduced motion " + route);
          assert(!await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), route + " overflow " + width);
          const fit = await page.locator(".logo > span").evaluate(e => {
            const s = e.getBoundingClientRect(), b = e.querySelector(".winter-snowbank").getBoundingClientRect(), i = e.querySelector("img").getBoundingClientRect();
            return { gap: s.top - b.bottom, imageGap: i.top - b.bottom, left: b.left - s.left, right: s.right - b.right };
          });
          assert(fit.gap <= 0 && fit.gap >= -2 && fit.imageGap >= 3 && fit.left >= 0 && fit.right >= 0, "Logo fit " + route);
          if (width !== 320 && ["/", "/about", "/account", "/login"].includes(route)) {
            const file = (route === "/" ? "home" : route.slice(1)) + `-${width}-${theme}.png`;
            await page.screenshot({ path: path.join(output, file) });
          }
          checks += 1;
        }
      }
    }
    await page.goto(base + "/about");
    await page.getByRole("button", { name: "Снег и сугробы" }).click();
    await page.goto(base + "/projects");
    await page.getByRole("button", { name: "Снег и сугробы" }).waitFor();
    assert.equal(await page.getByRole("button", { name: "Снег и сугробы" }).getAttribute("aria-pressed"), "false");
    await page.getByRole("button", { name: "Снег и сугробы" }).click();
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.locator(".winter-snowfall").waitFor({ state: "visible" });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.locator(".winter-snowfall").waitFor({ state: "hidden" });
    assert.deepEqual(errors, []);
    console.log(`Global winter effects passed: ${routes.length} pages, ${checks} theme/width checks; logo contact, clean sections, shared toggle and reduced motion`);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
