#!/usr/bin/env node
// Compass Plain-English Bill Explainer + Voice-Driven Bill Jumper tests.
// 1. Bill number parsing (HR, H.R., S, S., H.J.Res., S.J.Res., H.Res., S.Res., H.Con.Res., S.Con.Res., spoken forms).
// 2. Title / nickname matching against bill-search-index.js rows.
// 3. Voice jumper command routing (nav verbs, questions left alone, ambiguous choices).
// 4. Explainer request detection, bill context building, prompt wiring in the agent core.
// 5. Overlay wiring: mirror parity, voice/text hooks, on-demand index load, cursor handoff, chip, bill details.
// 6. Hands-free cursor handoff accepts percent-encoded bill paths.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import * as B from "../netlify/lib/compass-bill-explainer.mjs";
import * as hf from "../netlify/lib/compass-handsfree-cursor.mjs";
import { handleAgentRequest, sanitizePageManifest, buildThinkingSystemPrompt } from "../netlify/lib/stance-guide-agent-core.mjs";
import { resolveCompassEntityNavigation } from "../netlify/lib/compass-entity-resolver.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");
let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log("  ✓ " + name); }
  catch (err) { failed++; console.error("  ✗ " + name); console.error("    " + (err && err.stack ? err.stack : err)); process.exitCode = 1; }
}

const w = {}; w.window = w;
vm.runInNewContext(read("bill-search-index.js"), w);
const ROWS = w.PDX_BILL_SEARCH;
const jump = (q) => { const c = B.parseBillJumpCommand(q); return c ? B.resolveBillJump(c, ROWS) : null; };
const routeOf = (q) => { const r = jump(q); return r && r.status === "one" ? r.bill.route : r && r.status; };

console.log("Compass bill explainer + bill jumper tests:");

// ── 1. Bill number parsing ────────────────────────────────────────────────
await test("bill citations parse across every federal bill type and spoken form", () => {
  const cases = [
    ["take me to HR 142", "hr", "142"], ["open H.R. 142", "hr", "142"], ["take me to H R 142", "hr", "142"],
    ["open house bill 142", "hr", "142"], ["open S 45", "s", "45"], ["open S. 45", "s", "45"],
    ["jump to senate bill 45", "s", "45"], ["jump to H.J.Res. 10", "hjres", "10"], ["go to house joint resolution 10", "hjres", "10"],
    ["open S.J.Res. 97", "sjres", "97"], ["open H.Res. 5", "hres", "5"], ["open S.Res. 1", "sres", "1"],
    ["jump to H.Con.Res. 14", "hconres", "14"], ["jump to S.Con.Res. 7", "sconres", "7"],
  ];
  for (const [q, type, num] of cases) {
    const c = B.parseBillJumpCommand(q);
    assert.ok(c && c.citation, q);
    assert.equal(c.citation.type, type, q);
    assert.equal(c.citation.num, num, q);
  }
});

await test("bill routes use the /b/<sitting>/<number> address with the space encoded", () => {
  assert.equal(B.billJumperRoute("119", "H.R. 142"), "/b/119/H.R.%20142");
  assert.equal(routeOf("take me to HR 142"), "/b/119/H.R.%20142");
  assert.equal(routeOf("open S 45"), "/b/119/S.%2045");
  assert.equal(routeOf("jump to H.J.Res. 10"), "/b/119/H.J.Res.%2010");
  assert.equal(routeOf("open S.J.Res. 97"), "/b/119/S.J.Res.%2097");
  assert.equal(routeOf("jump to H.Con.Res. 14"), "/b/119/H.Con.Res.%2014");
  assert.equal(routeOf("Compass, please open senate bill 45"), "/b/119/S.%2045");
  assert.equal(routeOf("HR 142"), "/b/119/H.R.%20142");
});

await test("a bill number in more than one Congress asks which one; naming the Congress picks it", () => {
  const r = jump("take me to H.R. 1");
  assert.equal(r.status, "many");
  assert.ok(r.bills.length >= 2);
  assert.match(B.billJumpReply(r), /Which one/);
  assert.equal(routeOf("take me to H.R. 1 in the 117th Congress"), "/b/117/H.R.%201");
});

