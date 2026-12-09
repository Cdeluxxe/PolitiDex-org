#!/usr/bin/env node
// Tests for the Mandate board's "tell Colt, and let him hide it" layer and the
// phone-friendly filter bar. Covers:
//   1. the signed hide link (sign / verify / tamper / per-id / no secret),
//   2. the new-idea email (no-ops unset, never throws, escapes user text, uses
//      the existing digest sender env vars),
//   3. the function wiring (hide route, status filter on every read, stats=1),
//   4. the page (chips, "More filters", one combined total, wrapping jump rail).
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  makeHideToken, verifyHideToken, hideUrl, notifyNewProposal, composeNotice, moderationPage, notifyAddress,
} from "../netlify/lib/mandate-moderation.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log("  FAIL:", m); } };

const ENV = { RESEND_API_KEY: "re_test_key", DIGEST_FROM_EMAIL: "PolitiDex <digest@example.org>" };

// ── 1 · hide token ────────────────────────────────────────────────────────────
{
  const t = makeHideToken(7, ENV);
  ok(t && t.length === 32, "token is 32 chars");
  ok(verifyHideToken(7, t, ENV), "token verifies for its own id");
  ok(!verifyHideToken(8, t, ENV), "token does not verify for another id");
  ok(!verifyHideToken(7, t.slice(0, -1) + (t.endsWith("a") ? "b" : "a"), ENV), "tampered token rejected");
  ok(!verifyHideToken(7, "", ENV) && !verifyHideToken(7, undefined, ENV), "empty token rejected");
  ok(!verifyHideToken(7, t, {}), "no secret configured: nothing verifies");
  ok(makeHideToken(7, {}) === "" && hideUrl(7, {}) === "", "no secret: no token and no link");
  ok(makeHideToken(7, { ...ENV, MANDATE_HIDE_SECRET: "x" }) !== t, "MANDATE_HIDE_SECRET takes priority over the Resend key");
  ok(hideUrl(7, ENV).startsWith("https://politidex.fyi/api/mandate-proposals/7/hide?t="), "hide url shape");
}

