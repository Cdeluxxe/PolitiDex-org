#!/usr/bin/env node
// Executive action pages (/exec/<slug>) — slug resolution for every seeded action,
// page rendering (summary, issue chips, stance links, 404), the Federal Register
// text helper's fallback, routing, and the bidirectional profile links.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log("  ✗ " + msg); } };

const { execActionSlug } = await import(path.join(ROOT, "netlify/lib/exec-action-slug.mjs"));
const P = await import(path.join(ROOT, "netlify/lib/exec-action-page.mjs"));
const T = await import(path.join(ROOT, "netlify/lib/exec-action-text.mjs"));

const seed = JSON.parse(read("db/exec-action-seed.json"));
const share = JSON.parse(read("db/share-index.json"));
const stances = JSON.parse(read("db/share-stances.json")).stances;
const shell = read("exec.html");
const index = P.buildExecIndex(seed);
const seeded = Object.entries(seed.actions).flatMap(([pid, list]) => list.map((a) => ({ pid, a })));

console.log("── syntax");
for (const f of ["netlify/lib/exec-action-slug.mjs", "netlify/lib/exec-action-page.mjs", "netlify/lib/exec-action-text.mjs", "exec-action-links.js", "scripts/test-exec-action-page.mjs"]) {
  let good = true;
  try { execFileSync(process.execPath, ["--check", path.join(ROOT, f)], { stdio: "pipe" }); } catch (e) { good = false; }
  ok(good, "node --check " + f);
}
try {
  const esbuild = await import("esbuild");
  await esbuild.transform(read("netlify/functions/exec-action-page.mts"), { loader: "ts" });
  ok(true, "exec-action-page.mts parses");
} catch (e) {
  if (e && e.code === "ERR_MODULE_NOT_FOUND") {
    // esbuild not installed: strip types loosely and check as JS is not reliable; fall back to a TypeScript-free check.
    ok(/export default async/.test(read("netlify/functions/exec-action-page.mts")), "function has default export");
  } else ok(false, "exec-action-page.mts parses: " + (e && e.message));
}

console.log("── slug resolution (" + seeded.length + " seeded actions)");
const slugs = new Set();
for (const { a } of seeded) {
  const s = execActionSlug(a);
  ok(/^[a-z0-9][a-z0-9-]*$/.test(s), "slug shape for " + a.documentId + ": " + s);
  ok(!slugs.has(s), "slug unique: " + s);
  slugs.add(s);
  const hit = P.resolveExecAction(index, s);
  ok(hit && hit.documentId === a.documentId, "resolves /exec/" + s + " to " + a.documentId);
  if (a.frDocumentNumber) ok((P.resolveExecAction(index, a.frDocumentNumber) || {}).documentId === a.documentId, "FR doc alias " + a.frDocumentNumber);
}
ok(P.resolveExecAction(index, "EO-14418") && P.resolveExecAction(index, "eo-14418/"), "slug match is case-insensitive and ignores a trailing slash");
ok(P.resolveExecAction(index, "eo-14418").documentId === "Executive Order 14418", "eo-14418 is Executive Order 14418");
ok(!P.resolveExecAction(index, "eo-99999"), "unknown slug does not resolve");
ok(!P.resolveExecAction(index, "../etc"), "malformed slug does not resolve");
ok(P.execSlugFromPath("/exec/eo-14418") === "eo-14418", "path /exec/eo-14418");
ok(P.execSlugFromPath("/api/exec-action-page/proc-10886") === "proc-10886", "function path");

console.log("── rendering");
const ctxFor = (a, fr = null) => ({ fr, issues: share.issues, stances, personName: (share.people[a.pid] || {}).n || a.pid });
for (const { pid, a } of seeded) {
  const rec = P.resolveExecAction(index, execActionSlug(a));
  const html = P.renderExecPage(shell, rec, ctxFor(rec));
  const s = rec.slug;
  ok(!html.includes("data-pdx-exec-pending"), s + ": seam filled");
  ok(html.includes("What this action does"), s + ": summary heading");
  ok((a.issues || []).every((m) => !m.plain || html.includes(P.esc(m.plain))), s + ": every plain summary line printed");
  ok((a.issues || []).every((m) => html.includes('href="/i/' + m.issueKey + '"')), s + ": every issue key chipped to /i/<key>");
  ok((a.issues || []).every((m) => html.includes('data-pdx-exec-stance-link="' + m.issueKey + '" href="/p/' + pid + "?topic=" + m.issueKey + '#stances"')), s + ": stance card link per issue");
  ok(html.includes('data-pdx-exec-person href="/p/' + pid + '"'), s + ": links to the president's profile");
  ok(!a.sourceUrl || html.includes('data-pdx-exec-source href="' + P.esc(a.sourceUrl) + '"'), s + ": official source link");
  ok(html.includes('<link rel="canonical" href="https://politidex.fyi/exec/' + s + '" />'), s + ": canonical");
  ok(html.includes('<meta property="og:url" content="https://politidex.fyi/exec/' + s + '" />'), s + ": og:url");
  ok(html.includes("data-pdx-exec-badge"), s + ": type badge");
  ok(!/<title>[^<]*Executive Order · Executive Order/.test(html), s + ": title not doubled");
}
const badges = new Set(seeded.map(({ a }) => P.execTypeBadge(a)));
for (const b of ["Executive Order", "Memorandum", "Proclamation", "Directive", "Signed Law", "Veto"]) ok(badges.has(b), "badge present: " + b);