// ── 2. Title matching ─────────────────────────────────────────────────────
await test("bill titles and nicknames resolve", () => {
  assert.equal(routeOf("pull up the One Big Beautiful Bill"), "/b/119/H.R.%201");
  assert.equal(routeOf("show me the balanced budget accountability act"), "/b/119/S.%2045");
  assert.equal(routeOf("take me to the inflation reduction act"), "/b/117/H.R.%205376");
  assert.equal(routeOf("open the Regulations from the Executive in Need of Scrutiny Act"), "many");
});

await test("\"show me the REINS Act\" offers the House bill and its Senate companion (client and server)", () => {
  const r = jump("show me the REINS Act");
  assert.equal(r.status, "many");
  assert.deepEqual(r.bills.map((b) => b.route).sort(), ["/b/119/H.R.%20142", "/b/119/S.%20485"]);
  const srv = resolveCompassEntityNavigation("show me the REINS Act");
  assert.ok(srv && srv.entity_jump && srv.entity_jump.status === "ambiguous");
  assert.match(srv.reply, /H\.R\. 142/);
  assert.match(srv.reply, /S\. 485/);
});

// ── 3. Command routing ────────────────────────────────────────────────────
await test("questions and non-bill commands are not treated as jumps", () => {
  for (const q of ["explain HR 142 simply", "how does HR 142 affect me", "show me Bernie Sanders' voting record", "what is HR 142", "who voted for HR 142", "take me to the education hub", "next", ""]) {
    assert.equal(B.parseBillJumpCommand(q), null, q);
  }
});

