/* Browser check: no horizontal overflow at representative viewports, light + collapsed sidebar. */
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
  for (const [w,h] of [[1440,900],[1024,768],[768,1024],[390,844]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(600);
    const ov = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    console.log(`${ov <= 1 ? "PASS" : "FAIL"} | ${w}x${h} h-overflow=${ov}px`);
  }
  // collapsed sidebar at mobile
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(400);
  await p.locator(".m01-sidebar-collapse-btn").first().click().catch(()=>{});
  await p.waitForTimeout(500);
  const ov2 = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  console.log(`${ov2 <= 1 ? "PASS" : "FAIL"} | 390x844 collapsed h-overflow=${ov2}px`);
  console.log(errs.length===0 ? "PASS | no errors" : "FAIL | " + errs.slice(0,2).join(" || "));
  await b.close();
})();
