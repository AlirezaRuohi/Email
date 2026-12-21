/* Browser check: a draft attachment survives a reload (IndexedDB payload). */
const { chromium } = require("playwright-core");
const fs = require("fs");
const path = require("path");
const URL = process.env.QA_URL || "http://localhost:4173/";
const log = (n, ok, note) => console.log(`${ok ? "PASS" : "FAIL"} | ${n}${note ? " | " + note : ""}`);

(async () => {
  const browser = await chromium.launch({
    executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
    headless: true,
    args: ["--no-sandbox", "--mute-audio"],
  });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 200)));
  page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));

  await page.goto(URL, { waitUntil: "networkidle" });
  await page.evaluate(async () => {
    localStorage.clear();
    sessionStorage.clear();
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase("ustmb-mail-attachments");
      req.onsuccess = req.onerror = req.onblocked = () => resolve();
    });
  });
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

  // compose with a real attachment
  await page.locator(".m01-sidebar-compose-btn").first().click();
  await page.waitForTimeout(900);
  const compose = page.locator(".m01-compose-fields").first();
  await compose.locator('input[type="text"]').first().fill("attach-persist@test.ir");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(400);
  const subject = page.locator(".m01-compose-subject, input[placeholder*='موضوع']").first();
  await subject.fill("پیوست ماندگار");
  await page.waitForTimeout(300);

  const tmpFile = path.join(process.cwd(), "qa", "out", "attachment-sample.txt");
  fs.mkdirSync(path.dirname(tmpFile), { recursive: true });
  fs.writeFileSync(tmpFile, "attachment payload " + "x".repeat(512));
  const fileInput = page.locator('input[type="file"][accept*=".pdf"]').first();
  await fileInput.setInputFiles(tmpFile);
  await page.waitForTimeout(700);
  log("attachment chip added", (await page.locator(".m01-compose-attachment-chip").count()) > 0);

  const saveBtn = page.locator('.m01-compose-actions button:has-text("ذخیره")').first();
  await saveBtn.click().catch(() => {});
  await page.waitForTimeout(1000);
  log("draft saved", (await page.locator(".m01-compose-fields").count()) === 0);

  // wait for IndexedDB write
  await page.waitForTimeout(800);
  const storedIds = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const req = indexedDB.open("ustmb-mail-attachments", 1);
        req.onsuccess = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains("attachments")) return resolve([]);
          const tx = db.transaction("attachments", "readonly");
          const all = tx.objectStore("attachments").getAllKeys();
          all.onsuccess = () => resolve(all.result || []);
          all.onerror = () => resolve([]);
        };
        req.onerror = () => resolve([]);
      }),
  );
  log("attachment payload stored in IndexedDB", storedIds.length > 0, JSON.stringify(storedIds));

  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(2500);
  log("session survived reload", (await page.locator(".m01-workspace").count()) > 0);

  const msgHeader = page.locator('[data-nav-group-header="messages"]').first();
  if ((await msgHeader.getAttribute("aria-expanded")) !== "true") {
    await msgHeader.click();
    await page.waitForTimeout(500);
  }
  await page.locator('[data-nav-item="drafts"]').first().click();
  await page.waitForTimeout(800);
  const card = page.locator('.m01-msg-card:has-text("پیوست ماندگار")').first();
  log("draft card present after reload", (await card.count()) > 0);
  if ((await card.count()) === 0) {
    console.log("DRAFTS:", (await page.locator(".m01-msg-card").evaluateAll((els) => els.map((e) => e.innerText.replace(/\s+/g, " ").slice(0, 60)))).join(" || "));
    await browser.close();
    return;
  }
  await card.click();
  await page.waitForTimeout(1500);
  // A draft opens in the composer with its attachments restored.
  const restoredChips = await page.locator(".m01-compose-attachment-chip").allInnerTexts().catch(() => []);
  log("draft reopens in composer with attachment", restoredChips.some((t) => t.includes("attachment-sample.txt")), JSON.stringify(restoredChips));
  const restoredSize = restoredChips.join(" ");
  log("restored attachment keeps its size", restoredSize.includes("531"), restoredSize);

  log("no console/page errors", errors.length === 0, errors.slice(0, 3).join(" || "));
  await browser.close();
})();
