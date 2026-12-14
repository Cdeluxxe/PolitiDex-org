#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// Tests for THE ONE-TIME CHECK — a non-member pays $3 once for 3 Didit starts
// ─────────────────────────────────────────────────────────────────────────────
//   1. CHECKOUT — POST /api/membership { kind: "verify" }: signed in only; a
//      member, a verified account or one with starts left is not sent to pay;
//      no STRIPE_VERIFY_PRICE_ID (or one equal to the year's price) is 503
//      verify_checkout_unavailable; the session is mode=payment for the
//      one-time price, carries the account hash (never the uid), and returns
//      only to a board, /usa or /me. Starting checkout writes nothing.
//   2. THE WEBHOOK GRANT — only a signed checkout.session.completed (or
//      async_payment_succeeded) that is paid, in payment mode, for the account
//      hash this code minted, AND whose Stripe line items are exactly one
//      STRIPE_VERIFY_PRICE_ID, grants 3 starts. Unsigned, unpaid, wrong mode,
//      no account, wrong price, the year's price, a line-item lookup that fails
//      (500, Stripe retries) all grant nothing. A repeat delivery grants once.
//   3. PRICE MIX-UPS — the year's subscription events never grant starts, and
//      a subscription on the one-time price never turns membership on.
//   4. THE DOORS — the webhook never touches residency; GET answers only the
//      caller's own state.
//   5. THE STORE — the migration and the schema.
//
//   node scripts/test-verify-credit.mjs
//
// No database, no network. Exit code is non-zero on any failure.
// ─────────────────────────────────────────────────────────────────────────────

import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  handleMembership,
  handleWebhook,
  accountHash,
  stripeSign,
  verifyReturnPath,
  verifyConfigured,
  VERIFY_STARTS,
  VERIFY_PRICE_LABEL,
  MEMBER_VERIFY_STARTS,
  VERIFY_COPY,
} from "../netlify/lib/membership-core.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");

let pass = 0;
let fail = 0;
function ok(cond, msg) { if (cond) pass++; else { fail++; console.error("  ✗ " + msg); } }
function eq(a, b, msg) { ok(a === b, `${msg} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`); }
function section(t) { console.log("── " + t); }

// Test-only values. Not secrets: they exist only inside this file.
const SECRET = "whsec_test_not_a_secret";
const KEY = "sk_test_not_a_secret";
const YEAR = "price_year_test";
const ONCE = "price_once_test";
const UID = "uid-carol-000000000000000000";
const H = accountHash(UID);
const NOW = new Date("2026-12-06T18:00:00Z");
const NOW_S = Math.floor(NOW.getTime() / 1000);

eq(VERIFY_PRICE_LABEL, "$3", "the one-time check is $3");
eq(VERIFY_STARTS, 3, "…for 3 starts");
eq(MEMBER_VERIFY_STARTS, 10, "members get 10 starts in all");

