/* Browser check: Back/Forward navigate sections, folders and messages. */
const { chromium } = require("playwright-core");
const URL = process.env.QA_URL || "http://localhost:4173/";
const log = (n, ok, note) => console.log(`${ok ? "PASS" : "FAIL"} | ${n}${note ? " | " + note : ""}`);

(async () => {
  const browser = await chromium.launch({
    executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
    headless: true,
    args: ["--no-sandbox", "--mute-audio"],
  });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 200)));
  page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));

  await page.goto(URL, { waitUntil: "networkidle" });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(2000);

  const inputs = page.locator("input");
  let email = null, pass = null;
  for (let i = 0; i < (await inputs.count()); i += 1) {
    const t = await inputs.nth(i).getAttribute("type");
    if (t === "password") pass = inputs.nth(i);
    else if (!email) email = inputs.nth(i);
  }
  await email.fill("m.hosseini@ustmb.ac.ir");
  await pass.fill("secret12345");
  await page.locator("button[type=submit]").first().click();
  await page.waitForTimeout(6000);

  const sectionTitle = () => page.locator(".m01-section-title").first().textContent().catch(() => null);
  const cards = () => page.locator(".m01-msg-card").count();

  await page.locator('[data-nav-group-header]:has-text("مخاطبان")').first().click();
  await page.waitForTimeout(400);
  await page.locator('.m01-nav-item:has-text("همه مخاطبان")').first().click();
  await page.waitForTimeout(600);
  log("section opened", (await sectionTitle()) === "دفترچه مخاطبان", String(await sectionTitle()));

  await page.goBack();
  await page.waitForTimeout(900);
  log("Back returns to inbox", (await page.locator(".m01-section-title").count()) === 0 && (await cards()) > 0, `cards=${await cards()}`);

  await page.goForward();
  await page.waitForTimeout(900);
  log("Forward reopens the section", (await sectionTitle()) === "دفترچه مخاطبان", String(await sectionTitle()));

  await page.goBack();
  await page.waitForTimeout(700);
  const msgHeader = page.locator('[data-nav-group-header="messages"]').first();
  if ((await msgHeader.getAttribute("aria-expanded")) !== "true") {
    await msgHeader.click();
    await page.waitForTimeout(500);
  }
  await page.locator('[data-nav-item="drafts"]').first().click();
  await page.waitForTimeout(700);
  const draftsActive = await page.locator('.m01-nav-item--active').first().getAttribute("data-nav-item");
  log("folder opened (drafts)", draftsActive === "drafts", String(draftsActive));
  await page.goBack();
  await page.waitForTimeout(800);
  const backFolder = await page.locator('.m01-nav-item--active').first().getAttribute("data-nav-item");
  log("Back returns to previous folder", backFolder === "inbox", String(backFolder));

  log("no console/page errors", errors.length === 0, errors.slice(0, 3).join(" || "));
  await browser.close();
})();
