#!/usr/bin/env node
// test-issue-subtopic-tree.mjs — Issue Subtopic Tree Navigation
//
// Pins:
//   1. The shipped snapshot matches the deep-root issue tree seed (issue_nodes
//      migrations, including later UPDATEs such as birthright_citizenship).
//   2. Parent/child reads: roots are the thirteen cores, every other node has a
//      parent, ancestors run core → … → parent, siblings share a parent.
//   3. Rendering: the hub lists every node as a /i/<key> link, nested under its
//      parent; the strip on /i/gov_balance shows its core, siblings and path;
//      a subtopic strip shows its parent issue and sibling subtopics.
//   4. Wiring: stances.html loads the tree for the Browse issues shelves, issue-file.js and
//      pdx-issue-profile.js load the tree on demand.
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { execFileSync } from "node:child_process";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
let passed = 0; const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };

for (const f of ["issue-subtopic-tree.js", "issue-subtopic-tree-data.js", "issue-file.js", "pdx-issue-profile.js"]) {
  execFileSync(process.execPath, ["--check", join(ROOT, f)]);
  passed++;
}

// ── seed from migrations ──
const MIG = "netlify/database/migrations";
const re = /^  \('([^']+)', (NULL|'([^']+)'), '([^']+)', (\d+), (\d+),/gm;
const seed = {};
for (const f of readdirSync(join(ROOT, MIG)).filter((f) => f.endsWith(".sql")).sort()) {
  const sql = R(join(MIG, f));
  if (sql.includes('INSERT INTO "issue_nodes"')) {
    let m; while ((m = re.exec(sql)) !== null) seed[m[1]] = m[2] === "NULL" ? "" : m[3];
  }
  const up = /UPDATE "issue_nodes" SET\s+"parent_key" = '([^']+)'[\s\S]*?WHERE "key" = '([^']+)'/g;
  let u; while ((u = up.exec(sql)) !== null) seed[u[2]] = u[1];
}

// ── sandbox with a tiny DOM ──
function mkEl(tag) {
  const e = { tagName: tag, id: "", className: "", innerHTML: "", children: [], parentNode: null, attrs: {}, style: {},
    setAttribute(k, v) { this.attrs[k] = String(v); if (k === "id") this.id = String(v); },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; },
    appendChild(c) { this.children.push(c); c.parentNode = this; return c; },
    get nextSibling() { const p = this.parentNode; if (!p) return null; return p.children[p.children.indexOf(this) + 1] || null; },
    insertBefore(c, ref) { const i = this.children.indexOf(ref); if (i < 0) this.children.push(c); else this.children.splice(i, 0, c); c.parentNode = this; return c; },
    removeChild(c) { this.children = this.children.filter((x) => x !== c); c.parentNode = null; },
    addEventListener() {} };
  Object.defineProperty(e, "firstChild", { get() {
    const m = /^<nav([^>]*)>/.exec(this.innerHTML);
    if (!m) return null;
    const n = mkEl("nav");
    for (const a of m[1].matchAll(/([a-z-]+)="([^"]*)"/g)) n.setAttribute(a[1], a[2]);
    return n;
  } });
  return e;
}
const byId = {};
const body = mkEl("body"), head = mkEl("head");
const document = { readyState: "complete", body, head, documentElement: mkEl("html"),
  createElement: (t) => mkEl(t),
  getElementById(id) {
    if (byId[id]) return byId[id];
    const walk = (n) => { for (const c of n.children) { if (c.id === id) return c; const r = walk(c); if (r) return r; } return null; };
    return walk(body) || walk(head);
  },
  addEventListener() {} };
const win = { document, console, location: { pathname: "/stances", search: "" },
  setTimeout, clearTimeout, fetch: () => Promise.reject(new Error("offline")) };
win.window = win;
const ctx = vm.createContext(win);
vm.runInContext(R("issue-subtopic-tree-data.js"), ctx);
vm.runInContext(R("issue-subtopic-tree.js"), ctx);
const T = win.PDXIssueSubtopicTree;
const D = win.PDX_ISSUE_SUBTOPIC_DATA;
ok(!!T && !!D, "tree module and data load");

// 1. snapshot vs seed
const snap = Object.fromEntries(D.rows.map((r) => [r[0], r[1]]));
ok(D.rows.length === Object.keys(seed).length, `snapshot has ${D.rows.length} nodes, seed has ${Object.keys(seed).length}`);
let mism = 0;
for (const k of Object.keys(seed)) if (snap[k] !== seed[k]) { mism++; failures.push(`parent mismatch ${k}: snapshot ${snap[k]} seed ${seed[k]}`); }
ok(mism === 0, "snapshot parents match seed");
ok(snap.birthright_citizenship === "immigration_reform", "birthright_citizenship sits under immigration_reform");

// 2. relationships
const roots = T.roots();
ok(roots.length === 14, "fourteen core roots, got " + roots.length);
ok(roots.every((k) => D.rows.find((r) => r[0] === k)[2] === 0), "every root is depth 0");
const nonRoots = D.rows.filter((r) => r[2] > 0);
ok(nonRoots.every((r) => r[1] && T.node(r[1])), "every non-root node has a parent in the tree");
ok(T.rootOf("gov_balance") === "spending_debt_waste", "gov_balance root is spending_debt_waste");
ok(T.ancestorsOf("gov_balance").join(">") === "spending_debt_waste", "gov_balance ancestors");
ok(T.ancestorsOf("birthright_citizenship").join(">") === "immigration_border>immigration_reform", "birthright ancestors core → parent");
ok(T.ancestorsOf("snap_nutrition_rules").join(">") === "spending_debt_waste>gov_services>snap_benefits", "depth-3 ancestors");
ok(T.childrenOf("snap_benefits").includes("snap_nutrition_rules"), "snap_benefits lists its subtopic");
ok(T.siblingsOf("gov_balance").includes("national_debt") && !T.siblingsOf("gov_balance").includes("gov_balance"), "gov_balance siblings share its core and exclude itself");
ok(T.childrenOf("spending_debt_waste").includes("gov_balance"), "core lists gov_balance");
const reach = new Set();
roots.forEach((r) => (function w(k) { reach.add(k); T.childrenOf(k).forEach(w); })(r));
ok(reach.size === D.rows.length, `every node reachable from a root (${reach.size}/${D.rows.length})`);

