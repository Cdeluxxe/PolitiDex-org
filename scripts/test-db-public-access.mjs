#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-db-public-access.mjs — db/ files the browser does not fetch stay private
// ─────────────────────────────────────────────────────────────────────────────
//   node scripts/test-db-public-access.mjs
//
// netlify/edge-functions/db-public-access.ts lets exactly the db/ files the
// browser fetches through and answers 404 for every other /db/ address. This
// test re-derives the browser-fetched set from the shipped frontend, so a new
// client fetch of a db/ file fails here until it is added to the allow-list,
// and checks the gate's decisions on every file in db/.
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, readdirSync, statSync, lstatSync, existsSync } from "node:fs";
import { join, dirname, relative, extname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const GATE = "netlify/edge-functions/db-public-access.ts";

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.error("  ✗ " + m); } };
const section = (t) => console.log("── " + t);

const gate = await import(pathToFileURL(join(ROOT, GATE)).href);

// ── 1. Every db/ file the shipped frontend names as a URL ────────────────────
section("1. browser references to db/");

const tracked = execFileSync("git", ["ls-files"], { cwd: ROOT, encoding: "utf8" }).split("\n").filter(Boolean);
const SERVER_OR_TOOLING = /^(scripts|netlify|db|docs|\.github)\//;
const FRONT_EXT = new Set([".html", ".js", ".mjs", ".json", ".webmanifest", ".txt", ".xml", ".css"]);
const front = tracked.filter((f) => !SERVER_OR_TOOLING.test(f) && FRONT_EXT.has(extname(f)));
ok(front.length > 200, `frontend sweep sees the shipped files (${front.length})`);

function walkDb(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = lstatSync(p);
    if (st.isSymbolicLink()) continue;
    if (st.isDirectory()) walkDb(p, out);
    else out.push(relative(ROOT, p).split("\\").join("/"));
  }
  return out;
}
const dbFiles = walkDb(join(ROOT, "db")).sort();
ok(dbFiles.length > 100, `db/ listing found (${dbFiles.length} files)`);

