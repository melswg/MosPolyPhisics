/* Isolated localhost only: readable notes, complete hare jumps and the topper. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const base = process.env.MOSPHYSICS_BROWSER_URL;
if (!base || !["127.0.0.1", "localhost"].includes(new URL(base).hostname)) throw Error("Use isolated localhost");
const output = process.env.MOSPHYSICS_SCREENSHOTS || "/tmp/mosphysics-notes-winter";
fs.mkdirSync(output, { recursive: true });
(async () => {
  const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH } : {}) });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    const errors = []; page.on("pageerror", e => errors.push(e.message));
    await page.goto(base + "/notes");
    const reads = page.locator("main a[href$='.pdf']:not([download])");
    assert.equal(await reads.count(), 10);
    assert.equal(await page.locator("main a[download]").count(), 10);
    for (const href of await reads.evaluateAll(links => links.map(a => a.getAttribute("href")))) {
      const response = await page.request.get(base + href);
      assert.equal(response.status(), 200, href);
      assert.match(response.headers()["content-type"], /application\/pdf/);
      assert.equal((await response.body()).subarray(0, 5).toString(), "%PDF-");
    }
    const downloadEvent = page.waitForEvent("download");
    await page.locator("main a[download]").first().click();
    assert.equal((await downloadEvent).suggestedFilename(), "kinematics.pdf");
    await page.getByRole("link", { name: "Механические колебания", exact: true }).click();
    assert.equal(new URL(page.url()).hash, "#oscillations");
    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.goto(base + "/notes");
      assert.match(await page.locator("h1").textContent(), /^Конспекты по\sфизике$/u);
      for (const theme of ["light", "dark"]) {
        await page.evaluate(t => document.documentElement.dataset.theme = t, theme);
        await page.evaluate(() => scrollTo(0, 0));
        assert(!await page.evaluate(() => document.documentElement.scrollWidth > innerWidth));
        await page.screenshot({ path: path.join(output, `notes-${width}-${theme}.png`), fullPage: true });
      }
      await page.goto(base + "/");
      await page.locator(".winter-hare").waitFor();
      const clipped = await page.locator(".winter-hare").evaluate(e => {
        const a = e.getAnimations()[0]; a.pause();
        const g = e.parentElement.getBoundingClientRect();
        const failures = [];
        for (let percent = 62; percent <= 90; percent += .25) {
          a.currentTime = percent / 100 * 26000;
          const h = e.getBoundingClientRect();
          if (h.top < g.top || h.bottom > g.bottom) failures.push(percent);
        }
        a.currentTime = 20020;
        return failures;
      });
      assert.deepEqual(clipped, [], `Hare clipped at ${width}px`);
      assert(!await page.evaluate(() => document.documentElement.scrollWidth > innerWidth));
      await page.locator(".winter-ground").screenshot({ path: path.join(output, `hare-${width}.png`) });
    }
    await page.emulateMedia({ reducedMotion: "reduce" });
    assert.equal(await page.locator(".winter-hare").evaluate(e => getComputedStyle(e).animationName), "none");
    await page.getByRole("button", { name: "Снег и сугробы" }).click();
    assert(await page.locator(".winter-ground").isHidden());
    await page.getByRole("button", { name: "Снег и сугробы" }).click();
    assert(await page.locator(".winter-ground").isVisible());

    const name = "notes_" + Date.now();
    const registration = await page.request.post(base + "/api/register", { data: { username: name, email: name + "@example.org", password: "winter-physics2026", accepted_personal_data_processing: true } });
    assert.equal(registration.status(), 201);
    await page.goto(base + "/account");
    await page.locator("[data-tree-slot='0']").waitFor();
    assert(await page.locator("[data-tree-slot='0']").isDisabled());
    const user = await (await page.request.get(base + "/api/user/me")).json();
    const state = await (await page.request.get(base + "/api/user/winter")).json();
    for (const route of state.pages) {
      assert.equal((await page.request.post(base + "/api/user/winter/visit", { headers: { "X-CSRF-Token": user.csrf_token }, data: { page: route.path } })).status(), 200);
    }
    await page.reload();
    const topper = page.locator("[data-ornament='topper']");
    await topper.waitFor();
    assert.equal(await topper.locator("img.winter-tree__topper").count(), 1);
    await topper.click();
    await page.locator("[data-tree-slot='0']").focus(); await page.keyboard.press("Enter");
    const placed = page.locator("[data-tree-slot='0'] img.winter-tree__topper");
    assert.equal(await placed.count(), 1);
    await page.getByRole("button", { name: "Сохранить ёлку", exact: true }).click();
    await page.getByText("Ёлка сохранена", { exact: true }).waitFor();
    await page.reload(); await placed.waitFor();
    const saved = await (await page.request.get(base + "/api/user/winter")).json();
    assert(saved.placements.some(p => p.slot === 0 && p.ornament === "topper"));
    assert(await topper.evaluate(e => e.classList.contains("is-used")));
    assert.match(await topper.locator(".winter-tree__toy-state").textContent(), /^На\sёлке$/u);
    assert.equal(await topper.locator("img").evaluate(e => getComputedStyle(e).filter), "grayscale(1)");
    const ordinary = page.locator("[data-ornament='ornament-0']");
    assert(!await ordinary.evaluate(e => e.classList.contains("is-used")));
    await ordinary.click(); await page.locator("[data-tree-slot='1']").click();
    assert(await ordinary.evaluate(e => e.classList.contains("is-used")));
    assert(!await ordinary.isDisabled(), "Placed toys can still be selected and moved");
    await ordinary.click(); await page.locator("[data-tree-slot='2']").click();
    assert.equal(await page.locator("[data-tree-slot='1'].is-filled").count(), 0);
    assert.equal(await page.locator("[data-tree-slot='2'].is-filled").count(), 1);
    await page.locator(".winter-tree").getByRole("button", { name: "Отменить изменения", exact: true }).click();
    assert(!await ordinary.evaluate(e => e.classList.contains("is-used")));
    await page.getByRole("button", { name: "Сброс ёлки", exact: true }).click();
    assert.equal(await page.locator(".winter-tree__toy.is-used").count(), 0);
    await page.locator(".winter-tree").getByRole("button", { name: "Отменить изменения", exact: true }).click();
    assert(await topper.evaluate(e => e.classList.contains("is-used")));
    await page.getByRole("button", { name: "Снять игрушку", exact: true }).click();
    await page.locator("[data-tree-slot='0']").click();
    assert(!await topper.evaluate(e => e.classList.contains("is-used")));
    await page.locator(".winter-tree").getByRole("button", { name: "Отменить изменения", exact: true }).click();
    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({ width, height: 1100 });
      for (const theme of ["light", "dark"]) {
        await page.evaluate(t => document.documentElement.dataset.theme = t, theme);
        assert(!await page.evaluate(() => document.documentElement.scrollWidth > innerWidth));
        await page.locator(".winter-tree").screenshot({ path: path.join(output, `topper-${width}-${theme}.png`) });
      }
    }
    assert.deepEqual(errors, []);
    console.log("PASS: 10 public PDFs, download, mobile/themes, hare jump cycle, reduced motion, topper unlock/keyboard/save/reload");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
