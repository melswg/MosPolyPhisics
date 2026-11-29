/* Run against an isolated localhost DB. Registers only disposable test accounts. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const base = process.env.MOSPHYSICS_BROWSER_URL;
if (!base || !["127.0.0.1", "localhost", "[::1]"].includes(new URL(base).hostname)) throw Error("Set MOSPHYSICS_BROWSER_URL to isolated localhost");
const output = process.env.MOSPHYSICS_SCREENSHOTS || path.join(require("node:os").tmpdir(), "mosphysics-winter-screenshots");
fs.mkdirSync(output, { recursive: true });
(async () => {
  const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH } : {}), args: ["--disable-gpu"] });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: "reduce" });
    const errors = []; page.on("pageerror", e => errors.push(e.message));
    await page.goto(base + "/");
    await page.locator(".winter-snowbank").first().waitFor({ state: "attached" });
    assert(await page.locator(".winter-snowfall").isHidden());
    const bankBottom = await page.locator(".logo > span").evaluate(e => {
      const bank = e.querySelector(".winter-snowbank").getBoundingClientRect(), surface = e.getBoundingClientRect();
      return surface.top - bank.bottom;
    });
    assert(bankBottom <= 0 && bankBottom >= -4, "Snow must touch its surface");
    assert.equal(await page.locator(".menu .winter-snowbank, .card .winter-snowbank, .home-tile .winter-snowbank").count(), 0);
    await page.getByRole("button", { name: "Снег и сугробы" }).click();
    assert.equal(await page.getByRole("button", { name: "Снег и сугробы" }).getAttribute("aria-pressed"), "false");
    await page.reload();
    assert.equal(await page.getByRole("button", { name: "Снег и сугробы" }).getAttribute("aria-pressed"), "false");
    await page.getByRole("button", { name: "Снег и сугробы" }).click();
    await page.screenshot({ path: path.join(output, "home-desktop-dark.png"), fullPage: true });
    const name = "winter_" + Date.now();
    assert.equal((await page.request.post(base + "/api/register", { data: { username: name, email: name + "@example.org", password: "winter-physics2026", accepted_personal_data_processing: true } })).status(), 201);
    await page.goto(base + "/account");
    await page.locator("#avatar-color").waitFor();
    await page.getByRole("button", { name: "Снежный Симплик", exact: true }).click();
    await page.getByRole("button", { name: "Сохранить аватар", exact: true }).click();
    await page.getByText("Аватар сохранён", { exact: true }).waitFor();
    await page.reload();
    assert.equal(await page.locator("#avatar-color").inputValue(), "snow");
    assert.equal(await page.locator("#avatar-hat").inputValue(), "winter_hat");
    const preview = page.locator(".avatar-editor__image");
    await preview.screenshot({ path: path.join(output, "simplik-winter-closeup.png") });
    await page.locator("#avatar-snowflake_color").selectOption("rose");
    await page.locator("#avatar-outfit").selectOption("winter_sweater");
    await page.locator("#avatar-hat").selectOption("santa_hat");
    await preview.screenshot({ path: path.join(output, "simplik-santa-closeup.png") });
    await page.getByRole("button", { name: "Сохранить аватар", exact: true }).click();
    await page.getByText("Аватар сохранён", { exact: true }).waitFor();
    for (const route of ["/", "/about", "/news", "/projects", "/video", "/calendar", "/novel", "/tests", "/test", "/quotes", "/ege"]) {
      const posted = page.waitForResponse(r => r.url().endsWith("/api/user/winter/visit") && r.request().method() === "POST");
      await page.goto(base + route);
      assert.equal((await posted).status(), 200);
    }
    await page.goto(base + "/account");
    await page.locator("#winter-ornament").waitFor();
    assert.equal(await page.locator("#winter-ornament option").count(), 13);
    await page.locator("#winter-ornament").selectOption("ornament-0");
    await page.locator('[data-tree-slot="1"]').click();
    await page.locator("#winter-ornament").selectOption("topper");
    await page.locator('[data-tree-slot="0"]').click();
    const avatar = await page.request.get(base + "/api/user/me"); const user = await avatar.json();
    await page.route("**/api/user/winter/tree", route => route.abort());
    await page.getByRole("button", { name: "Сохранить ёлку", exact: true }).click();
    await page.getByText(/Не\s+удалось сохранить ёлку/).waitFor();
    assert.equal(await page.locator(".winter-tree__slot.is-filled").count(), 2);
    await page.unroute("**/api/user/winter/tree");
    await page.getByRole("button", { name: "Сохранить ёлку", exact: true }).click();
    await page.getByText("Ёлка сохранена", { exact: true }).waitFor();
    await page.reload(); await page.locator("#winter-ornament").waitFor();
    assert.equal(await page.locator(".winter-tree__slot.is-filled").count(), 2);
    for (let slot = 2; slot <= 11; slot += 1) {
      await page.locator("#winter-ornament").selectOption("ornament-" + (slot - 1));
      await page.locator(`[data-tree-slot="${slot}"]`).click();
    }
    await page.getByRole("button", { name: "Сохранить ёлку", exact: true }).click();
    await page.getByText("Ёлка сохранена", { exact: true }).waitFor();
    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      for (const theme of ["light", "dark"]) {
        await page.evaluate(theme => { document.documentElement.dataset.theme = theme; }, theme);
        assert(!await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), "Account overflow " + width);
        if (width !== 320) {
          await page.locator(".winter-tree").screenshot({ path: path.join(output, `tree-${width}-${theme}.png`) });
          await page.locator(".avatar-editor").screenshot({ path: path.join(output, `avatar-${width}-${theme}.png`) });
        }
      }
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(base + "/");
    assert(!await page.evaluate(() => document.documentElement.scrollWidth > innerWidth));
    await page.screenshot({ path: path.join(output, "home-mobile-dark.png"), fullPage: true });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.locator(".winter-snowfall").waitFor({ state: "visible" });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.locator(".winter-snowfall").waitFor({ state: "hidden" });
    await page.goto(base + "/account"); await page.locator(".winter-tree").waitFor();
    assert.equal(await page.evaluate(() => document.getAnimations().filter(a => a.playState === "running").length), 0);
    await page.locator("#winter-ornament").focus(); await page.keyboard.press("Tab");
    assert(await page.evaluate(() => document.activeElement.tagName === "BUTTON"));
    assert.deepEqual(errors, []);
    console.log("Winter browser scenarios passed; account id " + user.id + "; screenshots: " + output);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