// Literal "/db/<path>" URL strings, plus quoted "db/<path>" strings.
const URL_RE = /["'`]\/?db\/([A-Za-z0-9_./-]+)["'`?]/g;
// A bare db/ folder prefix that is concatenated or templated into a path.
const DYNAMIC_RE = /["'`]\/?db\/(?:\$\{|["'`]\s*\+)/g;

const referenced = new Map(); // "db/<file>" -> Set(frontend file)
const dynamic = [];
for (const f of front) {
  let src;
  try { src = readFileSync(join(ROOT, f), "utf8"); } catch { continue; }
  if (!src.includes("db/")) continue;
  for (const m of src.matchAll(URL_RE)) {
    const key = "db/" + m[1];
    if (!referenced.has(key)) referenced.set(key, new Set());
    referenced.get(key).add(f);
  }
  if (DYNAMIC_RE.test(src)) dynamic.push(f);
}
ok(dynamic.length === 0, `no frontend file builds a db/ path dynamically (${dynamic.join(", ")})`);

// Only files that exist in db/ count; comments that name a db/ file are
// provenance notes, not fetches, so keep only references that sit on a line
// that loads a URL (fetch, src, href, import, caches).
const fetched = new Map();
for (const [key, files] of referenced) {
  if (!existsSync(join(ROOT, key))) continue;
  for (const f of files) {
    const lines = readFileSync(join(ROOT, f), "utf8").split("\n");
    for (const line of lines) {
      if (!line.includes(key.slice(3)) || !line.includes("db/")) continue;
      const code = line.trim();
      if (code.startsWith("//") || code.startsWith("*") || code.startsWith("/*") || code.startsWith("<!--") || code.startsWith("#")) continue;
      if (/\b(fetch|XMLHttpRequest|sendBeacon|importScripts|caches|src|href)\b|\.open\(/.test(line)) {
        if (!fetched.has(key)) fetched.set(key, new Set());
        fetched.get(key).add(f);
      }
    }
  }
}
const browserFiles = [...fetched.keys()].map((k) => "/" + k).sort();
console.log("   browser-fetched db/ files:", browserFiles.join(", ") || "(none)");
for (const [k, v] of fetched) console.log(`     ${k} <- ${[...v].join(", ")}`);

const allow = [...gate.PUBLIC_DB_FILES].sort();
ok(JSON.stringify(browserFiles) === JSON.stringify(allow),
  `allow-list equals the db/ files the browser fetches\n      browser ${JSON.stringify(browserFiles)}\n      allow   ${JSON.stringify(allow)}`);
for (const p of allow) ok(existsSync(join(ROOT, p.slice(1))), `allow-listed ${p} exists`);

// Every fetch( call in the frontend that mentions db must be one of the allow-listed files.
for (const f of front) {
  let src;
  try { src = readFileSync(join(ROOT, f), "utf8"); } catch { continue; }
  for (const m of src.matchAll(/fetch\s*\(([^)]{0,200})/g)) {
    if (!/db\//.test(m[1])) continue;
    const hit = allow.some((p) => m[1].includes(p));
    ok(hit, `${f}: fetch(${m[1].slice(0, 80)}) targets an allow-listed db/ file`);
  }
}

// ── 2. The gate's decisions ─────────────────────────────────────────────────
section("2. gate decisions");

async function run(path, method = "GET") {
  let nexted = false;
  const res = await gate.default(new Request("https://politidex.fyi" + path, { method }), {
    next: async () => { nexted = true; return new Response("static", { status: 200 }); },
  });
  return { status: res.status, nexted };
}

for (const p of allow) {
  const r = await run(p);
  ok(r.nexted && r.status === 200, `${p} passes through to the static file`);
  const h = await run(p, "HEAD");
  ok(h.nexted, `HEAD ${p} passes through`);
  const q = await run(p + "?v=2");
  ok(q.nexted, `${p}?v=2 passes through`);
  const t = await run(p + "/");
  ok(t.nexted, `${p}/ passes through`);
  const up = await run(p.toUpperCase());
  ok(up.nexted, `${p.toUpperCase()} passes through (static serving is case-insensitive)`);
}

const MUST_BLOCK = [
  "db/cosponsorship-source.json",
  "db/exec-action-seed.json",
  "db/share-stances.json",
  "db/issue-keys.json",
  "db/schema.ts",
  "db/index.ts",
  "db/firebase-auth.ts",
  "db/vr-ingest-runbook.md",
  "db/bill-standard/119-s-5653.json",
];
for (const f of dbFiles) {
  if (/^db\/vr-.*-vote-seed.*\.json$/.test(f) || /^db\/raw-ingest-.*\.json$/.test(f)) MUST_BLOCK.push(f);
}
for (const f of new Set(MUST_BLOCK)) ok(existsSync(join(ROOT, f)), `blocked example ${f} exists in db/`);

let blockedCount = 0, blockedBytes = 0, publicCount = 0, publicBytes = 0;
for (const f of dbFiles) {
  const url = "/" + f;
  const r = await run(url);
  if (allow.includes(url) || /^db\/seo-crawl\/(person|issue)\/[a-z0-9_-]+\.json$/.test(f)) {
    publicCount++; publicBytes += statSync(join(ROOT, f)).size;
    ok(r.nexted, `${url} is public`);
  } else {
    blockedCount++; blockedBytes += statSync(join(ROOT, f)).size;
    if (!(r.status === 404 && !r.nexted)) ok(false, `${url} is blocked (got ${r.status}, next=${r.nexted})`);
  }
}
ok(true, "every db/ file checked");
console.log(`   public: ${publicCount} files, ${(publicBytes / 1e6).toFixed(2)} MB; blocked: ${blockedCount} files, ${(blockedBytes / 1e6).toFixed(2)} MB`);

for (const v of [
  "/db", "/db/", "/DB/exec-action-seed.json", "/db/EXEC-ACTION-SEED.JSON", "/%64b/exec-action-seed.json",
  "/db%2Fexec-action-seed.json", "/db//exec-action-seed.json", "/db/exec-action-seed.json/",
  "/db/exec-action-seed%2Ejson", "/db/bill-standard/119-s-5653.json", "/db/db/bill-docs.json",
  "/db/schema.ts",
]) {
  const r = await run(v);
  ok(r.status === 404 && !r.nexted, `${v} is blocked (got ${r.status})`);
}
for (const v of ["/db/bill%2Ddocs.json", "/DB/bill-docs.json", "/%64b/share-index.json", "/db%2Fbill-record.json"]) {
  const r = await run(v);
  ok(r.nexted, `${v} (allow-listed file, alternate spelling) passes through`);
}

// Non-GET methods on a public file are not needed by the browser.
ok((await run("/db/seo-crawl/person/lee.json")).nexted, "public SEO shard passes");
ok((await run("/db/seo-crawl/person/lee.json", "POST")).status === 404, "POST to an SEO shard is refused");
for (const v of ["/db/seo-crawl.json", "/db/seo-crawl/", "/db/seo-crawl/other/lee.json", "/db/seo-crawl/person/../../share-stances.json", "/db/seo-crawl/person/nested/lee.json"]) {
  const r = await run(v);
  ok(r.status === 404 && !r.nexted, v + " is blocked");
}

const post = await run("/db/bill-docs.json", "POST");
ok(post.status === 404, "POST to a db/ file is refused");

// ── 3. Everything outside db/ is untouched ──────────────────────────────────
section("3. paths outside db/");
for (const v of ["/", "/index.html", "/p/massie", "/i/lands_preserve", "/bill-official.json", "/sw.js",
  "/dbx/foo.json", "/database.json", "/api/voting-record", "/person-bills.json", "/d/b"]) {
  const r = await run(v);
  ok(r.nexted && r.status === 200, `${v} passes through untouched`);
}

// ── 4. Wiring ───────────────────────────────────────────────────────────────
section("4. wiring");
ok(gate.config && gate.config.path === "/*", "gate runs on every path so alternate spellings cannot skip it");
const toml = readFileSync(join(ROOT, "netlify.toml"), "utf8");
ok(!/^\s*directory\s*=\s*["']netlify\/edge-functions/m.test(toml), "edge functions load from the default directory");

// No Netlify Function or lib fetches db/ over public HTTP.
section("5. server reads db/ from the bundle or filesystem, not public HTTP");
const serverFiles = tracked.filter((f) => /^netlify\/(functions|lib|edge-functions)\//.test(f) && f !== GATE);
let httpDb = [];
for (const f of serverFiles) {
  const src = readFileSync(join(ROOT, f), "utf8");
  for (const m of src.matchAll(/fetch\s*\(([^)]{0,240})/g)) {
    if (/\/db\//.test(m[1])) httpDb.push(`${f}: ${m[1].slice(0, 100)}`);
  }
}
// The one exception: share-preview loads a single public SEO summary shard per
// request (netlify/lib/seo-crawl.ts), which is what keeps that data out of the edge bundle.
const seoModule = readFileSync(join(ROOT, "netlify/lib/seo-crawl.ts"), "utf8");
ok(seoModule.includes('"/db/seo-crawl/" + kind + "/" + id + ".json"'), "SEO summary loader fetches one shard");
httpDb = httpDb.filter((x) => !(x.startsWith("netlify/lib/seo-crawl.ts: ") && x.includes('"/db/seo-crawl/" + kind + "/" + id + ".json"')));
ok(httpDb.length === 0, `no server code fetches /db/ over HTTP ${httpDb.join("; ")}`);

console.log(`\n${fail ? "✗" : "✓"} db public access: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