// ═════════════════════════════════════════════════════════════════════════════
section("1 · checkout: { kind: 'verify' }");
// ═════════════════════════════════════════════════════════════════════════════
function checkoutDeps({ cfg = { secretKey: KEY, priceId: YEAR, verifyPriceId: ONCE }, membership = null, credit = 0, verified = false, user = { uid: UID, isAnonymous: false } } = {}) {
  const calls = [];
  return {
    calls,
    deps: {
      verifyUser: async () => user,
      config: () => cfg,
      findMembership: async () => membership,
      findVerifyCredit: async () => credit,
      alreadyVerified: async () => verified,
      origin: () => "https://politidex.fyi",
      async createCheckout(params, key) { calls.push({ params, key }); return { ok: true, data: { url: "https://checkout.stripe.com/c/pay/cs_test_1" } }; },
    },
  };
}
const vReq = (body, method = "POST") => new Request("https://politidex.fyi/api/membership", {
  method, headers: { "content-type": "application/json" }, body: method === "GET" ? undefined : JSON.stringify(body),
});
const read = async (res) => ({ status: res.status, data: await res.json() });
const MEMBER = { status: "active", currentPeriodEnd: new Date("2027-12-01T00:00:00Z") };
{
  const t = checkoutDeps();
  const r = await read(await handleMembership(vReq({ kind: "verify", return: "/district/ut-sd-3" }), t.deps));
  eq(r.status, 200, "a signed-in non-member gets a checkout");
  eq(r.data.url, "https://checkout.stripe.com/c/pay/cs_test_1", "…the Stripe URL");
  const p = t.calls[0].params;
  eq(p.mode, "payment", "…a one-time payment, not a subscription");
  eq(p["line_items[0][price]"], ONCE, "…for STRIPE_VERIFY_PRICE_ID");
  eq(p["line_items[0][quantity]"], "1", "…one of it");
  eq(p["metadata[kind]"], "verify", "…marked as the check");
  eq(p["metadata[account]"], H, "…carrying the account hash");
  eq(p.client_reference_id, H, "…as the reference too");
  ok(!JSON.stringify(p).includes(UID), "…and never the uid");
  ok(!("subscription_data[metadata][account]" in p), "…with no subscription data");
  eq(p.success_url, "https://politidex.fyi/district/ut-sd-3?verify=paid", "…back to the board, paid");
  eq(p.cancel_url, "https://politidex.fyi/district/ut-sd-3?verify=cancelled", "…or cancelled");
}
for (const [ret, want] of [["/usa", "/usa"], ["/me", "/me"], ["https://evil.example/x", "/me"], ["//evil.example", "/me"],
                           ["/district/../admin", "/me"], ["/district/UT-SD-3", "/me"], [null, "/me"], ["/district/ut-cd-2", "/district/ut-cd-2"]]) {
  eq(verifyReturnPath(ret), want, `return ${JSON.stringify(ret)} → ${want}`);
}
{
  const so = checkoutDeps({ user: null });
  const r = await read(await handleMembership(vReq({ kind: "verify" }), so.deps));
  eq(r.status, 403, "signed out: 403");
  eq(r.data.code, "signed_out", "…signed_out");
  const anon = checkoutDeps({ user: { uid: "x", isAnonymous: true } });
  eq((await handleMembership(vReq({ kind: "verify" }), anon.deps)).status, 403, "anonymous: 403");
  eq(so.calls.length + anon.calls.length, 0, "…no checkout");
}
{
  const m = checkoutDeps({ membership: MEMBER });
  const r = await read(await handleMembership(vReq({ kind: "verify" }), m.deps));
  eq(r.data.included, true, "a member is not sent to pay: the year includes the check");
  ok(!/\bmembers?\b|membership/i.test(r.data.message), "…in a line the board will show");
  eq(m.calls.length, 0, "…no checkout");
  const v = checkoutDeps({ verified: true });
  eq((await read(await handleMembership(vReq({ kind: "verify" }), v.deps))).data.verified, true, "a verified account is not sent to pay");
  eq(v.calls.length, 0, "…no checkout");
  const c = checkoutDeps({ credit: 2 });
  const cr = await read(await handleMembership(vReq({ kind: "verify" }), c.deps));
  eq(cr.data.tries, 2, "an account with starts left is told how many");
  eq(cr.data.message, VERIFY_COPY.hasTries(2), "…in plain words");
  eq(c.calls.length, 0, "…and not sent to pay again");
}
for (const [why, cfg] of [["no one-time price", { secretKey: KEY, priceId: YEAR, verifyPriceId: "" }],
                          ["no secret key", { secretKey: "", priceId: YEAR, verifyPriceId: ONCE }],
                          ["the one-time price is the year's price", { secretKey: KEY, priceId: YEAR, verifyPriceId: YEAR }]]) {
  const t = checkoutDeps({ cfg });
  const r = await read(await handleMembership(vReq({ kind: "verify" }), t.deps));
  eq(r.status, 503, `${why}: 503`);
  eq(r.data.code, "verify_checkout_unavailable", "…verify_checkout_unavailable");
  eq(r.data.error, "Verification checkout isn't available right now. Please try again later.", "…in plain words");
  eq(t.calls.length, 0, "…no checkout");
  eq(verifyConfigured(cfg), false, `${why}: not configured`);
}
{
  // The year's checkout is unchanged by the new body parsing.
  const t = checkoutDeps();
  const r = await read(await handleMembership(new Request("https://politidex.fyi/api/membership", { method: "POST" }), t.deps));
  eq(r.status, 200, "a bodyless POST is still the year's checkout");
  eq(t.calls[0].params.mode, "subscription", "…a subscription");
  eq(t.calls[0].params["line_items[0][price]"], YEAR, "…for STRIPE_PRICE_ID");
}
{
  const t = checkoutDeps({ credit: 2, verified: false });
  const g = await read(await handleMembership(vReq(null, "GET"), t.deps));
  eq(JSON.stringify(Object.keys(g.data).sort()), JSON.stringify(["member", "signedIn", "verified", "verifyCheckout", "verifyTries"]), "GET: own state only");
  eq(g.data.verifyTries, 2, "…starts left");
  eq(g.data.verifyCheckout, true, "…checkout on");
  const so = checkoutDeps({ user: null });
  const gs = await read(await handleMembership(vReq(null, "GET"), so.deps));
  eq(JSON.stringify(Object.keys(gs.data).sort()), JSON.stringify(["member", "signedIn"]), "GET signed out: no check state");
  const broken = checkoutDeps();
  broken.deps.findVerifyCredit = async () => { throw new Error("db"); };
  eq((await read(await handleMembership(vReq(null, "GET"), broken.deps))).data.verifyTries, 0, "a credit lookup that throws reads 0");
}

