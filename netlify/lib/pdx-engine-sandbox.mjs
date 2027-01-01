// Shared DOM sandbox for running the site's own browser scoring engine in Node.
// Used by the offline generators and by Compass at request time.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";

// ── A DOM stub just real enough to load the engine ───────────────────────────
// Every module here guards its DOM touches (mount() returns early without its
// host, boot() is wrapped in try/catch), so null-returning lookups are enough to
// reach the engine without rendering anything.
function stubEl() {
  return {
    style: {}, dataset: {}, children: [], hidden: false, innerHTML: "", textContent: "",
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    setAttribute() {}, getAttribute() { return null; }, removeAttribute() {},
    appendChild() {}, removeChild() {}, insertAdjacentHTML() {}, remove() {},
    addEventListener() {}, removeEventListener() {}, focus() {}, click() {},
    querySelector() { return null; }, querySelectorAll() { return []; },
  };
}

let officialDates;
export function officialDatesFrom(source) {
  const dates = {};
  dates.window = dates;
  vm.runInNewContext(source, dates, { filename: "official-date.js" });
  return dates.PDXOfficialDate;
}

function sharedOfficialDates() {
  if (!officialDates) officialDates = officialDatesFrom(defaultOfficialDateSource());
  return officialDates;
}

let defaultOfficialDateSource = () => {
  for (const base of [new URL("../../", import.meta.url), new URL("../", import.meta.url)]) {
    try { return readFileSync(new URL("official-date.js", base), "utf8"); } catch {}
  }
  return readFileSync(join(process.cwd(), "official-date.js"), "utf8");
};

export function makeSandbox(officialDate = undefined) {
  const document = {
    readyState: "complete", cookie: "",
    getElementById() { return null; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    createElement() { return stubEl(); },
    addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true; },
    head: stubEl(), body: stubEl(), documentElement: stubEl(),
  };
  const win = {
    document,
    addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true; },
    // Timers are no-ops: several modules start refresh polls we neither need nor
    // want holding the process open.
    setTimeout() { return 0; }, clearTimeout() {},
    setInterval() { return 0; }, clearInterval() {},
    requestAnimationFrame() { return 0; }, cancelAnimationFrame() {},
    requestIdleCallback() { return 0; },
    matchMedia() { return { matches: false, addEventListener() {}, addListener() {} }; },
    getComputedStyle() { return { getPropertyValue() { return ""; } }; },
    location: { href: "https://politidex.fyi/", pathname: "/", search: "", hash: "", origin: "https://politidex.fyi" },
    navigator: { userAgent: "node" },
    screen: { width: 1280, height: 800 }, devicePixelRatio: 1,
    localStorage: { getItem() { return null; }, setItem() {}, removeItem() {} },
    sessionStorage: { getItem() { return null; }, setItem() {}, removeItem() {} },
    // Anything reaching for the network gets a rejection rather than a hang. The
    // ranking below is defined entirely over committed files; a fetch firing here
    // would be a bug, and a rejected promise surfaces it.
    fetch() { return Promise.reject(new Error("gen-hero-showcase: no network at build time")); },
    Image: class {},
    console,
    CustomEvent: class { constructor(t, o) { this.type = t; Object.assign(this, o || {}); } },
    IntersectionObserver: class { observe() {} unobserve() {} disconnect() {} },
  };
  win.window = win;
  win.self = win;
  win.PDXOfficialDate = officialDate === undefined ? sharedOfficialDates() : officialDate;
  return win;
}

