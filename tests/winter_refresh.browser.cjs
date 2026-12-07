/* Isolated localhost only: pointer interactions, saved tree and quiz presentation. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const base = process.env.MOSPHYSICS_BROWSER_URL;
if (!base || !["127.0.0.1", "localhost"].includes(new URL(base).hostname)) throw Error("Use isolated localhost");
const output = process.env.MOSPHYSICS_SCREENSHOTS || "/tmp/mosphysics-winter-dec7";
fs.mkdirSync(output, { recursive: true });
(async () => {
  const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH } : {}) });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, hasTouch: true, reducedMotion: "reduce" });
    const errors = []; page.on("pageerror", e => errors.push(e.message));
    const name = "drag_" + Date.now();
    assert.equal((await page.request.post(base + "/api/register", { data: { username: name, email: name + "@example.org", password: "winter-physics2026", accepted_personal_data_processing: true } })).status(), 201);
    for (const route of ["/", "/about", "/news", "/projects", "/video", "/calendar", "/novel", "/tests", "/test", "/quotes", "/ege"]) {
      const visited = page.waitForResponse(r => r.url().endsWith("/api/user/winter/visit"));
      await page.goto(base + route); await visited;
    }
    await page.goto(base + "/account");
    const toy = page.locator('[data-ornament="ornament-0"]');
    await toy.waitFor();
    async function drag(from, to, touch = false) {
      await from.scrollIntoViewIfNeeded();
      const a = await from.boundingBox(), b = await to.boundingBox();
      const start = { x: a.x + a.width / 2, y: a.y + a.height / 2 };
      const end = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
      if (touch) {
        const cdp = await page.context().newCDPSession(page);
        await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [start] });
        await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [end] });
        await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        await cdp.detach();
      } else {
        await page.mouse.move(start.x, start.y); await page.mouse.down();
        await page.mouse.move(end.x, end.y, { steps: 12 }); await page.mouse.up();
      }
    }
    const slot = n => page.locator(`[data-tree-slot="${n}"]`);
    await drag(toy, slot(1)); assert(await slot(1).evaluate(e => e.classList.contains("is-filled")));
    await drag(slot(1), slot(2)); assert(await slot(2).evaluate(e => e.classList.contains("is-filled")));
    assert.equal(await page.locator(".winter-tree__slot.is-filled").count(), 1);
    await drag(slot(2), slot(0)); assert(await slot(2).evaluate(e => e.classList.contains("is-filled")));
    await page.getByRole("button", { name: "Сохранить ёлку", exact: true }).click();
    await page.getByText("Ёлка сохранена", { exact: true }).waitFor();
    await page.reload(); await toy.waitFor();
    assert(await slot(2).evaluate(e => e.classList.contains("is-filled")));
    await page.setViewportSize({ width: 390, height: 1100 });
    // Keep source and target visible together for a real touch gesture.
    await page.locator(".winter-tree__stage").scrollIntoViewIfNeeded();
    await drag(slot(2), slot(3), true);
    assert(await slot(3).evaluate(e => e.classList.contains("is-filled")), "Touch must move the ornament");
    assert.equal(await page.locator(".winter-tree__ghost").count(), 0);
    assert.equal(await page.locator("#winter-ornament").count(), 0);
    await page.locator('[data-ornament="topper"]').click();
    await slot(0).focus(); await page.keyboard.press("Enter");
    assert.equal(await page.locator(".winter-tree__slot.is-filled").count(), 2);
    await page.getByRole("button", {name: "Сброс ёлки", exact: true}).click();
    assert.equal(await page.locator(".winter-tree__slot.is-filled").count(), 0);
    await page.locator(".winter-tree").getByRole("button", {name: "Отменить изменения", exact: true}).click();
    assert.equal(await page.locator(".winter-tree__slot.is-filled").count(), 1);
    await page.getByRole("button", {name: "Сброс ёлки", exact: true}).click();
    await page.route("**/api/user/winter/tree", r => r.abort());
    await page.getByRole("button", {name: "Сохранить ёлку", exact: true}).click();
    await page.getByText(/Не\s+удалось сохранить ёлку/).waitFor();
    assert.equal(await page.locator(".winter-tree__slot.is-filled").count(), 0);
    await page.unroute("**/api/user/winter/tree");
    await page.getByRole("button", {name: "Сохранить ёлку", exact: true}).click();
    await page.getByText("Ёлка сохранена", {exact: true}).waitFor();
    await page.reload(); await toy.waitFor();
    assert.equal(await page.locator(".winter-tree__slot.is-filled").count(), 0);
    assert.equal(await page.locator("[data-ornament]").count(), 12, "Reset must keep earned ornaments");
    await toy.click(); await slot(1).click();
    await page.getByRole("button", {name: "Снять игрушку", exact: true}).click(); await slot(1).click();
    assert.equal(await page.locator(".winter-tree__slot.is-filled").count(), 0);
    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({ width, height: 1000 });
      for (const theme of ["light", "dark"]) {
        await page.evaluate(t => document.documentElement.dataset.theme = t, theme);
        assert(!await page.evaluate(() => document.documentElement.scrollWidth > innerWidth));
        if (width !== 320) await page.locator(".winter-tree").screenshot({ path: path.join(output, `tree-${width}-${theme}.png`) });
      }
    }
    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({ width, height: 1000 });
      for (const route of ["/", "/tests", "/test?id=1"]) {
        await page.goto(base + route); await page.locator(".winter-ground").waitFor();
        if (route === "/tests") await page.locator(".quiz-card").first().waitFor();
        if (route.includes("id=")) await page.locator(".quiz-option").first().waitFor();
        for (const theme of ["light", "dark"]) {
          await page.evaluate(t => document.documentElement.dataset.theme = t, theme);
          assert(!await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), `${route} ${width}`);
          if (width !== 320) await page.screenshot({ path: path.join(output, `${route === "/" ? "home" : route === "/tests" ? "catalog" : "quiz"}-${width}-${theme}.png`), fullPage: true });
        }
      }
    }
    await page.getByRole("button", { name: "Отправить ответы" }).click();
    assert.equal(await page.locator(".quiz-question input:focus").count(), 1);
    for (const field of await page.locator(".quiz-question").all()) await field.locator("input").first().check();
    assert.equal(await page.locator(".quiz-progress progress").getAttribute("value"), "5");
    await page.route("**/api/test/submit", r => r.abort());
    await page.getByRole("button", { name: "Отправить ответы" }).click();
    await page.getByText(/Ответы\s+не\s+отправлены/).waitFor();
    assert.equal(await page.locator("input:checked").count(), 5);
    await page.unroute("**/api/test/submit");
    await page.getByRole("button", { name: "Отправить ответы" }).click();
    await page.locator(".quiz-score").waitFor();
    await page.locator(".quiz-review").screenshot({ path: path.join(output, "quiz-result.png") });
    await page.goto(base + "/");
    assert(await page.locator(".hero__mascot img").evaluate(e => e.complete && e.naturalWidth === 1254 && e.currentSrc.endsWith("simplik-winter-cutout.png")));
    assert.equal(await page.locator(".winter-hare").evaluate(e => getComputedStyle(e).animationName), "none");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    assert.equal(await page.locator(".winter-hare").evaluate(e => getComputedStyle(e).animationName), "winter-hare-run");
    await page.getByRole("button", { name: "Снег и сугробы" }).click();
    assert(await page.locator(".winter-ground").isHidden());
    assert.deepEqual(errors, []);
    console.log("Winter refresh passed: mouse/touch/keyboard, persistence, invalid drop, quizzes, themes, mobile, motion; screenshots: " + output);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