// ── 2 · notification email ───────────────────────────────────────────────────
{
  const p = { id: 12, title: "Ban <script>alert(1)</script>", description: "Line one\n<b>bold</b> & more", category: "Elections", submitterName: "A \"B\"", linkedPoliticianIds: ["x1"], linkedRaceIds: [] };
  const m = composeNotice(p, ENV);
  ok(!m.html.includes("<script>") && !m.html.includes("<b>bold"), "user text is escaped in the HTML body");
  ok(m.html.includes("&lt;script&gt;"), "escaped form present");
  ok(m.text.includes("/api/mandate-proposals/12/hide?t="), "text body carries the hide link");
  ok(m.text.includes("/mandate#pp-card-12"), "text body links the board card");
  ok(/#12/.test(m.subject), "subject names the idea");

  ok((await notifyNewProposal(p, { env: {}, fetchImpl: () => { throw new Error("must not be called"); } })).sent === false, "unconfigured: no-op, no fetch");
  ok((await notifyNewProposal(p, { env: { RESEND_API_KEY: "k" }, fetchImpl: () => { throw new Error("must not be called"); } })).sent === false, "missing From: no-op");

  let seen;
  const good = await notifyNewProposal(p, { env: ENV, fetchImpl: async (u, o) => { seen = { u, o }; return { ok: true, status: 200 }; } });
  ok(good.sent === true, "configured: sent");
  ok(seen.u === "https://api.resend.com/emails", "uses the Resend endpoint the digest uses");
  const body = JSON.parse(seen.o.body);
  ok(body.from === ENV.DIGEST_FROM_EMAIL, "uses DIGEST_FROM_EMAIL");
  ok(body.to === notifyAddress(ENV) && /@/.test(body.to), "defaults to the existing curator address");
  ok(JSON.parse((await (async () => { let b; await notifyNewProposal(p, { env: { ...ENV, MANDATE_NOTIFY_EMAIL: "me@example.org" }, fetchImpl: async (u, o) => { b = o.body; return { ok: true }; } }); return b; })())).to === "me@example.org", "MANDATE_NOTIFY_EMAIL overrides the recipient");

  const r1 = await notifyNewProposal(p, { env: ENV, fetchImpl: async () => ({ ok: false, status: 422 }) });
  ok(r1.sent === false && /422/.test(r1.reason), "provider error is returned, not thrown");
  const r2 = await notifyNewProposal(p, { env: ENV, fetchImpl: async () => { throw new Error("network down"); } });
  ok(r2.sent === false, "network error is returned, not thrown");
  const r3 = await notifyNewProposal(null, { env: ENV, fetchImpl: async () => ({ ok: true }) });
  ok(r3.sent === false || r3.sent === true, "a bad proposal object never throws");
}

// ── moderation page ──────────────────────────────────────────────────────────
{
  const live = moderationPage({ id: 3, title: "T<x>", status: "active", token: "tok", done: false });
  ok(live.includes('name="action" value="hide"') && live.includes("Hide it"), "live idea offers Hide");
  ok(!live.includes("<x>"), "title escaped on the confirm page");
  const hid = moderationPage({ id: 3, title: "T", status: "removed", token: "tok", done: true });
  ok(hid.includes('value="show"') && hid.includes("now hidden"), "hidden idea offers Show it again");
  ok(live.includes('method="post"'), "state change is a POST form");
}

// ── 3 · function wiring ──────────────────────────────────────────────────────
{
  const FN = R("netlify/functions/mandate-proposals.mts");
  ok(/hideMatch/.test(FN) && /\/hide\$/.test(FN), "hide route is wired inside the existing function");
  ok(/verifyHideToken\(id, token\)/.test(FN), "hide route verifies the token first");
  const getBlock = FN.slice(FN.indexOf("async function moderate"), FN.indexOf("// ── Router"));
  ok(/method === "POST"/.test(getBlock) && /set\(\{ status \}\)/.test(getBlock), "only POST changes status");
  ok(/status = action === "hide" \? "removed" : "active"/.test(FN), "hide sets removed, show restores active");
  const reads = FN.match(/eq\(pdxProposals\.status, "active"\)/g) || [];
  ok(reads.length >= 5, "every board/profile/seat read and the support toggle filter on status = active (" + reads.length + ")");
  ok(/searchParams\.get\("stats"\) === "1"/.test(FN), "stats=1 headline route on the existing GET");
  const create = FN.slice(FN.indexOf("async function createProposal"), FN.indexOf("async function toggleSupport"));
  ok(create.indexOf(".returning()") < create.indexOf("notifyNewProposal"), "email is sent only after the row is saved");
  ok(/return json\(\{ ok: true, proposal: dto \}, 201\)/.test(create), "submission still answers 201 regardless of the email");
  ok(!/pdx_proposals[^\n]*ALTER|ADD COLUMN/i.test(FN), "no schema change");
}

// ── 4 · page ─────────────────────────────────────────────────────────────────
{
  const HTML = R("mandate.html"), JS = R("mandate-lane.js"), CSS = R("mandate-lane.css");
  ok(/id="rh-type-chips"/.test(HTML) && /id="rh-type"/.test(HTML), "chips container present and the category dropdown is kept");
  ok(!/sel\.hidden = true/.test(JS) && !/rh-type-wrap select\[hidden\]/.test(CSS), "the dropdown is NOT hidden when chips are built");
  ok(/_syncTypeChips\(type\)/.test(JS), "chips re-sync from the select on every filter pass");
  ok((HTML.match(/rh-filter-extra/g) || []).length === 3, "demand, urgency and affects are the three tuck-away filters");
  ok(/id="rh-more-btn"/.test(HTML), "More filters toggle present");
  ok(/_buildTypeChips\(\)/.test(JS) && /sel\.options/.test(JS), "chips are built from the select's own options");
  ok(/\/api\/mandate-proposals\?stats=1/.test(JS), "top total reads the existing endpoint");
  ok(/_curatedVotes \+ _communitySupport/.test(JS), "top total adds curated and community");
  const rail = CSS.slice(CSS.lastIndexOf("@media (max-width: 640px) {\n/* Phones: the pills WRAP"));
  ok(/flex-wrap: wrap/.test(rail) && /overflow: visible/.test(rail), "jump rail wraps on phones instead of clipping");
  ok(/\.rh-filters-row:not\(\.rh-more-open\) \.rh-filter-extra \{ display: none; \}/.test(CSS), "extra filters hidden on phones until toggled");
}

console.log(`test-mandate-moderation: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
