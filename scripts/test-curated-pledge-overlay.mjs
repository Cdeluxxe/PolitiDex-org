#!/usr/bin/env node
// test-curated-pledge-overlay.mjs — a pledge resolved in cmp-data.js reaches the
// live profile, whose Firestore promises[] would otherwise replace it.
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import assert from "node:assert/strict";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
const w = {}; w.window = w;
vm.runInNewContext(R("cmp-data.js"), w);
const src = R("firebase-boot.js");
const a = src.indexOf("var PDX_CURATED_PLEDGES"), b = src.indexOf("window._pdxOverlayPledges = _pdxOverlayPledges;");
assert.ok(a > 0 && b > a, "overlay block present");
vm.runInNewContext(src.slice(a, b) + "window._pdxOverlayPledges = _pdxOverlayPledges;", w);
assert.match(src, /_pdxOverlayPledges\(id, obj\);\s*return _pdxFixPromiseWording\(obj\);/);
const plain = (v) => JSON.parse(JSON.stringify(v));
for (const [id, list] of Object.entries(w.PDX_CURATED_PLEDGES)) for (const c of list) {
  const bundled = w.CMP_DATA[id].promises.find((p) => p.title === c.pledge.title);
  assert.deepEqual(plain(bundled), plain(c.pledge), id + ": overlay matches cmp-data.js");
  const old = () => ({ title: c.replaces[0], verdict: "pending", detail: "old" });
  const other = { title: "Other", verdict: "kept" };
  const live = { kept: 6, broken: 6, pending: 2, promises: [other, old()], sections: [{ promises: [old()] }, { text: "x" }] };
  w._pdxOverlayPledges(id, live); w._pdxOverlayPledges(id, live);
  assert.equal(live.promises.length, 2);
  assert.equal(live.promises[0], other);
  assert.deepEqual(plain(live.promises[1]), plain(c.pledge));
  assert.deepEqual(plain(live.sections[0].promises[0]), plain(c.pledge));
  assert.deepEqual([live.kept, live.broken, live.pending], [6, 7, 1]);
  const none = { promises: [] };
  w._pdxOverlayPledges(id, none);
  assert.equal(none.promises.length, 1);
}
const lite = { __lite: true, promises: [] };
w._pdxOverlayPledges("trump", lite);
assert.equal(lite.promises.length, 0);
const st = R("politician-stances.js");
assert.ok(!st.includes('"topic":"Stop the Russia-Ukraine War Immediately"'), "debate card left no_new_wars");
console.log("✓ curated pledge overlay");
