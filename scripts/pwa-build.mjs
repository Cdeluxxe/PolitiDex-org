// Add install metadata to every public document in the deploy copy.
// Doing this at build time covers generated pages without editing each generator.
import fs from "node:fs";
import path from "node:path";

const SKIP = new Set(["admin.html", "p.html", "sunlight-governance.html"]);
const HEAD = /<head>\s*<meta charset="UTF-8"\s*\/?>\s*<meta name="viewport"[^>]*>/i;

export function addPwa(root, pages) {
  let changed = 0;
  for (const file of pages) {
    const rel = path.relative(root, file);
    if (SKIP.has(rel)) continue;
    const html = fs.readFileSync(file, "utf8");
    const m = HEAD.exec(html);
    if (!m) throw new Error("PWA metadata: no document head in " + rel);
    // Walk actual tags so comments and script contents cannot hide a missing tag.
    const tags = [];
    const token = /<!--[\s\S]*?-->|<(script|style|textarea)\b[^>]*>[\s\S]*?<\/\1\s*>|<(?:link|meta)\b[^>]*>/gi;
    for (const t of html.matchAll(token)) {
      if (t[0].startsWith("<!--")) continue;
      if (t[1]) tags.push(/^<[^>]*>/.exec(t[0])[0]);
      else tags.push(t[0]);
    }
    const has = (re) => tags.some((t) => re.test(t));
    const add = [];
    const want = [
      [/^<link\b.*\brel=["']manifest["']/i, '<link rel="manifest" href="/manifest.json" />'],
      [/^<meta\b.*\bname=["']theme-color["']/i, '<meta name="theme-color" content="#0a0f1e" />'],
      [/^<meta\b.*\bname=["']mobile-web-app-capable["']/i, '<meta name="mobile-web-app-capable" content="yes" />'],
      [/^<meta\b.*\bname=["']apple-mobile-web-app-capable["']/i, '<meta name="apple-mobile-web-app-capable" content="yes" />'],
      [/^<meta\b.*\bname=["']apple-mobile-web-app-status-bar-style["']/i, '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />'],
      [/^<meta\b.*\bname=["']apple-mobile-web-app-title["']/i, '<meta name="apple-mobile-web-app-title" content="PolitiDex" />'],
      [/^<link\b.*\brel=["']apple-touch-icon["']/i, '<link rel="apple-touch-icon" sizes="180x180" href="/assets/apple-touch-icon.png" />'],
      [/^<script\b.*\bsrc=["']\/pwa-install(?:\.[0-9a-f]{10})?\.js["']/i, '<script defer src="/pwa-install.js"></script>'],
      [/^<script\b.*\bsrc=["']\/native-app-bridge(?:\.[0-9a-f]{10})?\.js["']/i, '<script defer src="/native-app-bridge.js"></script>'],
    ];
    for (const [re, tag] of want) if (!has(re)) add.push("  " + tag + "\n");
    if (!add.length) continue;
    const at = m.index + m[0].length;
    fs.writeFileSync(file, html.slice(0, at) + "\n" + add.join("").trimEnd() + html.slice(at));
    changed++;
  }
  console.log("pwa-build: added install metadata to " + changed + " document(s)");
}
