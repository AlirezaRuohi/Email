/* Browser check: an expired session returns to login with a notice. */
const { chromium } = require("playwright-core");
(async () => {
  const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, args: ["--no-sandbox","--mute-audio"] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(String(e).slice(0,150)));
  p.on("console", (m) => m.type()==="error" && errs.push(m.text().slice(0,150)));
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
  console.log((await p.locator(".m01-workspace").count())>0 ? "PASS | logged in" : "FAIL | login");
  // force-expire the stored session, then trigger visibilitychange
  await p.evaluate(() => {
    const raw = JSON.parse(sessionStorage.getItem("ustmb.mail.session.v1"));
    raw.expiresAt = Date.now() - 1000;
    sessionStorage.setItem("ustmb.mail.session.v1", JSON.stringify(raw));
  });
  await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await p.waitForTimeout(2500);
  console.log((await p.locator(".m01-workspace").count())===0 ? "PASS | returned to login on expiry" : "FAIL | still in workspace");
  console.log((await p.locator(".utl-session-notice").count())>0 ? "PASS | expiry notice shown" : "FAIL | no notice");
  console.log(errs.length===0 ? "PASS | no errors" : "FAIL | " + errs.join(" || "));
  await b.close();
})();
