const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = process.env.MOSPHYSICS_BROWSER_URL;
if (!base || !["127.0.0.1", "localhost", "[::1]"].includes(new URL(base).hostname)) {
  throw new Error("Use an isolated localhost server with imported learning tests");
}

(async () => {
  const browser = await chromium.launch({headless: true, executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH});
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    const news = [
      {id: 1, title: "История первая", category: " Историческая карточка ", date: "2026-11-01", content: "Первая история"},
      {id: 2, title: "История вторая", category: "ИСТОРИЧЕСКАЯ СПРАВКА", date: "2026-11-02", content: "Вторая история"},
      {id: 3, title: "Комикс", category: "Комиксы", date: "2026-11-03", content: "Другой материал"},
    ];
    await page.route("**/api/news", route => route.fulfill({json: news}));
    await page.goto(base + "/news?rubric=history");
    await page.getByRole("button", {name: "Читать новость: История первая", exact: true}).waitFor();
    assert.equal(await page.locator(".news__open").count(), 2);
    await page.getByRole("button", {name: "Читать новость: История первая", exact: true}).click();
    await page.locator("dialog[open]").waitFor();
    assert.match(await page.locator("dialog[open]").innerText(), /Первая история/);
    await page.keyboard.press("Escape");
    await page.goto(base + "/news?rubric=comics");
    await page.getByRole("button", {name: "Читать новость: Комикс", exact: true}).waitFor();
    assert.equal(await page.locator(".news__open").count(), 1);

    await page.goto(base + "/tests");
    const cards = page.locator("[data-tests] .card");
    await cards.nth(6).waitFor();
    for (const [kind, count] of [["physics", 5], ["quotes", 1], ["fun", 1], ["", 7]]) {
      await page.getByLabel("Что хотите пройти?").selectOption(kind);
      await page.waitForFunction(count => document.querySelectorAll("[data-tests] .card").length === count, count);
    }
    await page.route("**/api/tests", route => route.abort());
    await page.getByLabel("Что хотите пройти?").selectOption("quotes");
    await page.getByText(/Каталог тестов недоступен/).waitFor();
    await page.unroute("**/api/tests");
    await page.getByRole("button", {name: "Попробовать снова"}).click();
    await cards.first().waitFor();
    assert.equal(await cards.count(), 1);
    assert.equal(await page.getByLabel("Что хотите пройти?").inputValue(), "quotes");
    await page.getByRole("link", {name: "Решать задачи ЕГЭ", exact: true}).click();
    await page.locator("[data-ege] article").first().waitFor();

    for (const width of [1440, 390]) {
      await page.setViewportSize({width, height: 900});
      for (const theme of ["light", "dark"]) {
        await page.goto(base + "/tests");
        await page.evaluate(theme => localStorage.setItem("mosphysics-theme", theme), theme);
        for (const path of ["/tests", "/news?rubric=history", "/news?rubric=comics"]) {
          await page.goto(base + path);
          await page.locator(path === "/tests" ? "[data-tests] .card" : ".news__open").first().waitFor();
          assert(!await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), `${path}: overflow at ${width} ${theme}`);
        }
      }
    }
    assert.deepEqual(errors, []);
    console.log("History aliases, test filters, retry, EGE entry and responsive layouts passed");
  } finally {
    await browser.close();
  }
})().catch(error => {console.error(error); process.exitCode = 1;});
