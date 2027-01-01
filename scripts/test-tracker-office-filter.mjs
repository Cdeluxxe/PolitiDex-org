#!/usr/bin/env node
// Tracker URL office filters: rendered list, counts, state combinations and clearing.
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let chromium = null;
for (const p of ["playwright-core", "playwright", "/tmp/pw-tools/node_modules/playwright-core", "/tmp/pw/node_modules/playwright-core"]) {
  try { chromium = require(p).chromium; break; } catch {}
}
const exe = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find(p => fs.existsSync(p));
const MIME = { ".html":"text/html", ".js":"text/javascript", ".mjs":"text/javascript", ".css":"text/css", ".json":"application/json", ".svg":"image/svg+xml" };
const srv = await new Promise(resolve => {
  const s = http.createServer((req, res) => {
    let p = decodeURIComponent((req.url || "/").split("?")[0]);
    if (p === "/") p = "/index.html";
    if (p === "/tracker") p = "/tracker.html";
    let f = path.join(ROOT, p);
    if (p.startsWith("/p/")) f = path.join(ROOT, "person.html");
    else if (!fs.existsSync(f) && fs.existsSync(f + ".html")) f += ".html";
    if (p.startsWith("/api/") || p.startsWith("/.netlify/")) { res.writeHead(404); res.end("{}"); return; }
    if (!f.startsWith(ROOT + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end("nope"); return; }
    res.writeHead(200, { "content-type": MIME[path.extname(f)] || "application/octet-stream" });
    fs.createReadStream(f).pipe(res);
  });
  s.listen(0, "127.0.0.1", () => resolve(s));
});

let passed = 0, failed = 0;
function check(name, ok, detail) {
  if (ok) { passed++; console.log("  ✓ " + name); }
  else { failed++; console.error("  ✗ " + name + (detail === undefined ? "" : " — " + JSON.stringify(detail))); }
}
const fmt = n => n.toLocaleString("en-US");

let browser;
try {
  if (!chromium) throw new Error("Playwright is required for the tracker browser test");
  browser = await chromium.launch({ ...(exe ? { executablePath: exe } : {}), args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  const base = process.env.TRACKER_TEST_BASE || "http://127.0.0.1:" + srv.address().port;

  async function open(route, mobile = false) {
    const ctx = await browser.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 900 }, serviceWorkers: "block" });
    const page = await ctx.newPage();
    await page.route("**/*", r => {
      const u = new URL(r.request().url());
      if (u.origin !== new URL(base).origin) return r.abort();
      return r.continue();
    });
    try {
      await page.goto(base + route, { waitUntil: "domcontentloaded", timeout: 30000 });
      await page.waitForFunction(() => Array.isArray(window._myteamLastFilteredPids) && window._myteamLastFilteredPids.length > 0 && window.PDXRosterKeys, null, { timeout: 75000 });
      await page.waitForTimeout(700);
    } catch (e) {
      await ctx.close();
      throw e;
    }
    return { ctx, page };
  }

  async function snapshot(page, expectedOffice, expectedState = "", currentOnly = false) {
    return page.evaluate(({ expectedOffice, expectedState, currentOnly }) => {
      const data = window.CMP_DATA || CMP_DATA;
      const ids = window._myteamLastFilteredPids || [];
      function matches(id) {
        const d = data[id];
        const type = window.PDXRosterKeys.type(id);
        const o = String(d.office || "").toLowerCase();
        let ok = true;
        if (expectedOffice === "governor") ok = type === "governor" && /governor/.test(o) && !/(lt\.?|lieutenant)\s*governor/.test(o);
        else if (expectedOffice === "state") ok = type === "state_senator" || type === "state_rep";
        else if (expectedOffice === "statewide") ok = type === "governor";
        else if (expectedOffice === "candidate") ok = /candidate|nominee/.test(o) || d.rank === "candidate" || d.rank === "nominee";
        else if (expectedOffice) ok = type === expectedOffice;
        if (ok && expectedState) ok = window.PDXRosterKeys.stateOf(id) === expectedState;
        if (ok && currentOnly) ok = !/former|candidate|nominee|challenger|elect/i.test(o);
        return ok;
      }
      const text = id => (document.getElementById(id)?.textContent || "").replace(/\s+/g, " ").trim();
      return {
        office: document.getElementById("myteam-browse-office").value,
        state: document.getElementById("myteam-browse-state").value,
        status: document.getElementById("myteam-browse-status").value,
        count: ids.length,
        expected: Object.keys(data).filter(matches).length,
        mismatches: ids.filter(id => !matches(id)).slice(0, 5).map(id => data[id].name + ": " + data[id].office),
        total: Object.keys(data).length,
        badge: text("myteam-browse-count"),
        label: text("myteam-browse-count-label"),
        note: text("browse-scope-note"),
        summary: text("browse-office-results"),
        rendered: [...document.querySelectorAll("#myteam-browse-grid > .browse-type-group")].reduce((n, g) => n + Number((g.querySelector(".browse-type-count")?.textContent || "0").replace(/,/g, "")), 0),
        url: location.pathname + location.search,
      };
    }, { expectedOffice, expectedState, currentOnly });
  }

  const cases = [
    ["president", "president"], ["senator", "senator"], ["representative", "representative"],
    ["governor", "governor"], ["state_leg", "state"], ["state", "state"],
    ["local", "local"], ["candidate", "candidate"], ["cabinet", "cabinet"],
    ["statewide", "statewide"],
  ].map(([param, office]) => ({ route: "/tracker?office=" + param, office, state: "" }));
  cases.push(
    { route: "/tracker?office=state_leg&state=UT", office: "state", state: "Utah", mobile: true },
    { route: "/tracker?office=governor&state=UT", office: "governor", state: "Utah" },
    { route: "/tracker?office=governor", office: "governor", state: "", mobile: true },
  );

  for (let i = 0; i < cases.length; i += 3) {
    await Promise.all(cases.slice(i, i + 3).map(async c => {
      let opened;
      try {
        opened = await open(c.route, c.mobile);
        const s = await snapshot(opened.page, c.office, c.state);
        const ok = s.office === c.office && s.state === c.state && s.count > 0 &&
          s.count < s.total && s.count === s.expected && s.mismatches.length === 0 &&
          s.badge === fmt(s.count) + " of " + fmt(s.total) && s.label.startsWith(String(s.count)) &&
          s.note.includes(fmt(s.count)) && s.summary.includes(fmt(s.count)) && s.rendered === s.count;
        check(c.route + (c.mobile ? " (mobile)" : "") + " filters list and counts (" + s.count + ")", ok, s);
      } catch (e) {
        check(c.route, false, e.message);
      } finally {
        if (opened) await opened.ctx.close();
      }
    }));
  }

  {
    let opened;
    try {
      opened = await open("/tracker?office=governor");
      const { page } = opened;
      await page.waitForFunction(() => {
        const h = document.querySelector("#myteam-browse-grid .pdx-co-highlight");
        const s = document.getElementById("browse-office-results");
        if (!h || !s) return false;
        const r = s.getBoundingClientRect();
        return r.top >= 0 && r.top < innerHeight;
      }, null, { timeout: 12000 }).catch(() => {});
      const pointed = await page.evaluate(() => {
        const h = document.querySelector("#myteam-browse-grid .pdx-co-highlight");
        const s = document.getElementById("browse-office-results");
        const r = s && s.getBoundingClientRect();
        return { highlighted: !!h, top: r ? Math.round(r.top) : null, scroll: Math.round(scrollY) };
      });
      check("Compass scrolls to and highlights the filtered list", pointed.highlighted && pointed.scroll > 0 && pointed.top >= 0 && pointed.top < 900, pointed);

      await page.evaluate(() => [...document.querySelectorAll("#browse-office-results button")].find(b => b.textContent === "Clear office filter").click());
      const cleared = await snapshot(page, "");
      check("Clearing the office filter restores the full list and removes the URL filter",
        cleared.office === "" && cleared.count === cleared.total && cleared.badge === String(cleared.total) &&
        !cleared.summary && !cleared.url.includes("office="), cleared);

      await page.evaluate(() => {
        const s = document.getElementById("myteam-browse-office");
        s.value = "senator";
        s.dispatchEvent(new Event("change", { bubbles: true }));
      });
      const manual = await snapshot(page, "senator");
      check("Manual office selection updates the list, count and URL",
        manual.office === "senator" && manual.count === manual.expected && manual.mismatches.length === 0 &&
        manual.badge === fmt(manual.count) + " of " + fmt(manual.total) &&
        manual.url.includes("office=senator"), manual);

      await page.evaluate(() => window.myteamBrowseReset());
      await page.waitForTimeout(200);
      const reset = await snapshot(page, "");
      check("Reset clears the office filter", reset.office === "" && reset.count === reset.total && !reset.url.includes("office="), reset);
    } catch (e) {
      check("Compass pointing and clearing filters", false, e.message);
    } finally {
      if (opened) await opened.ctx.close();
    }
  }

  {
    let opened;
    try {
      opened = await open("/tracker?office=governor&status=office", true);
      const { page } = opened;
      const s = await snapshot(page, "governor", "", true);
      check("Current-governor filter excludes former governors, candidates and governors-elect",
        s.office === "governor" && s.status === "office" && s.count > 0 && s.count === s.expected &&
        s.mismatches.length === 0 && s.summary.includes("Current governors") &&
        s.badge === fmt(s.count) + " of " + fmt(s.total) && s.url.includes("status=office"), s);
      await page.evaluate(() => document.querySelector("#browse-office-results button").click());
      const all = await snapshot(page, "governor");
      check("Showing all governor profiles removes the status filter and labels the breakdown",
        all.status === "" && all.count > s.count && all.count === all.expected &&
        all.summary.includes("current") && all.summary.includes("former") && !all.url.includes("status="), all);
    } catch (e) {
      check("Current-governor filter", false, e.message);
    } finally {
      if (opened) await opened.ctx.close();
    }
  }

  for (const route of ["/tracker", "/tracker?office=unknown-office"]) {
    let opened;
    try {
      opened = await open(route);
      await opened.page.waitForFunction(() => {
        const badge = document.getElementById("myteam-browse-count");
        return badge && badge.textContent !== "0";
      }, null, { timeout: 20000 }).catch(() => {});
      const s = await snapshot(opened.page, "");
      check(route + " keeps the unfiltered roster", s.office === "" && s.count === s.total && s.badge === String(s.total), s);
    } catch (e) {
      check(route, false, e.message);
    } finally {
      if (opened) await opened.ctx.close();
    }
  }
} catch (e) {
  check("Tracker filter test runs", false, e.message);
} finally {
  if (browser) await browser.close();
  srv.close();
}
console.log("\nTracker office filter: " + passed + " passed, " + failed + " failed");
if (failed) process.exit(1);
