#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-person-crawl-block.mjs — a person file is its own DOCUMENT, not just its
// own <title>
// ─────────────────────────────────────────────────────────────────────────────
// THE BUG THIS EXISTS TO PREVENT, STATED AS THE SYMPTOM IT SHIPPED WITH
//
// Google indexes one URL on this site: the front page. /p/lee had already been
// given a unique title, a unique canonical and a unique card by the share-preview
// edge function — and it stayed unindexed, because a head is not a document. All
// 757 person addresses served the SAME ~2.2 MB app shell, byte for byte, with
// nothing in the body naming the person. A crawler comparing /p/lee to / saw two
// identical documents wearing different titles and kept one of them, which is the
// correct thing to do with a duplicate.
//
// So the edge now writes a short, unique, crawlable header into the body of a
// person address, before any script the shell loads. This file is the contract on
// that block, and it is a contract with three separate halves:
//
//   1. IT IS REALLY THERE, IN THE FIRST BYTES, WITHOUT JAVASCRIPT. The assertions
//      below run the actual edge function over the actual index.html and read the
//      HTML it returns. A block that only appears after the SPA boots would pass a
//      DOM test and fail the only reader that matters here.
//
//   2. IT NAMES ONE PERSON, BY THE CANONICAL ID. /p/mike_lee and /p/lee are one
//      senator; /p/scott_chew and /p/chew_h68 are one Utah representative. The app
//      has resolved both spellings for a while (person-file.js resolve()); the
//      edge could not, so an alias address kept the HOMEPAGE's canonical — a
//      second address for a person who already has one, declaring itself a
//      duplicate of "/". Both spellings must now produce one canonical, one og:url
//      and one h1. And an id that names nobody must mint NOBODY: an invented name
//      is worse than a duplicate page.
//
//   3. IT SAYS ONLY WHAT IT IS ALLOWED TO SAY. Identity, a formal-record-first
//      framing, and the record's own pattern lines. No Direction Match figure, no
//      percentage, no "Accountability Score", no "complete ballot", no
//      with/against-party tally, no party letter in body prose, and no measure
//      citations. The formal record is named before Word vs Action, because that
//      is the order the file itself keeps. And this harness fails if the scoring
//      engines moved at all.
//
//   4. THE RECORD LINES ARE THE PROFILE BRIEF'S OWN ROWS. This is the assertion
//      that keeps the block honest as the data moves. The lines are baked at build
//      time (db/share-index.json's personRecord, from
//      scripts/gen-crawl-record.mjs) precisely so the edge never fetches the
//      voting-record API on an anonymous first byte — and a baked string is a
//      string that can go stale, or be wrong, and still render beautifully. So the
//      section below BOOTS THE REAL ENGINES, renders the real
//      PDXWordAction.briefHtml() for the same person, and requires every served
//      <li> to be a row that brief actually prints. A hand-written fixture, a
//      second pattern engine, or a snapshot regenerated against changed seeds all
//      fail here.
//
// And the fourth thing, which is not a copy rule: THE APP MUST STILL BOOT. The
// block is one insertion at one seam. Nothing else in the document may move, and
// person-file.js must still adopt a cold /p/<pid> arrival and hide the block once
// the live file is on screen.
//
//   node scripts/test-person-crawl-block.mjs
//
// Bundles netlify/edge-functions/share-preview.ts with esbuild and invokes it with
// a stubbed context.next() serving the real index.html. Loads person-file.js, and
// the whole record/consistency engine stack, into node:vm sandboxes. No database,
// no network, no browser.

import { readFileSync, mkdtempSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync, spawnSync } from "node:child_process";
import vm from "node:vm";
import { makeSandbox } from "./gen-hero-showcase.mjs";
import { buildCorpus } from "./vr-record-corpus.mjs";
import { assertParentTableIsTheOnlyMove, CJ_SEAMS_ALL, IC_SEAMS, carveSeams,
  assertIssueColorsSeams, deOrigin } from "./v103-chrome-seams.mjs";
import { withoutAccountabilityVocab } from "./v103-chrome-seams.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");

let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => {
  const x = JSON.stringify(a), y = JSON.stringify(b);
  if (x === y) passed++; else failures.push(`${m}\n    expected ${y}\n    got      ${x}`);
};
const has = (h, n, m) => ok(String(h).includes(n), `${m} — missing ${JSON.stringify(n)}`);
const hasnt = (h, n, m) => ok(!String(h).includes(n), `${m} — found ${JSON.stringify(n)}`);
const section = (t) => console.log(`\n   ── ${t}`);
// A harness that has gone stale must say so instead of passing. Every `must` here
// pins something this file reads BEFORE it can assert anything about behaviour.
const must = (c, m) => { if (c) return; console.error(`✗ crawl block: STALE HARNESS — ${m}`); process.exit(2); };

const INDEX_HTML = R("index.html");
const IDX = JSON.parse(R("db/share-index.json"));
const PF_SRC = R("person-file.js");
const SP_SRC = R("netlify/edge-functions/share-preview.ts");

// ═════════════════════════════════════════════════════════════════════════════
section("1 · the alias table is derived from the app's own tables, not invented");
// ═════════════════════════════════════════════════════════════════════════════
{
  must(IDX.people && IDX.personAliases, "db/share-index.json has no personAliases table — re-run scripts/gen-share-index.mjs");

  const A = IDX.personAliases;
  ok(Object.keys(A).length > 100, `personAliases is populated (${Object.keys(A).length} entries)`);
  eq(A.mike_lee, "lee", "mike_lee → lee");
  eq(A.scott_chew, "chew_h68", "scott_chew → chew_h68 (the retirement the repo already asserted)");
  eq(A.ken_ivory, "ivory_h39", "a curated browse key resolves to the roster record");

  // The two invariants that keep this from becoming an identity table of its own:
  // every TARGET is a person the index actually holds, and no KEY is one — an
  // alias for an id that already means itself would be a second name for a live
  // record rather than a bridge to it.
  const danglingTargets = Object.entries(A).filter(([, v]) => !IDX.people[v]).map(([k]) => k);
  eq(danglingTargets, [], "every alias target is a person the index holds");
  const keysThatAreRecords = Object.keys(A).filter((k) => IDX.people[k]);
  eq(keysThatAreRecords, [], "no alias key is itself a roster record — resolve() would never reach it");
  const selfRefs = Object.entries(A).filter(([k, v]) => k === v).map(([k]) => k);
  eq(selfRefs, [], "no alias points at itself");

  // PARITY WITH THE APP'S TABLE. PDX_PROFILE_ALIAS is the repo's standing
  // assertion about who is one person; the index must carry every entry of it
  // whose target is a live record, or the edge and the browser disagree about an
  // address the browser already resolves.
  const src = R("profile-evidence.js");
  const at = src.indexOf("window.PDX_PROFILE_ALIAS = window.PDX_PROFILE_ALIAS || {");
  must(at > 0, "profile-evidence.js no longer declares PDX_PROFILE_ALIAS the way the generator reads it");
  const literal = src.slice(src.indexOf("{", at), src.indexOf("};", at) + 1);
  const table = new Function(`return (${literal});`)();
  must(Object.keys(table).length > 20, `the PDX_PROFILE_ALIAS literal parsed (${Object.keys(table).length} entries)`);
  const missing = Object.entries(table)
    .filter(([k, v]) => IDX.people[v] && A[k] !== v)
    .map(([k, v]) => `${k}→${v}`);
  eq(missing, [], "the index carries every live PDX_PROFILE_ALIAS bridge");

  // The generator reads that table rather than restating it, which is what stops
  // the two from drifting.
  const gen = R("scripts/gen-share-index.mjs");
  has(gen, "PDX_PROFILE_ALIAS", "the generator reads the app's alias table");
  has(gen, "profile-evidence.js", "…out of the file that owns it");
  hasnt(gen, "mike_lee:", "the generator does not hardcode an alias of its own");
}

// ═════════════════════════════════════════════════════════════════════════════
section("2 · the edge resolves an arriving pid the way person-file.js does");
// ═════════════════════════════════════════════════════════════════════════════
// Not "similarly". The same answer, over the whole alias table, for both
// implementations — one in TypeScript at the edge, one in the browser. Two
// resolvers that disagree about who /p/mike_lee is would put a crawler and a
// reader on different people at the same address.
const S = await (async () => {
  const out = join(mkdtempSync(join(tmpdir(), "crawl-target-")), "share-target.mjs");
  execFileSync(
    join(ROOT, "node_modules/.bin/esbuild"),
    [join(ROOT, "netlify/lib/share-target.ts"), "--bundle", "--platform=node", "--format=esm", `--outfile=${out}`],
    { stdio: ["ignore", "ignore", "inherit"] }
  );
  return import(out);
})();
must(typeof S.canonicalPersonId === "function", "share-target.ts no longer exports canonicalPersonId");
must(typeof S.parseTarget === "function" && typeof S.canonicalPath === "function", "share-target.ts lost parseTarget/canonicalPath");

const canon = (u) => {
  const t = S.parseTarget(new URL(u, "https://politidex.fyi"));
  return t ? S.canonicalPath(t) : null;
};

// ── person-file.js, in a sandbox, with the real roster identity ──────────────
function personFile(opts) {
  opts = opts || {};
  const calls = { openModal: [], replace: [] };
  const els = {};
  const doc = {
    readyState: "complete", _listeners: {},
    addEventListener(t, f) { (doc._listeners[t] = doc._listeners[t] || []).push(f); },
    getElementById(id) {
      if (!Object.prototype.hasOwnProperty.call(els, id)) return opts.autoEl === false ? null : (els[id] = makeEl(id));
      return els[id];
    },
    querySelector() { return null; },
  };
  function makeEl(id) {
    const attrs = {};
    return {
      id, innerHTML: "", className: "", style: {}, attrs, hidden: false,
      addEventListener() {},
      setAttribute(k, v) { attrs[k] = String(v); },
      getAttribute(k) { return Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null; },
      removeAttribute(k) { delete attrs[k]; },
      classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
      querySelector() { return null; },
    };
  }
  const win = {
    document: doc,
    location: { origin: "https://politidex.fyi", pathname: opts.pathname || "/", search: "", hash: "", href: "https://politidex.fyi/" },
    history: { replaceState(a, b, url) { calls.replace.push(url); }, pushState() {} },
    _listeners: {},
    addEventListener(t, f) { (win._listeners[t] = win._listeners[t] || []).push(f); },
    setTimeout() { return 0; }, clearTimeout() {},
    URLSearchParams, encodeURIComponent, console,
    openModal(id) { calls.openModal.push(id); win._pdxCurrentProfileId = id; },
    CMP_DATA: opts.roster || {},
    PROFILES: opts.profiles || {},
    _pdxRosterState: "done",
    PDXPublicationFloor: { clears: () => true },
    PDX_PROFILE_ALIAS: opts.aliases || {},
    ACCT_ALIAS: {},
  };
  win.window = win; win.globalThis = win;
  const ctx = vm.createContext(win);
  // Wired the way the document wires it: profile-evidence.js owns PDXProfilePid
  // and person-file.js consults it through window. Reproduced here rather than
  // loaded, because profile-evidence.js is a DOM-coupled module — the ORDER is the
  // part under test (a bridge outranks a stray document under the retired key).
  win.PDXProfilePid = function (id) {
    if (!id) return id;
    const hasRec = (x) => !!(win.PROFILES[x] || win.CMP_DATA[x]);
    const direct = win.PDX_PROFILE_ALIAS[id];
    if (direct && direct !== id && hasRec(direct)) return direct;
    if (hasRec(id)) return id;
    return id;
  };
  new vm.Script(PF_SRC, { filename: "person-file.js" }).runInContext(ctx);
  return { win, calls, doc, els, P: win.PDXPerson };
}

{
  // The real roster identity, out of the same generated index the edge reads, so
  // the two resolvers are compared over the whole table rather than over a sample
  // someone chose.
  const roster = {};
  for (const [id, rec] of Object.entries(IDX.people)) roster[id] = { name: rec.n };
  const app = personFile({ roster, aliases: IDX.personAliases });
  must(app.P && typeof app.P.resolve === "function", "PDXPerson.resolve did not register in the sandbox");

  const disagree = [];
  for (const alias of Object.keys(IDX.personAliases)) {
    const edge = S.canonicalPersonId(alias);
    const browser = app.P.resolve(alias);
    if (edge !== browser) disagree.push(`${alias}: edge=${edge} app=${browser}`);
  }
  eq(disagree.slice(0, 8), [], `the edge and person-file.js resolve all ${Object.keys(IDX.personAliases).length} aliases identically`);

  // Both directions of the two cases the mission names by hand.
  eq(S.canonicalPersonId("mike_lee"), "lee", "edge: mike_lee → lee");
  eq(app.P.resolve("mike_lee"), "lee", "app: mike_lee → lee");
  eq(S.canonicalPersonId("scott_chew"), "chew_h68", "edge: scott_chew → chew_h68");
  eq(app.P.resolve("scott_chew"), "chew_h68", "app: scott_chew → chew_h68");

  // An id nobody carries resolves to NOTHING in the app and to ITSELF at the
  // edge — and those are the same answer differently spelled: neither invents a
  // person, and the edge then finds no record for it and writes no block.
  eq(S.canonicalPersonId("definitely_not_a_politician"), "definitely_not_a_politician",
    "edge: an unknown id passes through unchanged rather than being mapped onto somebody");
  eq(app.P.resolve("definitely_not_a_politician"), "", "app: an unknown id resolves to nobody");

  // canonicalPath follows the resolved id, which is the whole point: one record,
  // one address, whichever spelling arrived.
  eq(canon("/p/mike_lee"), "/p/lee", "an alias address canonicalises to the roster address");
  eq(canon("/p/mike_lee/"), "/p/lee", "…with or without a trailing slash");
  eq(canon("/?p=mike_lee"), "/p/lee", "…and from the ?p= form too");
  eq(canon("/p/lee"), "/p/lee", "the canonical address is its own canonical");
  eq(canon("/p/definitely_not_a_politician"), "/p/definitely_not_a_politician",
    "an unknown pid keeps the address it was cited at — it is not silently repointed");
}

// ═════════════════════════════════════════════════════════════════════════════
section("3 · the served HTML carries the block, in the first bytes, without JS");
// ═════════════════════════════════════════════════════════════════════════════
const EDGE = await (async () => {
  const out = join(mkdtempSync(join(tmpdir(), "crawl-edge-")), "share-preview.mjs");
  execFileSync(
    join(ROOT, "node_modules/.bin/esbuild"),
    [join(ROOT, "netlify/edge-functions/share-preview.ts"), "--bundle", "--platform=node", "--format=esm", `--outfile=${out}`],
    { stdio: ["ignore", "ignore", "inherit"] }
  );
  return import(out);
})();
must(typeof EDGE.default === "function", "share-preview.ts no longer default-exports a handler");

// context.next() is the origin: the real index.html, exactly as the CDN would
// hand it over. Nothing else is stubbed, and fetch is poisoned so a resolver that
// quietly grew a network call on the anonymous person path fails here.
//
// ONE READ IS ALLOWED, AND IT IS NOT THE VOTING RECORD. The block names how many
// positions are on file, the way the page counts them: curated cards plus the
// pipeline positions (stance cards promoted from Evidence Locker items, in the
// database) on keys the curated list lacks. That half is one CDN-cached read,
// GET /api/stated-positions?view=keys, held for minutes in a warm isolate and
// soft on failure. It is answered here from a fixture — never the real network —
// and any OTHER request still counts as a network call on the anonymous path.
const realFetch = globalThis.fetch;
let fetches = 0;
const PIPELINE_FIXTURE = { keys: { lee: ["gun_rights", "tariffs_trade_pipeline_fixture"] }, count: 2 };
let pipelineReads = 0;
globalThis.fetch = async (...a) => {
  const u = String(a[0] && a[0].url ? a[0].url : a[0]);
  if (/\/api\/stated-positions\?view=keys$/.test(u)) {
    pipelineReads++;
    return new Response(JSON.stringify(PIPELINE_FIXTURE), { status: 200, headers: { "content-type": "application/json" } });
  }
  fetches++;
  return realFetch(...a);
};
const ctxNext = {
  next: async () =>
    new Response(INDEX_HTML, { status: 200, headers: { "content-type": "text/html; charset=utf-8" } }),
};
async function serve(path) {
  const res = await EDGE.default(new Request("https://politidex.fyi" + path), ctxNext);
  if (!res) return null; // fail-open passthrough: the page, exactly as it was
  return { status: res.status, html: await res.text() };
}
const blockOf = (html) => {
  const m = html.match(/<header id="pdx-crawl-person"[\s\S]*?<\/header>/);
  return m ? m[0] : "";
};