// ═════════════════════════════════════════════════════════════════════════════
section("2 · the webhook grant");
// ═════════════════════════════════════════════════════════════════════════════
function hookDeps({ cfg = { webhookSecret: SECRET, priceId: YEAR, verifyPriceId: ONCE, secretKey: KEY }, items = [{ price: { id: ONCE }, quantity: 1 }], lineOk = true } = {}) {
  const s = { credit: new Map(), membership: [], lineCalls: [] };
  s.deps = {
    config: () => cfg,
    now: () => NOW,
    findMembership: async () => null,
    writeMembership: async (row) => { s.membership.push(row); },
    async listLineItems(id, key) { s.lineCalls.push({ id, key }); if (lineOk === "throw") throw new Error("down"); return { ok: lineOk, data: { data: items } }; },
    async grantVerifyCredit(row) { if (s.credit.has(row.checkoutId)) return false; s.credit.set(row.checkoutId, row); return true; },
  };
  return s;
}
function session(over = {}) {
  return { id: "cs_test_1", object: "checkout.session", mode: "payment", payment_status: "paid", client_reference_id: H, metadata: { account: H, kind: "verify" }, ...over };
}
function signed(event, { secret = SECRET, t = NOW_S, sig } = {}) {
  const raw = JSON.stringify(event);
  return new Request("https://politidex.fyi/api/membership-webhook", {
    method: "POST", body: raw,
    headers: { "stripe-signature": sig != null ? sig : `t=${t},v1=${stripeSign(secret, t, raw)}` },
  });
}
const ev = (obj, type = "checkout.session.completed") => ({ id: "evt_1", type, created: NOW_S, data: { object: obj } });
{
  const s = hookDeps();
  const r = await read(await handleWebhook(signed(ev(session())), s.deps));
  eq(r.data.written, true, "a signed, paid one-time checkout grants");
  eq(r.data.starts, 3, "…3 starts");
  eq(s.credit.get("cs_test_1").accountHash, H, "…to the account hash");
  eq(s.credit.get("cs_test_1").starts, 3, "…3 of them");
  eq(s.lineCalls[0].id, "cs_test_1", "…after reading Stripe's own line items for the session");
  eq(s.membership.length, 0, "…and the membership flag never moves");
  // THE SAME EVENT AGAIN: granted once.
  const again = await read(await handleWebhook(signed(ev(session())), s.deps));
  eq(again.data.written, false, "a repeat delivery grants nothing");
  eq(again.data.reason, "duplicate", "…duplicate");
  eq(s.credit.size, 1, "…one row");
  // async_payment_succeeded for the same session: still once.
  eq((await read(await handleWebhook(signed(ev(session(), "checkout.session.async_payment_succeeded")), s.deps))).data.reason, "duplicate",
     "a later async success for the same session grants nothing more");
  // A second paid session is a second grant.
  eq((await read(await handleWebhook(signed(ev(session({ id: "cs_test_2" }))), s.deps))).data.written, true, "a second payment grants again");
  eq(s.credit.size, 2, "…two rows");
}
for (const [why, obj, reason] of [
  ["unpaid (an async method still pending)", session({ payment_status: "unpaid" }), "pending"],
  ["subscription mode", session({ mode: "subscription" }), "wrong_mode"],
  ["no kind", session({ metadata: { account: H } }), "no_account"],
  ["no account", session({ metadata: { kind: "verify" } }), "no_account"],
  ["a uid as the account", session({ metadata: { account: UID, kind: "verify" }, client_reference_id: UID }), "no_account"],
  ["a reference that does not match", session({ client_reference_id: accountHash("someone-else") }), "no_account"],
  ["no id", session({ id: "" }), "malformed"],
]) {
  const s = hookDeps();
  const r = await read(await handleWebhook(signed(ev(obj)), s.deps));
  eq(r.data.written, false, `${why}: nothing granted`);
  eq(r.data.reason, reason, `…${reason}`);
  eq(s.credit.size, 0, "…no row");
}
for (const [why, items] of [
  ["the year's price", [{ price: { id: YEAR }, quantity: 1 }]],
  ["another price", [{ price: { id: "price_other" }, quantity: 1 }]],
  ["two of the one-time price", [{ price: { id: ONCE }, quantity: 2 }]],
  ["the one-time price plus another line", [{ price: { id: ONCE }, quantity: 1 }, { price: { id: "price_other" }, quantity: 1 }]],
  ["no line items", []],
]) {
  const s = hookDeps({ items });
  const r = await read(await handleWebhook(signed(ev(session())), s.deps));
  eq(r.data.reason, "wrong_price", `${why}: wrong_price`);
  eq(s.credit.size, 0, "…nothing granted");
}
for (const [why, opts] of [["line items not ok", { lineOk: false }], ["line items throw", { lineOk: "throw" }],
                           ["no secret key", { cfg: { webhookSecret: SECRET, priceId: YEAR, verifyPriceId: ONCE, secretKey: "" } }]]) {
  const s = hookDeps(opts);
  const res = await handleWebhook(signed(ev(session())), s.deps);
  eq(res.status, 500, `${why}: 500, so Stripe delivers again`);
  eq(s.credit.size, 0, "…nothing granted");
}
for (const [why, req] of [
  ["unsigned", new Request("https://politidex.fyi/api/membership-webhook", { method: "POST", body: JSON.stringify(ev(session())) })],
  ["badly signed", signed(ev(session()), { secret: "wrong" })],
  ["stale", signed(ev(session()), { t: NOW_S - 3600 })],
]) {
  const s = hookDeps();
  const res = await handleWebhook(req, s.deps);
  ok(res.status === 400 || res.status === 401, `${why}: refused (${res.status})`);
  eq(s.credit.size, 0, "…nothing granted");
  eq(s.lineCalls.length, 0, "…and Stripe is not even asked");
}
{
  // Checkout switched off (no one-time price, or the same as the year's): nothing granted.
  for (const cfg of [{ webhookSecret: SECRET, priceId: YEAR, verifyPriceId: "", secretKey: KEY },
                     { webhookSecret: SECRET, priceId: YEAR, verifyPriceId: YEAR, secretKey: KEY }]) {
    const s = hookDeps({ cfg, items: [{ price: { id: cfg.verifyPriceId || ONCE }, quantity: 1 }] });
    const r = await read(await handleWebhook(signed(ev(session())), s.deps));
    eq(r.data.reason, "verify_off", "one-time price off or equal to the year's: verify_off");
    eq(s.credit.size, 0, "…nothing granted");
  }
  // Only the one-time price set (no year price): the webhook still grants.
  const only = hookDeps({ cfg: { webhookSecret: SECRET, priceId: "", verifyPriceId: ONCE, secretKey: KEY } });
  eq((await read(await handleWebhook(signed(ev(session())), only.deps))).data.written, true, "no year price, one-time price set: grants");
  // Neither price: 401 as before.
  const none = hookDeps({ cfg: { webhookSecret: SECRET, priceId: "", verifyPriceId: "", secretKey: KEY } });
  eq((await handleWebhook(signed(ev(session())), none.deps)).status, 401, "no price at all: 401");
}

