#!/usr/bin/env node
// Compass chat history per account: /api/compass-history auth, ownership,
// trimming, clearing and rate limits, plus the browser module's guest rules.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import {
  createCompassHistoryHandler, sanitizeMessages, mergeMessages, nextWriteWindow,
  MAX_MESSAGES, WRITE_LIMIT,
} from "../netlify/lib/compass-history.mjs";

let n = 0;
async function t(name, fn) { await fn(); n++; console.log("ok", name); }

function memoryStore() {
  const rows = new Map();
  return {
    rows,
    async load(uid) {
      const r = rows.get(uid);
      return r ? structuredClone(r) : { messages: [], clearedAt: 0, windowStart: 0, writeCount: 0 };
    },
    async save(uid, row) { rows.set(uid, structuredClone(row)); },
  };
}
const users = {
  "Bearer alice": { uid: "alice", isAnonymous: false },
  "Bearer bob": { uid: "bob", isAnonymous: false },
  "Bearer guest": { uid: "anon1", isAnonymous: true },
};
const verifyUser = async (req) => users[req.headers.get("authorization") || ""] || null;
const store = memoryStore();
let clock = 1_800_000_000_000;
const handle = createCompassHistoryHandler({ verifyUser, store, now: () => clock });

function req(method, auth, body) {
  const headers = {};
  if (auth) headers.authorization = auth;
  return new Request("https://politidex.fyi/api/compass-history", {
    method, headers, body: body === undefined ? undefined : JSON.stringify(body),
  });
}
const msg = (id, text, at, extra = {}) => ({ id, surface: "overlay", role: "user", text, at, ...extra });

await t("missing token is rejected", async () => {
  for (const m of ["GET", "POST", "DELETE"]) {
    const r = await handle(req(m, null, m === "POST" ? { messages: [] } : undefined));
    assert.equal(r.status, 401);
  }
});
await t("wrong token is rejected", async () => {
  const r = await handle(req("GET", "Bearer forged"));
  assert.equal(r.status, 401);
});
await t("anonymous Firebase session counts as signed out", async () => {
  const r = await handle(req("POST", "Bearer guest", { messages: [msg("a1", "hi", clock)] }));
  assert.equal(r.status, 401);
  assert.equal(store.rows.size, 0);
});
await t("other methods are refused", async () => {
  const r = await handle(req("PUT", "Bearer alice", {}));
  assert.equal(r.status, 405);
});
await t("signed-in user saves and reads only their own history", async () => {
  let r = await handle(req("POST", "Bearer alice", { messages: [
    msg("a1", "Where does Lee stand on water?", clock - 3000),
    msg("a2", "Mike Lee supports...", clock - 2000, { role: "compass" }),
  ], uid: "bob" }));
  assert.equal(r.status, 200);
  let d = await r.json();
  assert.equal(d.messages.length, 2);
  assert.equal(store.rows.has("bob"), false, "a uid in the body is ignored");
  r = await handle(req("GET", "Bearer bob"));
  d = await r.json();
  assert.deepEqual(d.messages, [], "bob never sees alice's history");
  r = await handle(req("GET", "Bearer alice"));
  d = await r.json();
  assert.deepEqual(d.messages.map((m) => m.id), ["a1", "a2"]);
  assert.equal(r.headers.get("cache-control"), "no-store");
});
await t("repeat sync does not duplicate, new turns are added in time order", async () => {
  const r = await handle(req("POST", "Bearer alice", { messages: [
    msg("a2", "Mike Lee supports...", clock - 2000, { role: "compass" }),
    msg("a3", "And on spending?", clock - 1000),
  ] }));
  const d = await r.json();
  assert.deepEqual(d.messages.map((m) => m.id), ["a1", "a2", "a3"]);
});
await t("history is trimmed to the newest messages", async () => {
  const many = [];
  for (let i = 0; i < MAX_MESSAGES + 50; i++) many.push(msg("b" + i, "turn " + i, clock - 100000 + i, { surface: "page" }));
  const r = await handle(req("POST", "Bearer bob", { messages: many }));
  const d = await r.json();
  assert.equal(d.messages.length, MAX_MESSAGES);
  assert.equal(d.messages[d.messages.length - 1].id, "b" + (MAX_MESSAGES + 49));
});
await t("clear removes history and older messages cannot come back", async () => {
  clock += 10;
  let r = await handle(req("DELETE", "Bearer alice"));
  let d = await r.json();
  assert.deepEqual(d.messages, []);
  const cleared = d.clearedAt;
  r = await handle(req("POST", "Bearer alice", { messages: [msg("a1", "old", clock - 5000)] }));
  d = await r.json();
  assert.deepEqual(d.messages, [], "a stale device cannot restore cleared messages");
  r = await handle(req("POST", "Bearer alice", { messages: [msg("a9", "new question", cleared + 5)] }));
  d = await r.json();
  assert.deepEqual(d.messages.map((m) => m.id), ["a9"]);
  r = await handle(req("GET", "Bearer bob"));
  d = await r.json();
  assert.equal(d.messages.length, MAX_MESSAGES, "clearing alice leaves bob untouched");
});
await t("writes are rate limited per account", async () => {
  clock += 120000;
  let limited = 0;
  for (let i = 0; i < WRITE_LIMIT + 5; i++) {
    const r = await handle(req("POST", "Bearer bob", { messages: [] }));
    if (r.status === 429) limited++;
  }
  assert.equal(limited, 5);
  const g = await handle(req("GET", "Bearer bob"));
  assert.equal(g.status, 200, "reads are not blocked by the write limit");
});
await t("sanitize drops junk and merge respects the clear time", () => {
  const now = clock;
  const clean = sanitizeMessages([
    null, "x",
    { id: "bad id!", surface: "overlay", role: "user", text: "a", at: now },
    { id: "ok1", surface: "elsewhere", role: "user", text: "a", at: now },
    { id: "ok2", surface: "page", role: "admin", text: "a", at: now },
    { id: "ok3", surface: "page", role: "system", text: "   ", at: now },
    { id: "ok4", surface: "page", role: "compass", text: "Spoken reply", at: now + 1e9 },
  ], now);
  assert.deepEqual(clean.map((m) => m.id), ["ok4"]);
  assert.equal(clean[0].at, now, "future timestamps are clamped");
  const merged = mergeMessages([msg("s1", "a", 10)], [msg("s2", "b", 30), msg("s1", "a", 10)], 20);
  assert.deepEqual(merged.map((m) => m.id), ["s2"]);
  assert.equal(nextWriteWindow(null, now).writeCount, 1);
});
await t("oversized body is refused", async () => {
  clock += 120000;
  const big = "x".repeat(600 * 1024);
  const r = await handle(req("POST", "Bearer alice", { messages: [msg("z", big, clock)] }));
  assert.equal(r.status, 413);
});

