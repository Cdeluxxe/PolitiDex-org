#!/usr/bin/env node
// Voice privacy (approved Dec 15, 2026):
//   1. Self-serve delete: a signed-in person deletes only their own post on that seat.
//   2. Sealing: the vendor never receives the account uid in vendor_data, the value
//      changes every start, the webhook opens it, and tampering is refused.
//   3. The AI-drafting disclosure line names the model the letter code calls.
// No database, no network. Exit code is non-zero on any failure.
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { handle, seatHash } from "../netlify/lib/district-board-voice-core.mjs";
import { sealVendorData, openVendorData, vendorData } from "../netlify/lib/residency-vendor-core.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
let passed = 0; const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(a === b, m + " — expected " + JSON.stringify(b) + ", got " + JSON.stringify(a));

const GOV = "ut-gov", SD3 = "ut-statesenate-3";
const A = "uid-alice", B = "uid-bob";
function fakeStore(residencyRows) {
  const store = { posts: [], deletes: [] }; let id = 0;
  store.deps = {
    async verifyUser(req) { const h = req.headers.get("authorization") || ""; return h.startsWith("Bearer ") ? { uid: h.slice(7), isAnonymous: false } : null; },
    async findResidency(s, h) { return residencyRows.find((r) => r.seatKey === s && r.authorHash === h) || null; },
    async issueExists(k) { return k === "water"; },
    async listPosts() { return store.posts; },
    async findMembership() { return { status: "active", currentPeriodEnd: null }; },
    async insertPost(v) { const row = { id: ++id, ...v, createdAt: new Date().toISOString() }; store.posts.push(row); return { ...row }; },
    async deleteOwnPost(v) {
      store.deletes.push(v);
      const n = store.posts.length;
      store.posts = store.posts.filter((p) => !(p.id === v.id && p.seatKey === v.seatKey && p.authorHash === v.authorHash));
      return n - store.posts.length;
    },
  };
  return store;
}
const post = (body, token) => new Request("https://politidex.fyi/api/district-board-voice", {
  method: "POST", headers: { "content-type": "application/json", ...(token ? { authorization: "Bearer " + token } : {}) }, body: JSON.stringify(body) });
const vendor = (uid, seat) => ({ seatKey: seat, authorHash: seatHash(uid, seat), status: "verified", method: "vendor" });
const read = async (res) => ({ status: res.status, data: await res.json() });