const missing = P.renderExecPage(shell, null, { slug: "eo-99999" });
ok(missing.includes('data-pdx-exec-empty="1"') && missing.includes("No executive action on file"), "404 page is the honest empty");
ok(missing.includes('name="robots" content="noindex"'), "404 page is noindex");
ok(!missing.includes("data-pdx-exec-pending"), "404 page fills the seam");

console.log("── Federal Register helper");
const eo = P.resolveExecAction(index, "eo-14418");
const offline = await T.fetchExecActionText(eo.frDocumentNumber, { fetch: async () => { throw new Error("offline"); } });
ok(offline === null, "offline fetch returns null");
const fallbackHtml = P.renderExecPage(shell, eo, ctxFor(eo, offline));
ok(fallbackHtml.includes("What this action does") && !fallbackHtml.includes("data-pdx-exec-sections"), "page falls back to seeded summary without FR text");
ok((await T.fetchExecActionText("", {})) === null, "missing doc number returns null");
const fake = await T.fetchExecActionText("2026-00001", {
  fetch: async (u) => u.endsWith(".json")
    ? { ok: true, json: async () => ({ title: "T", raw_text_url: "https://www.federalregister.gov/x.txt" }) }
    : { ok: true, text: async () => "<pre>Section 1. Purpose. First thing.\n\nSec. 2. Policy. Second thing.</pre>" },
});
ok(fake && fake.sections.length === 2 && fake.sections[0].heading === "Purpose" && fake.sections[1].heading === "Policy", "sections parsed from FR text");
const frHtml = P.renderExecPage(shell, eo, ctxFor(eo, fake));
ok(frHtml.includes("Section by section") && frHtml.includes('data-pdx-exec-section="2"'), "FR sections rendered");

console.log("── routing");
const toml = read("netlify.toml");
ok(/from = "\/exec\/\*"\s*\n\s*to = "\/api\/exec-action-page\/:splat"/.test(toml), "netlify.toml routes /exec/*");
ok(/\[functions\."exec-action-page"\]\s*\n\s*included_files = \["exec.html"\]/.test(toml), "exec.html bundled with the function");

console.log("── bidirectional links");
const clientSrc = read("exec-action-links.js");
const dataSrc = read("exec-action-data.js");
const ctx = { window: {}, document: { readyState: "loading", addEventListener() {} }, setTimeout, MutationObserver: undefined };
vm.createContext(ctx);
vm.runInContext(dataSrc, ctx);
vm.runInContext(clientSrc, ctx);
const L = ctx.window.PDXExecActionLinks;
ok(!!L, "client link helper loads");
for (const { a } of seeded) {
  ok(L.slugOf(a) === execActionSlug(a), "client slug equals server slug for " + a.documentId);
  const rec = L.findIdent(a.documentId, a.actionClass === "vetoed_law");
  ok(rec && rec.slug === execActionSlug(a), "profile citation " + a.documentId + " links to /exec/" + execActionSlug(a));
}
ok(/href="\/exec\//.test(L.linkHtml({ slug: "eo-14418", id: "Executive Order 14418" })) && /pdxbill-page/.test(L.linkHtml({ slug: "eo-14418", id: "x" })), "profile link uses the bill-page door class and /exec/ address");
const cited = L.findCited("Executive Order 14206, Protecting Second Amendment Rights", "");
ok(cited.length === 1 && cited[0].slug === "eo-14206", "stance card text citing EO 14206 resolves");
for (const p of ["person.html", "index.html"]) ok(read(p).includes('<script defer src="/exec-action-links.js"></script>'), p + " loads exec-action-links.js");
ok(/decorateFormalCards/.test(clientSrc) && /\.pdxer-card\[data-pdxer-doc\]/.test(clientSrc), "formal record cards decorated");
ok(/pdxdos-rec-id/.test(clientSrc) && /pdxlg-num/.test(clientSrc), "Word vs Action / Formal Record rows decorated");
ok(/\.sag-item/.test(clientSrc), "stance cards decorated");
ok(/\.pdxlg-said/.test(clientSrc), "dossier stated-position blocks decorated");
const wh = L.findCited("", "https://www.whitehouse.gov/presidential-actions/2025/01/unleashing-american-energy/");
ok(wh.length === 1 && wh[0].slug === "eo-14154", "White House posting of Unleashing American Energy resolves to eo-14154");
const wh2 = L.findCited("", "https://www.whitehouse.gov/presidential-actions/2025/01/delivering-emergency-price-relief-for-american-families-and-defeating-the-cost-of-living-crisis/");
ok(wh2.length === 1 && wh2[0].slug === "memo-90-fr-8245", "White House posting of the price-relief memorandum resolves to memo-90-fr-8245");
// Back direction: exec page → profile and stance cards (checked per action above).

console.log("── protected files untouched");
try {
  const changed = execFileSync("git", ["diff", "--name-only", "origin/main"], { cwd: ROOT }).toString().trim().split("\n").filter(Boolean);
  const prot = ["sw.js", "sitemap.xml", "db/sitemap-floor-pending.json", "netlify/lib/stance-person-names.mjs"];
  ok(!changed.some((f) => prot.includes(f)), "no protected file changed: " + changed.join(", "));
} catch (e) { console.log("  (git diff unavailable)"); }

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
