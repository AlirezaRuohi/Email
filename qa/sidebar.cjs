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

  // Collapsed layout must keep one row: the reader stays beside the list,
  // the relocated strip sits above the list (never over it), and the page
  // never scrolls horizontally.
  await page.evaluate(() => {
    const collapsed = document.querySelector(".m01-sidebar--collapsed");
    if (!collapsed) document.querySelector(".m01-sidebar-collapse-btn")?.click();
  });
  await page.waitForTimeout(600);
  const geom = await page.evaluate(() => {
    const box = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
    };
    return {
      sidebar: box(".m01-sidebar"),
      relocated: box(".m01-relocated-contacts"),
      list: box(".m01-list-column"),
      reader: box(".m01-reader-column"),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
  // RTL: the reader sits to the LEFT of the list and starts at the same top edge
  // (a wrapped grid row put it below the list and squeezed it into the rail).
  log(
    "collapsed: reader beside the list, not below",
    !!geom.reader && !!geom.list && geom.reader.x + geom.reader.w <= geom.list.x + 2 && geom.reader.y < geom.list.y + 300 && geom.reader.w > 300,
    JSON.stringify(geom),
  );
  log("collapsed: no horizontal overflow", geom.overflow === 0, `overflow=${geom.overflow}px`);
  log("collapsed: relocated strip sits above the list, not over it", !!geom.relocated && !!geom.list && geom.list.y >= geom.relocated.y + geom.relocated.h - 2, `relocated bottom=${geom.relocated ? geom.relocated.y + geom.relocated.h : "?"} list top=${geom.list ? geom.list.y : "?"}`);

  // The rail must stay a tidy column: footer pushed to the bottom, no wrap,
  // and the relocated favourites strip keeps its horizontal scroll.
  const rail = await page.evaluate(() => {
    const sb = document.querySelector(".m01-sidebar");
    const footer = document.querySelector(".m01-sidebar-footer");
    const row = document.querySelector(".m01-relocated-contacts .m01-contacts-row");
    const sbRect = sb.getBoundingClientRect();
    const fRect = footer.getBoundingClientRect();
    const cards = Array.from(document.querySelectorAll(".m01-relocated-contacts .m01-contact-item")).map((c) => Math.round(c.getBoundingClientRect().y));
    return {
      footerBottomGap: Math.round(sbRect.bottom - fRect.bottom),
      sidebarOverflow: sb.scrollWidth - sb.clientWidth,
      rowOverflowX: row ? getComputedStyle(row).overflowX : null,
      rowScrollable: row ? row.scrollWidth > row.clientWidth : null,
      cardRows: new Set(cards).size,
    };
  });
  log("collapsed: footer sits at the bottom of the rail", rail.footerBottomGap >= 0 && rail.footerBottomGap < 24, JSON.stringify(rail));
  log("collapsed: rail has no horizontal overflow", rail.sidebarOverflow <= 0, `overflow=${rail.sidebarOverflow}px`);
  log("relocated favourites keep one row with horizontal scroll", rail.rowOverflowX === "auto" && rail.cardRows === 1 && rail.rowScrollable === true, JSON.stringify(rail));
  const beforeScroll = await page.evaluate(() => {
    const row = document.querySelector(".m01-relocated-contacts .m01-contacts-row");
    return row ? row.scrollLeft : 0;
  });
  const arrows = page.locator(".m01-relocated-contacts .m01-clean-arrow");
  if (await arrows.count()) {
    await arrows.nth(1).click();
    await page.waitForTimeout(500);
  }
  const afterScroll = await page.evaluate(() => {
    const row = document.querySelector(".m01-relocated-contacts .m01-contacts-row");
    return row ? row.scrollLeft : 0;
  });
  log("favourites arrows still scroll the strip", Math.abs(afterScroll - beforeScroll) > 20, `${beforeScroll} -> ${afterScroll}`);

  log("no console/page errors", errors.length === 0, errors.slice(0, 3).join(" || "));
  await browser.close();
})();