// 3. rendering
const hub = T.hubHtml({});
const links = [...hub.matchAll(/<a href="\/i\/([^"?]+)"/g)].map((m) => decodeURIComponent(m[1]));
ok(nonRoots.every((r) => links.includes(r[0])), "hub links every issue and subtopic to /i/<key>");
ok((hub.match(/<details class="pdx-ist-core"/g) || []).length === 14, "hub has one folded root per core");
ok(!/<details class="pdx-ist-core"[^>]* open/.test(hub), "hub roots start folded");
const fam = T.hubHtml({ openCore: "spending_debt_waste" });
ok(/data-pdx-ist-core="spending_debt_waste" open/.test(fam), "family view opens its own core");
const sb = hub.indexOf('href="/i/snap_benefits"');
const sn = hub.indexOf('href="/i/snap_nutrition_rules"');
ok(sb > 0 && sn > sb && hub.slice(sb, sn).includes('<ul class="pdx-ist-kids">'), "subtopic is nested under its parent issue");

const strip = T.stripHtml("gov_balance");
ok(strip.includes('data-pdx-ist-key="gov_balance"'), "strip stamped with its key");
const core = T.coreHtml("gov_balance");
ok(core.includes('href="/i/spending_debt_waste"') && core.includes("Core topic"), "core topic block links up to its core topic");
ok(!/sibling/i.test(strip + sub0()) && strip.includes("Related issues"), "siblings are labelled Related issues");
function sub0() { return T.stripHtml("birthright_citizenship"); }
ok(strip.includes('href="/i/national_debt"'), "strip links sibling issues");
ok(strip.includes("+ Show 5 more"), "related issues keep the Show more control");
ok(!strip.includes("Core topic"), "the core topic block is separate from the related strip");
const sub = T.stripHtml("birthright_citizenship");
ok(sub.includes("Parent issue") && sub.includes('href="/i/immigration_reform"'), "subtopic strip links its parent issue");
ok(T.coreHtml("birthright_citizenship").includes('href="/i/immigration_border"') && sub.includes("Related issues"), "subtopic shows its core topic block and related issues");
ok(sub.includes('href="/i/daca_dreamers"'), "birthright sibling daca_dreamers shown");
const par = T.stripHtml("snap_benefits");
ok(par.includes("Branches off this issue") && par.includes('href="/i/snap_nutrition_rules"'), "parent issue strip lists the sub-issues that branch off it");
ok(T.stripHtml("spending_debt_waste") === "", "a core has no file strip");
ok(T.stripHtml("not_a_key") === "", "unknown key renders nothing");
ok(!/\d+%/.test(strip + hub), "tree prints no percentages");

// mount strip inside a fake issue file
const bodyEl = mkEl("div");
const headHost = mkEl("div"); headHost.id = "pdx-issue-file-head"; byId["pdx-issue-file-head"] = headHost;
const led = mkEl("div");
body.appendChild(bodyEl); bodyEl.appendChild(headHost); bodyEl.appendChild(led);
ok(T.mountStrip("gov_balance") === true, "mountStrip paints into the issue file");
ok(bodyEl.children[1] && bodyEl.children[1].id === "pdx-issue-subtopic-strip", "strip sits right after the letterhead, before the ledger");
T.mountStrip("national_debt");
ok(bodyEl.children.filter((c) => c.id === "pdx-issue-subtopic-strip").length === 1, "reopening repaints one strip, not two");

win.location.search = "?pid=lee";
ok(T.stripHtml("gov_balance").includes('href="/i/national_debt?pid=lee"'), "strip carries ?pid= along");
win.location.search = "";

// 4. wiring
const stances = R("stances.html");
ok(!stances.includes('id="pdx-issue-subtopic-hub"'), "stances.html no longer mounts the separate top issue tree");
ok(R("stance-library.js").includes("coreTreeHtml(sh)") && R("stance-library.js").includes("data-sl-branch-toggle"), "Browse issues core shelves draw the one-level tree");
ok(hub.includes('class="pdx-ist-fold"') && !/<details class="pdx-ist-fold"[^>]* open/.test(hub), "tree sub-issues start folded behind an arrow");
ok(stances.includes('src="/issue-subtopic-tree.js"') && stances.includes('src="/issue-subtopic-tree-data.js"'), "stances.html loads the tree");
ok(R("issue-file.js").includes("loadSubtopicTree(k)"), "issue-file.js loads the strip");
ok(R("pdx-issue-profile.js").includes("loadFamilyTree(key)"), "family landing loads the tree");
ok(!R("issue.html").includes("issue-subtopic-tree"), "issue.html gains no script tag (loaded on demand)");

if (failures.length) {
  console.error(`✗ issue subtopic tree: ${failures.length} failure(s), ${passed} passed`);
  for (const f of failures) console.error("  · " + f);
  process.exit(1);
}
console.log(`✓ issue subtopic tree: ${passed} checks passed`);
