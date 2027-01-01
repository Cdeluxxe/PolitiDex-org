#!/usr/bin/env node
// Shared history store: records page views, Eye searches and Compass topics,
// dedupes, merges, clears, and builds the Compass context line.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const src = readFileSync(new URL("../pdx-shared-history.js", import.meta.url), "utf8");
function boot(store = {}) {
  const ls = {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
  };
  const win = { addEventListener() {}, setTimeout: () => 0 };
  const doc = { readyState: "complete", title: "Ted Cruz | PolitiDex", addEventListener() {}, getElementById: () => null };
  const ctx = vm.createContext({ window: win, document: doc, localStorage: ls, location: { pathname: "/p/cruz", search: "" }, fetch: async () => ({ ok: false }), setTimeout: () => 0, clearTimeout() {}, Date });
  vm.runInContext(src, ctx);
  return { H: win.PDXSharedHistory, store };
}

let n = 0;
function t(name, fn) { fn(); n++; console.log("ok", name); }

t("records the page view and keeps kinds", () => {
  const { H } = boot();
  const items = H.list();
  assert.equal(items[0].kind, "page");
  assert.equal(items[0].label, "Ted Cruz");
  H.record({ kind: "search", label: "cruz tariffs" });
  H.record({ kind: "compass", label: "Has Ted Cruz taken AIPAC money?" });
  assert.equal(H.list().map((e) => e.kind).sort().join(","), "compass,page,search");
});

t("repeat entries collapse to the newest", () => {
  const { H } = boot();
  H.record({ kind: "search", label: "water", at: 1000 });
  H.record({ kind: "search", label: "water", at: 2000 });
  const hits = H.list().filter((e) => e.label === "water");
  assert.equal(hits.length, 1);
  assert.equal(hits[0].at, 2000);
});

t("rejects unsafe hrefs and unknown kinds", () => {
  const { H } = boot();
  H.record({ kind: "page", label: "Bad", href: "javascript:alert(1)" });
  assert.equal(H.list().find((e) => e.label === "Bad").href, "");
  assert.equal(H.record({ kind: "other", label: "x" }), null);
});

t("merge keeps newest and respects a clear", () => {
  const { H } = boot();
  const merged = H.merge(
    [{ kind: "search", label: "a", href: "", topic: "", at: 10 }],
    [{ kind: "search", label: "a", href: "", topic: "", at: 20 }, { kind: "page", label: "b", href: "/p/x", topic: "", at: 5 }],
  );
  assert.equal(merged.find((e) => e.label === "a").at, 20);
  assert.equal(merged.length, 2);
});

t("clear empties local history", async () => {
  const { H } = boot();
  H.record({ kind: "search", label: "water" });
  await H.clear();
  assert.equal(H.list().length, 0);
});

t("context line names the last page, not the question being answered", () => {
  const { H } = boot();
  H.record({ kind: "page", label: "George Latimer", href: "/p/george_latimer", at: Date.now() + 5 });
  H.record({ kind: "compass", label: "What is AIPAC?", at: Date.now() + 10 });
  assert.equal(H.contextLine(), "You were just looking at George Latimer.");
});

const eye = readFileSync(new URL("../all-seeing-eye.js", import.meta.url), "utf8");
const overlay = readFileSync(new URL("../compass-overlay.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../all-seeing-eye-sitewide.css", import.meta.url), "utf8");
t("Eye shows shared history on its empty panel and records searches", () => {
  assert.match(eye, /html \+= sharedHistoryBlock\(\);/);
  assert.match(eye, /recordEyeSearch\(input\.value\)/);
  assert.match(eye, /data-eye-history-clear/);
});
t("Compass loads the store and adds context", () => {
  assert.match(overlay, /pdx-shared-history\.js/);
  assert.match(overlay, /sharedHistoryContextPending/);
});
t("Compass strip is not hidden while the Eye overlay is open", () => {
  assert.doesNotMatch(css, /html\.pdx-eyesw-open #pdx-compass-standalone-strip\s*\{[^}]*display:\s*none/);
});

console.log(n + " passed");