await test("unknown bill numbers report not found instead of inventing a page", () => {
  const r = jump("take me to HR 99999");
  assert.equal(r.status, "none");
  assert.match(B.billJumpReply(r), /couldn't find/);
});

// ── 4. Explainer ──────────────────────────────────────────────────────────
await test("explainer requests are detected on bill pages and by bill name/number", () => {
  const onBill = { path: "/b/119/H.R.%20142" };
  assert.deepEqual(B.detectBillExplainerRequest("explain this bill", onBill), { current: true, congress: "" });
  assert.deepEqual(B.detectBillExplainerRequest("how does this bill affect me", onBill), { current: true, congress: "" });
  assert.deepEqual(B.detectBillExplainerRequest("Explain how this affects me", { path: "/b/119/S.%2045" }), { current: true, congress: "" });
  assert.equal(B.detectBillExplainerRequest("explain how I set my stances", onBill), null);
  assert.equal(B.detectBillExplainerRequest("explain this bill", { path: "/" }), null);
  const named = B.detectBillExplainerRequest("explain HR 142 simply", { path: "/" });
  assert.ok(named && named.citation && named.citation.type === "hr" && named.citation.num === "142");
  const reins = B.detectBillExplainerRequest("explain the REINS Act", { path: "/" });
  assert.ok(reins && reins.title === "reins act");
  assert.equal(B.detectBillExplainerRequest("take me to HR 142", onBill), null);
});

const docs = JSON.parse(read("db/bill-docs.json")).docs;

await test("bill context carries title, summary, provisions, issues, and status", async () => {
  const req = B.detectBillExplainerRequest("explain this bill", { path: "/b/119/H.R.%20142" });
  const ctx = await B.buildBillExplainerContext(req, { billDocs: docs, rows: ROWS, path: "/b/119/H.R.%20142" });
  assert.equal(ctx.number, "H.R. 142");
  assert.match(ctx.title, /Scrutiny Act/);
  assert.ok(ctx.summary.length > 10);
  assert.match(ctx.summaryMore, /major rule/);
  assert.ok(ctx.issues.some((x) => x.key === "gov_regulation"));
  assert.ok(ctx.status);
  assert.equal(ctx.onPage, true);
  const named = await B.buildBillExplainerContext(B.detectBillExplainerRequest("explain HR 142 simply", { path: "/" }), { billDocs: docs, rows: ROWS, path: "/" });
  assert.equal(named.number, "H.R. 142");
  assert.equal(named.onPage, false);
});

await test("browser-read bill details fill gaps for pages missing from db/bill-docs.json", async () => {
  const client = { sitting: "119", number: "H.R. 99998", title: "Generated Example Act", status: "Pending", summary: "Does a thing.", provisions: ["Requires agencies to publish notices."], issues: [{ label: "Transparency", line: "" }] };
  const ctx = await B.buildBillExplainerContext({ current: true, congress: "" }, { billDocs: docs, rows: ROWS, clientBill: client, path: "/somewhere" });
  assert.equal(ctx.title, "Generated Example Act");
  assert.deepEqual(ctx.provisions, ["Requires agencies to publish notices."]);
  assert.equal(B.sanitizeClientBillContext({ sitting: "nope", number: "x" }), null);
  assert.equal(B.sanitizeClientBillContext({ sitting: "119", number: "H.R. 1", title: "<b>Hi</b>" }).title, "Hi");
});

await test("explainer prompt asks for warm, neutral, plain English grounded in the bill", async () => {
  const ctx = await B.buildBillExplainerContext({ current: true, congress: "" }, { billDocs: docs, rows: ROWS, path: "/b/119/H.R.%20142" });
  const lines = B.billExplainerPromptLines(ctx).join("\n");
  assert.match(lines, /PLAIN-ENGLISH BILL EXPLAINER/);
  assert.match(lines, /everyday plain English/);
  assert.match(lines, /Zero legalese/);
  assert.match(lines, /Zero partisan spin/);
  assert.match(lines, /everyday Americans/);
  assert.match(lines, /Cite the bill's real provisions/);
  assert.match(lines, /major rule/);
  const prompt = buildThinkingSystemPrompt(["gov_regulation"], null, null, null, null, ctx);
  assert.match(prompt, /PLAIN-ENGLISH BILL EXPLAINER/);
  assert.doesNotMatch(buildThinkingSystemPrompt(["gov_regulation"], null, null, null, null), /PLAIN-ENGLISH BILL EXPLAINER/);
});

await test("page manifest keeps the bill path and browser-read bill details", () => {
  const m = sanitizePageManifest({ path: "/b/119/H.R.%20142", targets: [], bill: { sitting: "119", number: "H.R. 142", title: "REINS" } });
  assert.ok(m);
  assert.equal(m.path, "/b/119/H.R.%20142");
  assert.equal(m.bill.number, "H.R. 142");
  assert.equal(sanitizePageManifest({ path: "/", targets: [] }), null);
});

await test("agent core sends the bill record to the model for explainer requests only", async () => {
  const prompts = [];
  const deps = {
    loadBillDocs: async () => docs,
    callThinkingModel: async (args) => {
      prompts.push(args.systemPrompt);
      return JSON.stringify({ reply: "Here is the plain version.", active_topic_key: null, proposed_stance: null, suggested_topics: [], actions: [] });
    },
    env: {},
  };
  const manifest = { path: "/b/119/H.R.%20142", targets: [], bill: { sitting: "119", number: "H.R. 142", title: "Regulations from the Executive in Need of Scrutiny Act of 2025" } };
  const res = await handleAgentRequest({ message: "Explain how this affects me", pageManifest: manifest, budget: { tier: "member" } }, deps);
  assert.ok(res && typeof res.reply === "string");
  assert.equal(prompts.length >= 1, true);
  assert.match(prompts[0], /PLAIN-ENGLISH BILL EXPLAINER/);
  assert.match(prompts[0], /H\.R\. 142/);
  assert.match(prompts[0], /major rule/);
  prompts.length = 0;
  await handleAgentRequest({ message: "explain HR 142 simply", pageManifest: { path: "/", targets: [{ id: "hero-showcase", label: "Hero" }] }, budget: { tier: "member" } }, deps);
  assert.match(prompts[0] || "", /PLAIN-ENGLISH BILL EXPLAINER/);
  prompts.length = 0;
  await handleAgentRequest({ message: "What do people think about healthcare?", pageManifest: manifest, budget: { tier: "member" } }, deps);
  assert.doesNotMatch(prompts[0] || "", /PLAIN-ENGLISH BILL EXPLAINER/);
});

// ── 5. Overlay wiring ─────────────────────────────────────────────────────
const overlay = read("compass-overlay.js");
const lib = read("netlify/lib/compass-bill-explainer.mjs");
const block = (s, a, b) => { const L = s.split("\n"); const i = L.findIndex((l) => l.trim() === a); const j = L.findIndex((l) => l.trim() === b); return i >= 0 && j > i ? L.slice(i, j + 1).join("\n") : null; };

await test("overlay bill jumper mirror is identical to the shared module", () => {
  const a = block(lib, "// BILL-JUMPER-PURE-BEGIN", "// BILL-JUMPER-PURE-END");
  const b = block(overlay, "// BILL-JUMPER-PURE-BEGIN", "// BILL-JUMPER-PURE-END");
  assert.ok(a && b);
  assert.equal(a, b);
});

await test("overlay hands-free mirror is identical to the shared module", () => {
  const a = block(read("netlify/lib/compass-handsfree-cursor.mjs"), "// HANDSFREE-CURSOR-PURE-BEGIN", "// HANDSFREE-CURSOR-PURE-END");
  const b = block(overlay, "// HANDSFREE-CURSOR-PURE-BEGIN", "// HANDSFREE-CURSOR-PURE-END");
  assert.equal(a, b);
});

await test("overlay routes voice and text through the bill jumper, loads the index on demand, and hands off the cursor", () => {
  assert.match(overlay, /tryBillJumpCommand\(text, false, function \(\) \{ billJumperForwardText\(text\); \}\)/);
  assert.match(overlay, /tryBillJumpCommand\(text, true, function \(\) \{ billJumperForwardVoice\(text\); \}\)/);
  assert.match(overlay, /s\.src = '\/bill-search-index\.js'/);
  assert.match(overlay, /selector: '#pdx-bill-doc', click: false/);
  assert.match(overlay, /ss\(\)\.setItem\(HANDSFREE_CURSOR_HANDOFF_KEY, packed\)/);
  assert.match(overlay, /scheduleCompassPageNavigation\(bill\.route/);
});

await test("overlay sends bill details and mounts the \"Explain how this affects me\" chip on bill pages", () => {
  assert.match(overlay, /bill: billCtx \|\| undefined/);
  assert.match(overlay, /function collectBillPageContext\(\)/);
  assert.match(overlay, /var BILL_EXPLAIN_CHIP_TEXT = 'Explain how this affects me'/);
  assert.match(overlay, /mountBillExplainerChip\(\);/);
  assert.match(overlay, /sendText\(BILL_EXPLAIN_CHIP_TEXT\)/);
  assert.match(read("compass-overlay.css"), /\.pdx-co-bill-explain/);
});

// ── 6. Cursor handoff paths ───────────────────────────────────────────────
await test("hands-free cursor handoff accepts percent-encoded bill paths and still rejects traversal", () => {
  const spec = hf.validateHandsFreeCursorSpec({ path: "/b/119/H.R.%20142", selector: "#pdx-bill-doc", click: false });
  assert.ok(spec);
  assert.equal(spec.path, "/b/119/h.r.%20142");
  const packed = hf.serializeHandsFreeCursorHandoff({ path: "/b/119/H.R.%20142", selector: "#pdx-bill-doc", click: false });
  assert.ok(packed);
  assert.ok(hf.deserializeHandsFreeCursorHandoff(packed, "/b/119/H.R.%20142"));
  assert.equal(hf.validateHandsFreeCursorSpec({ path: "/b/../secret", selector: "#x" }), null);
  assert.ok(hf.validateHandsFreeCursorSpec({ path: "/p/massie", section: "stances" }));
});

console.log("\n" + passed + " passed, " + failed + " failed");