console.log("\n── 1 · delete");
{
  const s = fakeStore([vendor(A, GOV), vendor(B, GOV), vendor(A, SD3)]);
  const pa = ((await read(await handle(post({ seat: GOV, issueKey: "water", body: "Alice here." }, A), s.deps))).data.post) || {};
  const pb = ((await read(await handle(post({ seat: GOV, issueKey: "water", body: "Bob here." }, B), s.deps))).data.post) || {};
  ok(pa.id && pb.id && pa.id !== pb.id, "two posts were saved");
  let r = await read(await handle(post({ seat: GOV, action: "delete", postId: pa.id }), s.deps));
  eq(r.status, 403, "signed out: delete is 403");
  eq(s.posts.length, 2, "signed out: nothing deleted");
  r = await read(await handle(post({ seat: GOV, action: "delete", postId: pa.id }, B), s.deps));
  eq(r.status, 404, "someone else's post: 404");
  eq(s.posts.length, 2, "someone else's post: nothing deleted");
  r = await read(await handle(post({ seat: SD3, action: "delete", postId: pa.id }, A), s.deps));
  eq(r.status, 404, "own post named through another seat: 404");
  eq(s.posts.length, 2, "another seat: nothing deleted");
  r = await read(await handle(post({ seat: GOV, action: "delete", postId: "abc" }, A), s.deps));
  eq(r.status, 404, "a malformed id is 404");
  r = await read(await handle(post({ seat: GOV, action: "delete", postId: pa.id }, A), s.deps));
  eq(r.status, 200, "own post: 200");
  eq(r.data.deleted, true, "own post: deleted true");
  ok(!/uid|authorHash|author_hash/.test(JSON.stringify(r.data)), "the reply carries no uid or hash");
  eq(s.posts.length, 1, "own post: exactly one row deleted");
  eq(s.posts[0] && s.posts[0].id, pb.id, "the other person's post stays");
  r = await read(await handle(post({ seat: GOV, action: "delete", postId: pa.id }, A), s.deps));
  eq(r.status, 404, "deleting it again is 404");
  const s2 = fakeStore([vendor(A, GOV)]);
  const pc = ((await read(await handle(post({ seat: GOV, issueKey: "water", body: "Before." }, A), s2.deps))).data.post) || {};
  s2.deps.findResidency = async () => ({ seatKey: GOV, authorHash: seatHash(A, GOV), status: "revoked", method: "vendor" });
  r = await read(await handle(post({ seat: GOV, action: "delete", postId: pc.id }, A), s2.deps));
  eq(r.status, 200, "a revoked check can still delete its own post");
}
{
  const core = R("netlify/functions/district-board-voice.mts");
  ok(/deleteOwnPost[\s\S]{0,400}eq\(voiceTakes\.authorHash, v\.authorHash\)/.test(core), "the database delete is limited to the author's own hash");
  ok(/eq\(voiceTakes\.seatKey, v\.seatKey\)/.test(core), "the database delete is limited to the seat");
  const ui = R("district-composer.js");
  ok(/data-pdxdc-delete/.test(ui) && /action: 'delete'/.test(ui), "the composer has a Delete control that sends action delete");
  ok(/p\.mine === true \? ' <button type="button" class="pdxdc-delete"/.test(ui), "the Delete control shows only on your own posts");
}

console.log("\n── 2 · sealing");
{
  const S = "test-webhook-secret-not-a-secret";
  const plain = vendorData("uid-alice", GOV, null);
  const a = sealVendorData(plain, S), b = sealVendorData(plain, S);
  ok(a.startsWith("pdx1."), "sealed vendor_data has the pdx1. prefix");
  ok(!a.includes("uid-alice") && !a.includes(GOV), "sealed vendor_data does not show the uid or seat");
  ok(a !== b, "the same person gets a different value each start");
  eq(openVendorData(a, S), plain, "the webhook secret opens it");
  eq(openVendorData(b, S), plain, "…and the second one too");
  eq(openVendorData(a, "another-secret"), null, "a different secret cannot open it");
  const tampered = a.slice(0, -2) + (a.endsWith("AA") ? "BB" : "AA");
  eq(openVendorData(tampered, S), null, "a changed value is refused");
  eq(sealVendorData(plain, ""), null, "no secret: nothing is sealed");
  ok(/vendorSecret: process\.env\.DIDIT_WEBHOOK_SECRET/.test(R("netlify/functions/residency-verify.mts")), "start seals with DIDIT_WEBHOOK_SECRET");
  const core = R("netlify/lib/residency-vendor-core.mjs");
  ok(/vendor_data: sealVendorData\(/.test(core), "start sends the sealed value");
  ok(!/vendor_data: vendorData\(/.test(core), "start never sends plain vendor_data");
}

console.log("\n── 3 · disclosure");
{
  const { DEFAULT_MODEL } = await import("../netlify/lib/district-letter-core.mjs");
  eq(DEFAULT_MODEL, "claude-haiku-5-5", "the letter draft model is Claude Haiku 5.5");
  ok(/written by an AI model \(Claude Haiku 5\.5, from Anthropic\)/.test(R("ballot-actions.js")), "the AI disclosure names Claude Haiku 5.5");
}

console.log("\n" + (failures.length ? "✗" : "✓") + " voice privacy: " + passed + " passed, " + failures.length + " failed");
for (const f of failures) console.log("  ✗ " + f);
process.exit(failures.length ? 1 : 0);
