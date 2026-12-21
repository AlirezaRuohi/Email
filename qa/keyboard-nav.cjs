/* Browser check: keyboard navigation inside the sidebar nav list. */
const { chromium } = require("playwright-core");
(async () => {
  const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, args: ["--no-sandbox","--mute-audio"] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  await p.goto("http://localhost:4173/", { waitUntil: "networkidle" });
  await p.evaluate(() => localStorage.clear());
  await p.reload({ waitUntil: "networkidle" });
  await p.waitForTimeout(1800);
  const inputs = p.locator("input");
  let email=null, pass=null;
  for (let i=0;i<await inputs.count();i++){ const t=await inputs.nth(i).getAttribute("type"); if(t==="password") pass=inputs.nth(i); else if(!email) email=inputs.nth(i); }
  await email.fill("m.hosseini@ustmb.ac.ir"); await pass.fill("secret12345");
  await p.locator("button[type=submit]").first().click();
  await p.waitForTimeout(6000);
  await p.locator('[data-nav-group-header="messages"]').first().focus();
  await p.keyboard.press("ArrowDown");
  const a1 = await p.evaluate(() => document.activeElement?.getAttribute("data-nav-item") || document.activeElement?.getAttribute("data-nav-group-header"));
  await p.keyboard.press("ArrowDown");
  const a2 = await p.evaluate(() => document.activeElement?.getAttribute("data-nav-item"));
  await p.keyboard.press("End");
  const a3 = await p.evaluate(() => document.activeElement?.getAttribute("data-nav-group-header"));
  console.log("down1:", a1, "| down2:", a2, "| end:", a3);
  console.log(a1 && a2 ? "PASS | arrow keys move through nav" : "FAIL | arrow keys");
  console.log(a3 ? "PASS | End jumps to last nav control" : "FAIL | End key");
  await b.close();
})();
