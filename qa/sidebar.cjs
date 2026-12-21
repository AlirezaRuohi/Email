/* Browser check: sidebar collapse + favourite-contacts behaviour. */
const { chromium } = require("playwright-core");
const URL = process.env.QA_URL || "http://localhost:4173/";
const log = (n, ok, note) => console.log(`${ok ? "PASS" : "FAIL"} | ${n}${note ? " | " + note : ""}`);

(async () => {
  const browser = await chromium.launch({
    executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
    headless: true,
    args: ["--no-sandbox", "--mute-audio"],
  });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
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

  const sidebarWidth = () =>
    page.evaluate(() => Math.round(document.querySelector(".m01-sidebar")?.getBoundingClientRect().width ?? 0));
  const stripInSidebar = () =>
    page.evaluate(() => !!document.querySelector(".m01-list-column .m01-contacts-block"));
  const stripRelocated = () =>
    page.evaluate(() => !!document.querySelector(".m01-relocated-contacts .m01-contacts-block"));

  log("sidebar starts expanded", (await sidebarWidth()) > 200, `w=${await sidebarWidth()}`);
  log("contacts strip starts in list column", await stripInSidebar());

  await page.locator(".m01-sidebar-collapse-btn").click();
  await page.waitForTimeout(600);
  const w = await sidebarWidth();
  log("sidebar collapsed to rail", w < 90, `w=${w}`);
  log("sidebar nav hidden when collapsed", (await page.locator(".m01-nav-list").count()) === 0);
  log("favourite contacts moved out of list column", !(await stripInSidebar()));
  log("favourite contacts relocated next to sidebar", await stripRelocated());

  // switch mode to hidden: reopen the sidebar first (preferences live in the nav)
  await page.locator(".m01-sidebar-collapse-btn").click();
  await page.waitForTimeout(500);
  await page.locator('[data-nav-group-header="settings"]').click();
  await page.waitForTimeout(500);
  await page.locator('[data-nav-item="preferences"]').click();
  await page.waitForTimeout(700);
  // collapse again (through the dialog switch) so the strip is visible for assertions
  const dialogSwitch = page.locator('.m01-reader-settings-panel button[aria-label="جمع کردن سایدبار"]');
  if (await dialogSwitch.count()) {
    await dialogSwitch.first().click();
    await page.waitForTimeout(500);
  }
  const hiddenChip = page.locator('button:has-text("نمایش داده نشود")');
  if (await hiddenChip.count()) {
    await hiddenChip.first().click();
    await page.waitForTimeout(500);
    log("hidden mode removes the strip", !(await stripRelocated()));
  } else {
    log("hidden mode chip found", false);
  }

  // back to move mode
  const moveChip = page.locator('button:has-text("انتقال به جای سایدبار")');
  await moveChip.first().click();
  await page.waitForTimeout(500);
  log("move mode restores the strip", await stripRelocated());

  // persistence after reload
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(2500);
  log("collapsed state survives reload", (await sidebarWidth()) < 90, `w=${await sidebarWidth()}`);

  // expand again
  await page.locator(".m01-sidebar-collapse-btn").click();
  await page.waitForTimeout(600);
  log("sidebar expands again", (await sidebarWidth()) > 200, `w=${await sidebarWidth()}`);
  log("contacts strip back in list column", await stripInSidebar());

  log("no console/page errors", errors.length === 0, errors.slice(0, 3).join(" || "));
  await browser.close();
})();