// Browser module: guests never touch localStorage and never call the server.
const src = readFileSync(new URL("../compass-history.js", import.meta.url), "utf8");
await t("client module never writes localStorage and only calls the API with a token", () => {
  assert.doesNotMatch(src, /localStorage\.setItem/);
  assert.match(src, /sessionStorage/);
  assert.match(src, /isAnonymous/);
});
await t("legacy localStorage chat moves into the session and is removed", () => {
  const local = { pdx_compass_overlay_chat_v1: JSON.stringify([{ role: "user", text: "hi" }]) };
  const sess = {};
  const mk = (s) => ({
    getItem: (k) => (k in s ? s[k] : null),
    setItem: (k, v) => { s[k] = String(v); },
    removeItem: (k) => { delete s[k]; },
  });
  const doc = {
    readyState: "complete", documentElement: {}, head: {},
    addEventListener() {}, querySelector: () => null, getElementById: () => null,
    querySelectorAll: () => [], createElement: () => ({ setAttribute() {}, addEventListener() {}, style: {} }),
  };
  const win = { document: doc, sessionStorage: mk(sess), localStorage: mk(local), addEventListener() {}, setTimeout, clearTimeout };
  const ctx = vm.createContext({ window: win, document: doc, setTimeout, clearTimeout, Date, JSON, Math, Promise });
  vm.runInContext(src, ctx);
  assert.equal(local.pdx_compass_overlay_chat_v1, undefined);
  assert.ok(sess.pdx_compass_overlay_chat_v1);
});

const overlay = readFileSync(new URL("../compass-overlay.js", import.meta.url), "utf8");
await t("overlay keeps chat in sessionStorage and loads the history module", () => {
  assert.doesNotMatch(overlay, /ls\(\)\.setItem\(CHAT_KEY/);
  assert.match(overlay, /chatStore\(\)\.setItem\(CHAT_KEY/);
  assert.match(overlay, /\/compass-history\.js/);
});
const privacy = readFileSync(new URL("../privacy.html", import.meta.url), "utf8");
await t("privacy page explains Compass history", () => {
  assert.match(privacy, /Compass chat history/);
  assert.match(privacy, /Clear history/);
});

console.log(`\n${n} checks passed`);
