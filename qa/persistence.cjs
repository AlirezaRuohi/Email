/* Browser check: data added in the sections survives navigation and a full reload. */
const { chromium } = require("playwright-core");

const URL = process.env.QA_URL || "http://localhost:4173/";

const log = (name, ok, note) =>
  console.log(`${ok ? "PASS" : "FAIL"} | ${name}${note ? " | " + note : ""}`);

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

  // --- login ---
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
  log("logged in", (await page.locator(".m01-workspace").count()) > 0);

  // --- contacts: add a contact ---
  await page.locator('[data-nav-group-header]:has-text("مخاطبان")').first().click();
  await page.waitForTimeout(400);
  await page.locator('.m01-nav-item:has-text("همه مخاطبان")').first().click();
  await page.waitForTimeout(600);
  await page.locator('button:has-text("مخاطب جدید")').first().click();
  await page.waitForTimeout(400);
  const modal = page.locator(".m01-section-modal").first();
  await modal.locator('input[type="text"]').first().fill("مخاطب ماندگار");
  await modal.locator('input[type="email"]').first().fill("persist@test.ir");
  await modal.locator('button:has-text("ذخیره")').first().click();
  await page.waitForTimeout(500);
  log("contact added", (await page.locator('text=مخاطب ماندگار').count()) > 0);

  // --- calendar: add an event ---
  await page.locator('[data-nav-group-header]:has-text("تقویم")').first().click();
  await page.waitForTimeout(400);
  await page.locator('.m01-nav-item:has-text("تقویم من")').first().click();
  await page.waitForTimeout(600);
  await page.locator('.m01-calendar-day').first().click();
  await page.waitForTimeout(400);
  const calModal = page.locator(".m01-section-modal").first();
  await calModal.locator('input[type="text"]').first().fill("رویداد ماندگار");
  await calModal.locator('button:has-text("ذخیره رویداد")').first().click();
  await page.waitForTimeout(500);
  log("event added", (await page.locator('text=رویداد ماندگار').count()) > 0);

  // --- reload and verify both survive ---
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(2500);
  log("session survived reload", (await page.locator(".m01-workspace").count()) > 0);

  await page.locator('[data-nav-group-header]:has-text("مخاطبان")').first().click();
  await page.waitForTimeout(400);
  await page.locator('.m01-nav-item:has-text("همه مخاطبان")').first().click();
  await page.waitForTimeout(700);
  log("contact survives reload", (await page.locator('text=مخاطب ماندگار').count()) > 0);

  await page.locator('[data-nav-group-header]:has-text("تقویم")').first().click();
  await page.waitForTimeout(400);
  await page.locator('.m01-nav-item:has-text("تقویم من")').first().click();
  await page.waitForTimeout(700);
  log("event survives reload", (await page.locator('text=رویداد ماندگار').count()) > 0);

  // --- mailbox: create a draft and check it survives reload ---
  await page.locator('[data-nav-group-header="messages"]').first().click();
  await page.waitForTimeout(400);
  await page.locator('[data-nav-item="inbox"]').first().click();
  await page.waitForTimeout(600);
  await page.locator(".m01-sidebar-compose-btn").first().click();
  await page.waitForTimeout(900);
  const compose = page.locator(".m01-compose-fields").first();
  await compose.locator('input[type="text"]').first().fill("draft-persist@test.ir");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(400);
  const subjectInput = page.locator(".m01-compose-subject, input[placeholder*='موضوع']").first();
  await subjectInput.fill("پیش‌نویس ماندگار");
  await page.waitForTimeout(300);
  const saveBtn = page.locator('.m01-compose-actions button:has-text("ذخیره")').first();
  await saveBtn.click().catch(() => {});
  await page.waitForTimeout(900);
  const closed = (await page.locator(".m01-compose-fields").count()) === 0;
  log("draft saved and composer closed", closed);

  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(2500);
  const draftsCount = await page.locator('[data-nav-item="drafts"]').first().innerText().catch(() => "");
  await page.locator('[data-nav-item="drafts"]').first().click();
  await page.waitForTimeout(800);
  log("draft survives reload", (await page.locator('text=پیش‌نویس ماندگار').count()) > 0, draftsCount.replace(/\s+/g, " "));

  log("no console/page errors", errors.length === 0, errors.slice(0, 3).join(" || "));
  await browser.close();
})();