// ═════════════════════════════════════════════════════════════════════════════
section("3 · price mix-ups");
// ═════════════════════════════════════════════════════════════════════════════
const sub = (priceId, status = "active") => ({
  id: "sub_1", object: "subscription", status, metadata: { account: H },
  items: { data: [{ price: { id: priceId }, current_period_end: NOW_S + 86400 * 365 }] },
});
{
  const s = hookDeps();
  const r = await read(await handleWebhook(signed(ev(sub(YEAR), "customer.subscription.created")), s.deps));
  eq(r.data.written, true, "the year's subscription still sets membership");
  eq(s.credit.size, 0, "…and grants no one-time starts");
  const s2 = hookDeps();
  const r2 = await read(await handleWebhook(signed(ev(sub(ONCE), "customer.subscription.created")), s2.deps));
  eq(r2.data.written, false, "a subscription on the one-time price never turns membership on");
  eq(r2.data.reason, "wrong_price", "…wrong_price");
  eq(s2.membership.length, 0, "…no membership row");
  eq(s2.credit.size, 0, "…and no starts");
}

// ═════════════════════════════════════════════════════════════════════════════
section("4 · the doors stay apart");
// ═════════════════════════════════════════════════════════════════════════════
{
  const hook = R("netlify/functions/membership-webhook.mts");
  ok(!/voiceResidency|voice_residency['"`]?\s*\(|insert into voice_residency/i.test(hook), "the Stripe webhook never touches residency");
  ok(/onConflictDoNothing\(\{ target: voiceVerifyCredit\.checkoutId \}\)/.test(hook), "…and grants once per checkout session id");
  ok(/process\.env\.STRIPE_VERIFY_PRICE_ID/.test(hook) && /process\.env\.STRIPE_VERIFY_PRICE_ID/.test(R("netlify/functions/membership.mts")),
     "the one-time price comes from STRIPE_VERIFY_PRICE_ID");
  ok(!/STRIPE_VERIFY_PRICE_ID\s*=/.test(R("netlify.toml")), "netlify.toml sets no Stripe value");
  const core = R("netlify/lib/membership-core.mjs");
  ok(!/voice_residency|writeVerified/.test(core.slice(core.indexOf("THE ONE-TIME CHECK —"))), "the one-time check code writes no residency");
  ok(!/lets the account START the vendor check/.test(core), "the stale header line is gone");
  const start = R("netlify/functions/residency-verify.mts");
  ok(/starts_remaining > 0[\s\S]*?for update skip locked\)[\s\S]*?and starts_remaining > 0/.test(start), "the paid start is spent with one guarded, locked decrement");
  ok(/on conflict \(account_hash\) do update[\s\S]*?where voice_verify_member_starts\.starts_used < \$\{max\}::int/.test(start), "the member start is counted with one upsert that refuses at the limit");
}

// ═════════════════════════════════════════════════════════════════════════════
section("5 · the store");
// ═════════════════════════════════════════════════════════════════════════════
{
  const MIG = "netlify/database/migrations/20261228000000_create_voice_verify_credit";
  ok(existsSync(join(ROOT, MIG, "migration.sql")) && existsSync(join(ROOT, MIG, "snapshot.json")), "the migration and its snapshot are on disk");
  const sql = R(MIG + "/migration.sql");
  ok(/CREATE TABLE IF NOT EXISTS "voice_verify_credit"/.test(sql), "…creates voice_verify_credit");
  ok(/CREATE TABLE IF NOT EXISTS "voice_verify_member_starts"/.test(sql), "…and voice_verify_member_starts");
  ok(/CREATE UNIQUE INDEX IF NOT EXISTS "voice_verify_credit_checkout_unique"/.test(sql), "…one row per checkout session");
  ok(/CREATE UNIQUE INDEX IF NOT EXISTS "voice_verify_member_starts_account_unique"/.test(sql), "…one counter per account");
  ok(/CHECK \("starts_remaining" >= 0\)/.test(sql) && /CHECK \("starts_used" >= 0\)/.test(sql), "…neither goes below zero");
  ok(!/\b(email|customer|card|amount|uid|seat_key|name)\b"/i.test(sql.replace(/--.*$/gm, "")), "…no person-shaped column");
  ok(!/ALTER TABLE|DROP /i.test(sql.replace(/--.*$/gm, "")), "…alters and drops nothing");
  const schema = R("db/schema.ts");
  ok(/export const voiceVerifyCredit = pgTable\(\s*"voice_verify_credit"/.test(schema), "the schema names voice_verify_credit");
  ok(/export const voiceVerifyMemberStarts = pgTable\(\s*"voice_verify_member_starts"/.test(schema), "…and voice_verify_member_starts");
}

// ═════════════════════════════════════════════════════════════════════════════
section("6 · /me: the one-time button beside the year");
// ═════════════════════════════════════════════════════════════════════════════
{
  const vm = await import("node:vm");
  const SRC = R("me-membership.js");
  const flush = async (n = 10) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };
  async function meOn(get, { search = "", post = null } = {}) {
    const calls = []; const assigned = [];
    const mk = () => ({ innerHTML: "", __click: null, addEventListener(t, fn) { if (t === "click") this.__click = fn; } });
    const host = mk(); const vhost = mk();
    const win = {
      console, JSON, String, Number, Boolean, Array, Object, RegExp, Error, Math, Date, Promise, URLSearchParams,
      setTimeout() { return 0; },
      location: { search, pathname: "/me", assign(u) { assigned.push(String(u)); } },
      document: { readyState: "complete", addEventListener() {}, getElementById(id) { return id === "pdx-me-membership-act" ? host : id === "pdx-me-verify-act" ? vhost : null; } },
      auth: { currentUser: { isAnonymous: false, getIdToken: () => Promise.resolve("tok") }, onAuthStateChanged() {} },
      async fetch(url, init = {}) {
        calls.push({ url: String(url), method: init.method || "GET", body: init.body ? JSON.parse(init.body) : null });
        const r = (init.method || "GET") === "GET" ? { status: 200, data: get } : (post || { status: 200, data: { url: "https://checkout.stripe.com/c/pay/cs_test_9" } });
        return { ok: r.status < 300, status: r.status, json: async () => r.data };
      },
    };
    win.window = win;
    vm.runInContext(SRC, vm.createContext(win), { filename: "me-membership.js" });
    await flush();
    return { host, vhost, calls, assigned };
  }
  const base = { signedIn: true, member: false, verified: false, verifyTries: 0, verifyCheckout: true };
  const a = await meOn(base);
  ok(a.vhost.innerHTML.includes("Pay $3 once for the ID and address check, includes 3 tries"), "/me: a signed-in non-member sees the one-time button");
  ok(a.host.innerHTML.includes("Become a member — $20 a year"), "/me: …beside the year's button");
  a.vhost.__click({ target: { closest: (sel) => (sel === "[data-pdxmm-verify]" ? {} : null) } });
  await flush();
  const p = a.calls.find((c) => c.method === "POST");
  eq(JSON.stringify(p && p.body), JSON.stringify({ kind: "verify", return: "/me" }), "/me: the click asks for the one-time check, back to /me");
  eq(a.assigned[0], "https://checkout.stripe.com/c/pay/cs_test_9", "/me: …and opens Stripe Checkout");
  const m = await meOn({ ...base, member: true });
  eq(m.vhost.innerHTML, "", "/me: a member sees no one-time button (the year includes the check)");
  const v = await meOn({ ...base, verified: true });
  ok(v.vhost.innerHTML.includes("Your ID and address check is done.") && !/data-pdxmm-verify=/.test(v.vhost.innerHTML), "/me: a verified account sees done, no button");
  const t = await meOn({ ...base, verifyTries: 2 });
  ok(t.vhost.innerHTML.includes("You have 2 tries left") && !/data-pdxmm-verify=/.test(t.vhost.innerHTML), "/me: starts left are counted, no button");
  const off = await meOn({ ...base, verifyCheckout: false });
  ok(off.vhost.innerHTML.includes("isn&#39;t available right now") && !/data-pdxmm-verify=/.test(off.vhost.innerHTML), "/me: checkout off says so, no button");
  const back = await meOn(base, { search: "?verify=paid" });
  ok(back.vhost.innerHTML.includes("Thanks for paying."), "/me: ?verify=paid thanks the reader");
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