const LEE = await serve("/p/lee");
must(LEE && LEE.html, "the edge returned nothing for /p/lee — it used to rewrite this path");
{
  const { html } = LEE;
  const block = blockOf(html);
  ok(!!block, "/p/lee ships a crawl block in the served HTML");

  // THE ASSERTION THE MISSION IS WRITTEN AROUND: an <h1> with the name, in the
  // fetched bytes, not after JavaScript.
  has(html, "<h1>Mike Lee</h1>", "/p/lee raw HTML contains an <h1> naming Mike Lee");
  has(html, '<link rel="canonical" href="https://politidex.fyi/p/lee"', "…and canonicalises to its own address");
  has(html, '<meta property="og:url" content="https://politidex.fyi/p/lee"', "…and unfurls on the same address");
  has(html, 'data-pid="lee"', "…and the block names the canonical pid");
  has(html, "<title>Mike Lee", "…and keeps the unique title the previous pass shipped");

  // FIRST BYTES. The block sits immediately after <body>, ahead of every script
  // the shell loads, so a crawler that reads the head of the document and stops
  // has still read who the page is about.
  const bodyAt = html.indexOf("<body");
  const blockAt = html.indexOf('<header id="pdx-crawl-person"');
  const firstScriptAt = html.indexOf("<script", bodyAt);
  ok(blockAt > bodyAt, "the block is inside <body>");
  ok(blockAt < firstScriptAt, "…before the first script in the body, so no JS is needed to reach it");
  ok(blockAt - bodyAt < 1400, `…within the first bytes of the body (${blockAt - bodyAt} chars in)`);
  ok(!/<script/.test(block), "the block itself carries no script");

  // The whole shape, spelled out. A single dropped element here is the difference
  // between a document a crawler can read and a title with nothing behind it.
  has(block, 'id="pdx-crawl-person"', "block: the id the app hides by");
  has(block, "<h1>", "block: an h1");
  has(block, "U.S. Senator", "block: the office");
  has(block, "Utah", "block: the state");
  has(block, "formal voting record on PolitiDex", "block: what the page is");
  has(block, "Person file. Formal record first.", "block: the framing line");
  has(block, 'href="https://politidex.fyi/p/lee"', "block: a link to the canonical address");
  has(block, "Open the full file", "block: …with words a reader can act on");
  has(block, "<section data-pdx-crawl-record>", "block: the formal-record section");
  has(block, "<h2>Formal record</h2>", "block: …named as a record, not as a score");

  // ORDER INSIDE THE BLOCK. The framing sentence says what the file is before the
  // record lines say what is in it, and the link out comes last — so a crawler
  // that truncates the block still gets the framing with the lines it keeps.
  const framedAt = block.indexOf("Person file. Formal record first.");
  const recAt = block.indexOf("<section data-pdx-crawl-record>");
  const outAt = block.indexOf("Open the full file");
  ok(framedAt > 0 && recAt > framedAt, "the record section follows the framing line");
  ok(recAt < outAt, "…and precedes the link out");

  // ONE INSERTION, NOTHING ELSE MOVED. Strip the block (and the style that
  // belongs to it) out of the served document and the body must be byte-identical
  // to index.html's. This is what keeps the SPA's boot sequence intact: the block
  // is a sibling of the shell, not a wrapper around it, and no app markup was
  // rewritten to make room for it.
  const styled = html.match(/<style>#pdx-crawl-person[\s\S]*?<\/header>/);
  must(!!styled, "the injected style+block pair is no longer recognisable to this harness");
  const bodyOf = (h) => h.slice(h.indexOf("<body"));
  eq(bodyOf(html).replace(styled[0], "") === bodyOf(INDEX_HTML), true,
    "the served body is index.html's body plus exactly one insertion — nothing in the app shell moved");

  // Exactly one h1 was added, so the document does not now have two headlines
  // arguing about what it is about.
  const count = (h, re) => (h.match(re) || []).length;
  eq(count(html, /<h1[\s>]/g), count(INDEX_HTML, /<h1[\s>]/g) + 1, "the block adds exactly one h1 to the document");

  eq(fetches, 0, "no network call was made on the anonymous person-file path");
  ok(pipelineReads <= 1, `the pipeline keys were read at most once for the run (${pipelineReads}) — held in the isolate, not re-read per request`);
  // The position count: lee's curated cards, plus the one fixture pipeline key the
  // curated list does not carry ("gun_rights" is curated, so it is not counted —
  // curated always wins on the page, and so here).
  {
    const pos = JSON.parse(R("db/share-stances.json")).positions.lee;
    must(pos && pos.n > 0, "db/share-stances.json no longer carries lee's curated position count");
    const want = pos.n + 1;
    has(block, `data-pdx-crawl-positions="${want}"`, "block: the position count is curated + pipeline on keys the curated list lacks");
    has(block, `${want} documented positions on file.`, "block: …in the page's own words");
    const posAt = block.indexOf("data-pdx-crawl-positions");
    ok(posAt > framedAt && posAt < recAt, "the position count sits between the framing line and the record section");
    ok(/documented positions? on file[^<]*· every claim links to its source|documented positions on file\./.test(html),
       "the share description carries the same count");
  }
}

// ═════════════════════════════════════════════════════════════════════════════
section("4 · one person, one document — whichever spelling arrived");
// ═════════════════════════════════════════════════════════════════════════════
{
  const alias = await serve("/p/mike_lee");
  must(alias && alias.html, "/p/mike_lee returned no rewritten document — the alias hop is not reaching the edge");
  has(alias.html, '<link rel="canonical" href="https://politidex.fyi/p/lee"',
    "/p/mike_lee canonicalises to /p/lee in the tags");
  has(alias.html, '<meta property="og:url" content="https://politidex.fyi/p/lee"', "…including og:url");
  has(alias.html, "<h1>Mike Lee</h1>", "…and names the same person in the crawl block");
  has(alias.html, 'data-pid="lee"', "…under the canonical pid, not the one that was typed");
  has(alias.html, 'data-pdx-crawl-for="/p/mike_lee"',
    "…and stamps the ADDRESS it was generated at, which is the alias the reader arrived on");
  hasnt(blockOf(alias.html), 'href="https://politidex.fyi/p/mike_lee"',
    "the block never advertises the alias as an address to open");

  // Same for the retirement case, which is the one where a stray document under
  // the retired key used to open as a second current file for one seat.
  const chew = await serve("/p/scott_chew");
  must(chew && chew.html, "/p/scott_chew returned no rewritten document");
  has(chew.html, '<link rel="canonical" href="https://politidex.fyi/p/chew_h68"',
    "/p/scott_chew canonicalises to /p/chew_h68");
  has(chew.html, "<h1>Scott Chew</h1>", "…and names one Scott Chew");
  has(chew.html, 'data-pid="chew_h68"', "…under the roster id that holds the formal file");

  // Two spellings, one record: the crawl blocks are identical strings apart from
  // the ADDRESS STAMP, which is by design the one thing that must differ. data-pid
  // says who the block is about (`lee`, both times); data-pdx-crawl-for says which
  // URL it was written for, and it is what lets a client prove the document it
  // received belongs to the address in its own bar without needing the alias table
  // the browser has not loaded yet. Everything a reader or a crawler sees — the
  // h1, the office line, the framing, the record rows, the canonical link — is
  // byte-identical.
  const destamp = (h) => h.replace(/ data-pdx-crawl-for="[^"]*"/g, "");
  const a = blockOf(alias.html), b = blockOf(LEE.html);
  ok(a !== b, "the two addresses stamp themselves differently…");
  eq(destamp(a) === destamp(b), true,
    "…and are otherwise the same crawl block, byte for byte: one person, one document");
  has(b, 'data-pdx-crawl-for="/p/lee"', "the roster address stamps itself too");

  // Spelled out for the record section specifically, because that is the half
  // that is looked up in a table: the snapshot is keyed on the CANONICAL id, so
  // an alias address cannot miss its own record (an alias-keyed lookup would
  // return nothing here and quietly serve a thinner page under a second URL).
  const recordOf = (html) => (html.match(/<section data-pdx-crawl-record>[\s\S]*?<\/section>/) || [""])[0];
  const ar = recordOf(alias.html), br = recordOf(LEE.html);
  ok(!!br, "/p/lee serves a formal-record section at all");
  eq(ar === br, true, "/p/mike_lee serves a byte-identical formal-record section");
}

// ═════════════════════════════════════════════════════════════════════════════
section("5 · the homepage is untouched, and an unknown pid mints nobody");
// ═════════════════════════════════════════════════════════════════════════════
{
  const home = await serve("/");
  eq(home, null, "/ is not a share target — the edge hands the page back exactly as it was");
  has(INDEX_HTML, "<title>PolitiDex | See If Politicians Vote the Way They Talk</title>", "the homepage keeps its own title");
  hasnt(INDEX_HTML, 'id="pdx-crawl-person"', "the homepage document carries no person crawl block of its own");
  hasnt(INDEX_HTML, "<h1>Mike Lee", "…and no person h1");
  hasnt(INDEX_HTML, "data-pdx-crawl-record", "…and no formal-record section: / is not about a person");

  // /index.html is the same document by another name.
  eq(await serve("/index.html"), null, "/index.html is likewise handed back untouched");

  // The record section is scoped to a PERSON address, not written wherever the
  // edge happens to run. Every other path the config matches must be free of it.
  for (const other of ["/", "/index.html", "/issue/box-elder-stratos-data-center", "/b/utah", "/vote/119/house/1"]) {
    const res = await serve(other);
    hasnt(res ? res.html : INDEX_HTML, "data-pdx-crawl-record", `${other} carries no formal-record section`);
  }

  // AN ADDRESS THAT NAMES NOBODY. It must not mint a name, not borrow the
  // homepage's h1 as a person's, and not guess at the nearest roster id — and it
  // must not leave the crawl seam EMPTY either, because an empty seam at the top of
  // a /p/ document is a seam some cache layer fills with the last person file it
  // held. So it gets the GENERIC block: a person file with no name, no office, no
  // state, and zero issue rows.
  const ghost = await serve("/p/definitely_not_a_politician");
  must(ghost && ghost.html, "an unknown pid served no document at all");
  const ghostBlock = blockOf(ghost.html);
  ok(!!ghostBlock, "an unknown pid gets a block of its own rather than an empty seam");
  has(ghostBlock, "data-pdx-crawl-generic", "…marked as the generic one");
  has(ghostBlock, "<h1>Person file</h1>", "…headed as a person file and nobody in particular");
  has(ghostBlock, "record still loading", "…saying what the reader is actually looking at");
  hasnt(ghostBlock, "data-pdx-crawl-record", "…with NO formal-record section");
  hasnt(ghostBlock, "<li>", "…and not one issue row");
  hasnt(ghostBlock, "<ul>", "…not even an empty list");
  hasnt(ghostBlock, 'data-pid="', "…and no pid, because it is about nobody");
  ok(!IDX.people.definitely_not_a_politician && !IDX.personAliases.definitely_not_a_politician,
    "…and nothing in the index answers to it");
  // The head says no profile was found and tells crawlers not to index it.
  has(ghost.html, "<title>Profile not found | PolitiDex</title>",
    "an unknown pid gets the generic not-found title — nothing was invented for it");
  has(ghost.html, '<meta name="robots" content="noindex, follow" data-pdx-unknown-profile />',
    "an unknown pid is not indexed");

  // The same, for an id that is one edit away from a real one. A fuzzy match here
  // would be the worst possible failure: a confident h1 with the wrong person's
  // name on someone else's address.
  for (const ghostly of ["/p/lee_", "/p/mike_leee", "/p/l", "/p/khann", "/p/not_a_real_pid"]) {
    const g = await serve(ghostly);
    must(g && g.html, `${ghostly} served no document`);
    const gb = blockOf(g.html);
    has(gb, "data-pdx-crawl-generic", `${ghostly} produces only the generic block`);
    hasnt(g.html, "<h1>Mike Lee</h1>", `${ghostly} does not borrow a real person's name`);
    hasnt(g.html, "<h1>Ro Khanna</h1>", `${ghostly} does not borrow another real person's name`);
    hasnt(gb, "data-pdx-crawl-record", `${ghostly} carries no formal-record section`);
    hasnt(gb, "<li>", `${ghostly} carries no other member's issue list`);
    hasnt(gb, "U.S. Senator · Utah", `${ghostly} prints no office it cannot vouch for`);
    hasnt(gb, "U.S. Representative · California", `${ghostly} prints no other office either`);
    hasnt(g.html, "Peace Through Strength", `${ghostly} prints nobody's lead issue`);
    has(gb, `data-pdx-crawl-for="${ghostly}"`, `${ghostly} stamps the address it was served at`);
  }

  // A profile opened ON TOP of another surface keeps that surface's document: the
  // head follows what is on screen (it always has), but two surfaces must not both
  // claim the same h1.
  const layered = await serve("/issue/box-elder-stratos-data-center?p=lee");
  if (layered) {
    eq(blockOf(layered.html), "", "a ?p= profile layered on a Spotlight path does not inject a person h1 into the Spotlight's document");
  } else {
    ok(true, "the layered form resolved to nothing and was passed through");
  }
  const queryForm = await serve("/?p=lee");
  if (queryForm) eq(blockOf(queryForm.html), "", "the ?p= form on the homepage document injects no h1 either");
}

// ═════════════════════════════════════════════════════════════════════════════
section("6 · the copy walls the block ships under");
// ═════════════════════════════════════════════════════════════════════════════
{
  const block = blockOf(LEE.html);
  must(!!block, "no block to check the copy of");

  // Nothing in this block may read as a grade, a score or a tally. Each of these
  // is a phrase the app is careful about elsewhere; a crawlable summary is exactly
  // where one would leak into print and be cached by a search engine.
  for (const banned of [
    "Accountability Score", "accountability score", "Direction Match", "direction match",
    "complete ballot", "with party", "against party", "with their party", "grade", "Grade",
    "score", "Score", "%", "verdict", "Verdict", "kept", "broken",
  ]) {
    hasnt(block, banned, `the block does not say ${JSON.stringify(banned)}`);
  }
  ok(!/\d+\s*(%|percent)/i.test(block), "the block prints no percentage");
  ok(!/\b\d+\s*(of|\/)\s*\d+\b/.test(block), "…and no tally");
  // No party letter anywhere: not in the block, and not in the title, the card
  // headline or the meta tags either.
  ok(!/\((R|D|I|L|G)\)/.test(block), "the block carries no party letter");
  ok(!/\((R|D|I|L|G)\)/.test(LEE.html.slice(0, LEE.html.indexOf("</head>"))), "…and the head (title, og, twitter, description) carries none");
  has(LEE.html, "<title>Mike Lee Voting Record &amp; Positions: Words vs. Votes | PolitiDex</title>", "…the title names the person and their voting record without a score");

  // ORDER IS AN ARGUMENT. The formal record is named before Word vs Action,
  // because that is what the file leads with — and Word vs Action is described as
  // the narrow, conditional check it is rather than as a second score.
  const formalAt = block.indexOf("Formal record first");
  const waAt = block.indexOf("Word vs Action");
  ok(formalAt > 0 && waAt > 0, "the block names both the formal record and Word vs Action");
  ok(formalAt < waAt, "the formal record is named FIRST");
  has(block, "only where a stated position exists", "Word vs Action is scoped to where a stated position exists");

  // THE RECORD LINES ARE PATTERNS, NOT CITATIONS. The block prints the shape of
  // the record — a tier, an issue, the two side counts — and never an individual
  // act. A measure number or a "Voted yes on…" in a crawlable block is a specific
  // claim about a specific ballot, cached by a search engine, with no source link
  // next to it and no way for a correction to reach it. The full file, one click
  // away, carries every act with its citation; this block carries none.
  for (const citation of ["Voted ", "Co-sponsored", "roll call", "Roll call", "H.R.", "S.B.", "H.B."]) {
    hasnt(block, citation, `the block cites no individual measure (${JSON.stringify(citation)})`);
  }

  // The heading names a RECORD. "Formal record" is a description of what the lines
  // are; anything in the register of a rating would turn six ordinal facts into a
  // verdict the page never issued.
  has(block, "<h2>Formal record</h2>", "the section is headed as a record");
  for (const notARecord of ["Rating", "rating", "Report card", "report card", "Overall", "Summary score"]) {
    hasnt(block, notARecord, `the record section is not framed as a rating (${JSON.stringify(notARecord)})`);
  }

  // The same walls over a wide sample of real people, not just the one everybody
  // checks. Every 11th person in the index, plus the named cases.
  const ids = Object.keys(IDX.people);
  const sample = ids.filter((_, i) => i % 11 === 0);
  let checked = 0;
  const offenders = [];
  for (const pid of sample) {
    const res = await serve("/p/" + pid);
    if (!res) { offenders.push(`${pid}: no document`); continue; }
    const b = blockOf(res.html);
    if (!b) { offenders.push(`${pid}: no block`); continue; }
    checked++;
    // "Accountability Score" is the banned phrase, and it must be matched as the
    // phrase: two of the app's own shipped issue labels are "🏦 Corporate
    // Accountability" and "🔒 Privacy & Big-Tech Accountability", and a bare
    // /Accountability/i here would flag a legitimate record line as banned copy —
    // failing the test for printing the issue vocabulary correctly.
    if (/%|\bscore\b|accountability score|\((R|D|I|L|G)\)/i.test(b)) offenders.push(`${pid}: banned copy`);

    // THE RECORD LINES, ACROSS THE SAMPLE. Two rules, and the second is the one
    // that matters: a person with nothing readable gets no section at all.
    const rec = (b.match(/<section data-pdx-crawl-record>[\s\S]*?<\/section>/) || [""])[0];
    const items = rec ? rec.match(/<li>[\s\S]*?<\/li>/g) || [] : [];
    if (rec) {
      if (!items.length) offenders.push(`${pid}: an empty record section was printed`);
      if (items.length > 6) offenders.push(`${pid}: ${items.length} record lines (cap is 6)`);
      for (const li of items) {
        const t = li.replace(/<[^>]*>/g, "");
        // Vocabulary, not free text: the tier words the record lane publishes.
        if (!/^(Strongly (supports|opposes)|Mostly (supports|opposes)|Split) · /.test(t)) {
          offenders.push(`${pid}: record line is not a published pattern label (${t})`);
        }
        // A tally is two side counts in the engine's own phrase, or it is absent.
        // Never a ratio, never a denominator, never a percentage.
        const tail = t.split(" · ").slice(2).join(" · ");
        if (tail && !/^\d+ (advanced|actions advanced|actions against)( · \d+ against)?$/.test(tail)) {
          offenders.push(`${pid}: record line tally is not a side count (${tail})`);
        }
      }
      if (!IDX.personRecord || !IDX.personRecord[pid]) offenders.push(`${pid}: printed lines the snapshot does not hold`);
    } else if (IDX.personRecord && IDX.personRecord[pid]) {
      offenders.push(`${pid}: the snapshot holds lines that were not printed`);
    }
    // A clipped district string must not reach an indexable sentence as a
    // mid-word fragment with an unclosed parenthesis.
    const line = (b.match(/<p>([^<]*)<\/p>/) || [])[1] || "";
    if (line.includes("…")) offenders.push(`${pid}: clipped place text (${line})`);
    const opens = (line.match(/\(/g) || []).length, closes = (line.match(/\)/g) || []).length;
    if (opens !== closes) offenders.push(`${pid}: unbalanced parenthesis (${line})`);
    // Presidents and governors are described by their executive record, never a voting record.
    const formalEnd = /(formal voting record|formal executive record) on PolitiDex$$/;
    if (!formalEnd.test(line)) offenders.push(`${pid}: meta line does not end on the formal line`);
    const officeHead = line.split(" · ")[0] || "";
    const isExecOffice = /\b(president|governor)\b/i.test(officeHead) && !/vice[ -]president|lieutenant/i.test(officeHead);
    if (isExecOffice && !line.endsWith("formal executive record on PolitiDex")) offenders.push(`${pid}: executive office still says voting record (${line})`);
    if (!isExecOffice && line.endsWith("formal executive record on PolitiDex")) offenders.push(`${pid}: legislator says executive record (${line})`);
  }
  ok(checked > 50, `the sample is real (${checked} people served a block)`);
  eq(offenders.slice(0, 8), [], "every sampled person's block keeps the copy walls");
}

// ═════════════════════════════════════════════════════════════════════════════
// ── Executive offices: "formal executive record", never "formal voting record" ──
for (const ep of ["trump", "cox", "biden"]) {
  const r = await serve(`/p/${ep}`);
  if (!r) { ok(false, `/p/${ep} served no document`); continue; }
  const b = blockOf(r.html);
  const line = (b.match(/<p>([^<]*)<\/p>/) || [])[1] || "";
  ok(line.endsWith("formal executive record on PolitiDex"), `/p/${ep} meta line names the executive record (${line})`);
  ok(!/formal voting record/.test(b), `/p/${ep} block never says "formal voting record"`);
}
{
  const r = await serve("/p/lee");
  const b = r ? blockOf(r.html) : "";
  ok(/formal voting record on PolitiDex/.test(b), '/p/lee (legislator) keeps "formal voting record"');
}

section("7 · the record lines are the profile brief's own rows");
// ═════════════════════════════════════════════════════════════════════════════
// THE FAILURE THIS SECTION EXISTS TO CATCH. The record lines are baked into
// db/share-index.json at build time, because the alternative is fetching
// /api/voting-record on the anonymous first byte of every crawl of every person
// address. That is the right call and it has a cost: a baked string renders just
// as beautifully when it is stale, when it came from a hand-written fixture, or
// when someone stood up a second pattern engine to produce it. None of those
// failures are visible in the HTML.
//
// So this section does not check the block against the snapshot — it checks the
// block against THE LIVE BRIEF. The real consistency.js, word-action.js and
// voting-record.js are booted in a sandbox, the record lane is seeded from the
// shipped seeds, PDXWordAction.briefHtml() renders the same person's brief, and
// every served <li> must be a row that brief actually prints, tier and counts and
// all. The brief is the page a reader reaches by clicking "Open the full file";
// if the block and that page disagree about somebody's record, one of them is
// lying to a search engine.
{
  const ENGINE_STACK = [
    "cmp-data.js", "politician-stances-core.js", "politician-stances-ext.js", "state-senate-stances.js",
    ...Array.from({ length: 15 }, (_, i) => `state-senate-stances-w${i + 2}.js`),
    "stance-helpers.js", "alignment-tool.js", "acct-spotlight-data.js", "say-vs-do.js",
    "exec-action-data.js", "exec-record.js", "exec-record-ui.js", "consistency.js",
    "voting-record.js", "word-action.js",
  ];
  const win = makeSandbox();
  const ctx = vm.createContext(win);
  for (const f of ENGINE_STACK) vm.runInContext(R(f), ctx, { filename: f });
  win.PROFILES = win.CMP_DATA; // profiles-full.js is not in the sandbox; the roster stands in, as elsewhere
  must(win.PDXWordAction && typeof win.PDXWordAction.briefHtml === "function",
    "PDXWordAction.briefHtml is no longer the brief renderer — this cross-check cannot run");
  must(win.PDXVotingRecord && typeof win.PDXVotingRecord.noteMember === "function",
    "PDXVotingRecord.noteMember is gone — the record lane cannot be seeded offline");

  // The federal lane, from the shipped seeds. This is the same projection
  // scripts/gen-crawl-record.mjs feeds the engines, read here through a SEPARATE
  // boot: agreement between the two is agreement about the engines' output, not a
  // shared cache.
  const corpus = buildCorpus(ROOT);
  must(corpus.byMember.size > 100, `the offline record corpus is real (${corpus.byMember.size} members)`);
  for (const [pid, items] of corpus.byMember) {
    try { win.PDXVotingRecord.noteMember(pid, items); } catch { /* one member's pack is not the run */ }
  }

  // Brief text, flattened the way a reader sees it. The brief prints a row as
  // "<issue> › 🏛 Record <tier> · <counts>", so a served line's three parts must
  // appear there in that arrangement.
  const briefText = (pid) => {
    let html = "";
    try { html = win.PDXWordAction.briefHtml(pid, win.CMP_DATA[pid]) || ""; } catch { html = ""; }
    return html.replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
  };
  const linesOf = (html) => {
    const rec = (html.match(/<section data-pdx-crawl-record>[\s\S]*?<\/section>/) || [""])[0];
    return (rec.match(/<li>[\s\S]*?<\/li>/g) || []).map((li) =>
      li.replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").trim()
    );
  };

  // ── the mission's named subject, line by line ──────────────────────────────
  const leeLines = linesOf(LEE.html);
  ok(leeLines.length >= 3 && leeLines.length <= 6, `/p/lee prints ${leeLines.length} record lines (3–6 expected)`);
  const leeBrief = briefText("lee");
  must(leeBrief.includes("The formal record"), "the brief did not render for lee — the sandbox is not seeded");

  const orphans = [];
  for (const line of leeLines) {
    const parts = line.split(" · ");
    const tier = parts[0], issue = parts[1], counts = parts.slice(2).join(" · ");
    // The brief's own arrangement, quoted. Requiring the ORDER (issue, then the
    // Record eyebrow, then the tier and counts) is what makes this a match against
    // a real row rather than a word search over a long page: the tier and the
    // counts have to belong to that issue.
    const want = `${issue} › 🏛 Record ${tier}${counts ? ` · ${counts}` : ""}`;
    if (!leeBrief.includes(want)) orphans.push(want);
  }
  eq(orphans, [], "every record line /p/lee serves is a row the live brief prints for Mike Lee");
  ok(leeLines.some((l) => /^(Strongly|Mostly) (supports|opposes) · /.test(l)),
    "…including at least one one-sided pattern");

  // ORDER IS THE BRIEF'S ORDER. The brief lists its strongest one-sided reads
  // first and then the rows that ran both ways; the block must not reshuffle them
  // into something that reads like a ranking of its own.
  const firstSplit = leeLines.findIndex((l) => l.startsWith("Split · "));
  const lastSided = leeLines.reduce((acc, l, i) => (l.startsWith("Split · ") ? acc : i), -1);
  ok(firstSplit === -1 || firstSplit > lastSided, "one-sided patterns come before the splits, as in the brief");

  // ── the executive lane reads its own surface ───────────────────────────────
  // consistency.js's roll-call shape returns "0 read" for a president by design,
  // so a block built off the wrong lane would print nothing for the most-crawled
  // person on the site. The brief asks the exec lane first; so must the snapshot.
  const trump = await serve("/p/trump");
  if (trump) {
    const tLines = linesOf(trump.html);
    ok(tLines.length > 0, `/p/trump prints its executive record (${tLines.length} lines)`);
    const tBrief = briefText("trump");
    const tOrphans = tLines.filter((line) => {
      const parts = line.split(" · ");
      const want = `${parts[1]} › 🏛 Record ${parts[0]}${parts.slice(2).length ? ` · ${parts.slice(2).join(" · ")}` : ""}`;
      return !tBrief.includes(want);
    });
    eq(tOrphans, [], "every record line /p/trump serves is a row the live exec brief prints");
  } else {
    ok(false, "/p/trump served no document — the most-crawled person on the site lost its block");
  }

  // ── A THIN FILE PRINTS NOTHING, AND SAYS NOTHING ABOUT IT ──────────────────
  // 472 of the 800 roster records are offices with no roll-call lane (attorneys
  // general, sheriffs, school boards) or files nobody has reviewed yet. Their
  // pages keep their name and their office. What they must never carry is a line
  // announcing the absence: "no pattern on file" reads as a finding about the
  // person, and it is a fact about our curation queue.
  const empties = Object.keys(IDX.people).filter((pid) => !IDX.personRecord[pid]);
  ok(empties.length > 50, `the index really holds unreviewed files (${empties.length})`);
  const thin = await serve("/p/" + empties[0]);
  must(thin && thin.html, `/p/${empties[0]} served no document`);
  const thinBlock = blockOf(thin.html);
  ok(!!thinBlock, `an unreviewed file still gets its identity block (${empties[0]})`);
  has(thinBlock, "<h1>", "…with a name");
  hasnt(thinBlock, "data-pdx-crawl-record", "…and no formal-record section at all");
  hasnt(thinBlock, "<ul>", "…not an empty list");
  for (const excuse of ["No pattern", "no pattern", "Not enough", "not enough", "No record", "no record", "unreviewed", "Thin"]) {
    hasnt(thinBlock, excuse, `…and no note about the absence (${JSON.stringify(excuse)})`);
  }

  // Also true of the engine's own answer: a pid the engines read nothing for must
  // be ABSENT from the snapshot rather than present with an empty list, because
  // that difference is what tells the edge to omit the section.
  const emptyLists = Object.entries(IDX.personRecord).filter(([, v]) => !Array.isArray(v) || !v.length).map(([k]) => k);
  eq(emptyLists, [], "the snapshot holds no empty entries — absence is expressed by absence");

  // ── the snapshot is a census, not a demo ──────────────────────────────────
  // One hand-checked senator would pass every assertion above. These pin the
  // SCALE: both lanes present, at scale, keyed the way the edge looks them up.
  const snap = IDX.personRecord;
  ok(Object.keys(snap).length > 250, `the snapshot covers the reviewed roster (${Object.keys(snap).length} people)`);
  const total = Object.values(snap).reduce((n, v) => n + v.length, 0);
  ok(total > 1200, `…with real depth (${total} lines)`);
  ok(Object.values(snap).every((v) => v.length <= 6), "no person carries more than 6 lines");
  // The Utah legislature is a SEPARATE lane in the generator (the three shipped
  // Utah floor/committee feeders, assembled the way scripts/vr-utah-fpi.mjs
  // assembles them). A federal-only snapshot would still pass everything above, so
  // the state seats are counted on their own: 82 of the 88 Utah legislators on the
  // roster carry lines, and a collapse to zero means a feeder stopped being read.
  const utah = Object.keys(snap).filter((pid) => /Utah State (Representative|Senator)/.test(IDX.people[pid]?.o || ""));
  ok(utah.length > 50, `the Utah lane is in the snapshot (${utah.length} state legislators) — its seeds are read, not skipped`);
  const aliasKeyed = Object.keys(snap).filter((pid) => IDX.personAliases[pid]);
  eq(aliasKeyed, [], "every snapshot key is a canonical roster id, never an alias");
  const strays = Object.keys(snap).filter((pid) => !IDX.people[pid]);
  eq(strays, [], "…and every snapshot key is a person the index holds");

  // The vocabulary, over the WHOLE table rather than over a sample: the labels are
  // the record lane's published tiers, and nothing here is a percentage or a total.
  const tiers = new Set();
  const badTally = [];
  for (const [pid, rows] of Object.entries(snap)) {
    for (const row of rows) {
      tiers.add(row.p);
      if (row.c && !/^\d+ (advanced|actions advanced|actions against)( · \d+ against)?$/.test(row.c)) {
        badTally.push(`${pid}: ${row.c}`);
      }
      if (/%|percent|\bscore\b/i.test(`${row.p} ${row.i} ${row.c || ""}`)) badTally.push(`${pid}: scored copy`);
    }
  }
  eq([...tiers].sort(), ["Mostly opposes", "Mostly supports", "Split", "Strongly opposes", "Strongly supports"],
    "the snapshot speaks only the record lane's published tiers");
  eq(badTally.slice(0, 6), [], "every tally in the snapshot is a side count, and nothing is scored");
}

// ═════════════════════════════════════════════════════════════════════════════
section("8 · the SPA still boots, and the block yields to the live file");
// ═════════════════════════════════════════════════════════════════════════════
{
  // The two path patterns must agree, or the edge writes a block on an address the
  // app will not adopt (or the reverse).
  has(PF_SRC, "/^\\/p\\/([A-Za-z0-9_]+)\\/?$/", "person-file.js still matches /p/<pid> with the pinned pattern");
  has(SP_SRC, "/^\\/p\\/([A-Za-z0-9_]+)\\/?$/", "…and the edge scopes the block to the same pattern");

  const roster = { lee: { name: "Mike Lee", office: "U.S. Senator", state: "Utah" } };
  const app = personFile({ roster, aliases: IDX.personAliases, pathname: "/p/mike_lee" });

  // ADOPTION STILL WORKS. A cold arrival on the alias address opens the canonical
  // file and stamps the canonical address — the behaviour the block must not cost.
  const adopted = app.P.adopt();
  eq(adopted, "lee", "a cold /p/mike_lee arrival still adopts and opens the person file");
  eq(app.calls.openModal, ["lee"], "…through the one funnel, on the canonical id");
  ok(String(app.calls.replace[0] || "").endsWith("/p/lee"), `…and stamps the canonical address (got ${JSON.stringify(app.calls.replace[0])})`);

  // AND THE BLOCK GETS OUT OF THE WAY. Hidden, not removed: a rendering crawler
  // that reads the document after scripts run still finds it, and the reader sees
  // the file instead of a summary of the file sitting above the app.
  const node = app.els["pdx-crawl-person"];
  must(node, "person-file.js never looked for the crawl node — crawlDone() is not being called");
  eq(node.hidden, true, "opening the live file hides the crawl block");
  eq(node.style.display, "none", "…belt and braces, with an inline display the block's own style cannot beat");
  has(PF_SRC, "function crawlDone", "person-file.js owns the hide, in a named function");
  has(PF_SRC, "try { crawlDone(); } catch (e) {}", "…called in a guard, so it can never take an open down with it");

  // The block is not removed from the DOM, and the app does not depend on it: an
  // arrival with NO block present (every address except /p/<pid>) must behave
  // exactly the same.
  const bare = personFile({ roster, aliases: IDX.personAliases, pathname: "/p/lee", autoEl: false });
  eq(bare.P.adopt(), "lee", "an arrival with no crawl block in the document adopts just the same");

  // AN UNRESOLVED ARRIVAL KEEPS ITS BLOCK. There is no live file to supersede it,
  // so hiding it would leave the reader with the app shell and nothing that names
  // what they asked for. The edge now writes a GENERIC block on that address (see
  // section 5), which is exactly the thing worth keeping: it says what the page is
  // and names nobody. This pins the app half — it hides only on a successful open.
  const ghost = personFile({ roster, aliases: IDX.personAliases, pathname: "/p/definitely_not_a_politician" });
  eq(ghost.P.adopt(), "", "an unresolvable arrival opens nothing");
  eq(ghost.els["pdx-crawl-person"], undefined, "…and nothing hid a block it never opened over");

  // The style the block ships is scoped to the block. A rule that reached the app
  // would be a layout change smuggled in as an SEO fix.
  const styleBlock = LEE.html.match(/<style>(#pdx-crawl-person[\s\S]*?)<\/style>/);
  must(styleBlock, "the block's inline style is no longer recognisable to this harness");
  const selectors = styleBlock[1].split("}").map((s) => s.split("{")[0].trim()).filter(Boolean);
  eq(selectors.filter((s) => !s.startsWith("#pdx-crawl-person")), [],
    "every rule the block ships is scoped to #pdx-crawl-person");
  has(styleBlock[1], "#pdx-crawl-person[hidden]", "…including the rule that lets the app hide it");
}

// ═════════════════════════════════════════════════════════════════════════════
section("8b · /p/<pid> is THAT person in the first HTML — never another member's");
// ═════════════════════════════════════════════════════════════════════════════
// THE LIVE DEFECT THIS SECTION IS THE CONTRACT ON (Colt, 2026-08-30).
//
// https://politidex.fyi/p/khanna printed, in its FIRST HTML, before any script
// finished:
//
//     U.S. Senator · Utah
//     Strongly opposes · Peace Through Strength · 0 advanced · 7 against
//     Strongly supports · Tough on Crime …
//
// That is Mike Lee's formal record on Ro Khanna's address. After the roster loaded
// the modal corrected itself to Ro Khanna (CA House) — which is the worst shape a
// bug of this kind can take: a crawler and a slow phone both read the wrong person
// and never see the correction.
//
// Section 3 already proved /p/lee is Lee's. That is not the same claim as this one.
// This section is about the pairs: two addresses, served independently, must not
// share an office line, a lead issue, or a single record row that belongs to only
// one of them. It is written as fixtures over the rendered first HTML — the same
// bytes the reporter read with view-source — because every layer that got this
// wrong (a shell cache serving one body for all 800 URLs) was invisible to a test
// that only ever asked for one address.
{
  const KHANNA = await serve("/p/khanna");
  must(KHANNA && KHANNA.html, "/p/khanna served no document");

  const officeLine = (html) => {
    const b = blockOf(html);
    return (b.match(/<p>([^<]*formal voting record on PolitiDex)<\/p>/) || [])[1] || "";
  };
  const rowsOf = (html) => {
    const rec = (html.match(/<section data-pdx-crawl-record>[\s\S]*?<\/section>/) || [""])[0];
    return (rec.match(/<li>[\s\S]*?<\/li>/g) || []).map((li) =>
      li.replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").trim()
    );
  };
  // The count of a needle in index.html is the BASELINE: the shell carries its own
  // inline seed data (the finance showcase names two Utah senators by office), so
  // "the document does not contain this string" is the wrong question. "The document
  // contains no MORE of this string than the shell already did" is the right one —
  // it is exactly the assertion that the injection added it.
  const count = (h, n) => h.split(n).length - 1;
  const addedNone = (html, needle, m) =>
    eq(count(html, needle), count(INDEX_HTML, needle), `${m} (baseline ${count(INDEX_HTML, needle)})`);

  // ── /p/khanna is Ro Khanna ────────────────────────────────────────────────
  has(KHANNA.html, "<h1>Ro Khanna</h1>", "/p/khanna's first HTML names Ro Khanna");
  eq(officeLine(KHANNA.html), "U.S. Representative · California · formal voting record on PolitiDex",
    "…with Khanna's own office line");
  has(KHANNA.html, 'data-pid="khanna"', "…under Khanna's pid");
  has(KHANNA.html, 'data-pdx-crawl-for="/p/khanna"', "…stamped with the address it was generated at");

  // The reported sentence, verbatim, and the rows that came with it.
  const kBlock = blockOf(KHANNA.html);
  hasnt(kBlock, "U.S. Senator · Utah", "/p/khanna's block does not say “U.S. Senator · Utah”");
  hasnt(kBlock, "Mike Lee", "…and does not name Mike Lee");
  // WHOSE ROW IS IT. This pair used to be fingerprinted on three chip names and one
  // tally typed in as literals, which held only while the two records happened to
  // share no issue key. Federal wave F7 ended that: the District of Columbia bills
  // gave Ro Khanna a Tough on Crime row of his very own, and the Senate war-powers
  // rolls moved Lee's lead line off Peace Through Strength — so the literals started
  // failing on a document that was correct. A fixture that has to be retyped after
  // every densification wave is testing the wave, not the property. The fingerprints
  // are therefore READ FROM THE SHIPPED SNAPSHOT the edge itself serves: the lines
  // that belong to one of these two records and not the other must never appear
  // under the other's address, whatever this month's chips happen to be.
  // The snapshot holds the raw label; the served document holds it escaped, the same
  // way recordSection() writes it, so the needle is escaped before it is counted.
  const esc = (t) => t.replace(/&/g, "&amp;");
  const lineOf = (r) => [r.p, r.i, r.c].filter(Boolean).join(" · ");
  const snapOf = (pid) => (IDX.personRecord[pid] || []).map(lineOf);
  const LEE_LINES = snapOf("lee"), KHANNA_LINES = snapOf("khanna");
  const leeOnly = LEE_LINES.filter((l) => !KHANNA_LINES.includes(l));
  const khannaOnly = KHANNA_LINES.filter((l) => !LEE_LINES.includes(l));
  ok(LEE_LINES.length >= 4 && KHANNA_LINES.length >= 4,
    `both records are in the snapshot to be confused with each other (${LEE_LINES.length} / ${KHANNA_LINES.length} lines)`);
  ok(leeOnly.length >= 4 && khannaOnly.length >= 4,
    `…and they disagree on enough lines for the mix-up to be visible (${leeOnly.length} / ${khannaOnly.length} unshared)`);

  addedNone(KHANNA.html, esc(LEE_LINES[0]), "/p/khanna's document adds none of Lee's lead row");
  const kRows = rowsOf(KHANNA.html);
  ok(kRows.length >= 3, `/p/khanna prints its own record rows (${kRows.length})`);
  eq(kRows.filter((r) => leeOnly.includes(r)), [],
    "…and not one row off Mike Lee's record");

  // ── /p/lee is Mike Lee, and only Mike Lee ─────────────────────────────────
  has(LEE.html, "<h1>Mike Lee</h1>", "/p/lee's first HTML names Mike Lee");
  eq(officeLine(LEE.html), "U.S. Senator · Utah · formal voting record on PolitiDex",
    "…with Lee's own office line");
  const lBlock = blockOf(LEE.html);
  eq(rowsOf(LEE.html)[0], LEE_LINES[0], "/p/lee's block leads on the row the shipped snapshot leads with");
  has(lBlock, LEE_LINES[0].split(" · ")[2] || "—", "…with that row's own tally");
  hasnt(lBlock, "Ro Khanna", "/p/lee's block does not name Ro Khanna");
  hasnt(lBlock, "U.S. Representative · California", "…and does not print Khanna's office");
  const lRows = rowsOf(LEE.html);
  eq(lRows.filter((r) => khannaOnly.includes(r)), [],
    "…and not one row off Ro Khanna's record");

  // ── THE PAIR, STATED AS THE UNIQUENESS RULE ───────────────────────────────
  // Two pids → two different office lines and two different lead issues. This is
  // the assertion the defect would have failed at any layer: one body served under
  // two URLs makes both of these equal.
  ok(officeLine(LEE.html) !== officeLine(KHANNA.html), "two pids, two different office lines");
  const leadOf = (rows) => (rows[0] || "").split(" · ")[1] || "";
  ok(leadOf(lRows) && leadOf(kRows) && leadOf(lRows) !== leadOf(kRows),
    `two pids, two different lead issues (${leadOf(lRows)} vs ${leadOf(kRows)})`);
  eq(kBlock === lBlock, false, "…and two different crawl blocks");

  // ── ALIAS: /p/mike_lee IS LEE'S, SAME AS /p/lee ───────────────────────────
  const mikeLee = await serve("/p/mike_lee");
  must(mikeLee && mikeLee.html, "/p/mike_lee served no document");
  has(mikeLee.html, "<h1>Mike Lee</h1>", "/p/mike_lee's first HTML is Mike Lee's");
  eq(officeLine(mikeLee.html), officeLine(LEE.html), "…the same office line /p/lee serves");
  eq(rowsOf(mikeLee.html), lRows, "…and the same record rows, row for row");
  hasnt(blockOf(mikeLee.html), "Ro Khanna", "…and it is not somebody else's file under an alias");

  // ── WIDER THAN TWO. Uniqueness across a real slice of the roster, because a
  // fixture pair can be made to pass by two hardcoded strings. Every person with a
  // record in the snapshot in this sample must serve an office line and a lead
  // issue that belong to THEM, and the set of (office line, lead issue) pairs must
  // not collapse onto one value.
  const withRecord = Object.keys(IDX.personRecord).filter((_, i) => i % 23 === 0).slice(0, 14);
  ok(withRecord.length >= 8, `the uniqueness sample is real (${withRecord.length} people)`);
  const seen = [];
  const wrong = [];
  for (const pid of withRecord) {
    const res = await serve("/p/" + pid);
    if (!res) { wrong.push(`${pid}: no document`); continue; }
    const b = blockOf(res.html);
    if (!b.includes(`data-pid="${pid}"`)) wrong.push(`${pid}: block is not stamped with this pid`);
    if (!b.includes(`data-pdx-crawl-for="/p/${pid}"`)) wrong.push(`${pid}: block is not stamped with this address`);
    if (!b.includes(`<h1>${IDX.people[pid].n.replace(/&/g, "&amp;")}</h1>`)) wrong.push(`${pid}: h1 is not this person`);
    // The rows served are the rows the snapshot holds for THIS pid, and no other
    // person's. Compared as a set against the snapshot, which is keyed canonically.
    const want = IDX.personRecord[pid].map((r) => [r.p, r.i, r.c].filter(Boolean).join(" · "));
    const got = rowsOf(res.html);
    if (JSON.stringify(got) !== JSON.stringify(want)) wrong.push(`${pid}: rows are not this person's`);
    seen.push(`${officeLine(res.html)}||${leadOf(got)}`);
  }
  eq(wrong.slice(0, 6), [], "every sampled address serves its own person's identity and its own person's rows");
  ok(new Set(seen).size > 1, `the sample's (office, lead issue) pairs are not one repeated value (${new Set(seen).size} distinct)`);
}

// ═════════════════════════════════════════════════════════════════════════════
section("8c · no cache layer may serve one person's document at another's address");
// ═════════════════════════════════════════════════════════════════════════════
// WHERE THE LIVE DEFECT ACTUALLY LIVED. Section 8b proves the edge builds the right
// document; it always did. The wrong document was served by sw.js, whose navigation
// handler wrote EVERY document to the single '/' shell key and read that key for
// every address:
//
//     const cached = (await cache.match(req)) || (await cache.match('/'));
//     if (res && res.ok) cache.put('/', res.clone());
//
// So a visit to /p/lee turned the '/' entry into Lee's document, and the next
// /p/khanna navigation was served it — Lee's office, Lee's record rows, on Khanna's
// address — until the roster loaded and the modal corrected itself. The homepage
// got Lee's header too.
//
// This section pins the two halves of the repair: the SERVICE WORKER keys a cached
// document by the address it was generated at, and the DOCUMENT proves its own
// identity before it is believed (index.html's inline guard, run before the first
// paint). Read as source, because the alternative is a browser.
{
  const SW = R("sw.js");

  // ── the worker keys a document by its address ─────────────────────────────
  const nav = SW.slice(SW.indexOf("async function handleNavigate"), SW.indexOf("async function handleStatic"));
  must(nav.includes("cache.match"), "sw.js's handleNavigate is no longer recognisable to this harness");

  has(SW, "function navDocKey", "sw.js derives a cache key from the navigation's address");
  has(SW, "const PERSON_NAV_RE = /^\\/p\\/([A-Za-z0-9_]+)\\/?$/",
    "…recognising a person address with the same pattern the edge and the app use");
  // SPELLED TWO WAYS, ONE KEY. This read `return '/p/' + person[1]` verbatim until
  // the sentinel guard landed: /p/null is not a person and must not evict a real
  // file, so the return became a ternary and the literal pin went red against code
  // that still does precisely what this line is about. The claim is that a person
  // address gets a key of its OWN, which is the key expression — asserted wherever
  // in the return it now sits, and then the gate asserted separately.
  ok(/'\/p\/' \+ person\[1\]/.test(SW), "…and giving a person address a key of its own");
  ok(/return '\/p\/' \+ person\[1\]/.test(SW)
     || /\?\s*''\s*:\s*'\/p\/' \+ person\[1\]/.test(SW),
    "…by that route and no other: either unconditionally, or with '' — serve the shell, " +
    "store nothing — for a sentinel that only looks like a person");

  // THE REGRESSION, NAMED. Neither of the two lines that caused it may come back.
  ok(!/cache\.put\('\/', res/.test(nav),
    "handleNavigate never writes a navigation's document to the '/' key — that is what poisoned the shell");
  ok(!/cache\.match\(req\)/.test(nav),
    "…and no longer reads a document by the raw request while falling back to '/' for every miss");

  // The '/' key is written by the homepage document and by nothing else.
  ok(/url\.pathname === '\/' \|\| url\.pathname === '\/index\.html'/.test(SW),
    "only / and /index.html map to the '/' key");
  ok(/&& !url\.search/.test(SW),
    "…and only without a query, so an address whose head the edge rewrites cannot become the homepage entry");

  // A person address with no entry of its own must reach the NETWORK, not borrow
  // '/'. The fallback to the shell exists, and it is after the network.
  // TWO SPELLINGS AGAIN, AND FOR GOOD REASONS BOTH TIMES. `cache.match('/')` became
  // `shell.match('/')` when a person document moved to RUNTIME_CACHE: on a person
  // navigation `cache` IS the runtime cache, so the shell fallback had to name the
  // shell handle to keep reaching the precached document. And `const cached` became
  // `let cached`, because the refusal that drops a poisoned '/' entry has to be able
  // to put down what it just read. Neither edit touches the order or the key this
  // section is about, so both readings are accepted and the ORDER is what is asserted.
  const netAt = nav.indexOf("const res = await network");
  const shellAt = Math.max(nav.indexOf("cache.match('/')"), nav.indexOf("shell.match('/')"));
  ok(netAt > 0 && shellAt > netAt,
    "a cold person address goes to the network first, and only falls back to the shell when that fails");
  ok(/(?:const|let) cached = key \? await cache\.match\(key\) : null/.test(nav),
    "…and a cached document is only ever read from this address's own key");

  // The shell is dropped outright on this deploy, because the poisoned '/' entry
  // is already on devices and neither fix can reach into it.
  const ver = (SW.match(/const CACHE_VERSION = '(v\d+)'/) || [])[1];
  must(ver, "sw.js no longer declares CACHE_VERSION");
  ok(Number(ver.slice(1)) >= 94,
    `sw: CACHE_VERSION is ${ver} — the v93 shell holds a person document under the '/' key on every ` +
    `device that ever opened a /p/ link, and only a rename deletes it`);

  // Person documents are the whole app shell each, so they are capped rather than
  // accumulated. Correctness is the KEY; this is the storage manners.
  has(SW, "PERSON_DOC_LIMIT", "sw.js caps how many person documents it keeps");
  has(SW, "async function prunePersonDocs", "…with a prune that only ever deletes person-document keys");

  // ── the document proves its own identity, before the first paint ──────────
  const bodyAt = INDEX_HTML.indexOf("<body");
  const guardAt = INDEX_HTML.indexOf("data-pdx-crawl-for", bodyAt);
  ok(guardAt > bodyAt, "index.html carries a crawl-header guard inside <body>");
  const firstFileScript = INDEX_HTML.indexOf("<script src=", bodyAt);
  ok(guardAt < firstFileScript,
    "…inline and ahead of every script FILE the shell loads, so it runs before the header can paint");
  const guard = INDEX_HTML.slice(INDEX_HTML.lastIndexOf("<script>", guardAt), INDEX_HTML.indexOf("</script>", guardAt));
  has(guard, "getElementById('pdx-crawl-person')", "the guard reads the crawl header the edge injected");
  has(guard, "stamp===here", "…compares its stamp to the address in the bar");
  has(guard, "data-pdx-crawl-generic", "…and marks what is left as generic");
  has(guard, "removeAttribute('data-pid')", "…dropping the pid it can no longer vouch for");
  has(guard, "<h1>Person file</h1>", "…replacing the whole header with the generic wording");
  ok(!/<li>|<ul>/.test(guard), "…which contains no issue row and no list");
  has(guard, "catch(e){}", "…and fails silent, so it cannot cost the page its boot");
  // The guard replaces the header WHOLESALE (innerHTML), which is what guarantees
  // the record section goes with it — there is no selective removal to get wrong.
  has(guard, "el.innerHTML=", "the guard replaces the header's contents outright");

  // The guard's escape hatch is the stamp, and the stamp comes from the edge. Both
  // halves have to exist or the guard would wipe every correct block it sees.
  has(SP_SRC, "data-pdx-crawl-for", "the edge stamps the address it generated the block at");
  has(LEE.html, 'data-pdx-crawl-for="/p/lee"', "…on a real person's document");

  // And the app half is unchanged in the one way that matters: person-file.js still
  // hides the block on a successful open, and still leaves it alone otherwise.
  has(PF_SRC, "function crawlDone", "person-file.js still owns the hide");
}

// ═════════════════════════════════════════════════════════════════════════════
section("9 · the engines did not move");
// ═════════════════════════════════════════════════════════════════════════════
// This pass is a document-shape change. It has no business anywhere near the
// arithmetic, so the arithmetic is pinned by content hash against HEAD rather than
// by argument. Direction Match, the formal-pattern engines, the packs, the mappings
// and the roster itself must be byte-identical.
//
// The baseline is read through `git show`; this file never reaches into the .git
// directory itself. If git is unavailable the section reports that rather than
// passing quietly.
{
  // stance-helpers.js used to sit in this list. It is pinned at a SEAM further
  // down instead — same discipline as voting-record.js and consistency.js: the
  // one span a later pass touched is cut out by anchors unique on both sides and
  // argued line by line, and the rest of the file is still compared byte for
  // byte. Nothing was loosened; one span moved from "forbidden" to "stated".
  // alignment-tool.js came off this list for the issue-family pass (v109) and is pinned
  // as a REGION immediately below, on the same terms and for the same reason as the spans
  // above: CORE_NATIONAL_ISSUES, the site's only issue taxonomy and declared in that file
  // directly below ISSUE_MAP, named a parent for 97 of the 121 published keys and left 24
  // with none — labels, chips and record ledgers with no branch to sit on. A blanket hash
  // on the file forbids finishing the table, and the only other place to finish it would
  // have been a second taxonomy. What THIS suite has at stake is that the crawl block
  // never reached the arithmetic, and every piece of the arithmetic — ISSUE_MAP, the
  // weights, the scope notes, the alignment engine — is in the half still compared byte
  // for byte. Nothing was loosened; one region moved from "forbidden" to "stated".
  // issue-colors.js came off this list for the record-first card pass (v111) and is
  // pinned at TWO SEAMS immediately below, on the same terms as the spans above. The
  // reason is the same one that took stance-helpers.js off it: the file is the site's
  // only issue-colour table, and the pass had to colour a homepage card row with the
  // SAME token the person file's topic tree prints for that key. The brief did that by
  // hand-assembling `isCore() ? styleFor() : ''` at its own mount, and two other
  // surfaces had written the same three lines privately — so a fourth private copy was
  // the alternative to naming it once, and four private copies cannot promise "byte for
  // byte". The colour table itself, every hex in it, getIssueColor(), styleFor(),
  // isCore() and cssText() are all in the half still compared byte for byte.
  // publication-floor.js LEFT THIS LIST in the generator-cleanup pass that taught
  // the floor to count pipeline positions (stance cards promoted from Evidence
  // Locker items) as stated positions, on the page's own terms. That is a change
  // of source, not of rule: MIN_CITED_POSITIONS and the three doors are pinned by
  // scripts/test-sitemap-floor.mjs, which also runs the floor against the sitemap.
  const ENGINES = [
    "say-vs-do.js", "exec-record.js",
    "netlify/lib/vr-pack.ts", "netlify/lib/vr-normalize.ts", "db/issue-keys.json",
  ];
  const sha = (s) => createHash("sha256").update(s).digest("hex").slice(0, 16);
  // THE PUBLIC HOSTNAME IS NORMALISED OUT BEFORE HASHING. What this wall promises is
  // that the ENGINES did not move — Direction Match, the packs, the mappings. The one
  // thing in say-vs-do.js that is not engine is the share address it bakes in, and when
  // the site collapsed onto a single public origin that address changed host and nothing
  // else. Hashing the raw bytes read that as an engine edit, which is a true observation
  // about the wrong question. deOrigin (scripts/v103-chrome-seams.mjs) asks the question
  // this block is named after; every other byte of every listed file is still hashed.
  let compared = 0;
  const moved = [];
  for (const f of ENGINES) {
    let head;
    try {
      head = execFileSync("git", ["show", `HEAD:${f}`], { cwd: ROOT, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
    } catch { continue; }
    compared++;
    // The accountability stances pass's three declared keys (v103-chrome-seams.mjs)
    // are a vocabulary addition, not an engine edit; everything else still hashes.
    // Set aside on both sides: HEAD may itself carry a declared vocabulary pass.
    if (sha(deOrigin(withoutAccountabilityVocab(f, head))) !== sha(deOrigin(withoutAccountabilityVocab(f, R(f))))) moved.push(f);
  }
  if (!compared) {
    console.log("      (no git baseline available — engine byte-identity not checked in this environment)");
  } else {
    ok(compared >= 5, `the engine set was read from HEAD (${compared} files)`);
    eq(moved, [], "Direction Match, the formal-pattern engines, the packs and the mappings are byte-identical to HEAD");
  }
  // ── issue-colors.js: PINNED EVERYWHERE EXCEPT THE SHARED CHIP SKIN ──────────
  {
    const IC_NOW = R("issue-colors.js");
    let headIC = null;
    try {
      headIC = execFileSync("git", ["show", "HEAD:issue-colors.js"], { cwd: ROOT, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
    } catch { headIC = null; }
    if (!headIC) {
      console.log("      (no git baseline available — issue-colors.js shape not checked in this environment)");
    } else {
      const ia = carveSeams(headIC, IC_SEAMS, "HEAD", "issue-colors.js", must);
      const ib = carveSeams(IC_NOW, IC_SEAMS, "now", "issue-colors.js", must);
      eq(sha(ia.pinned), sha(ib.pinned),
        "issue-colors.js is byte-identical to HEAD everywhere outside the shared chip skin and its export — " +
        "CORE_ISSUE_COLORS, every hex in it, the alias resolution, styleFor(), isCore() and cssText() did not move");
      ok(ib.pinned.length > IC_NOW.length * 0.9,
        `the carve is a seam, not a hole: ${ib.pinned.length} of ${IC_NOW.length} bytes are still pinned`);
      // The seam adds a name; it may not add a colour, a key or a second opinion
      // about which keys are coloured at all.
      assertIssueColorsSeams(ib.bodies, { has, ok });
      eq([...ib.bodies[0].matchAll(/^  function ([A-Za-z_]+)\(/gm)].map((m) => m[1]).join(","),
        "isCore,skin",
        "the chip-skin seam declared a function other than the helper itself");
    }
  }
  {
    let head = null;
    try {
      head = execFileSync("git", ["show", "HEAD:alignment-tool.js"], { cwd: ROOT, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
    } catch { head = null; }
    if (head !== null) assertParentTableIsTheOnlyMove({ ok, eq }, head, R("alignment-tool.js"), "the crawl block");
    else console.log("      (no git baseline available — the parent table was not checked in this environment)");
  }

  // ── cmp-data.js: CARVED OUT, ROW BY ROW, FOR THE SAME REASON AS _DOS_MECH ────
  // A blanket hash on the roster forbids exactly the pass this check should survive:
  // admitting a member. Roster wave federal_roster_r1_sep2026 adds 308 rows because the
  // House corpus held 7,298 recorded positions the fail-closed ingest had to skip for want
  // of a roster slug — a person with no file is a vote with nowhere to go, and the only
  // repair is a file. So the roster is pinned STRUCTURALLY rather than by hash, which for
  // this section's purpose is the stronger of the two: it is the ROWS that feed Direction
  // Match and the formal-pattern engines, not the bytes around them.
  //
  //   · nobody HEAD had may be removed, and HEAD's order must survive;
  //   · every row HEAD had must be identical field for field, EXCEPT the named
  //     corrections below; and
  //   · anything added must be inert — score null, kept/broken/pending 0, no issues.
  //
  // NAMED CORRECTIONS. rfine: Randy Fine's record still described him as a Florida state
  // representative and candidate. He won the FL-06 special election in April 2025 and has
  // been a sitting U.S. Representative since — he is in the Clerk's MemberData.xml at FL06
  // and casts votes in this corpus. `office` and `state` were corrected to the seat he
  // actually holds. His score, his kept/broken/pending counts and his stances were not
  // touched, which is why this is a label correction and not a rescore.
  const CMP_CORRECTIONS = {
    rfine: new Set(["office", "state"]),
  };
  {
    const bootCmp = (src) => {
      const w = makeSandbox();
      const c = vm.createContext(w);
      try { vm.runInContext(src, c, { filename: "cmp-data.js" }); } catch { return null; }
      return w.CMP_DATA || null;
    };
    let headSrcCmp = null;
    try { headSrcCmp = execFileSync("git", ["show", "HEAD:cmp-data.js"], { cwd: ROOT, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 }); }
    catch { /* no baseline here */ }
    const now = bootCmp(R("cmp-data.js"));
    if (!ok(!!now, "cmp-data.js does not boot")) { /* nothing further to say */ }
    else if (!headSrcCmp) console.log("      (no git baseline for cmp-data.js — the roster carve-out is unchecked)");
    else {
      const head = bootCmp(headSrcCmp);
      if (ok(!!head, "HEAD's cmp-data.js does not boot — the roster carve-out is unchecked")) {
        const headPids = Object.keys(head);
        const gone = headPids.filter((pid) => !now[pid]);
        eq(gone.join(", "), "", `the roster lost ${gone.length} record(s) — a pass may add a person, never drop one`);
        eq(Object.keys(now).filter((pid) => head[pid]).join("|"), headPids.join("|"),
          "the roster reordered the records HEAD already had");
        const drifted = [];
        for (const pid of headPids) {
          const a = head[pid], b = now[pid]; if (!b) continue;
          const allowed = CMP_CORRECTIONS[pid] || new Set();
          for (const f of new Set([...Object.keys(a), ...Object.keys(b)])) {
            if (allowed.has(f)) continue;
            if (JSON.stringify(a[f]) !== JSON.stringify(b[f])) drifted.push(`${pid}.${f}`);
          }
        }
        eq(drifted.join(", "), "", `${drifted.length} field(s) moved on a record HEAD already had, outside the named corrections`);
        // A correction that quietly moved a judged number is not a correction.
        for (const pid of Object.keys(CMP_CORRECTIONS)) {
          if (!head[pid] || !now[pid]) continue;
          for (const f of ["score", "kept", "broken", "pending", "issues"])
            eq(JSON.stringify(now[pid][f]), JSON.stringify(head[pid][f]),
              `${pid}.${f} moved — a label correction may not touch the judged surface`);
        }
        // And the additions are inert.
        const added = Object.keys(now).filter((pid) => !head[pid]);
        ok(added.length > 0 || headPids.length === Object.keys(now).length, "the addition count does not add up");
        const hot = added.filter((pid) => {
          const r = now[pid] || {};
          return r.score !== null || r.kept !== 0 || r.broken !== 0 || r.pending !== 0
            || !Array.isArray(r.issues) || r.issues.length !== 0;
        });
        eq(hot.join(", "), "", `${hot.length} added record(s) arrived carrying a judged surface — an admission is identity, never a score`);
      }
    }
  }

  // ── consistency.js: PINNED EVERYWHERE EXCEPT THE MECHANISM MAP ──────────────
  // _DOS_MECH is not arithmetic. It is the curated two-line face a judged row shows
  // instead of its derived sentence, and it is APPEND-ONLY BY DESIGN: every wave that
  // ships a new judged act owes one entry per act, or the act renders in the derived
  // voice and the mechanism-completeness harness fails. A blanket hash on this file
  // would forbid exactly the pass it is supposed to survive, so the map is carved out
  // with the same seam discipline voting-record.js gets below — anchors unique on both
  // sides, the whole remainder hashed, and the span inside argued rather than excused.
  {
    const CJ_NOW = R("consistency.js");
    let headCJ = null;
    try {
      headCJ = execFileSync("git", ["show", "HEAD:consistency.js"], { cwd: ROOT, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
    } catch { /* no baseline here */ }
    if (!headCJ) {
      console.log("      (no git baseline available — consistency.js shape not checked in this environment)");
    } else {
      const A = "  var _DOS_MECH = {\n", B = "\n  };\n  // Fails closed in three places, on purpose:";
      const carveMech = (src, side) => {
        const i = src.indexOf(A), j = src.indexOf(B, i < 0 ? 0 : i);
        must(i >= 0 && j > i, `${side}: the mechanism map no longer reads as written in consistency.js`);
        must(src.split(A).length === 2 && src.split(B).length === 2,
          `${side}: a mechanism-map anchor is no longer unique in consistency.js — widen it, do not loosen it`);
        return { pinned: src.slice(0, i + A.length) + src.slice(j), map: src.slice(i + A.length, j) };
      };
      // ── AND THE NAMED SEAMS THIS FILE HAS BEEN CUT AT SINCE ─────────────
      // Three passes have legitimately edited spans of this file, and each one had
      // to declare its spans in scripts/v103-chrome-seams.mjs before it could edit
      // one — that module IS the declaration, and it is the list this suite carves
      // with, so the two cannot drift into disagreeing about what is waived:
      //
      //   · v103, two spans — an empty Official Record roll-up was spelled with the
      //     vocabulary of missing votes, and printed that sentence on /p/aaron_bean
      //     directly under a letterhead counting 23 mapped acts.
      //   · v108, five spans — the issue pane now prints one issue's PEOPLE in the
      //     same bands the person file prints one person's ISSUES in, by reading the
      //     formal-pattern index's OWN row rather than characterising the same
      //     record a second time on a second surface. One extraction, one loop, two
      //     export lines and a band table.
      //   · v111, five spans — the homepage card wears the person file's 🏛 RECORD
      //     badge, so the badge's lane word and fill rule became named instead of
      //     inline, and two row builders publish the fields a caller needs to paint
      //     it. Names, not arithmetic.
      //
      // Not one of the twelve reads or writes a floor, a weight, a mapping, a tone
      // or a count, and the module's assert helpers argue each of them span by span.
      // THE EXTRACTION IS CHECKED BY RECONSTRUCTION HERE, not excused: HEAD's inline
      // body, re-indented and with its two exits reshaped from the loop's `return`
      // and `out.push` to a function's `return null` and `return`, must be the new
      // function's body line for line. That check needs BOTH sides, which is why it
      // lives in this suite and not in the module.
      const CJ_SEAMS = CJ_SEAMS_ALL;
      // Spans are looked up BY NAME below, never by index: this list is in file
      // order, so a later pass landing a span in the middle of it renumbers every
      // span after it, and a position-indexed argument would then be quietly
      // arguing about the wrong bytes — which passes, and is worse than failing.
      const bodyOf = (carve, why) => {
        const i = CJ_SEAMS.findIndex((x) => x[2] === why);
        must(i >= 0, `no seam named "${why}" is declared in scripts/v103-chrome-seams.mjs`);
        return carve.bodies[i] || "";
      };
      const carveCJ = (src, side) => carveSeams(src, CJ_SEAMS, side, "consistency.js", must);
      // Two cuts, in order: the mechanism map first (it is a whole span the seams
      // below sit outside of), then the two empty-copy seams out of the remainder.
      // `map` travels with the result so the append-only check further down still
      // has the map it is about.
      const mechA = carveMech(headCJ, "HEAD"), mechB = carveMech(CJ_NOW, "now");
      const ca = Object.assign(carveCJ(mechA.pinned, "HEAD"), { map: mechA.map });
      const cb = Object.assign(carveCJ(mechB.pinned, "now"), { map: mechB.map });
      eq(sha(ca.pinned), sha(cb.pinned),
        "consistency.js is byte-identical to HEAD everywhere outside the mechanism map and its two named " +
        "empty-copy seams — the formal-pattern arithmetic, the floors, the bands and the row model did not move");
      ok(cb.pinned.length > CJ_NOW.length * 0.55,
        `the carve is a seam, not a hole: ${cb.pinned.length} of ${CJ_NOW.length} bytes are still pinned`);

      // ── seam A: the copy table names the missing WORD, not missing votes ─────
      const scopes = bodyOf(cb, "the official scope's empty wording");
      has(scopes, "no_stance: 'No stated position to test'",
        "the official scope's no_stance copy no longer names the missing stated position");
      has(scopes, "no_record: 'No qualifying votes on record yet'",
        "the issue-level no_record wording moved — a stated position with no vote mapped to it IS a missing vote");
      ok(!/\d\s*%/.test(scopes), "a percentage appeared in the scope copy table");
      // ── seam B: an empty key list is not an empty voting record ──────────────
      const rollup = bodyOf(cb, "the roll-up's empty-key token").replace(/^\s*\/\/.*$/gm, "");
      has(rollup, "!keys.length", "the roll-up no longer distinguishes an empty key list from an empty record");
      has(rollup, "recordsWarm(pid)",
        "…and it decides that on something other than whether the record lane has answered");
      has(rollup, "token = 'no_stance'", "…so the empty roll-up still borrows the wording of missing votes");
      has(rollup, "token = 'pending'; queueWarm(pid)",
        "…and an unread lane no longer says it is loading, or no longer asks for the read");
      ok(!/MIN_|FLOOR|floor|publishable|score|Math\.round/.test(rollup),
        "the empty-roll-up seam reads a floor, a score or a weight — it chooses one word for one empty case");

      // ── seams C-G: the ledger reads the index; it does not read the record ──
      {
        const bands = bodyOf(cb, "the ledger's band table");
        const rowFn = bodyOf(cb, "the extracted single-row builder");
        const loop = bodyOf(cb, "the loop that now calls it");
        const expA = bodyOf(cb, "the single-row and band exports");
        const expB = bodyOf(cb, "the exported fold length");
        const strip = (t) => t.replace(/^\s*\/\/.*$/gm, "").replace(/'[^']*'/g, "''");

        // THE BAND TABLE IS A TABLE. Five ids, in the clearest-first order the person
        // file already prints, and the two the reader is owed separately at the end.
        eq([...bands.matchAll(/^\s*\{ id: '([a-z]+)'/gm)].map((m) => m[1]).join(","),
          "advanced,against,both,thin,none",
          "the ledger's bands are not the five names the formal brief already uses, clearest first");
        eq([...bands.matchAll(/tail: (true|false)/g)].map((m) => m[1]).join(","),
          "false,false,false,true,true",
          "the folded tail is no longer exactly the thin and no-side bands");
        // …and the function over it reads TWO fields of a row this file already built.
        const fnBand = strip(bands.slice(bands.indexOf("function _fpiLedgerBand")));
        eq([...new Set([...fnBand.matchAll(/\bx\.([A-Za-z]+)/g)].map((m) => m[1]))].sort().join(","),
          "tier,tone",
          "the band decision reads a field of the row other than tier and tone — that is a second characterisation");
        ok(!/MIN_|FLOOR|floor|publishable|score|weight|Math\.|party|stance/.test(fnBand),
          "the band decision reads a floor, a weight, a score, a party or a stated position");

        // THE LOOP IS NOW A CALL. Two lines where 142 were, and the sort below it is
        // outside the seam, so it is pinned by the hash above.
        eq(strip(loop).split("\n").map((l) => l.trim()).filter(Boolean).join(" "),
          "(issueRows(pid) || []).forEach(function (r) { var x = _fpiRowFor(r); if (x) out.push(x); });",
          "the rows loop does something other than call the extracted builder and keep what it returns");

        // AND THE EXTRACTION, BY RECONSTRUCTION. HEAD's inline body, re-indented,
        // with the loop's two exits reshaped into a function's two exits, is the new
        // function's body — line for line, comment for comment.
        const between = (t, a, b) => {
          const i = t.indexOf(a), j = t.indexOf(b, i < 0 ? 0 : i + a.length);
          must(i >= 0 && j > i, "the extracted builder no longer reads as written");
          return t.slice(i + a.length, j);
        };
        const flat = (t) => t.split("\n").map((l) => l.trim()).filter(Boolean).join("\n");
        const wasBody = flat(between(bodyOf(ca, "the loop that now calls it"),
          "(issueRows(pid) || []).forEach(function (r) {\n", "\n    });"))
          .replace("if (!r || !r.key) return;", "if (!r || !r.key) return null;")
          .replace("if (!t && !refused && held <= 0) return;", "if (!t && !refused && held <= 0) return null;")
          .replace("out.push({", "return {")
          .replace(/\}\);$/, "};");
        const nowBody = flat(between(rowFn, "  function _fpiRowFor(r) {\n", "\n  }"));
        // ONCE THE EXTRACTION LANDS, THERE IS NOTHING LEFT TO SUBTRACT. The
        // reconstruction above rebuilds the new function out of HEAD's LOOP body,
        // which is only HEAD's loop body while the extraction is uncommitted: the
        // day it ships, HEAD's loop is the two-line call too, `wasBody` is that
        // call reshaped, and the comparison can only mismatch on a tree where
        // nothing is wrong. Same trap the proveFace() note further down records
        // paying for, same answer — the exact form runs while it can be stated,
        // and the durable half runs always: the builder is where the seam says it
        // is, it still walks the three rungs in order, it still fails closed on a
        // row with no formal signal, and it RETURNS its row rather than pushing it.
        if (sha(bodyOf(ca, "the loop that now calls it")) === sha(bodyOf(cb, "the loop that now calls it"))) {
          console.log("      (the single-row builder: landed — the exact subtraction is spent, the durable half stands)");
          has(rowFn, "function _fpiRowFor(r) {", "the extracted single-row builder is not where the seam says it is");
          has(rowFn, "if (!r || !r.key) return null;", "…and a keyless row is no longer refused at the door");
          for (const [rung, why] of [["_stPatternTier(r)", "the characterisation engine"],
                                     ["_stThinDirRead(r)", "the uniform-run split"],
                                     ["_fpiPublishedRead(r)", "the browse lane's published read"]])
            has(rowFn, rung, `the builder no longer offers a row ${why} — a rung of the ladder went missing in the move`);
          has(rowFn, "var refused = !!(t && t.tier === 'none');",
            "a refusal is no longer carried as a refusal — `read` would go back to meaning two things at once");
          has(rowFn, "if (!t && !refused && held <= 0) return null;",
            "the extracted builder no longer fails closed on a row with no formal signal");
          ok(!/out\.push/.test(rowFn), "the extracted builder pushes instead of returning — it is a loop body again");
        } else {
          eq(sha(nowBody), sha(wasBody),
            "the single-row builder is not HEAD's loop body moved — something in the characterisation, " +
            "the three rungs, the fail-closed gate or the row model was rewritten on the way out");
        }

        // THE EXPORTS ARE NAMES, not a second engine hung off the index.
        eq([...expA.matchAll(/^\s*([A-Za-z_]+):/gm)].map((m) => m[1]).join(","),
          "formalPatternIndex,rows,rowFor,band,LEDGER_BANDS",
          "the formal-pattern index gained an export other than the single row and its band");
        eq([...expB.matchAll(/^\s*([A-Za-z_]+):/gm)].map((m) => m[1]).join(","),
          "shape,TOPS_CAP,SPLITS_CAP,TAIL_MIN",
          "the second export span moved something other than the fold length");
        for (const t of [expA, expB])
          ok(!/function|=>|Math\.|MIN_|FLOOR/.test(strip(t)),
            "an export line carries logic — these four are references to what the index already holds");
      }

      // ── seams H1-H5: the 🏛 badge, on a card that is not this file's ─────────
      // The homepage card had to print the SAME record badge the person file prints
      // — not a second one that agrees today — so the badge's two words and its fill
      // rule stopped being inline at the chip and became named beside the tone table
      // they read. Everything below is checked with BOTH sides in hand, which is
      // what this suite has and the wave suites do not: the extracted rule is HEAD's
      // inline ladder reconstructed, and the two row builders are HEAD's rows with
      // fields APPENDED and nothing removed, renamed or reordered.
      {
        const flatLines = (t) =>
          t.replace(/^\s*\/\/.*$/gm, "").split("\n").map((l) => l.trim()).filter(Boolean);
        const bare = (t) => t.replace(/^\s*\/\/.*$/gm, "").replace(/'[^']*'/g, "''");
        // A row builder's last field gains a comma, and its closing `};` moves down,
        // when a field is appended after it. That punctuation is the ONLY edit
        // permitted to a line HEAD already had, so it is normalised away and every
        // other byte of every other line has to survive in order.
        const reopened = (l) => l.replace(/\s*\};?$/, "").replace(/,$/, "");
        const appendOnly = (headBody, nowBody, what) => {
          const was = flatLines(headBody).map(reopened).filter(Boolean);
          const now = flatLines(nowBody).map(reopened).filter(Boolean);
          let i = 0;
          for (const l of now) if (i < was.length && was[i] === l) i++;
          eq(i, was.length,
            `${what}: a line HEAD published was removed, renamed or reordered — this seam appends fields, ` +
            "it does not edit the row");
          // AND THE GROWTH IS THE ONE-PASS HALF. "HEAD's row plus fields" is a
          // statement about an uncommitted diff; on the day the fields land, HEAD
          // carries them too, the two sides are one row, and demanding that the
          // working copy be LONGER than HEAD asks the seam to append something new
          // every pass forever. The part that does not expire is the part above —
          // every line HEAD published is still here, in order — so once the sides
          // converge that is what is enforced, and the note says which reading ran.
          if (now.length === was.length) {
            console.log(`      (${what}: landed — the exact subtraction is spent, the durable half stands)`);
            return;
          }
          ok(now.length > was.length, `${what}: the seam is declared but nothing was appended`);
        };

        // H1. THE FILL RULE IS HEAD'S, MOVED. HEAD spelled the tone lookup and the
        // "only the two strong weights take their tone's fill" ladder inline in the
        // chip. _stPatPaint() is those exact two statements with a null guard on the
        // tier added — and the guard is the whole of the difference, spelled out here
        // so a rule quietly rewritten on the way out dies at this line.
        const wasChip = bodyOf(ca, "the chip reading that fill instead of spelling it");
        const nowPaint = bodyOf(cb, "the badge's lane word and its fill rule, named");
        const ladder = (t) => flatLines(t).filter((l) => /^var (tone|bg)\b|^: \(t/.test(l)).join(" ");
        // THE SAME TWO READINGS, AND THE SAME REASON. While the lift is uncommitted,
        // HEAD's chip still spells the ladder inline and the extracted rule can be
        // stated as that ladder plus its null guard — the strongest form of the
        // claim, because it is decided against the code the rule was taken FROM.
        // Once it lands, HEAD's chip reads `_stPatPaint(t)` like every other caller,
        // there is no inline ladder left to subtract, and the reconstruction would
        // fail against a correct tree. So after the convergence the RULE ITSELF is
        // pinned here, verbatim: the tone lookup with its muted fallback, and the
        // ladder that gives only the two strong weights their tone's fill. HEAD's own
        // chip is what says which reading applies: while the lift is pending it still
        // holds the ladder, and once the lift is HEAD's it reads _stPatPaint(t) back.
        if (wasChip.indexOf("_stPatPaint(t)") >= 0) {
          eq(ladder(nowPaint),
            "var tone = _ST_PAT_TONE[(t && t.tone) || 'muted'] || _ST_PAT_TONE.muted; " +
            "var bg = (t && t.weight === 'full') ? tone.full : (t && t.weight === 'strong') ? tone.strong : _ST_PAT_QUIET;",
            "the one named fill rule is no longer the ladder both surfaces agreed on — which tiers get their " +
            "tone's fill was rewritten, and the homepage card and the person file would disagree");
        } else {
          eq(ladder(nowPaint),
            ladder(wasChip)
              .replace("_ST_PAT_TONE[t.tone]", "_ST_PAT_TONE[(t && t.tone) || 'muted']")
              .replace(/\(t\.weight ===/g, "(t && t.weight ==="),
            "the extracted fill rule is not HEAD's inline ladder plus a null guard — which tiers get their " +
            "tone's fill was rewritten while being moved, and the card and the person file would disagree");
        }
        has(nowPaint, "var _ST_PAT_LANE = '🏛 Record';",
          "the badge's lane word is not the two words HEAD's chip prints in front of every label");
        // H2. AND THE CHIP READS IT BACK. Two lines where the ladder was; the chip's
        // markup, its label, its tally and its lane literal are outside the seam and
        // therefore still in the hash above.
        eq(flatLines(bodyOf(cb, "the chip reading that fill instead of spelling it")).slice(-2).join(" "),
          "var tone = _stPatPaint(t); var bg = tone.bg;",
          "the badge chip does something other than read its paint from the one named rule");
        // H3 and H4. THE ROWS, APPEND-ONLY. Both add fields off a read this file
        // already made; neither drops or rewrites a field a caller was reading.
        appendOnly(bodyOf(ca, "the standout row's weight and two-sided phrase"),
          bodyOf(cb, "the standout row's weight and two-sided phrase"), "the standout row");
        appendOnly(bodyOf(ca, "the exec row's display tier, beside its verdict word"),
          bodyOf(cb, "the exec row's display tier, beside its verdict word"), "the exec row");
        // …and the exec row's tier is the read _xsShape() already makes, not a second
        // characterisation of the same record on the same page.
        has(bodyOf(cb, "the exec row's display tier, beside its verdict word"),
          "_stDisplayTier(_xsSpineRow(p.pid, r).row, _XS_SCOPE)",
          "the exec row characterises the record a second time instead of reading the display tier " +
          "_xsShape() reads on the same spine row in the same scope");
        // H5. TWO EXPORT NAMES, and nothing hung off them.
        appendOnly(bodyOf(ca, "the badge's two exported tokens"),
          bodyOf(cb, "the badge's two exported tokens"), "the badge's exports");
        eq([...bodyOf(cb, "the badge's two exported tokens").matchAll(/^\s*([A-Za-z_]+):/gm)]
          .map((m) => m[1]).join(","), "TONE,LANE,paint",
          "the record-pattern export gained a name other than the badge's lane word and its paint");
        // And not one of the five reads a floor, a score, a party or arithmetic.
        for (const why of CJ_SEAMS.slice(2).map((x) => x[2]).filter((w) => /badge|standout row|exec row|chip reading/.test(w)))
          ok(!/MIN_|FLOOR|publishable|PDXPublicationFloor|\bscore\b|Math\.|\bparty\b|\d\s*%/
            .test(bare(bodyOf(cb, why))), `the seam for ${why} reads a floor, a score, a party or a percentage`);
      }

      // APPEND-ONLY. A live rationale belongs to whoever wrote it first (runbook rule
      // 21), so a pass may add entries and may not rewrite one a reader has already been
      // shown. HEAD's map must survive verbatim as a prefix.
      ok(cb.map.startsWith(ca.map),
        "an existing mechanism entry was rewritten rather than appended to — the sentence a reader " +
        "already saw on a live row is not this pass's to edit");
      const appended = cb.map.slice(ca.map.length);
      if (appended.trim()) {
        // What may be appended is prose in the three declared slots and nothing else:
        // no code, no branch, no key the row model would have to interpret.
        ok(!/\b(function|=>|require\(|window\.|if\s*\()/.test(appended),
          "the appended mechanism text carries code — this map holds three prose slots per act, nothing executable");
        const keys = [...appended.matchAll(/^\s{4}'([^']+)':\s*\{$/gm)].map((m) => m[1]);
        ok(keys.length > 0, "the mechanism map grew without gaining a single entry key — the append is malformed");
        for (const k of keys)
          ok(/^[^|]+\|\d+\|[a-z_]+$/.test(k),
            `appended mechanism key "${k}" is not number|congress|issueKey, so _dosMechFor could never look it up`);
        const slots = [...appended.matchAll(/^\s{6}([a-z]+):/gm)].map((m) => m[1]);
        eq([...new Set(slots)].sort().join(","), "did,more,why",
          "an appended mechanism entry uses a slot the face does not render (or omits one it does)");
        eq(slots.length, keys.length * 3, "an appended mechanism entry is missing one of its three slots");
        for (const m of appended.matchAll(/why: '((?:[^'\\]|\\.)*)'/g))
          ok(m[1].length <= 340, "an appended \"why it counts here\" is longer than the row face allows");
        ok(!/\b(Republicans?|Democrats?|Democratic|GOP|partisan|bipartisan)\b/i.test(appended),
          "an appended mechanism entry names a party — the party split stays in the roll's totals, off the face");
      }
    }
  }

  // ── stance-helpers.js: PINNED EVERYWHERE EXCEPT ITS TWO NAMED SEAMS ────────
  // This file carries the stance resolver the whole profile is built from, so it
  // is compared byte for byte — with two seams, cut the way voting-record.js is
  // cut below, and argued line by line rather than excused by a hash.
  //
  // SEAM 1 · the record-CTA stats. `_pdxStanceRecordStats` is what the mid-page
  // "View Full Record" card reads, and it counted formal ISSUE ROWS only. That is
  // the right number for a label and the wrong number for the claim the card was
  // making with it: on a file whose letterhead read "11 issues · 23 acts · 3
  // characterized", the card one screen down said the record was still being
  // built, because the row index is empty until the roll-call cache warms and the
  // card renders before it does. The seam adds an act count, the edge's own
  // first-byte brief as a pre-warm fallback, and a boolean for whether the lane
  // has answered.
  //
  // SEAM 2 · the topic chip. It read the key's
  // CORE, printed the FAMILY's label — "Where all stand: Climate, Energy & Land"
  // — and then handed the ranked consistency overlay the LEAF key. Three
  // different things in one control: a family named, a league table of people
  // opened, a single key ranked. A chip on a PERSON that opens a characterisation
  // of every other person answers a question nobody asked, which is the finding
  // that already moved bill-detail.js's and profile-spine.js's topic chips off
  // that overlay. It prints the key's own label now and opens that key's record
  // on the desk's one issue door.
  //
  // No stance, no evidence tally, no alias table and no floor inside either seam
  // moved, and everything this wall exists for is outside both of them.
  {
    const SH_NOW = R("stance-helpers.js");
    let headSH = null;
    try {
      headSH = execFileSync("git", ["show", "HEAD:stance-helpers.js"], { cwd: ROOT, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
    } catch { /* no baseline here */ }
    if (!headSH) {
      console.log("      (no git baseline available — stance-helpers.js shape not checked in this environment)");
    } else {
      // [start, end, what the seam is for] — in file order, both anchors present
      // exactly once in BOTH versions, so the harness cannot silently widen.
      const SH_SEAMS = [
        ["    var formal = 0;\n",
         "\n  window._pdxStanceRecordStats = _pdxStanceRecordStats;",
         "the record-CTA stats"],
        ["      var chips = [];\n",
         "      var sp = _pdxSpotlightForStance(id, key);",
         "the topic chip: its label and where it goes"],
      ];
      const carveSH = (src, side) => {
        let pinned = "", pos = 0;
        const bodies = [];
        for (const [a, b, why] of SH_SEAMS) {
          const i = src.indexOf(a, pos), j = src.indexOf(b, i < 0 ? 0 : i);
          must(i >= 0 && j > i, `${side}: the seam for ${why} no longer reads as written in stance-helpers.js`);
          must(src.split(a).length === 2 && src.split(b).length === 2,
            `${side}: a seam anchor for ${why} is no longer unique in stance-helpers.js — widen it, do not loosen it`);
          pinned += src.slice(pos, i + a.length);
          bodies.push(src.slice(i, j));
          pos = j;
        }
        return { pinned: pinned + src.slice(pos), bodies };
      };
      const sa = carveSH(headSH, "HEAD"), sb = carveSH(SH_NOW, "now");
      eq(sha(sa.pinned), sha(sb.pinned),
        "stance-helpers.js is byte-identical to HEAD everywhere outside its two named seams — the stance " +
        "resolver, the evidence map and the alias tables did not move");
      ok(sb.pinned.length > SH_NOW.length * 0.97,
        `the seams are seams, not a hole: ${sb.pinned.length} of ${SH_NOW.length} bytes are still pinned`);

      const stats = sb.bodies[0].replace(/^\s*\/\/.*$/gm, "");
      // The four numbers HEAD returned still come back, under the same names.
      for (const k of ["tracked:", "withEvidence:", "gaps:", "formal:"])
        has(stats, k, `_pdxStanceRecordStats stopped returning ${k.slice(0, -1)} — its callers read it by name`);
      has(stats, "formalActs:", "the stats no longer carry a count of ACTS, which is what the card's claim rests on");
      has(stats, "formalRead:", "…or whether the record lane has answered, so \"nothing\" cannot be told from \"not looked\"");
      has(stats, "FPI2.shape(id)", "the act count is not read from the formal index's own memoised shape");
      has(stats, "PF.crawlRecord(id)",
        "…and it has no pre-warm fallback, so a cold arrival still contradicts the brief printed above it");
      has(stats, "VR.memberRecords(id)", "…and the load-state boolean is not read from the record cache");
      // A count and a boolean. Not a verdict, not a floor, not a score.
      ok(!/MIN_CITED|publishable|clears\(|PDXPublicationFloor/.test(stats),
        "the record-CTA stats seam reads the publication floor — it counts material, it does not decide what publishes");
      ok(!/\d\s*%/.test(stats) && !/\b(Republican|Democrat|GOP)\b/i.test(stats),
        "the record-CTA stats seam grew a percentage or a party");

      // ── seam 2: the topic chip opens the record on the key it holds ──────────
      const row = sb.bodies[1].replace(/^\s*\/\/.*$/gm, "");
      has(row, "window.pdxDoor1Issue('", "the topic chip no longer opens its key on the desk's one issue door");
      // v186: the chip asks PDXIssueFamily for the whole address — path AND the
      // ?pid= that gets the reader back to this file — instead of pasting the prefix.
      has(row, "FAM.profileUrl(key, id)",
        "…and has no address to fall back on for a page where the desk has not booted");
      has(row, "window.location.href='", "…and the fallback no longer navigates at all");
      ok(row.indexOf("PDXIssueView") === -1,
        "the topic chip reaches the ranked consistency overlay again — a chip on a person must not open a " +
        "league table of persons");
      has(row, "IM[key].label",
        "the chip prints something other than the key's own label — a parent's name standing in for a child's " +
        "is what named a family and opened a ranking");
      has(row, "window._issueLabel(key)", "…with no fall back to the app's own labeller for a key ISSUE_MAP misses");
      ok(row.indexOf("Where all stand") === -1, "the chip promises where everyone stands again");
      ok(!/\d\s*%/.test(row) && !/\b(Republican|Democrat|GOP)\b/i.test(row),
        "the connect-row seam grew a percentage or a party");
    }
  }

  // ── voting-record.js: PINNED EVERYWHERE EXCEPT ITS NAMED SEAMS ──────────────
  // This file is the request path, the pack, the drain queue and the counts the
  // whole record surface is built on, so it is compared byte for byte against HEAD
  // — but a blanket hash would forbid the passes it is supposed to survive. Two
  // have landed: the seed brief learning to stand down (a dispatch inside
  // noteMember) and the mapping-generation guard (a pack of a superseded mapping
  // may not be filed over a live read this device already got).
  //
  // So the file is cut at SEAMS instead. Each seam is a start and an end anchor
  // that exists, exactly once, in BOTH versions — the line above the change and the
  // line below it — which means the harness cannot silently widen: an anchor that
  // stops being unique fails loudly here rather than quietly excusing a diff. The
  // spans between seams are hashed; the spans inside them are argued line by line
  // below. That is stricter than the blanket hash was for the other 99% of the file.
  {
    const VR_NOW = R("voting-record.js");
    let headVR = null;
    try {
      headVR = execFileSync("git", ["show", "HEAD:voting-record.js"], { cwd: ROOT, encoding: "utf8" });
    } catch { /* no baseline here */ }
    if (!headVR) {
      console.log("      (no git baseline available — voting-record.js shape not checked in this environment)");
    } else {
      // [start, end, what the seam is for]
      const SEAMS = [
        ["          perf('vr-data');\n",
         "          // Keep the profile's first page for back/forward.",
         "the live read files the generation it arrived under"],
        ["      this._liveRead = {};\n",
         "      // Dropping the records changes every derived read that used them.",
         "clearCache drops the generation claims with the rows"],
        ["    noteMember: function (id, items",
         "\n    // ── Batched side-by-side fetch for the comparison surfaces",
         "noteMember, its announcement and the provenance accessors"],
        ["    _packCache: new Map(),\n",
         "\n    // ── Batched issue-scoped read for RANKING",
         "the generation machinery and fetchPack's arrival check"],
        ["      // Warm the sync record cache so the Alignment Tool",
         "      // Announce that the sync record cache is now warm",
         "the section's own seed, offline pack included"],
      ];
      const carve = (src, side) => {
        let pinned = "", pos = 0;
        const bodies = [];
        for (const [a, b, why] of SEAMS) {
          const i = src.indexOf(a, pos), j = src.indexOf(b, i < 0 ? 0 : i);
          must(i >= 0 && j > i, `${side}: the seam for ${why} no longer reads as written in voting-record.js`);
          must(src.split(a).length === 2 && src.split(b).length === 2,
            `${side}: a seam anchor for ${why} is no longer unique in voting-record.js — widen it, do not loosen it`);
          pinned += src.slice(pos, i + a.length);
          bodies.push(src.slice(i, j));
          pos = j;
        }
        return { pinned: pinned + src.slice(pos), bodies };
      };
      const ha = carve(headVR, "HEAD"), hb = carve(VR_NOW, "now");
      eq(sha(ha.pinned), sha(hb.pinned),
        "voting-record.js is byte-identical to HEAD everywhere outside its five named seams " +
        "— the request path, the drain queue, the counts and the caches did not move");
      ok(hb.pinned.length > VR_NOW.length * 0.85,
        `the seams are seams, not a hole: ${hb.pinned.length} of ${VR_NOW.length} bytes are still pinned`);

      // ── seam 1: the live read records which mapping it is an answer of ───────
      has(hb.bodies[0], "_noteLiveGen(id, data)",
        "the live arrival no longer files the generation it reported — a pack has nothing to be measured against");

      // ── seam 2: and clearCache releases it ───────────────────────────────────
      has(hb.bodies[1], "this._liveGen = {}", "clearCache no longer drops the live generation claims");
      has(hb.bodies[1], "this._recordGen = {}", "…or the provenance of the rows it just dropped");

      // ── seam 3: noteMember, everything it did at HEAD plus the gate ──────────
      // Named one claim at a time rather than compared line by line.
      const code = hb.bodies[2].replace(/^\s*\/\/.*$/gm, "").replace(/\n\s*\n/g, "\n");
      has(code, "if (!id || !Array.isArray(items)) return false;",
        "noteMember() no longer refuses a non-array payload");
      has(code, "canonPid(id)", "…or no longer canonicalises the id it stores under");
      has(code, "= items.slice()", "…or no longer copies the rows instead of holding the caller's array");
      has(code, "window.PDXDataChanged()", "…or no longer bumps the derivation epoch every cached read keys on");
      // The store is written exactly once, under the canonical key and nowhere else.
      const writes = (code.match(/this\._records\[[^\]]+\] =/g) || []);
      eq(writes.length, 1, "noteMember() writes the record store more than once");
      has(writes[0], "key", "…and the one write is not through the canonicalised key");
      has(code, "var key = canonPid(id);", "…which is where that key comes from");
      has(code, "'pdx-record-noted'", "noteMember() does not announce the arrival it just took");
      has(code, "had.length < items.length",
        "…and it announces on every call rather than on a transition, which is ~950 repaints per homepage render");
      // THE GATE. A pack is judged; a live payload never is.
      has(code, "!this._packMayApply(key, src)) return false",
        "noteMember() no longer refuses a pack of a superseded mapping — the offline seed is a hole again");
      has(code, "src !== this._LIVE_GEN",
        "…and it must judge only packs: a live payload is the mapping table and is never refused");
      has(code, "this._recordGen[key] = src",
        "…filing what the rows are, so the next payload is judged against what is held");
      has(code, "memberRecords: function (id) { return this._records[canonPid(id)] || null; }",
        "the sync accessor beside it did move");
      has(code, "recordGeneration: function (id)", "…and the provenance of those rows is not readable");
      // Still a cache write, an announcement and now one comparison — nothing else.
      const naked = code.replace(/_packMayApply|_packMaySeed|_LIVE_GEN/g, "");
      ok(!/fetch|_state|queue|pack/i.test(naked),
        "noteMember() grew a request, a queue or a pack fetch — it decides and files, nothing more");

      // ── seam 4: the generation machinery, and the pack's own check ───────────
      const gens = hb.bodies[3];
      has(gens, "_payloadGen: function (data)", "the generation of a payload is no longer read from the payload");
      has(gens, "data.pack", "…and a live payload is no longer told apart from a pack by what it says it is");
      has(gens, "m0-unknown",
        "…a pre-versioning pack with no generation on it no longer reads as the unmatchable sentinel");
      has(gens, "_packMaySeed(id, gen)", "fetchPack no longer passes the generation to its own guard");
      has(gens, "self.noteMember(id, data.items, gen)", "…or no longer hands it on to the seed");
      has(gens, "'/member/' + encodeURIComponent(id) + '/pack'",
        "fetchPack no longer asks for the unversioned pack URL — the server owns the version, by redirect");
      // The one thing the client must NOT do: rank two fingerprints.
      const guard = gens.slice(gens.indexOf("_packMayApply: function"), gens.indexOf("_packMaySeed: function"));
      must(guard.length > 0, "_packMayApply is no longer where this harness expects it");
      ok(!/[<>]/.test(guard.replace(/^\s*\/\/.*$/gm, "")),
        "the guard orders two generations — a content fingerprint has no older and no newer");

      // ── seam 5: the section's own seed still declares its source ─────────────
      has(hb.bodies[4], "noteMember(job.id, _state.items, PDXVotingRecord._payloadGen(data))",
        "the section seeds the record cache without saying which mapping the payload is of");
    }
  }

  // formal-index.js is deliberately NOT in that list, and the distinction matters.
  // Every other file there is written by hand, so a byte for byte match against HEAD is
  // exactly the right guard. formal-index.js is generator output: it is a committed count
  // of the sourced acts in the shipped Utah seeds, so any pass that admits an act MUST
  // regenerate it, and pinning it to HEAD would make this document-shape harness fail on
  // every future data wave for the one file that is supposed to change. What actually
  // needs protecting is the pair of properties a stale or hand edited index would break:
  //
  //   1. the file is exactly what its generator produces from the shipped seeds, and
  //   2. the READER LOGIC around the generated tables has not moved — because that logic
  //      is the publication floor's contract, and a data regeneration must not be cover
  //      for quietly changing what `acts`, `measures`, `has` or `emptyNote` return.
  //
  // Both are checked instead. Per-member movement in the counts themselves is proved
  // where it belongs, in scripts/test-vr-utah-name-admit.mjs, which boots the engine
  // before and after and shows every untouched member identical.
  {
    const gen = spawnSync("node", [join(ROOT, "scripts/gen-formal-index.mjs"), "--check"],
      { cwd: ROOT, encoding: "utf8" });
    eq(gen.status, 0, "formal-index.js is exactly its generator's output for the shipped seeds");
    // Strip the two generated tables and compare what is left. The tables are delimited by
    // their own declarations, so this reads the hand-written scaffolding on both sides.
    const logic = (src) => src.replace(/var (?:COUNTS|EMPTY) = \{[\s\S]*?\n  \};/g, "var $1 = {/* generated */};");
    let headFI = null;
    try {
      headFI = execFileSync("git", ["show", "HEAD:formal-index.js"], { cwd: ROOT, encoding: "utf8" });
    } catch { /* no baseline in this environment; the generator check still ran */ }
    if (headFI) {
      const a = logic(headFI), b = logic(R("formal-index.js"));
      ok(a.length < headFI.length, "the generated tables were located and set aside");
      eq(sha(a), sha(b), "formal-index.js's reader logic is byte-identical to HEAD — only counts moved");
    }
  }

  // word-action.js is the second deliberate exclusion, for the same reason and by the
  // same method as formal-index.js above: this pass had to change it. The cold /p/<pid>
  // brief is rendered here, and the whole point of the pass was that a cold arrival must
  // stop printing "No formal pattern on file yet" over a record the header above it had
  // already listed. Pinning the file to HEAD would say the change is forbidden, which is
  // false; deleting the pin would say nothing in the file matters, which is worse — the
  // Direction Match arithmetic, the copy FRAME, the floors and the repaint list all live
  // in this file, inches from the lines that moved.
  //
  // So the pin is narrowed to a shape rather than a hash, and the shape is strict: the
  // file's top-level functions are lifted out on both sides and compared one by one, and
  // everything that is NOT inside a top-level function — every constant, the FRAME copy
  // table, SHAPE_MIN, HERO_REPAINT — is compared as a whole. A change is allowed only if
  // it is one of the named brief-path functions this pass owns. Anything else moving,
  // anywhere in eighty-odd kilobytes, fails here.
  {
    // A brace scanner that also knows about regex literals. word-action.js contains
    // /data-pdxwa="([^"]+)"/ inside sectionHtml(), and a scanner that reads that
    // double-quote as a string opener swallows the rest of the file in silence — which
    // looks exactly like "one enormous function, unchanged".
    const RE_OK = "(,=:[!&|?{};+-~*%^<>\n\t ";
    const scanFn = (src, head) => {
      let i = src.indexOf("{", head), depth = 0, prev = "";
      for (; i < src.length; i++) {
        const c = src[i], n = src[i + 1];
        if (c === "/" && n === "/") { i = src.indexOf("\n", i); if (i < 0) break; continue; }
        if (c === "/" && n === "*") { i = src.indexOf("*/", i) + 1; continue; }
        if (c === "/" && RE_OK.includes(prev)) {
          let j = i + 1, cls = false;
          for (; j < src.length; j++) {
            const d = src[j];
            if (d === "\\") { j++; continue; }
            if (d === "[") cls = true;
            else if (d === "]") cls = false;
            else if (d === "/" && !cls) break;
            else if (d === "\n") { j = -1; break; }
          }
          if (j > 0) { i = j; prev = "/"; continue; }
        }
        if (c === "'" || c === '"' || c === "`") {
          let j = i + 1;
          for (; j < src.length; j++) { const d = src[j]; if (d === "\\") { j++; continue; } if (d === c) break; }
          i = j; prev = c; continue;
        }
        if (c === "{") depth++;
        else if (c === "}") { depth--; if (depth === 0) { i++; break; } }
        if (!/\s/.test(c)) prev = c;
      }
      return { text: src.slice(head, i), end: i, depth };
    };
    // Top level means exactly two spaces of indent: word-action.js is one IIFE, and
    // anything deeper is a closure inside a function this scan already captured whole.
    const fnMap = (src, side) => {
      const fns = new Map(), spans = [], torn = [];
      const re = /\n  function ([A-Za-z0-9_$]+)\s*\(/g;
      let m;
      while ((m = re.exec(src))) {
        const head = m.index + 1;
        const f = scanFn(src, head);
        if (f.depth !== 0) { torn.push(m[1]); continue; }
        fns.set(m[1], f.text);
        spans.push([head, f.end]);
        re.lastIndex = f.end;
      }
      // A torn scan is not a soft failure: it would silently hide every function after
      // the tear inside one oversized body, and two torn sides compare as equal.
      eq(torn, [], `word-action.js (${side}) brace-scanned end to end`);
      if (torn.length) return null;
      let rest = "", at = 0;
      for (const [a, b] of spans) { rest += src.slice(at, a); at = b; }
      return { fns, rest: rest + src.slice(at) };
    };

    // ONE SHAPE FOR "REPLACE WHAT THIS PASS WROTE WITH WHAT IT REPLACED", AND
    // ONE THAT DOES NOT EXPIRE. A pass that argues its change in a comment beside
    // the change cannot state its diff as a literal here without pasting the prose
    // into this file, where it would rot — so the note is cut by its FIRST LINE,
    // the code inside the cut is checked line by line against what the pass says
    // it added (a second statement smuggled in under the note fails on that list),
    // and only then is the region swapped for the line it replaced.
    //   And the swap is skipped once the pass has landed. "The working copy is
    // HEAD plus exactly this string" is true only while the string is uncommitted;
    // the day it lands, HEAD carries it too and the subtraction can only produce a
    // mismatch — which is the trap the v104 note further down records paying for,
    // and the reason five older proofs in this file now fail on a tree where
    // nothing is wrong. So the exact form runs while it can be stated, the durable
    // half — the call is there, exactly once, and the hand-built pair is not —
    // runs always, and the caller says which is which by reading the return: the
    // reassembled body, or null once the two revisions are one file.
    const proveFace = (what, now, was, mark, wrote, lines, replaced) => {
      ok(!!now && !!was, `${what}: the builder is defined on both sides`);
      eq(now.split(wrote).length, 2, `${what}: what this pass wrote is not in the body exactly once`);
      if (sha(now) === sha(was)) {
        console.log(`      (${what}: landed — the exact subtraction is spent, the durable half stands)`);
        return null;
      }
      const i = now.indexOf(mark), j = now.indexOf(wrote, i);
      must(i > 0 && j >= i, `${what}: the note this pass wrote no longer opens where it did`);
      const inside = now.slice(i, j + wrote.length).split("\n")
        .filter((l) => l.trim() && !/^\s*\/\//.test(l));
      eq(inside, lines, `${what}: something other than the lines this pass declares came in with its note`);
      return now.slice(0, i) + replaced + now.slice(j + wrote.length);
    };

    let headWA = null;
    try {
      headWA = execFileSync("git", ["show", "HEAD:word-action.js"], { cwd: ROOT, encoding: "utf8" });
    } catch { /* no baseline here; the shape checks below need one, so they are skipped */ }
    if (!headWA) {
      console.log("      (no git baseline available — word-action.js shape not checked in this environment)");
    } else {
      const A = fnMap(headWA, "HEAD"), B = fnMap(R("word-action.js"), "working copy");
      if (A && B) {
        ok(A.fns.size > 100, `word-action.js's top-level functions were located (${A.fns.size} at HEAD)`);

        // The three functions the crawl-seed pass owned. Each one is a sentence about
        // an absent record, and each one had to learn that "absent" and "not read
        // yet" are different states:
        //   armBriefDeadline   the timeout can now be armed by the index acquiring
        //                      rows, not only by a warm read resolving
        //   briefAbsenceCopy   the empty sentence is last, behind the record checks
        //   briefHeroHtml      an empty shape falls back to the seed rows first
        //
        // …AND THE SECOND ROUND, which is the pass that made the seed stand down.
        // The seed brief printed for the life of the document — the header stays in
        // the DOM (hidden) and a payload the index reads no issue off leaves the
        // shape empty — so the licence was moved from "the engine has nothing" to
        // "there is no payload":
        //   briefSeedHtml      refuses outright once memberRecords(pid) is non-empty
        //   briefHeroHtml      asks that same question at the decision
        //   briefAbsenceCopy   releases the wait on the payload, not on a settle
        //                      that never comes for a file with no stance ledger
        //   briefLiveN         stamps the clock the 2s release reads
        //   briefRecordOnHand  asks formalHasRecord instead of re-deriving 'deep'
        //   formalKnown        four answers, not three — 'thin' joins 'deep'
        //   bindHero           listens for the arrival, tolerates an aliased id, and
        //                      does not go deaf on a host that has not landed yet
        //   shapeMatchHtml     the SAME two sentences, asked by name; see the note
        //                      over the byte-identity list below
        //
        // …AND THE FOURTH ROUND, the pass that made the ARRIVAL paint rather than the
        // reload. The sentence was already behind the request readers, and the frame
        // still went wrong, because the signals reach this file spelled three
        // different ways — the address's id, the roster id, the canonical id — and
        // every comparison here folded only one side:
        //   briefAsked         folds BOTH sides through both alias tables, so a
        //                      member request for an aliased pid is not read as "no
        //                      request is outstanding" — which is the door the empty
        //                      paragraph comes through
        //   briefRecordOnHand  counts the header's rows unfiltered: a line the edge
        //                      wrote in a shape this file cannot DRAW is still formal
        //                      record on screen behind the modal
        //
        // …AND THE SIXTH ROUND (CACHE_VERSION v104), which is not about an absent
        // record at all — it is about a present one being read as more than it is.
        // Roster wave R1 attached 7,138 cells across 23 House rolls, so several
        // hundred newly admitted files now open on the same three chips (permits
        // 4–0, crime 4–0, energy 4–0). That is true of the 119th-Congress slice
        // this repo holds and it reads as a career. The two functions that RENDER
        // the strongest-patterns block gained one call each, directly under the
        // list, and nothing else:
        //   shapeHeroHtml   the letterhead, above the depth gate
        //   briefBodyHtml   the brief itself
        // Both are checked below by subtraction rather than waived: remove the one
        // inserted call from the working copy's body and it must be HEAD's body,
        // byte for byte.
        // …AND THE SEVENTH ROUND (CACHE_VERSION v136), which is the first one to
        // touch a function on this file's SHALLOW path, and not about an absent
        // record at all. The compact Word vs Action chip in the identity block —
        // high on every person file, a screen above the section it is a door to —
        // printed the figure and the verdict word and nothing else:
        //
        //     100% · Backs it up
        //
        // beside the person's name, on a page that also carries a hundred formal
        // acts. 102 of the 187 chips this corpus paints stand on exactly
        // MIN_TESTED_ITEMS tested items, which is the publication floor and not one
        // item more, so most of the time that percentage was standing on three
        // statements. A figure with nothing to size it, in that position, is read as
        // a grade. The chip now prints the ⚖️ section's own fraction — "3 of 6
        // tested" — in the visible text and in the accessible name.
        //   compactBadgeHtml   the chip's markup, and nothing else
        // Subtracted below rather than waived, in the form the note under the two
        // mounts asks the next pass to use: the three strings this pass added come
        // out of the working body and what is left must be HEAD's, byte for byte.
        // The arithmetic behind the figure is not in that function and read() is
        // pinned to HEAD by name further down this same block.
        // …AND THE EIGHTH ROUND (CACHE_VERSION v141), which finishes the round
        // above rather than opening a new subject. The chip got the ⚖️ section's
        // fraction; three other faces of that one figure were still building "N of
        // M tested" in their own hands, out of the same coverage block, on the same
        // screen:
        //   apparatusHtml   the lid label a reader has to TAP to see the basis —
        //                   and it sits INSIDE the section it was sizing itself
        //                   against
        //   feedsHtml       the Official Record row: the row that NAMES the test,
        //                   printing a different size for it than the number block
        //                   two inches above
        //   heroRead        the ring's sub-line, the profile's loudest figure and
        //                   the only one above the fold
        // Each prints the owner's string now and nothing else, and the ring's
        // percentage is gated on the owner's both-halves answer rather than on
        // `pct !== null` — the same rule the chip is held to, which on every read
        // this engine can take is the same question, so no output moved.
        //   figure          delegates to the new owner below; its arithmetic was
        //                   LIFTED, not rewritten
        // All four are subtracted below rather than waived. The floors, read(),
        // scopedRead() and Direction Match are untouched and still pinned by name
        // further down — the ring's below-floor sentence still names the FLOOR
        // ("2 of 3 tested needed"), which is the one place the floor and the tested
        // set are different questions and the one line this pass deliberately left
        // alone.
        const TOUCHED = ["armBriefDeadline", "briefAbsenceCopy", "briefHeroHtml",
          "briefSeedHtml", "briefLiveN", "briefRecordOnHand", "formalKnown",
          "bindHero", "shapeMatchHtml", "briefAsked",
          "shapeHeroHtml", "briefBodyHtml", "compactBadgeHtml",
          "figure", "apparatusHtml", "feedsHtml", "heroRead",
          // The word-first letterhead's "Said" rows: promoted Evidence Locker
          // stances (issues with no curated stance) join the row set after every
          // curated row and carry a pipeline tag and a strength chip. Display only;
          // no figure, floor or Direction Match input is read or written.
          "saidRowsUnder", "saidRowSet", "saidRowHtml",
          // Formal-record matching for the strongest Locker claims (CACHE_VERSION
          // v551). A strong Locker claim on healthcare_costs / cost_living that
          // names a measure the member's own act answers (profile-locker.js
          // formalMatch, read through window._pdxLockerFormalMatches) enters the
          // ledger as one position and is tested against the matched acts only:
          //   wordLedger    step 2b, one verified item per issue, never over a
          //                 curated card or a scored slot, Rule 3 still applies
          //   testOf        the 'position-verified' branch: the record engine's
          //                 own verdict for the matched acts
          //   namedActions  names the matched acts instead of the issue's record
          // Floors, weights, the Mixed gate and read() itself are unchanged.
          "wordLedger", "testOf", "namedActions",
          // …AND THE STATED-ROW DOOR. statedRows() gives each stated-position
          // row an empty overlay link to its own issue file; the row's wording,
          // the rows counted and every score input are unchanged.
          "statedRows"];
        // …and the readers the two passes added. Every one is a pure read of state
        // that already existed in the tab — the live member payload, the crawl
        // header's rows, the static formal index, the pattern index's shape, the
        // settle flag, the wall clock — or, in armPayloadDeadline's case, the one
        // timer that stops the arriving sentence from being the last word.
        //
        // …AND THE THIRD ROUND, the pass that stopped the first frame lying. Every
        // reader above answers "what does this tab HOLD", and on a cold arrival all
        // of them can honestly answer nothing for one paint while the record is
        // still in the air — which is how /p/brett_garner's first frame read "No
        // formal pattern on file yet" over a header already listing six
        // characterised rows. So the readers below ask a different question, about
        // the REQUEST rather than the answer, and the empty sentence was moved
        // behind them:
        //   briefChipN     the vote chip's own count, asked as the chip asks it, so
        //                  the pill and the paragraph can never disagree
        //   briefCanonPid  the id the request was filed under
        //   briefNoted     has noteMember run for this member at all
        //   briefAsked     did a member request go out — the head's prefetch box or
        //                  PDXVotingRecord._liveRead, both true at first paint
        //   briefComing    asked and not yet answered: the missing fact
        //   briefWaitOver  and therefore: may this file be called empty at all
        //   briefHeaderRowN  every row the header lists, whether or not this surface
        //                    can draw it — the fact the empty paragraph denies
        //   briefIdSet       one member's spellings, folded through both alias tables
        //   briefSameMember  and therefore: are these two ids the same person
        const ADDED = ["briefLiveN", "briefSeedRows", "briefRecordOnHand",
          "briefShaped", "briefSettled", "briefSeedHtml",
          "formalHasRecord", "nowMs", "stampLive", "liveHeldMs",
          "armPayloadDeadline", "evForPid",
          "briefChipN", "briefCanonPid", "briefNoted", "briefAsked",
          "briefComing", "briefWaitOver",
          "briefHeaderRowN", "briefIdSet", "briefSameMember",
          // …AND THE FIFTH ROUND, the pass that found the empty letterhead was still
          // on screen because the SERVICE WORKER was serving a word-action.js from
          // before the three fixes above. The rule was right and was not running, so
          // this round's job in this file is to stop the rule depending on the ORDER
          // of the branches that enforce it: the paragraph now has ONE door and the
          // vetoes live inside it.
          //   voteChipN            the chip's own count under the chip's own name,
          //                        because the rule is written in it. Same reader as
          //                        briefChipN, so the two cannot drift.
          //   briefEmptyForbidden  may this document deny holding formal record at
          //                        all — false whenever the chip, the payload, the
          //                        header or the shipped index can speak
          //   briefEmptyLegal      …and, for the fall-through branch only, plus
          //                        positive knowledge that the wait is over
          //   emptyFileCopy        the one door: the only reader of EMPTY_FILE_COPY
          //                        in the file, and it is locked by the veto
          "voteChipN", "briefEmptyForbidden", "briefEmptyLegal", "emptyFileCopy",
          // …AND THE SIXTH ROUND's four, all pure reads of counts and fields this
          // tab already publishes for that person. Not one of them computes a
          // figure; the sentence they build re-prints a number the inventory line
          // on the same brief already shows, or prints no number at all.
          //   sliceHouseLane  is every judged act on this file a U.S. House roll
          //                   from ONE Congress — the precondition for the
          //                   sentence being true of the file
          //   sliceCounts     the inventory's formal.acts and the record lane's
          //                   own distinct-instrument count, read side by side
          //   sliceLineN      the numbered form of the locked sentence
          //   sliceNoteHtml   the gate: four legs, then one of two locked forms
          "sliceHouseLane", "sliceCounts", "sliceLineN", "sliceNoteHtml",
          // …AND THE EIGHTH ROUND's one. figureOf() is figure()'s own body with the
          // read-taking line taken off the front, so a surface that is ALREADY
          // holding the read can print the owner's object without buying a second
          // scoring pass for a string the section already has. It is the same
          // owner, reachable two ways; it is not a second owner.
          //   figureOf   the object — pct, tested, eligible, token, the one
          //              fraction sentence, the both-halves answer and the stamp —
          //              for a read the caller hands in
          "figureOf",
          // saidWithLocker  appends profile-locker.js's promoted stances to the
          //                 said-row set, skipping every issue already in it
          "saidWithLocker",
          // statedFileHref  asks PDXIssueFamily.profileUrl for a stated row's
          //                 /i/<key> address; a pure read, no figure
          "statedFileHref"];

        const changed = [], added = [], removed = [];
        for (const [k, v] of A.fns) {
          if (!B.fns.has(k)) removed.push(k);
          else if (sha(v) !== sha(B.fns.get(k))) changed.push(k);
        }
        for (const k of B.fns.keys()) if (!A.fns.has(k)) added.push(k);

        eq(removed, [], "word-action.js lost no function — nothing was deleted to make room");
        eq(changed.filter((f) => !TOUCHED.includes(f)).sort(), [],
          "…and the only function bodies that moved are the three brief-path functions this pass owns");
        eq(added.filter((f) => !ADDED.includes(f)).sort(), [],
          "…and the only functions it gained are the six named record readers");

        // ── the two mounts, by subtraction ──────────────────────────────────────
        // A named function in TOUCHED is a licence to change bytes, and on the two
        // functions that draw the strongest-patterns block that licence is wider
        // than the v104 pass needs: the same bodies hold the chip order and the
        // characterisation the brief says not to touch. So the pass states its
        // whole diff as a string and the string is subtracted — what is left must
        // be HEAD, byte for byte. A reordered chip or a reworded pattern would
        // survive TOUCHED and die here.
        // …AND THAT SUBTRACTION EXPIRED THE DAY THE v104 PASS LANDED. It said "the
        // working copy is HEAD plus exactly this string", which is a true statement
        // only while the string is uncommitted; once HEAD carries the mount, HEAD
        // minus nothing is the working copy and subtracting the call can only
        // produce a mismatch. The invariant it was protecting is stronger now and is
        // stated directly: the mount is still there, exactly once, and the rest of
        // both bodies — the chip order, the characterisation, the counts — is HEAD's
        // byte for byte, with no licence to move at all. The next pass that needs to
        // touch these two functions re-opens the subtraction against its own diff.
        const MOUNT = " sliceNoteHtml(pid, sh) +";
        for (const f of ["shapeHeroHtml", "briefBodyHtml"]) {
          const now = B.fns.get(f) || "", was = A.fns.get(f) || "";
          eq(now.split(MOUNT).length, 2,
            `${f}() does not mount the slice note exactly once — one call, or the letterhead and the brief drift into two wordings`);
          eq(sha(now), sha(was),
            `${f}() moved at all — the chip order, the characterisation, the counts and the slice mount in it are HEAD's`);
        }

        // ── and the v136 chip, restated ─────────────────────────────────────────
        // THIS PROOF WAS A SUBTRACTION AND THE SUBTRACTION EXPIRED, in exactly the
        // way the v104 note below records: it said "the working copy is HEAD plus
        // these three strings", which stops being sayable the day the strings are
        // committed and HEAD carries them too — and then, worse, it also went stale
        // against the pass that followed, because the v140 owner took the two
        // integers off figure() and the literals this block quoted are not in the
        // file at all any more. A proof that fails on a tree where nothing is wrong
        // proves nothing.
        //   The claim it was protecting is stronger stated directly, and it does
        // not rot: the chip prints the OWNER's object — one read, the both-halves
        // gate, one fraction — in the visible text and in the accessible name, it
        // builds no count of its own, and everything else about it is HEAD's byte
        // for byte with no licence to move at all. The next pass that needs to
        // touch this builder re-opens the subtraction against its own diff, through
        // proveFace() above.
        {
          const now = B.fns.get("compactBadgeHtml") || "", was = A.fns.get("compactBadgeHtml") || "";
          ok(!!now && !!was, "compactBadgeHtml() is defined on both sides");
          for (const [str, why] of [
            ["      var f = figure(pid, p);\n", "one read of the shared owner"],
            ["      if (!f.shows) return '';\n", "the both-halves gate: no percentage without the set that sizes it"],
            ["      var den = f.fraction;\n", "the owner's own fraction sentence, not a second spelling of it"],
            ["'<span class=\"pdxwa-cbadge-den\">' + esc(den) + '</span>' +", "the visible fraction"],
            ["esc(f.pct + '% ' + FRAME.metric + ', ' + den + ' — ' +", "the same fraction in the accessible name"],
          ]) {
            eq(now.split(str).length, 2, `the chip does not carry ${why}, exactly once`);
          }
          ok(!/c\.tested \+ ' of ' \+ c\.scorable|coverage\.tested/.test(now),
            "the chip assembles N of M by hand again beside the owner's copy of it");
          eq(sha(now), sha(was),
            "the chip moved at all — the button, the jump target, the percentage, the verdict word, " +
            "the colour and the fail-closed catch in it are HEAD's, and this pass took no licence " +
            "on a builder that sits inches from Direction Match");
        }

        // ── and the v141 faces, by subtraction ──────────────────────────────────
        // Four licences taken in TOUCHED above, four diffs stated here. The three
        // faces sit inside builders this file otherwise has no business moving —
        // the lid holds the basis, the method note and the whole feed map; the
        // feeds panel holds a row per tier with a count on each; the hero holds the
        // floors, the waiting ladder and the scope suffix — so the licence is spent
        // down to what the pass wrote and the remainder must be HEAD's. A reordered
        // feed row, a reworded lid or a moved floor would survive TOUCHED and die
        // here. See proveFace() above for why each proof has an exact half and a
        // durable half.
        {
          // The lid label: the owner's fraction, and the CLAUSE dropped rather than
          // the label where the set cannot be said.
          const now = B.fns.get("apparatusHtml") || "", was = A.fns.get("apparatusHtml") || "";
          const cut = proveFace("the lid label", now, was,
            "      // …AND IT IS THE SECTION'S FRACTION",
            "      var lidFig = figureOf(pid, r);\n" +
            "      var label = 'How we scored this · the shape, basis, method and sources' +\n" +
            "        (lidFig.fraction ? ' · ' + lidFig.fraction : '');\n",
            ["      var lidFig = figureOf(pid, r);",
             "      var label = 'How we scored this · the shape, basis, method and sources' +",
             "        (lidFig.fraction ? ' · ' + lidFig.fraction : '');"],
            "      var label = 'How we scored this · the shape, basis, method and sources · ' +\n" +
            "        r.coverage.tested + ' of ' + r.coverage.scorable + ' tested';\n");
          if (cut !== null) eq(sha(cut), sha(was),
            "the lid minus the owner's fraction is not HEAD's lid — the basis, the method note and " +
            "the feed map hang off this builder, and something other than the label moved");
          ok(!/coverage\.tested \+ ' of '/.test(now),
            "the lid assembles N of M by hand beside the owner's copy of it");
        }
        {
          // The Official Record row. Every other row in the panel is HEAD's, which
          // is the half of this subtraction that matters: those counts size their
          // own tiers, not the tested set.
          const now = B.fns.get("feedsHtml") || "", was = A.fns.get("feedsHtml") || "";
          const cut = proveFace("the Official Record row", now, was,
            "        // The same fraction the number block above",
            "        n: figureOf(pid, r).fraction });\n",
            ["        n: figureOf(pid, r).fraction });"],
            "        n: c.tested + ' of ' + c.scorable + ' tested' });\n");
          if (cut !== null) eq(sha(cut), sha(was),
            "the feeds panel minus the Official Record row's fraction is not HEAD's panel — a row " +
            "was reordered, reworded or recounted alongside the one this pass owns");
          ok(!/c\.tested \+ ' of ' \+ c\.scorable/.test(now),
            "a feed row assembles the tested set by hand again");
        }
        {
          // The ring. Two substitutions: the gate becomes the owner's both-halves
          // answer, and the sub-line becomes the owner's sentence. The waiting
          // ladder below them is in neither string and must come through untouched
          // — it names the FLOOR, and folding that into the fraction would be a
          // floor change wearing a copy pass's clothes.
          const now = B.fns.get("heroRead") || "", was = A.fns.get("heroRead") || "";
          let cut = proveFace("the ring's sub-line", now, was,
            "      // THE PROFILE'S LOUDEST FIGURE",
            "      var fig = figure(pid, p, sr);\n      var hasPct = fig.shows;\n",
            ["      var fig = figure(pid, p, sr);", "      var hasPct = fig.shows;"],
            "      var hasPct = r.pct !== null;\n");
          const SUB_NEW = "      if (hasPct) sub = fig.fraction;\n";
          const SUB_OLD = "      if (hasPct) sub = c.tested + ' of ' + c.scorable + ' tested';\n";
          eq(now.split(SUB_NEW).length, 2, "the ring's sub-line is not the owner's fraction, printed once");
          has(now, "else sub = c.tested + ' of ' + r.floors.items + ' tested needed';",
            "the ring's below-floor sentence stopped naming the floor — that denominator is " +
            "r.floors.items, not the tested set, and this is the one place the two are different " +
            "questions");
          if (cut !== null) {
            cut = cut.replace(SUB_NEW, SUB_OLD);
            eq(sha(cut), sha(was),
              "the ring minus the owner is not HEAD's ring — the floors, the waiting ladder, the " +
              "scope suffix or a returned field moved in the builder that draws the profile's " +
              "loudest number");
          }
        }
        {
          // figure() itself: its body was LIFTED into the owner, not rewritten. The
          // delegation is subtracted like the three above, and then every line of
          // arithmetic HEAD's figure() held is required to be present in figureOf(),
          // once, unchanged — so "moved whole" is checked rather than trusted, and
          // that half holds whether or not the pass has landed.
          const now = B.fns.get("figure") || "", was = A.fns.get("figure") || "";
          const own = B.fns.get("figureOf") || "";
          ok(!!now && !!was && !!own, "figure() and figureOf() are both defined");
          const HOLD = "    var sr = pre || scopedRead(pid, p);\n";
          has(now, HOLD, "the owner takes a read other than the one the section and the ring take");
          const HAND = "    return figureOf(pid, (sr && sr.main) || null, sr);\n";
          eq(now.split(HAND).length, 2, "figure() no longer hands its read to the one owner, once");
          const i = was.indexOf(HOLD), j = was.lastIndexOf("    };\n");
          // BOTH READINGS OF HEAD ARE CORRECT, AT DIFFERENT TIMES, and this used to
          // be a must() that killed the file on the second one. While the lift was
          // uncommitted, HEAD's figure() still held the arithmetic, and subtracting
          // the delegation from it is what proved the body moved WHOLE rather than
          // being retyped. The moment it shipped, HEAD's figure() IS the delegation:
          // there is nothing left to subtract, and a harness that treats that as
          // staleness exits 2 over its own success. So the landed reading gets the
          // claim that endures — the entry point every surface calls is
          // byte-identical to HEAD's and still hands its read to the one owner —
          // and the line-by-line comparison below runs only while there is a
          // pre-lift HEAD to compare against.
          const preLift = i > 0 && j > i;
          if (!preLift) {
            eq(sha(now), sha(was),
              "figure() is not HEAD's figure() — the entry point every surface calls moved in a pass " +
              "that was not allowed to move it");
            has(was, HAND, "HEAD's figure() neither holds the arithmetic nor hands it to the owner, so " +
              "this file can no longer tell which side of the lift HEAD is on");
          }
          const lifted = preLift ? was.slice(i + HOLD.length, j + "    };\n".length) : "";
          if (preLift && sha(now) !== sha(was)) {
            eq(sha(now.replace(HAND, lifted)), sha(was),
              "figure() is not HEAD's figure() with its body handed to the owner — the entry point " +
              "every surface calls grew or lost something on the way");
          }
          for (const line of lifted.split("\n")) {
            const t = line.trim();
            if (!t || t === "return {" || t === "};") continue;
            // The two fields the owner is HANDED rather than derives are softened
            // with `|| null`, because a caller may hand it a read that is not there.
            // Named, not skipped in silence.
            if (/^pid: String\(pid\), read: r, scoped: sr,$/.test(t)) {
              has(own, "pid: String(pid), read: r || null, scoped: sr || null,",
                "the owner does not fail soft on a read handed in as null");
              continue;
            }
            if (/^var r = \(sr && sr\.main\)/.test(t)) continue;   // the read is a parameter now
            eq(own.split(t).length, 2, `figureOf() does not hold HEAD's figure() line "${t}" exactly once`);
          }
          ok(!/scopedRead\(|\bread\(pid/.test(own.replace(/^\s*\/\/.*$/gm, "")),
            "figureOf() takes a read of its own — it exists so a surface already holding one pays " +
            "for no second scoring pass");
        }

        // ── and the sentence itself, locked ─────────────────────────────────────
        // Two forms and no third, no party, no rate, and no verdict composed
        // alongside them. The literals come out of the gate before the word walls
        // run, because the sentence's own last word is "score" — that is the half
        // doing the work.
        {
          const gate = [B.fns.get("sliceNoteHtml"), B.fns.get("sliceLineN"),
            B.rest.match(/\n\s*var SLICE_LINE = [^\n]*\n/) ? RegExp.lastMatch : ""].join("\n");
          has(gate, "Pattern from the House rolls on file — not a career score.",
            "the slice sentence's no-number form is not the locked copy");
          has(gate, "'Pattern from ' + n + ' House rolls on file — not a career score.'",
            "the slice sentence's numbered form is not the locked copy");
          has(B.rest, "var SLICE_CUTOFF = 32;",
            "the slice gate's documented instrument cutoff moved — 32 is measured from the live corpus " +
            "in scripts/test-brief-slice-disclosure.mjs, which also names the files it silences");
          has(B.fns.get("sliceNoteHtml") || "", "(c.acts === c.rolls) ? sliceLineN(c.acts) : SLICE_LINE",
            "the number is printed without the two published counts having to agree first");
          const gcode = gate.replace(/^\s*\/\/.*$/gm, "").replace(/'[^']*'/g, "''");
          ok(!/toFixed|Math\.(round|max|min)|\/\s*100|\*\s*100/.test(gcode),
            "the slice gate grew arithmetic of its own — every figure in it is a re-print");
          ok(!/\bscore\b|\bweight\b|MIN_|FLOOR|publishable|PublicationFloor/.test(gcode),
            "the slice gate reads a score, a weight or the publication floor");
          ok(!/\.party\b|Republican|Democrat|GOP/i.test(gcode), "the slice gate reads a party");
          ok(!/incomplete|limited record|early in term/i.test(gcode),
            "the slice gate composes a verdict about the person alongside its sentence about the file");
        }
        // Named individually as well as covered by the set above, because these are the
        // ones the brief said not to touch and a reader of this file should be able to
        // see them checked by name.
        // shapeMatchHtml IS NO LONGER IN THIS LIST, and the reason is worth stating
        // where the exception is taken. Its two loading sentences split on whether
        // the shipped index holds a record for this person, and they asked for that
        // by testing `formalKnown(pid) === 'deep'`. formalKnown gained a fourth
        // answer in this pass ('thin', for a file the index counts acts for across
        // fewer than eight distinct measures), so leaving that literal in place
        // would have CHANGED Direction Match's copy on those files — the opposite of
        // what the brief asked for. Both sites now put the question by its own name,
        // formalHasRecord(), which is 'deep' or 'thin'. The bytes moved so the
        // behaviour would not, and the behaviour is proved rather than asserted:
        // scripts/test-seed-yields-to-record.mjs boots HEAD's word-action.js beside
        // the working copy and compares the rendered Direction Match block for every
        // roster member whose read is warming — the only state these lines are
        // reachable in.
        // heroRead IS NO LONGER IN THIS LIST EITHER, on the same terms and for a
        // narrower reason. Its sub-line spelled the ⚖️ section's fraction a fourth
        // time — c.tested + ' of ' + c.scorable + ' tested' — and its percentage
        // gate asked `r.pct !== null` directly. Both now go through the shared
        // owner, so the ring cannot size itself against one set while the section a
        // screen below sizes itself against another. Nothing else in it moved: the
        // floors it reads, the waiting ladder under the fraction, the scope suffix,
        // the ⏳/— fallbacks and every field it returns are HEAD's, which the
        // subtraction directly above proves byte for byte rather than asserts.
        for (const f of ["read", "scopedRead", "issueRead", "ringDash",
          "shapeRead", "recordDepth", "mappedUnits", "judgedOf"]) {
          if (!A.fns.has(f)) { ok(false, `word-action.js still defines ${f}()`); continue; }
          eq(sha(A.fns.get(f)), sha(B.fns.get(f) || ""),
            `${f}() is byte-identical to HEAD — Direction Match and the floors did not move`);
        }

        // Everything outside a function: the FRAME copy table that names the metric, the
        // tier weights, SHAPE_MIN / SHAPE_MIN_READ, HERO_REPAINT. Comments are stripped
        // because this pass wrote a long one explaining the defect, and the declarations
        // the two passes ADDED are set aside by name — each one listed here, so a value
        // that appears without being named in this test still fails.
        //
        //   SEED_NOTE          the seed brief's disclosure line
        //   FORMAL_DEEP_MIN    the measure count that tells 'deep' from 'thin'
        //   PAYLOAD_GRACE_MS   how long a landed payload may still be "arriving"
        //   _liveAt/_liveTimer the payload clock and its one timer
        //   MAPPED_GAP_COPY    the mapping-gap sentence, quoted once
        //   EMPTY_FILE_COPY    the empty-file paragraph itself, hoisted out of the
        //                      branch it used to be inlined at so that there is one
        //                      literal to guard and one door to it
        //   HERO_REPAINT       gained 'pdx-record-noted' — the arrival announcing
        //                      itself, which is the event that ends the seed. The
        //                      three it already carried are asserted unchanged
        //                      beside it rather than being waved through.
        const REPAINT_RE = /\n\s*var HERO_REPAINT = \[[\s\S]*?\];\n/;
        for (const src of [A.rest, B.rest]) {
          const m = src.match(REPAINT_RE);
          must(m, "word-action.js no longer declares HERO_REPAINT as a literal list");
          for (const ev of ["pdx-consistency-warm", "pdx-voting-warm", "pdx-brief-timeout"]) {
            has(m[0], ev, `HERO_REPAINT lost ${ev} — a surface that used to repaint no longer does`);
          }
        }
        has(B.rest.match(REPAINT_RE)[0], "pdx-record-noted",
          "HERO_REPAINT does not listen for the arrival itself, so a payload that lands " +
          "without a lane event repaints nothing");
        const bare = (src) => src
          .replace(/\/\*[\s\S]*?\*\//g, "")
          .replace(/^\s*\/\/.*$/gm, "")
          .replace(/\n\s*var SEED_NOTE = [\s\S]*?';\n/g, "\n")
          .replace(/\n\s*var MAPPED_GAP_COPY = [\s\S]*?';\n/g, "\n")
          .replace(/\n\s*var EMPTY_FILE_COPY = [\s\S]*?';\n/g, "\n")
          // The four wait/failure sentences, lifted out of briefAbsenceCopy's
          // branches so the one door can return the same wording those branches do
          // instead of a second copy that drifts from them. Each is one unbroken
          // literal; the branches that used to inline them are in TOUCHED above.
          .replace(/\n\s*var WAIT_ONFILE_COPY = [^\n]*\n/g, "\n")
          .replace(/\n\s*var WAIT_BARE_COPY = [^\n]*\n/g, "\n")
          .replace(/\n\s*var FAILED_ONFILE_COPY = [^\n]*\n/g, "\n")
          .replace(/\n\s*var FAILED_BARE_COPY = [^\n]*\n/g, "\n")
          // …and the four readers the rule is now published under, so a harness can
          // assert it against the module a browser actually LOADED rather than only
          // against this file — which is the whole finding of this round. Pure
          // reads; §6 of test-vote-chip-outranks-empty.mjs asserts every one.
          // Line-anchored rather than newline-delimited: these four exports are
          // CONSECUTIVE lines, and a /\n…\n/g pattern eats the next match's leading
          // newline and silently skips every other one.
          .replace(/^\s*(?:voteChipN|briefRecordOnHand|briefEmptyForbidden|briefEmptyLegal): [A-Za-z0-9_$]+,\n/gm, "")
          // …and the sixth round's two: the documented instrument cutoff above
          // which the file is no longer a small enough slice to name, and the
          // no-number form of the sentence. Both are asserted by name above —
          // SLICE_CUTOFF against the figure the slice harness measured from the
          // live corpus, SLICE_LINE against the locked copy — so setting them aside
          // here removes bytes that are checked, not bytes that are unchecked.
          .replace(/\n\s*var SLICE_CUTOFF = [^\n]*\n/g, "\n")
          .replace(/\n\s*var SLICE_LINE = [^\n]*\n/g, "\n")
          .replace(/\n\s*var FORMAL_DEEP_MIN = [^\n]*\n/g, "\n")
          .replace(/\n\s*var PAYLOAD_GRACE_MS = [^\n]*\n/g, "\n")
          .replace(/\n\s*var _liveAt = [^\n]*\n/g, "\n")
          .replace(REPAINT_RE, "\n")
          // STATED_NOTE (v551) gained one clause: a Locker claim matched to a formal
          // record is the exception to "not counted in the figure". Asserted below.
          .replace(/\n\s*var STATED_NOTE = [^\n]*\n/g, "\n")
          .replace(/\n\s*\n/g, "\n").trim();
        has(B.rest, "none of these is a formal act, and Locker-read stances are not counted in the figure above unless the claim names a measure their own formal record on that issue answers.",
          "STATED_NOTE says Locker stances stay out of the figure unless matched to a formal record");
        has(B.rest.match(REPAINT_RE)[0], "pdx-locker-verified",
          "HERO_REPAINT listens for a Locker claim being matched to a formal record");
        const xa = bare(A.rest), xb = bare(B.rest);
        ok(xa.length > 3000, "the file's top-level constants were isolated from its functions");
        eq(sha(xa), sha(xb),
          "every constant in word-action.js — FRAME, the tier weights, the shape gate, the repaint list — is byte-identical to HEAD");
      }
    }
  }

  // And the pass touched no scoring vocabulary in the files it DID change. Read
  // with comments stripped: the edge function DISCUSSES the copy walls at length in
  // prose, and a rule that a comment cannot name the thing it forbids would push
  // that reasoning out of the file where it belongs.
  const code = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  const spCode = code(SP_SRC);
  ok(spCode.includes("personCrawlBlock"), "the edge's block builder survived comment-stripping");
  hasnt(spCode, "Accountability", "the edge function names no score");
  hasnt(spCode, "directionMatch", "…and reads no match figure");
  ok(!/%\s*[+"`]|percent/i.test(spCode), "…and formats no percentage");
  const pf = PF_SRC.slice(PF_SRC.indexOf("function crawlDone"), PF_SRC.indexOf("function restore"));
  ok(!/%|score|pct/i.test(pf), "the app's hide helper computes nothing and prints nothing");
}

console.log("");
if (failures.length) {
  console.error(`✗ person crawl block: ${failures.length} failure(s), ${passed} passed\n`);
  failures.forEach((f) => console.error(`   · ${f}`));
  process.exit(1);
}
console.log(`✓ person crawl block: /p/<pid> is its own document, and it names one person — ${passed} assertions passed\n`);
