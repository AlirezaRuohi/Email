/* Automated browser audit for the Email app (playwright-core + installed Chrome). */
const { chromium } = require("playwright-core");
const fs = require("fs");
const path = require("path");

const URL = process.env.QA_URL || "http://localhost:4173/";
const OUT = path.join(process.cwd(), "qa", "out");
fs.mkdirSync(OUT, { recursive: true });

const report = [];
const consoleErrors = [];
const pageErrors = [];

function log(name, status, note) {
  report.push({ name, status, note: note || "" });
  console.log(`${status === "pass" ? "PASS" : status === "fail" ? "FAIL" : "INFO"} | ${name}${note ? " | " + note : ""}`);
}

async function shot(page, name) {
  await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: false });
}

(async () => {
  const browser = await chromium.launch({
    executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
    headless: true,
    args: ["--no-sandbox", "--mute-audio"],
  });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text().slice(0, 300));
  });
  page.on("pageerror", (err) => pageErrors.push(String(err).slice(0, 300)));

  // ---------- LOGIN ----------
  await page.goto(URL, { waitUntil: "networkidle" });
  await page.waitForTimeout(2500);
  await shot(page, "01-login");
  log("login page rendered", (await page.locator("input").count()) > 0 ? "pass" : "fail");

  const inputs = page.locator("input");
  const n = await inputs.count();
  // find email + password inputs
  let emailSel = null, passSel = null;
  for (let i = 0; i < n; i++) {
    const type = await inputs.nth(i).getAttribute("type");
    if (type === "password") passSel = inputs.nth(i);
    else if (!emailSel && (type === "text" || type === "email")) emailSel = inputs.nth(i);
  }
  if (!emailSel || !passSel) {
    log("login inputs found", "fail", `email=${!!emailSel} pass=${!!passSel}`);
  } else {
    // empty submit
    await page.locator("button[type=submit]").first().click().catch(() => {});
    await page.waitForTimeout(600);
    log("empty login rejected", (await page.locator(".utl-field-alert, [role=alert]").count()) > 0 ? "pass" : "info", "field alert count");
    await shot(page, "02-login-empty");

    // wrong password
    await emailSel.fill("m.hosseini@ustmb.ac.ir");
    await passSel.fill("123456");
    await page.locator("button[type=submit]").first().click();
    await page.waitForTimeout(5000);
    await shot(page, "03-login-denied");
    log("wrong password denied", (await page.locator("text=رمز").count()) > 0 ? "pass" : "info", "still on login");

    // correct password
    await passSel.fill("secret12345");
    await page.locator("button[type=submit]").first().click();
    await page.waitForTimeout(7000);
    await shot(page, "04-inbox");
    const inInbox = await page.locator(".m01-workspace").count();
    log("successful login -> workspace", inInbox > 0 ? "pass" : "fail");
  }

  if ((await page.locator(".m01-workspace").count()) === 0) {
    await shot(page, "99-stuck");
    fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify({ report, consoleErrors, pageErrors }, null, 2));
    await browser.close();
    return;
  }

  // ---------- SIDEBAR / SECTIONS ----------
  const groups = ["مخاطبان", "تقویم", "تنظیمات"];
  for (const g of groups) {
    const btn = page.locator(`[data-nav-group-header]:has-text("${g}")`).first();
    if ((await btn.count()) === 0) { log(`sidebar group ${g}`, "fail", "not found"); continue; }
    await btn.click();
    await page.waitForTimeout(500);
    const entries = page.locator(".m01-nav-item");
    const count = await entries.count();
    log(`group ${g} entries`, count > 0 ? "pass" : "fail", String(count));
  }

  // Contacts sub-pages cycling (the reported bug)
  const contactGroup = page.locator(`[data-nav-group-header]:has-text("مخاطبان")`).first();
  await contactGroup.click();
  await page.waitForTimeout(400);
  const contactLabels = ["همه مخاطبان", "گروه‌های مخاطبان", "فهرست‌های توزیع", "مخاطبان مشترک", "درون‌ریزی مخاطبان", "برون‌بری مخاطبان"];
  for (const label of contactLabels) {
    const entry = page.locator(`.m01-nav-item:has-text("${label}")`).first();
    if ((await entry.count()) === 0) { log(`contacts entry ${label}`, "fail", "missing"); continue; }
    await entry.click();
    await page.waitForTimeout(450);
    const shellTitle = await page.locator(".m01-section-title").first().textContent().catch(() => null);
    const activeTab = await page.locator(".m01-section-tab.is-active").first().textContent().catch(() => null);
    const activeEntry = await page.locator(".m01-nav-item--active").first().textContent().catch(() => null);
    log(`contacts sub-page ${label}`, shellTitle ? "pass" : "fail", `title=${shellTitle} tab=${activeTab} activeEntry=${(activeEntry||"").trim()}`);
  }
  await shot(page, "05-contacts-export");

  // go back to all contacts then groups -> verify content changes
  await page.locator(`.m01-nav-item:has-text("همه مخاطبان")`).first().click();
  await page.waitForTimeout(400);
  const contactsTabVisible = await page.locator(".m01-contact-grid").count();
  await page.locator(`.m01-nav-item:has-text("گروه‌های مخاطبان")`).first().click();
  await page.waitForTimeout(400);
  const groupsListVisible = await page.locator(".m01-folder-row-list").count();
  log("contacts <-> groups switch updates content", contactsTabVisible > 0 && groupsListVisible > 0 ? "pass" : "fail", `contacts=${contactsTabVisible} groups=${groupsListVisible}`);
  await shot(page, "06-contacts-groups");

  // Calendar sub-pages
  await page.locator(`[data-nav-group-header]:has-text("تقویم")`).first().click();
  await page.waitForTimeout(400);
  for (const label of ["تقویم من", "دستورکار و رویدادها", "وظایف", "تقویم‌های مشترک", "منابع و اتاق‌ها"]) {
    const entry = page.locator(`.m01-nav-item:has-text("${label}")`).first();
    if ((await entry.count()) === 0) { log(`calendar entry ${label}`, "fail", "missing"); continue; }
    await entry.click();
    await page.waitForTimeout(400);
    const t = await page.locator(".m01-section-title").first().textContent().catch(() => null);
    const tab = await page.locator(".m01-section-tab.is-active").first().textContent().catch(() => null);
    log(`calendar sub-page ${label}`, t ? "pass" : "fail", `title=${t} tab=${tab}`);
  }
  await shot(page, "07-calendar");

  // Settings sub-pages
  await page.locator(`[data-nav-group-header]:has-text("تنظیمات")`).first().click();
  await page.waitForTimeout(400);
  for (const label of ["حساب‌ها و هویت‌ها", "فیلترهای مکاتبات", "امضاها و هویت ارسال", "پاسخ‌گوی خودکار", "امنیت و حریم خصوصی", "مدیریت پوشه‌ها"]) {
    const entry = page.locator(`.m01-nav-item:has-text("${label}")`).first();
    if ((await entry.count()) === 0) { log(`settings entry ${label}`, "fail", "missing"); continue; }
    await entry.click();
    await page.waitForTimeout(450);
    const t = await page.locator(".m01-section-title").first().textContent().catch(() => null);
    const tab = await page.locator(".m01-section-tab.is-active").first().textContent().catch(() => null);
    log(`settings sub-page ${label}`, t ? "pass" : "fail", `title=${t} tab=${tab}`);
  }
  await shot(page, "08-settings");

  // back to inbox
  const msgHeader = page.locator(`[data-nav-group-header="messages"]`).first();
  if ((await msgHeader.getAttribute("aria-expanded")) !== "true") {
    await msgHeader.click();
    await page.waitForTimeout(600);
  }
  const inboxItem = page.locator(`[data-nav-item="inbox"]`).first();
  await inboxItem.click();
  await page.waitForTimeout(900);
  const sidebarState = await page.evaluate(() => ({
    sectionText: (document.querySelector(".m01-section-page")?.textContent || "").slice(0, 80),
    sectionTitle: document.querySelector(".m01-section-title")?.textContent ?? null,
    display: document.querySelector(".m01-section-page") ? getComputedStyle(document.querySelector(".m01-section-page")).display : null,
    openGroups: Array.from(document.querySelectorAll(".m01-nav-group-header[aria-expanded='true']")).map((el) => el.getAttribute("data-nav-group-header")),
    items: document.querySelectorAll(".m01-nav-item").length,
    inboxVisible: !!document.querySelector("[data-nav-item='inbox']"),
  }));
  log("back to inbox from sections", sidebarState.inboxVisible ? "pass" : "fail", JSON.stringify(sidebarState));
  const dbg = await page.evaluate(() => ({
    bodyStart: (document.querySelector("main, .m01-main")?.textContent || "").slice(0, 120),
    activeFolder: document.querySelector(".m01-nav-item--active")?.getAttribute("data-nav-item"),
    cards: document.querySelectorAll(".m01-msg-card").length,
    empty: document.querySelector(".m01-empty-state, .m01-empty")?.textContent?.slice(0, 60) ?? null,
    allClasses: Array.from(new Set(Array.from(document.querySelectorAll("[class]")).map((e) => String(e.className)).filter((c) => c.includes("m01-msg") || c.includes("m01-message")))).slice(0, 10),
    mainChildren: Array.from(document.querySelector("main")?.children ?? []).map((e) => e.className).slice(0, 10),
  }));
  log("message list rendered", dbg.cards > 0 ? "pass" : "fail", JSON.stringify(dbg));

  // ---------- COMPOSE ----------
  const composeBtn = page.locator(".m01-sidebar-compose-btn").first();
  if ((await composeBtn.count()) === 0) {
    log("compose button found", "fail", "none matched");
  } else {
    await composeBtn.click();
    await page.waitForTimeout(900);
    await shot(page, "09-compose");
    log("compose window opened", (await page.locator(".m01-compose-fields").count()) > 0 ? "pass" : "fail");

    // add recipient
    const toInput = page.locator("#compose-to");
    if ((await toInput.count()) > 0) {
      await toInput.fill("someone@ustmb.ac.ir");
      await toInput.press("Enter");
      await page.waitForTimeout(300);
      log("recipient chip added", (await page.locator(".m01-compose-recipient-chip").count()) > 0 ? "pass" : "fail");
    }
    // attachments: real file input
    const fileInput = page.locator(".m01-compose-dropzone input[type=file]");
    if ((await fileInput.count()) > 0) {
      const tmp = path.join(OUT, "sample.pdf");
      fs.writeFileSync(tmp, "%PDF-1.4 sample");
      await fileInput.setInputFiles(tmp);
      await page.waitForTimeout(500);
      log("attachment chip added", (await page.locator(".m01-compose-attachment-chip").count()) > 0 ? "pass" : "fail");
      const sizeTxt = await page.locator(".m01-compose-attachment-chip").first().textContent();
      log("attachment chip shows name+size", sizeTxt && sizeTxt.includes("sample.pdf") ? "pass" : "fail", (sizeTxt || "").trim());
      // blocked type
      const bad = path.join(OUT, "bad.exe");
      fs.writeFileSync(bad, "MZ");
      await fileInput.setInputFiles(bad);
      await page.waitForTimeout(400);
      log("blocked attachment type rejected", (await page.locator(".m01-compose-attachment-error").count()) > 0 ? "pass" : "fail", await page.locator(".m01-compose-attachment-error").textContent().catch(() => ""));
    } else {
      log("attachment file input present", "fail", "missing");
    }

    // preview
    const previewBtn = page.locator(".m01-compose-actions button:has-text('پیش‌نمایش')").first();
    if ((await previewBtn.count()) > 0) {
      await previewBtn.click();
      await page.waitForTimeout(600);
      const pv = await page.locator(".m01-compose-preview").count();
      const pvText = await page.locator(".m01-compose-preview").first().textContent().catch(() => "");
      log("real compose preview opens", pv > 0 ? "pass" : "fail", (pvText || "").slice(0, 80));
      await shot(page, "10-compose-preview");
      await page.locator(".m01-compose-preview-close").first().click().catch(() => {});
      await page.waitForTimeout(300);
    } else {
      log("preview button present", "fail", "missing");
    }

    // save draft
    await page.locator(".m01-compose-actions button:has-text('ذخیره پیش‌نویس')").first().click().catch(() => {});
    await page.waitForTimeout(700);
    await shot(page, "11-after-draft");
    log("draft saved (compose closed)", (await page.locator(".m01-compose-fields").count()) === 0 ? "pass" : "fail");
  }

  // ---------- message list / reader ----------
  const firstMsg = page.locator(".m01-msg-card").first();
  if ((await firstMsg.count()) > 0) {
    await firstMsg.click();
    await page.waitForTimeout(700);
    await shot(page, "12-reader");
    log("message opened in reader", (await page.locator(".m01-letter-grid-box").count()) > 0 ? "pass" : "fail");
  } else {
    log("message list items", "fail", "no item selector matched");
  }

  // ---------- responsive ----------
  for (const [w, h, name] of [[1280, 800, "laptop"], [768, 1024, "tablet"], [390, 844, "mobile"]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(500);
    await shot(page, `13-${name}`);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    log(`responsive ${name} ${w}x${h}`, overflow <= 2 ? "pass" : "fail", `h-overflow=${overflow}px`);
  }
  await page.setViewportSize({ width: 1440, height: 900 });

  // ---------- night mode ----------
  const themeBtn = page.locator("button[aria-label='حالت شب'], button[aria-label='حالت روز']").first();
  if ((await themeBtn.count()) > 0) {
    await themeBtn.click();
    await page.waitForTimeout(700);
    await shot(page, "14-night");
    log("night mode toggled", "pass");
    await themeBtn.click();
    await page.waitForTimeout(400);
  } else {
    log("night mode toggle", "info", "selector not matched");
  }

  // ---------- reload keeps session ----------
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(2500);
  log("session survives reload", (await page.locator(".m01-workspace").count()) > 0 ? "pass" : "fail");
  await shot(page, "15-after-reload");

  consoleErrors.length && log("console errors", "fail", consoleErrors.slice(0, 5).join(" || "));
  pageErrors.length && log("page errors", "fail", pageErrors.slice(0, 5).join(" || "));

  fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify({ report, consoleErrors, pageErrors }, null, 2));
  await browser.close();
})().catch((e) => {
  console.error("AUDIT CRASH", e);
  fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify({ report, consoleErrors, pageErrors, crash: String(e) }, null, 2));
  process.exit(1);
});
