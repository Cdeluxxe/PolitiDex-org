#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// build-assets.mjs: the deploy-time minify + fingerprint step.
//
// Runs in the Netlify build after the campaign-site fold and before publish.
// It never edits a committed file's meaning; it only works on the build copy:
//
//   1. Every same-origin JS/CSS file that an HTML document loads through a
//      <script src> or <link href> tag is minified with esbuild (comments
//      stripped) and written next to the original as name.<hash>.ext.
//      The original file stays in place, unchanged, so anything that asks for
//      it by its plain name (a script loader, a function's included_files,
//      a generated page) keeps working.
//   2. Those tags in every HTML document are pointed at the fingerprinted
//      copy.
//   3. A _headers file gives each fingerprinted copy a one-year immutable
//      Cache-Control. A changed file gets a new name, so it can never be
//      served stale.
//   4. sw.js's precache list is pointed at the fingerprinted copies, and its
//      shell cache name is stamped with a hash of the precached bytes, so a
//      change to the gateway shell rotates the precache by itself. Nobody has
//      to bump CACHE_VERSION by hand for it.
//
// A file esbuild cannot parse is left unminified and unrenamed; its tags keep
// the plain name. The step never fails a deploy on its own account.
//
//   node scripts/build-assets.mjs
// ═══════════════════════════════════════════════════════════════════════════
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { addPwa } from "./pwa-build.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tag = "build-assets";
const SKIP_DIRS = new Set(["node_modules", "netlify", "scripts", "db", ".netlify", ".git", "mobile"]);
const HASHED_RE = /\.[0-9a-f]{10}\.(?:js|css)$/;
const TAG_RE = /<(?:script|link)\b[^>]*>/gi;
const ATTR_RE = /(\s(?:src|href)\s*=\s*)(["'])(\/[^"'?#\s]+\.(?:js|css))\2/gi;

// A few scripts check whether a tag is already on the page by its plain name,
// e.g. querySelector('script[src="/me-door.js"]'), before adding it. Once the
// tag carries a fingerprinted name that check must still find it, so in the
// minified copy each such selector also matches "/me-door.<anything>.js".
const SELECTOR_RE = /\b(script|link)\[(src|href)(\$?=)(["'])(\/[^"'\]\s]+)\.(js|css)\4\]/g;
function widenSelectors(src, wanted) {
  return src.replace(SELECTOR_RE, (all, el, attr, op, q, base, ext) =>
    wanted.has(`${base}.${ext}`) ? `${all},${el}[${attr}^=${q}${base}.${q}][${attr}$=${q}.${ext}${q}]` : all);
}

const sha = (buf) => crypto.createHash("sha256").update(buf).digest("hex");

function htmlFiles(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith(".") || SKIP_DIRS.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) htmlFiles(p, out);
    else if (e.name.endsWith(".html")) out.push(p);
  }
  return out;
}

function assetFile(urlPath) {
  const rel = decodeURIComponent(urlPath).replace(/^\/+/, "");
  if (!rel || rel === "sw.js" || HASHED_RE.test(rel)) return null;
  if (SKIP_DIRS.has(rel.split("/")[0])) return null;
  const abs = path.join(root, rel);
  if (!abs.startsWith(root + path.sep)) return null;
  try { return fs.statSync(abs).isFile() ? abs : null; } catch { return null; }
}

async function main() {
  const { transform } = await import("esbuild");
  const pages = htmlFiles(root);
  addPwa(root, pages);

  // 1. Find every local asset an HTML tag loads.
  const wanted = new Set();
  const sources = new Map();
  for (const file of pages) {
    const html = fs.readFileSync(file, "utf8");
    sources.set(file, html);
    for (const t of html.match(TAG_RE) || []) {
      for (const m of t.matchAll(ATTR_RE)) wanted.add(m[3]);
    }
  }

  // 2. Minify and fingerprint each one.
  const map = new Map();
  const failed = [];
  let before = 0, after = 0;
  for (const urlPath of wanted) {
    const abs = assetFile(urlPath);
    if (!abs) continue;
    const ext = path.extname(abs);
    const src = fs.readFileSync(abs, "utf8");
    let code;
    try {
      code = (await transform(ext === ".js" ? widenSelectors(src, wanted) : src, {
        loader: ext === ".css" ? "css" : "js",
        minify: true,
        legalComments: "none",
        charset: "utf8",
        target: "es2020",
        logLevel: "silent",
      })).code;
    } catch (e) {
      failed.push(urlPath);
      continue;
    }
    const hash = sha(code).slice(0, 10);
    const outUrl = urlPath.slice(0, -ext.length) + "." + hash + ext;
    fs.writeFileSync(path.join(root, outUrl.slice(1)), code);
    map.set(urlPath, outUrl);
    before += Buffer.byteLength(src);
    after += Buffer.byteLength(code);
  }

  // Compass injects its stylesheet from JavaScript, by the plain name
  // /compass-overlay.css. That name is not fingerprinted, so the service
  // worker can serve a returning visitor a cached copy from before the
  // deploy. An older copy hides the floating Compass button while Compass
  // is idle. Point both the published plain script and its fingerprinted
  // copy at the fingerprinted stylesheet, whose URL changes with the CSS.
  // A stale page that asks for a retired script fingerprint falls back to
  // the plain script, so that copy is rewritten too.
  const compassCss = map.get('/compass-overlay.css');
  if (compassCss) {
    const jsUrls = ['/compass-overlay.js', map.get('/compass-overlay.js')].filter(Boolean);
    for (const jsUrl of jsUrls) {
      const jsPath = path.join(root, jsUrl.slice(1));
      if (!fs.existsSync(jsPath)) continue;
      const beforeJs = fs.readFileSync(jsPath, 'utf8');
      const afterJs = beforeJs.split('/compass-overlay.css').join(compassCss);
      if (afterJs !== beforeJs) fs.writeFileSync(jsPath, afterJs);
    }
  }

  // 3. Point the HTML tags at the fingerprinted copies.
  let touched = 0;
  for (const [file, html] of sources) {
    const next = html.replace(TAG_RE, (t) =>
      t.replace(ATTR_RE, (all, pre, q, u) => (map.has(u) ? pre + q + map.get(u) + q : all)));
    if (next !== html) { fs.writeFileSync(file, next); touched++; }
  }

  // 4. Long-lived, immutable caching for every fingerprinted name.
  const headersFile = path.join(root, "_headers");
  const prior = fs.existsSync(headersFile) ? fs.readFileSync(headersFile, "utf8").replace(/\s*$/, "\n\n") : "";
  const rules = [...map.values()].sort()
    .map((u) => `${u}\n  Cache-Control: public, max-age=31536000, immutable\n`).join("\n");
  fs.writeFileSync(headersFile, prior + rules);

  // 5. Point the worker's precache at the fingerprinted copies and stamp the
  //    shell cache name with a hash of what it precaches.
  const swFile = path.join(root, "sw.js");
  let sw = fs.readFileSync(swFile, "utf8");
  const list = /const SHELL_ASSETS = \[([\s\S]*?)\n\];/.exec(sw);
  if (list) {
    const urls = [];
    const body = list[1].replace(/'(\/[^']*)'/g, (all, u) => {
      const out = map.get(u) || u;
      urls.push(out);
      return `'${out}'`;
    });
    const stamp = crypto.createHash("sha256");
    for (const u of urls) {
      stamp.update(u);
      const f = u === "/" ? path.join(root, "index.html") : path.join(root, u.slice(1));
      try { stamp.update(fs.readFileSync(f)); } catch { /* missing at build time: name only */ }
    }
    sw = sw.slice(0, list.index) + list[0].replace(list[1], () => body) + sw.slice(list.index + list[0].length);
    sw = sw.replace(/const CACHE_VERSION = '(v\d+)';/, (all, v) => `const CACHE_VERSION = '${v}-${stamp.digest("hex").slice(0, 10)}';`);
    fs.writeFileSync(swFile, sw);
  }

  const kb = (n) => (n / 1024).toFixed(0) + " KB";
  console.log(`${tag}: ${map.size} asset(s) minified and fingerprinted (${kb(before)} → ${kb(after)}), ${touched} HTML document(s) updated` +
    (failed.length ? `; left as-is (could not parse): ${failed.join(", ")}` : ""));
}

try { await main(); }
catch (e) { console.log(`${tag}: skipped — ${String(e?.message || e).slice(0, 300)}`); }
