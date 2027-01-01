import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { addPwa } from "./pwa-build.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8"));
for (const key of ["name", "short_name", "description", "start_url", "scope", "theme_color", "background_color"]) {
  assert.ok(manifest[key], "manifest needs " + key);
}
assert.equal(manifest.display, "standalone");
assert.ok(manifest.categories.length > 0);

for (const icon of manifest.icons) {
  const data = fs.readFileSync(path.join(root, icon.src.slice(1)));
  if (icon.type === "image/png") {
    assert.equal(data.readUInt32BE(16) + "x" + data.readUInt32BE(20), icon.sizes, icon.src);
  }
}
for (const size of ["192x192", "512x512"]) {
  assert.ok(manifest.icons.some(i => i.sizes === size && i.purpose === "any"), size);
}
assert.ok(manifest.icons.some(i => i.sizes === "512x512" && i.purpose === "maskable"));
assert.ok(manifest.shortcuts.some(s => s.url.startsWith("/compass")));
assert.ok(manifest.shortcuts.some(s => s.url.startsWith("/tracker")));
assert.ok(manifest.shortcuts.some(s => s.url.startsWith("/reps")));

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "pdx-pwa-"));
try {
  const names = fs.readdirSync(root).filter(f => f.endsWith(".html"));
  for (const name of names) fs.copyFileSync(path.join(root, name), path.join(temp, name));
  const pages = names.map(n => path.join(temp, n));
  addPwa(temp, pages);
  const first = new Map();
  for (const name of names) {
    const html = fs.readFileSync(path.join(temp, name), "utf8");
    first.set(name, html);
    if (["admin.html", "p.html", "sunlight-governance.html"].includes(name)) {
      assert.equal(html, fs.readFileSync(path.join(root, name), "utf8"), name);
      continue;
    }
    assert.equal((html.match(/<link rel="manifest"/g) || []).length, 1, name + " manifest");
    assert.equal((html.match(/<script defer src="\/pwa-install\.js"><\/script>/g) || []).length, 1, name + " install script");
    for (const tag of ["apple-touch-icon", "apple-mobile-web-app-capable", "apple-mobile-web-app-status-bar-style", "theme-color"]) {
      assert.ok(html.includes(tag), name + " " + tag);
    }
  }
  addPwa(temp, pages);
  for (const name of names) assert.equal(fs.readFileSync(path.join(temp, name), "utf8"), first.get(name), name + " idempotent");
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
console.log("test-pwa-install: manifest, icons and site-wide metadata OK");
