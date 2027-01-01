#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// gen-bill-docs.mjs — the bill documents that exist, for the edge and the sitemap
// ─────────────────────────────────────────────────────────────────────────────
// WHAT THIS WRITES
//
//   db/bill-docs.json   one entry per /b/<sitting>/<number> document, keyed
//                       "<sitting>|<number>", the number spelled exactly as the
//                       row prints it. Each entry carries what the document's
//                       body says and nothing else:
//
//                         s   the sitting — a congress ("119") or a state
//                             session code ("2025GS")
//                         n   the printed number ("H.J.Res. 131")
//                         c   the chamber the row records ("house", "utah senate")
//                         t   the title the archive stores for the measure
//                         m   the issues it is mapped to, one entry per issue:
//                             { i: the issue's label, k: the issue's key,
//                             l: the effect line stored for that pair — absent
//                             where none is stored }
//
//                       and, from the official record (db/bill-record.json):
//
//                         st  the status key, derived from the record's actions
//                             (scripts/bill-record-core.mjs deriveStatus)
//                         sl  the status label the page prints FIRST
//                         o   origin: { c: chamber, d: date introduced }
//                         sp  sponsors and co-sponsors already in the roster
//                             with a recorded vote, by role, roster ids in the
//                             record's order: { s: sponsor, f: floor sponsor
//                             (Utah), c: co-sponsors }. The page prints each
//                             id's own roster name (db/share-index.json).
//                         su  how many more the record lists who are not in
//                             the roster, by the same role keys — counted,
//                             never named
//                         h   the key actions: { d: date, a: the stage label,
//                             x: the record's own text }
//                         rs  the official record page the above was read from
//                         dv  (omnibus mandate bills only) the bill broken into its
//                             divisions, or titles where it has none: [{ d: "Division B",
//                             h: its heading, m: [{ i, k }] the issues its own
//                             headings name }]. No score, no direction.
//                         tx  (mandate bills only) the newest text version the
//                             record lists: { v: its label, d: its date }. The
//                             page links the text on Congress.gov, <rs>/text.
//                         crs (when an official CRS summary is on file)
//                             { b: the short blurb, x: the Read-more stretch
//                             when the text is longer, d: the CRS action
//                             description, a: its date }. Official wording,
//                             not a rewrite.
//
//   person-bills.json   the same sponsor resolution turned around: roster id →
//                       every bill that person sponsored or co-sponsored, with
//                       its status, so a person file lists exactly the bills
//                       whose pages link to that person, and no others.
//
//   bill-search-index.js   window.PDX_BILL_SEARCH — one row per bill document,
//                       [sitting, number, title, status, chamber, issue keys],
//                       the eye's formal-record index of every bill page. The
//                       eye loads it on demand and searches it by number and
//                       title beside the live /measures list, so a bill the
//                       live list has not reached (or a page the live list
//                       never carries) is still findable. WRITTEN IN THE SAME
//                       RUN AS db/bill-docs.json, and --check fails if it is
//                       stale: a pass that adds or changes a bill page rebuilds
//                       the eye's index by running this script, with no second
//                       step to forget.
//
//   bill-official.json  the official-record blocks of every bill page that has
//                       a record, for the in-app bill panel: origin, sponsors
//                       by role with the roster's own name (the same ids and
//                       the same names the page prints — an id the share
//                       index does not name is dropped, as on the page), the
//                       count of others the record lists, the history rows
//                       and the record page. The panel opens over the page,
//                       from the eye and from every drawer, and on a bill
//                       with no roll calls it used to print the number, the
//                       chamber, a summary and the status and nothing else.
//                       It now prints the same three blocks the page does,
//                       from this file, whether or not the bill has a roll
//                       call or an issue mapping. Written in the same run as
//                       db/bill-docs.json, from the same entries.
//
// WHY IT EXISTS
//
// /b/119/H.J.Res.%20131 was in the sitemap and every drawer pointed at it, and
// the server answered it with index.html. The bill appeared only after the
// homepage's JavaScript opened a panel over itself, and the edge rewrote the
// <head> and put nothing in the <body>. A crawler got the homepage under a
// bill's title. The address is now its own document (bill.html), and the edge
// writes the bill INTO the body — and this file is what it writes from.
//
// WHERE THE WORDS COME FROM — nowhere new.
//
//   · Identity (sitting, number, chamber, title) is measureAddresses() in
//     vr-measure-addresses.mjs, the same projection of the applied migrations
//     the sitemap has listed bills from since bills had addresses. The floor is
//     that file's floor: a number, a sitting, a citable source and something to
//     read. No second rule.
//   · A title the migrations only ever stored as a placeholder ("Roll call 247")
//     is read from db/vr-measure-identity.json — the curated identity table the
//     ingest applies to exactly those rows — and printed only when that table
//     names the same (congress, number). Otherwise no title is printed at all.
//   · Which issues: the `issues` set measureAddresses() keeps for the row — the
//     keys its mapping inserts named, with every later re-key and delete in
//     the migrations replayed over them, so a filing a correction withdrew is
//     not printed. The label is the issue's own, from ISSUE_MAP in
//     issue-map.js. A key with no label there is not printed under a made-up
//     name. A measure mapped to nothing has no `m`, and its document says
//     nothing about issues at all — not "touches none".
//   · The effect lines are consistency.js's _DOS_EFFECT, else the pair's curated
//     `did` in _DOS_MECH, held to the drawer's own row rule (_dosEffectOk): one
//     sentence, 140 characters or fewer, no word about how the archive coded the
//     act. This is the line the issue drawer already prints under the row; it is
//     lifted out of the shipped source, not rewritten. A line sits only under
//     the issue it is stored on: an issue with no line that passes is listed
//     bare, and a line stored for an issue the measure is NOT mapped to is
//     not printed — there is no row in any drawer for it to sit under.
//
// WHAT IT DELIBERATELY DOES NOT CARRY. No scraped Congress.gov text, no score,
// no percentage, no support/oppose direction, no tally of members, no mapping
// weight, no primary flag. An entry is an issue's name and, where one is stored,
// what the act did to it; which way a vote on it "counts" is not on the
// document.
//   THE ONE SUMMARY IT DOES CARRY. `crs` is the official Congressional Research
//   Service blurb for a People's Mandate bill (and any mandate omnibus with a
//   "What's packed in" breakdown), read from db/crs-bill-summaries.json — the
//   CRS text Congress.gov publishes, HTML stripped, not rewritten. A bill with
//   no CRS summary has no `crs` field, and the page keeps printing its title.
//
// THE SITEMAP READS THIS FILE. gen-sitemap.mjs lists a bill only if it has an
// entry here, so every advertised /b/ address is a document the edge can write.
// An address with no entry is the empty document and is never advertised.
//
// USAGE
//   node scripts/gen-bill-docs.mjs           # write db/bill-docs.json
//   node scripts/gen-bill-docs.mjs --check   # exit 1 if it is stale
//   node scripts/gen-bill-docs.mjs --utah-cache <dir>
//       reuse downloaded official responses listed in <dir>/index.json
//
// New Utah bills, and changed ones missing required fields, are built from the
// official enrolled text saved in db/utah-enrolled-bills.json. A bill without
// official enrolled text is omitted and retried on the next writing run.
// ─────────────────────────────────────────────────────────────────────────────
import fs from "node:fs";
import path from "node:path";
import url from "node:url";
import vm from "node:vm";
import { measureAddresses } from "./vr-measure-addresses.mjs";
import { buildSectionDeepLink, isBillTextUrl } from "../netlify/lib/bill-section-link.mjs";

// ── Versioned bill text ──────────────────────────────────────────────────────
// Some bills are read in more than one official text: the text as introduced,
// and a later substitute that the cards cite (S. 5653 / BAAJA: introduced text
// vs. the Senate substitute S.Amdt. 6883, published as H.R. 2347 EAS). The
// standard pattern, kept in the ledger (db/bill-standard/<bill>.json):
//   · identity.currentText { version, label, url } — the current official text.
//     Published as doc.ct { v, l, u } and bill-official.json ct [v, l, u].
//   · status.timeline[].textUrl (+ textLabel) — the text of an earlier version,
//     stored on the history row for the action that produced it (e.g. the
//     "Introduced" row). Published as h[].u (+ h[].vl) and, in
//     bill-official.json, as optional 4th (url) and 5th (label) items.
//   · each mapping row / provision keeps the sourceUrl of the version it was
//     read from, so cards link the version their citation belongs to.
// scripts/verify-bill-sections.mjs --live checks each citation and deep link
// against the version it belongs to. Only official full-text HTML is accepted.
export function isOfficialTextUrl(u) {
  return typeof u === "string" && isBillTextUrl(u.trim()) && !u.includes("#");
}

// The issues the stance engine will not give a side to: _RD_NO_POLE in
// stance-helpers.js plus every *_balance key (its _rdSuppressedKey). Read from
// that file, never copied, so the two cannot drift.
export function noSideKeys(root) {
  const src = fs.readFileSync(path.join(root || ROOT, "stance-helpers.js"), "utf8");
  const at = /var _RD_NO_POLE = \{([\s\S]*?)\};/.exec(src);
  const set = new Set();
  if (at) for (const m of at[1].replace(/\/\/.*$/gm, "").matchAll(/([A-Za-z0-9_]+)\s*:/g)) set.add(m[1]);
  // gov_balance ("Balance the Budget") takes a side; every other *_balance key does not.
  return (k) => set.has(k) || (/_balance$/.test(k) && k !== "gov_balance");
}
import { deriveStatus, statusLabel, historyRows, resolveSponsors, rosterTables, groupOf } from "./bill-record-core.mjs";
import { sameTextTable } from "./gen-same-text.mjs";
import { validateLedger } from "./bill-standard-core.mjs";
import { applyUtahSources, collectUtahSources, utahCandidates, utahDownloader, readUtahSources } from "./utah-enrolled-bills.mjs";

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "db", "bill-docs.json");
const OUT_PEOPLE = path.join(ROOT, "person-bills.json");
const OUT_SEARCH = path.join(ROOT, "bill-search-index.js");
const OUT_OFFICIAL = path.join(ROOT, "bill-official.json");
const CHECK = process.argv.includes("--check");

const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

// One object literal out of consistency.js, evaluated on its own. The same lift
// scripts/test-issue-ledger.mjs makes, so the generator and the test read the
// store the same way.
function liftTable(src, name) {
  const a = src.indexOf(`var ${name} = {`);
  if (a === -1) throw new Error(`${name} is not in consistency.js in the form this generator reads`);
  const b = src.indexOf("\n  };", a);
  return vm.runInNewContext("(" + src.slice(a + `var ${name} = `.length, b + 4) + ")");
}

// The drawer's row rule, transcribed from _dosEffectOk in consistency.js. A test
// (test-bill-document.mjs) holds the two to the same verdicts.
const METHOD = /\b(?:precedent|mirror|discriminator|primary row|secondary row|vocabulary (?:carries|has) no|coded|chip|mapped|filed as|weighted)\b/i;
export function effectOk(raw) {
  const s = String(raw == null ? "" : raw).replace(/\s+/g, " ").trim();
  if (!s || s.length > 140 || !/[.!?]$/.test(s)) return "";
  if (/[.!?]\s+["“(]?[A-Z0-9]/.test(s.replace(/\bU\.S\./g, "US"))) return "";
  if (METHOD.test(s)) return "";
  return s;
}

const stripEmoji = (s) => String(s || "").replace(/^[^\p{L}\p{N}]+/u, "").trim();

// ISSUE_MAP's labels, read out of issue-map.js by key: the first `key: { label:
// '…'` at the start of a line. db/share-index.json carries the same labels for
// the keys it indexes, and a test holds the two to agreement.
export function issueLabels(src) {
  const out = {};
  for (const m of String(src).matchAll(/^\s*([a-z][a-z0-9_]*):\s*\{\s*label:\s*'((?:[^'\\]|\\.)*)'/gm)) {
    if (!(m[1] in out)) out[m[1]] = m[2].replace(/\\(.)/g, "$1");
  }
  return out;
}
const PLACEHOLDER = /^(?:roll\s*call|vote)\s*(?:no\.?|#)?\s*\d+/i;

// `opts.records` replaces db/bill-record.json — scripts/test-bill-sponsors-history.mjs
// passes {} to show the record adds its fields and changes no other.
export function billDocs(root, opts = {}) {
  const R = (f) => fs.readFileSync(path.join(root || ROOT, f), "utf8");
  const src = R("consistency.js");
  const EFFECT = liftTable(src, "_DOS_EFFECT");
  const MECH = liftTable(src, "_DOS_MECH");
  const labels = issueLabels(R("issue-map.js"));
  const identity = new Map();
  for (const m of JSON.parse(R("db/vr-measure-identity.json")).measures || []) {
    if (m && m.number && m.title) identity.set(`${m.congress}|${String(m.number).trim()}`, String(m.title).trim());
  }

  // The stored line for one (measure, issue) pair, held to the drawer's rule.
  const lineFor = (num, cong, issue) => {
    const k = `${num}|${cong}|${issue}`;
    return effectOk(EFFECT[k] || (MECH[k] && MECH[k].did) || "");
  };

  const index = measureAddresses(root || ROOT);
  // A correction this reader could not place might have withdrawn an issue a
  // document would then still name. Refuse to write rather than print it.
  if (index.stats.unresolvedCorrections.length) {
    const u = index.stats.unresolvedCorrections[0];
    throw new Error(`${index.stats.unresolvedCorrections.length} mapping correction(s) in the migrations could not be replayed (first: ${u.file} — ${u.why})`);
  }

  const recordFile = path.join(root || ROOT, "db", "bill-record.json");
  const records = opts.records || (fs.existsSync(recordFile) ? JSON.parse(fs.readFileSync(recordFile, "utf8")).records || {} : {});
  const T = rosterTables(root || ROOT);

  // The record's fields on a document: status, origin, roster-linked sponsors,
  // the key actions and the record page. One reading for every document, whichever
  // file the record came from.
  const addRecord = (doc, sitting, number, rec) => {
    const status = deriveStatus(sitting, number, rec);
    doc.st = status.st;
    doc.sl = statusLabel(status.st, status.why, sitting);
    doc.o = { c: rec.ch || "", d: rec.in || "" };
    const sp = resolveSponsors(T, sitting, rec);
    const ROLE = { sponsor: "s", floor_sponsor: "f", cosponsor: "c" };
    const byRole = {};
    for (const x of sp.linked) (byRole[ROLE[x.r]] = byRole[ROLE[x.r]] || []).push(x.p);
    if (Object.keys(byRole).length) doc.sp = byRole;
    const su = {};
    for (const [r, v] of Object.entries(sp.unlinked)) if (v > 0) su[ROLE[r]] = v;
    if (Object.keys(su).length) doc.su = su;
    doc.h = historyRows(sitting, number, rec, status).map(({ d, a: label, x }) => ({ d, a: label, x }));
    doc.rs = rec.src;
  };

  const docs = {};
  for (const a of index.published) {
    const key = `${a.sitting}|${a.number}`;
    let title = String(a.title || "").trim();
    if (!title || PLACEHOLDER.test(title) || title.toLowerCase() === a.number.toLowerCase()) {
      title = identity.get(`${a.sitting}|${a.number}`) || "";
    }
    // One entry per mapped issue, in label order: the label, the issue's own key
    // (the page's "Also touches" chips link to /i/<key>), and the line stored for
    // THAT pair if one passes. Never another issue's line.
    const m = [...a.issues]
      .map((k) => {
        const i = stripEmoji(labels[k] || "");
        const l = i ? lineFor(a.number, a.sitting, k) : "";
        return l ? { i, k, l } : { i, k };
      })
      .filter((x) => x.i)
      .sort((p, q) => p.i.localeCompare(q.i));
    const doc = { s: a.sitting, n: a.number, c: a.chamber || "", t: title };
    if (m.length) doc.m = m;
    // The official record: status first, then origin, sponsors, history.
    const rec = records[key];
    if (rec) addRecord(doc, a.sitting, a.number, rec);
    docs[key] = doc;
  }
  if (!opts.noMandate) {
    // The bills on the People's Mandate cards (db/mandate-bills-source.json) that
    // the migrations do not hold. They have no issue mapping here — nothing maps
    // one — so a page says what the official record says (title, status, origin,
    // sponsors, key actions) and nothing about issues. Where a bill is already a
    // document above, that document stands: this adds, it never overrides.
    for (const [key, doc] of Object.entries(mandateDocs(root || ROOT, addRecord, labels))) if (!docs[key]) docs[key] = doc;
  }
  if (!opts.noLedgers) {
    // A ledger-published file whose measure the migrations now also hold (S. 5653,
    // 20261214000000_vr_seed_baaja_s5653.sql): the ledger still writes the page.
    // Its fields win over the record-derived ones, its mapping table stays, and
    // `ld.vr` says the Voting Record holds the measure, so the file is also listed
    // on its sponsors' person files.
    for (const [key, doc] of Object.entries(ledgerDocs(root || ROOT))) {
      if (!docs[key]) { docs[key] = doc; continue; }
      docs[key] = { ...docs[key], ...doc, ld: { ...doc.ld, vr: true } };
    }
  }
  // Direction, last, so a document a ledger rewrote keeps it: `d` is "s" or "o"
  // on an issue entry, ONLY where the Voting Record's own curated
  // vr_measure_issues.support_meaning says a Yea supports (yea_supports) or
  // opposes (yea_opposes) the issue, and never on an issue the stance engine
  // refuses to give a side. Mandate links, the tagger and proposals set none.
  const noSide = noSideKeys(root);
  const SIDE = { yea_supports: "s", yea_opposes: "o" };
  for (const a of index.published) {
    const doc = docs[`${a.sitting}|${a.number}`];
    if (!doc || !doc.m || !a.dirs) continue;
    for (const x of doc.m) {
      const side = x.k && !noSide(x.k) ? SIDE[a.dirs.get(x.k)] : "";
      if (side) x.d = side;
      // Both sides of one key on one bill (a yea_supports row AND a yea_opposes
      // row): `b: 1`, so the timeline colours read that key as no direction, the
      // way stance-helpers.js does (_BOTH_SIDES). `d` itself is unchanged.
      const set = x.k && !noSide(x.k) && a.sideSets ? a.sideSets.get(x.k) : null;
      if (set && set.has("yea_supports") && set.has("yea_opposes")) x.b = 1;
    }
  }
  // A ledger-published file keeps both sides on its own rows; mark them too.
  for (const doc of Object.values(docs)) {
    const rows = (doc.ld && doc.ld.rows) || [];
    if (!rows.length || !doc.m) continue;
    for (const x of doc.m) {
      if (!x.k || noSide(x.k)) continue;
      const ds = new Set(rows.filter((r) => r.k === x.k).map((r) => r.d));
      if (ds.has("yea_supports") && ds.has("yea_opposes")) x.b = 1;
    }
  }
  // Official CRS blurbs, last of all, on any document we have a summary for
  // (mandate bills, including ones the migrations already hold). A bill with
  // no CRS summary is left alone. Display only: this does not map or score.
  // Tag-only topics, after direction so a tagged topic never picks up a side.
  if (!opts.noTopicTags) applyTopicTags(docs, root || ROOT, labels);
  if (!opts.noCrs) attachCrsSummaries(docs, root || ROOT);
  attachIssueSources(docs, index, root || ROOT);
  applyVersionedTextLinks(docs);
  if (opts.baseOnly) return docs;
  applyUtahSources(docs, root || ROOT, records, index, addRecord, effectOk);
  attachSuperseded(docs, root || ROOT);
  return docs;
}


// Fold official CRS summaries onto documents we already built. Display only.
// ── Tag-only topics (db/bill-topic-tags.json, hand-kept) ────────────────────
// A topic a bill touches but is not scored under (e.g. a bill that cuts both
// ways on it). The entry joins the bill's topic list `m` with the topic's label
// only: no `d` (no supports/opposes side) and no `l` (no effect line). Nothing
// is written to vr_measure_issues, so scoring never sees it. A topic the bill
// already lists is skipped. A bill with no document, or a key with no label in
// issue-map.js, throws.

// Attach each bill-topic pair's verified official source URL (with a W3C text
// fragment deep-link when a full-text HTML URL and section/title citation exist)
// and short citation label (`u` and `r` on doc.m entries). Never fabricates a URL.
// Versioned bill text: on a bill with a current official text (doc.ct), every
// ledger row and topic card whose source is one of ct.s (superseded stand-in
// links) is pointed at the current official text, with its section deep link
// rebuilt. Rows and cards on an earlier stored version (e.g. the introduced
// text kept on the history row) are left alone.
export function applyVersionedTextLinks(docs) {
  let changed = 0;
  for (const doc of Object.values(docs)) {
    if (!doc || !doc.ct || !doc.ct.u || !Array.isArray(doc.ct.s) || !doc.ct.s.length) continue;
    const sup = new Set(doc.ct.s);
    const rows = doc.ld && Array.isArray(doc.ld.rows) ? doc.ld.rows : [];
    for (const row of rows) {
      if (row && sup.has(String(row.u || "").split("#")[0])) { row.u = doc.ct.u; changed++; }
    }
    for (const x of doc.m || []) {
      if (!x) continue;
      const base = String(x.u || "").split("#")[0];
      const lr = rows.find((r) => r && r.k === x.k && r.u === doc.ct.u);
      if (!sup.has(base) && !(lr && base !== doc.ct.u && !officialTextBaseIsEarlier(doc, base))) continue;
      const built = buildSectionDeepLink(doc.ct.u, (lr && lr.r) || x.r || "", undefined);
      x.u = built && built.url ? built.url : doc.ct.u;
      if (built && built.ref && !x.r) x.r = built.ref;
      changed++;
    }
  }
  return changed;
}

function officialTextBaseIsEarlier(doc, base) {
  return (doc.h || []).some((h) => h && h.u === base);
}

export function attachIssueSources(docs, index, root) {
  const seedFile = path.join(root || ROOT, "db", "vr-issue-seed.json");
  const seedMap = new Map();
  if (fs.existsSync(seedFile)) {
    const seed = JSON.parse(fs.readFileSync(seedFile, "utf8"));
    for (const m of seed.measures || []) {
      if (!m || !m.number) continue;
      const sit = m.congress != null ? String(m.congress) : String(m.session || "").trim();
      if (!sit) continue;
      const mUrl = typeof m.sourceUrl === "string" ? m.sourceUrl.trim() : "";
      for (const x of m.issues || []) {
        if (!x || !x.issueKey) continue;
        const k = `${sit}|${String(m.number).trim()}|${x.issueKey}`;
        const u = (typeof x.sourceUrl === "string" && x.sourceUrl.trim()) || mUrl;
        const rat = typeof x.rationale === "string" ? x.rationale.trim() : "";
        const prev = seedMap.get(k);
        if (!prev || (!isBillTextUrl(prev.url) && isBillTextUrl(u))) {
          seedMap.set(k, { url: u || (prev ? prev.url : ""), rationale: rat || (prev ? prev.rationale : "") });
        } else if (rat && !prev.rationale) {
          prev.rationale = rat;
        }
      }
    }
  }

  const pubByKey = new Map();
  if (index && Array.isArray(index.published)) {
    for (const a of index.published) pubByKey.set(`${a.sitting}|${a.number}`, a);
  }

  for (const [docKey, doc] of Object.entries(docs)) {
    if (!doc || !Array.isArray(doc.m) || !doc.m.length) continue;
    const pub = pubByKey.get(docKey);
    const ledgerRows = (doc.ld && Array.isArray(doc.ld.rows)) ? doc.ld.rows : [];
    const fallbackTextUrl = doc.tx && typeof doc.rs === "string" && /^https:\/\/www\.congress\.gov\/bill\//.test(doc.rs)
      ? `${doc.rs.replace(/\/+$/, "")}/text`
      : "";
    const fallbackUrl = fallbackTextUrl || (pub && pub.source) || (typeof doc.rs === "string" ? doc.rs : "");

    for (const x of doc.m) {
      if (!x || !x.k) continue;
      const lr = ledgerRows.find((r) => r && r.k === x.k);
      const mig = pub && pub.issueSources ? pub.issueSources.get(x.k) : null;
      const seed = seedMap.get(`${docKey}|${x.k}`) || null;

      const urls = [
        lr && lr.u,
        mig && mig.url,
        seed && seed.url,
        fallbackUrl,
      ].filter((u) => typeof u === "string" && /^https:\/\//i.test(u.trim())).map((u) => u.trim());

      const bestUrl = urls.find((u) => isBillTextUrl(u)) || urls[0] || "";
      if (!bestUrl) continue;

      const bestRat = (lr && lr.r) || (mig && mig.rationale) || (seed && seed.rationale) || "";
      const refs = lr && Array.isArray(lr.s) ? lr.s : undefined;
      const built = buildSectionDeepLink(bestUrl, bestRat, refs);
      if (built && built.url) {
        x.u = built.url;
        if (built.ref) x.r = built.ref;
      }
    }
  }
  return docs;
}

export function applyTopicTags(docs, root, labels) {
  const f = path.join(root || ROOT, "db", "bill-topic-tags.json");
  if (!fs.existsSync(f)) return 0;
  const bills = JSON.parse(fs.readFileSync(f, "utf8")).bills || {};
  let added = 0;
  for (const [key, tags] of Object.entries(bills)) {
    const doc = docs[key];
    if (!doc) throw new Error(`db/bill-topic-tags.json: ${key} has no bill document`);
    for (const t of Array.isArray(tags) ? tags : []) {
      const k = t && t.k;
      const label = stripEmoji((k && labels[k]) || "");
      if (!label) throw new Error(`db/bill-topic-tags.json: ${key} names unknown topic key ${JSON.stringify(k)}`);
      const m = doc.m || (doc.m = []);
      if (m.some((x) => x.k === k)) continue;
      m.push({ i: label, k });
      m.sort((p, q) => p.i.localeCompare(q.i));
      added++;
    }
  }
  return added;
}

export function attachSuperseded(docs, root) {
  const f = path.join(root || ROOT, "db", "bill-superseded.json");
  if (!fs.existsSync(f)) return docs;
  const bills = JSON.parse(fs.readFileSync(f, "utf8")).bills || {};
  for (const [key, rec] of Object.entries(bills)) {
    if (!docs[key] || !rec || !rec.supersededBy) continue;
    const sb = { n: String(rec.supersededBy), s: String(rec.sitting || docs[key].s || "") };
    if (rec.note) sb.note = String(rec.note);
    docs[key] = { ...docs[key], sb };
    // Reverse lineage: the successor lists every earlier bill it replaced.
    const succSitting = String(rec.sitting || docs[key].s || "");
    const succKey = `${succSitting}|${String(rec.supersededBy).trim()}`;
    if (!docs[succKey]) continue;
    const priorSitting = String(docs[key].s || key.split("|")[0] || "");
    const priorNumber = String(docs[key].n || key.split("|").slice(1).join("|"));
    const entry = { n: priorNumber, s: priorSitting };
    if (rec.note) entry.note = String(rec.note);
    const prev = Array.isArray(docs[succKey].ss) ? docs[succKey].ss.filter((x) => x && x.n !== entry.n) : [];
    docs[succKey] = { ...docs[succKey], ss: prev.concat([entry]) };
  }
  return docs;
}

export function attachCrsSummaries(docs, root) {
  const f = path.join(root || ROOT, "db", "crs-bill-summaries.json");
  if (!fs.existsSync(f)) return docs;
  const bills = JSON.parse(fs.readFileSync(f, "utf8")).bills || {};
  for (const [key, rec] of Object.entries(bills)) {
    if (!docs[key] || !rec || !rec.blurb) continue;
    const crs = { b: String(rec.blurb) };
    if (rec.more) crs.x = String(rec.more);
    if (rec.actionDesc) crs.d = String(rec.actionDesc);
    if (rec.actionDate) crs.a = String(rec.actionDate);
    docs[key] = { ...docs[key], crs };
  }
  return docs;
}

// ── Bill files for the bills on the People's Mandate cards ──────────────────
// db/mandate-bill-record.json (scripts/fetch-mandate-bill-records.mjs, GovInfo
// BILLSTATUS — the Congress.gov bill records) holds, per bill on a mandate card,
// db/bill-record.json's entry plus the record's own title. A bill with that
// entry and a title has a page: the same document shape as any other, from the
// same record reading, with the issues the bill job's tagger maps it to (`m`, from
// the record file) and a link to the bill text (`tx`). The floor is
// the migrations' floor in kind: a printed number, a congress, a citable record
// page and a real title. An entry short of any of them publishes nothing.
export function mandateDocs(root, addRecord, labels = {}) {
  const f = path.join(root || ROOT, "db", "mandate-bill-record.json");
  if (!fs.existsSync(f)) return {};
  const out = {};
  for (const [key, rec] of Object.entries(JSON.parse(fs.readFileSync(f, "utf8")).records || {})) {
    const i = key.indexOf("|");
    const sitting = key.slice(0, i), number = key.slice(i + 1);
    const title = String((rec && rec.t) || "").trim();
    if (!/^\d{2,3}$/.test(sitting) || !/^[A-Za-z.]{1,12} \d{1,6}$/.test(number)) continue;
    if (!rec || !title || PLACEHOLDER.test(title) || !/^https:\/\/www\.congress\.gov\//.test(String(rec.src || ""))) continue;
    const doc = { s: sitting, n: number, c: rec.ch || "", t: title };
    // Issues: the record's `m` (scripts/mandate-bill-issues.mjs — the bill job's
    // own tagger over the bill's title, CRS summary and subject terms), in the
    // snapshot's entry shape: label, key, and the effect line where one passes the
    // row rule. A key with no label in issue-map.js is not printed.
    const m = (Array.isArray(rec.m) ? rec.m : [])
      .map((x) => { const i = stripEmoji(labels[x && x.k] || ""); const l = i ? effectOk(x.l) : ""; return l ? { i, k: x.k, l } : { i, k: x && x.k }; })
      .filter((x) => x.i && /^[a-z][a-z0-9_]*$/.test(x.k))
      .sort((p, q) => p.i.localeCompare(q.i));
    if (m.length) doc.m = m;
    // An omnibus bill's breakdown (scripts/mandate-bill-divisions.mjs): each
    // division or title with the issues its own headings name. { d, h, m: [{ i, k }] }.
    const dv = (Array.isArray(rec.dv) ? rec.dv : []).filter((u) => u && u.d)
      .map((u) => ({
        d: String(u.d), h: String(u.h || ""),
        m: (u.m || []).map((x) => ({ i: stripEmoji(labels[x && x.k] || ""), k: x && x.k })).filter((x) => x.i && /^[a-z][a-z0-9_]*$/.test(x.k)).sort((p, q) => p.i.localeCompare(q.i)),
      }));
    if (dv.length) doc.dv = dv;
    addRecord(doc, sitting, number, rec);
    // A person's own act on the bill (a standalone bill's `ac`): { p roster id, r "s" sponsor |
    // "m" moved a unanimous-consent request, d date, x the line, n source name, u source URL }.
    // Official hosts only. Read by personBills for the person's file; not on the bill page.
    const ac = (Array.isArray(rec.ac) ? rec.ac : []).filter((a) => a && /^[a-z0-9_]{1,80}$/.test(a.p) && (a.r === "s" || a.r === "m") && /^\d{4}-\d{2}-\d{2}$/.test(a.d || "") && a.x && a.n && /^https:\/\/www\.(?:congress|govinfo)\.gov\//.test(a.u || ""))
      .map((a) => ({ p: a.p, r: a.r, d: a.d, x: String(a.x), n: String(a.n), u: String(a.u) }));
    if (ac.length) doc.ac = ac;
    // The bill text: the newest text version's label and date. The page links the
    // text on Congress.gov (<record page>/text); no word of it is copied.
    if (rec.tx && rec.tx.v && /^\d{4}-\d{2}-\d{2}$/.test(rec.tx.d || "")) doc.tx = { v: String(rec.tx.v), d: rec.tx.d };
    out[key] = doc;
  }
  return out;
}

// ── Bill files published from a ground-truth ledger (db/bill-standard/) ─────
// A measure the migrations do not carry can still have a bill file when a
// reading pass has filled its ledger (scripts/bill-standard-core.mjs, standard
// bill-gt-v1) to the publish bar: the ledger validates with --strict (no
// "missing" completeness mark, every key in the register, every row with a
// direction, sections, a quote and a rationale, the standard's equality note).
// A ledger below the bar publishes nothing. Where the migrations also hold the
// measure, the ledger's fields are laid over the record-derived document (see
// billDocs), so the page keeps the ledger's mapping table.
//
// The entry is the same shape as every other document, plus `ld` — the
// ledger's mapping table as it stands, one row per ledger row, in ledger
// order: { k key, i label, d direction (yea_supports | yea_opposes), r the
// sections it rests on, qr the quoted section, q the quote, w the rationale,
// u the text it was read from } — with the ledger's completeness note for the
// mapping (cn), its equality statement (eq), its short names (a) and its file
// (f). Nothing is weighted, ranked or labelled primary: the ledger carries no
// such field (validateLedger refuses one) and none is added here.
const LEDGER_DIR = path.join("db", "bill-standard");
const STAGE_WORD = {
  introduced: "Introduced", in_committee: "Referred to committee", reported: "Reported from committee",
  passed_house: "Passed the House", passed_senate: "Passed the Senate", passed_both: "Passed both chambers",
  resolving_differences: "Resolving differences", to_president: "Sent to the President", enacted: "Became law",
  vetoed: "Vetoed", veto_overridden: "Veto overridden", failed: "Failed", other: "Floor action",
};
const LEDGER_STATUS = {
  introduced: ["pending", "Pending — introduced, no further action yet"],
  in_committee: ["pending", "Pending — in committee"],
  reported: ["pending", "Pending — reported from committee"],
  passed_house: ["passed_house", "Passed the House — not law"],
  passed_senate: ["passed_senate", "Passed the Senate — not law"],
  passed_both: ["passed_both", "Passed both chambers — not yet law"],
  resolving_differences: ["passed_both", "Passed both chambers — not yet law"],
  to_president: ["passed_both", "Passed both chambers — not yet law"],
  enacted: ["enacted", "Enacted — became law"],
  veto_overridden: ["enacted", "Enacted — became law"],
  vetoed: ["vetoed", "Passed Congress, vetoed"],
  failed: ["failed", "Failed — did not pass"],
};
export function ledgerDocs(root) {
  const R = (f) => fs.readFileSync(path.join(root || ROOT, f), "utf8");
  const dir = path.join(root || ROOT, LEDGER_DIR);
  if (!fs.existsSync(dir)) return {};
  const ctx = {
    issueKeys: new Set(JSON.parse(R("db/issue-keys.json")).keys),
    people: new Set(Object.keys(JSON.parse(R("db/share-index.json")).people)),
    strict: true,
  };
  const labels = issueLabels(R("issue-map.js"));
  const topicLines = fs.existsSync(path.join(root || ROOT, "db/bill-topic-lines.json"))
    ? Object.fromEntries(Object.entries(JSON.parse(R("db/bill-topic-lines.json"))).filter(([k]) => k[0] !== "_"))
    : {};
  const out = {};
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".json")).sort()) {
    const L = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
    if (validateLedger(L, ctx).errors.length) continue; // below the publish bar
    const id = L.identity, sitting = String(id.congress), number = String(id.number).trim();
    const own = (L.status && L.status[number.replace(/[^A-Za-z0-9]/g, "")]) || {};
    let [st, sl] = LEDGER_STATUS[own.status] || ["pending", "Pending — no final action yet"];
    if (/^[HS]\.Con\.Res\. /.test(number)) {
      if (own.status === "passed_both" || st === "enacted") st = "adopted";
      if (/^(adopted|passed_house|passed_senate)$/.test(st)) sl = statusLabel(st, "concurrent", sitting);
    }
    // A bill whose text became law through its floor vehicle (S. 5653 → H.R. 2347, P.L. 119-155).
    // The bill itself did not pass, so its status key stays its own; only the printed label says
    // what happened to the text, and that the bill is still where it was. Needs the vehicle's
    // status to be enacted and the law's number and date to be on its last action.
    const veh = L.identity.floorVehicle && L.status["vehicle_" + String(L.identity.floorVehicle.number).replace(/[^A-Za-z0-9]/g, "")];
    const law = veh && /^(enacted|veto_overridden)$/.test(veh.status) && !/^(enacted|veto_overridden)$/.test(own.status || "")
      ? /Became Public Law No:\s*(\d+-\d+)/i.exec((veh.lastAction && veh.lastAction.text) || "") : null;
    const stillWord = { introduced: "has had no further action", in_committee: "is still in committee", reported: "was reported from committee and has had no floor vote" }[own.status];
    if (law && stillWord) {
      const [y, mo, dy] = veh.lastAction.date.split("-").map(Number);
      const day = `${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][mo - 1]} ${dy}, ${y}`;
      sl = `Became law ${day} as Public Law ${law[1]} through ${L.identity.floorVehicle.number} — ${number} itself ${stillWord}`;
    }
    const rows = L.issues.map((x) => ({
      k: x.issueKey, i: stripEmoji(labels[x.issueKey] || ""), d: x.supportMeaning,
      r: x.provisionRefs, qr: x.quoteRef, q: x.quote, w: x.rationale, u: x.sourceUrl,
    }));
    // One plain-language line per provision, grouped by the issues it is keyed
    // to, in the ledger's order. The bill page and the panel print the first
    // usable one under that topic (bill-topic-line.ts). Display only.
    const pv = {};
    for (const p of L.provisions || []) {
      const plain = String(p.plain || "").replace(/\s+/g, " ").trim();
      if (!plain) continue;
      for (const k of p.issueKeys || []) {
        if (!/^[A-Za-z0-9_]+$/.test(k)) continue;
        (pv[k] = pv[k] || []).push(plain);
      }
    }
    // Hand-picked, plain-word lines for a ledger bill (db/bill-topic-lines.json), each
    // tied to a ledger provision by ref. When the file has this bill, its lines are the
    // ones printed under each topic it lists, in its order. Display only.
    const hand = (topicLines[`${sitting}|${number}`]) || null;
    if (hand) {
      for (const [k, list] of Object.entries(hand)) {
        const lines = list.map((x) => String(x.line || "").replace(/\s+/g, " ").trim()).filter(Boolean);
        if (lines.length && /^[A-Za-z0-9_]+$/.test(k)) pv[k] = lines;
      }
    }
    const m = [...new Map(rows.filter((x) => x.i).map((x) => [x.k, { i: x.i, k: x.k }])).values()]
      .sort((p, q) => p.i.localeCompare(q.i));
    // S. 6088's topic cards print the hand-picked plain-English line from
    // db/bill-topic-lines.json as the card's effect line (l). Scoped to this
    // bill so S. 5653's generated documents stay exactly as they are.
    if (hand && sitting === "119" && number === "S. 6088") {
      for (const x of m) {
        const list = Array.isArray(hand[x.k]) ? hand[x.k] : [];
        const line = String((list[0] && list[0].line) || "").replace(/\s+/g, " ").trim();
        if (line) x.l = line;
      }
    }
    const sp = {};
    for (const x of L.sponsors || []) {
      if (!ctx.people.has(x.politicianId)) continue;
      const r = x.role === "sponsor" ? "s" : "c";
      (sp[r] = sp[r] || []).push(x.politicianId);
    }
    const intro = (L.status.timeline || []).find((x) => x.measure === number && x.stage === "introduced");
    const doc = { s: sitting, n: number, c: id.chamber || "", t: id.shortTitle || id.officialTitle || "" };
    if (m.length) doc.m = m;
    doc.st = st;
    doc.sl = sl;
    doc.o = { c: id.chamber || "", d: (intro && intro.date) || "" };
    if (Object.keys(sp).length) doc.sp = sp;
    doc.h = (L.status.timeline || []).map((x) => ({
      d: x.date, a: x.measure === number ? STAGE_WORD[x.stage] || "Action" : `${x.measure} — ${STAGE_WORD[x.stage] || "Action"}`, x: x.text,
      // VERSIONED BILL TEXT (see "Versioned bill text" in the header): a history
      // row may carry the official text of the version tied to that action.
      ...(isOfficialTextUrl(x.textUrl) ? { u: x.textUrl.trim(), ...(x.textLabel ? { vl: String(x.textLabel) } : {}) } : {}),
    }));
    doc.rs = id.congressGovUrl;
    // The current official text, when the ledger names one (a later version than
    // the text the bill was introduced with). Static data: no database field.
    if (id.currentText && isOfficialTextUrl(id.currentText.url)) {
      doc.ct = { v: String(id.currentText.version || ""), l: String(id.currentText.label || ""), u: id.currentText.url.trim() };
      // Older links that stood in for the current text (a wrong Record page, the
      // enrolled text of the vehicle). The seeded ledger keeps them because its
      // migration is frozen; the published page links the current text instead.
      const sup = (Array.isArray(id.currentText.supersededUrls) ? id.currentText.supersededUrls : [])
        .map((x) => (typeof x === "string" ? x : x && x.url)).filter((u) => typeof u === "string" && /^https:\/\//.test(u));
      if (sup.length) doc.ct.s = sup;
    }
    doc.ld = {
      rows,
      cn: L.completeness.E_issue_mapping.note,
      eq: L.mappingEqualityNote,
      // "American Affordability" is S. 5653's (BAAJA) short name only; other ledger bills carry just their own acronym.
      a: [id.acronym, ...(id.congress === 119 && number === "S. 5653" ? ["American Affordability"] : [])].filter(Boolean),
      f: `${LEDGER_DIR}/${f}`,
      ...(Object.keys(pv).length ? { pv } : {}),
    };
    out[`${sitting}|${number}`] = doc;
  }
  return out;
}

// The person-file index: every linked sponsor row, turned around. Built from the
// docs above and nothing else, so a bill appears on a person file exactly when
// that bill's page links to that person.
// Shape: bills is one row per bill with at least one linked sponsor —
// [sitting, number, title, status key, status group, status label, issue keys] —
// the keys being exactly the ones the bill page lists (its `m`), which the person
// file prints as tags and lays the live mapping table over — and people
// maps a roster id to [bill row index, role] pairs (role "s" sponsor, "f" floor
// sponsor, "c" co-sponsor), newest sitting first.
export function personBills(docs) {
  const rows = Object.values(docs)
    // A ledger-published file is not added to person files until the measure
    // reaches them through the record (ld.vr: the Voting Record holds it).
    .filter((d) => (d.sp || d.ac) && (!d.ld || d.ld.vr))
    .sort((x, y) => y.s.localeCompare(x.s, undefined, { numeric: true }) || x.n.localeCompare(y.n, undefined, { numeric: true }));
  const bills = rows.map((d) => [d.s, d.n, d.t || "", d.st, groupOf(d.st), d.sl, (d.m || []).map((x) => x.k).filter(Boolean)]);
  const out = {};
  rows.forEach((d, i) => {
    for (const r of ["s", "f", "c"]) for (const pid of (d.sp && d.sp[r]) || []) (out[pid] = out[pid] || []).push([i, r]);
    // A person's own act (`ac`): a note on the row they already have for the bill, or, for an act that is not
    // a sponsorship ("m"), a row of its own. A note is { d, x, n, u } — date, line, source name, source URL.
    for (const a of d.ac || []) {
      const note = { d: a.d, x: a.x, n: a.n, u: a.u };
      const mine = (out[a.p] = out[a.p] || []);
      const have = mine.find((ref) => ref[0] === i && ref[1] === a.r);
      if (have) have.push(note);
      else if (a.r === "m") mine.push([i, "m", note]);
    }
  });
  const people = {};
  for (const pid of Object.keys(out).sort()) people[pid] = out[pid];
  return { bills, people };
}

function renderPeople(idx) {
  return JSON.stringify({
    _comment:
      "GENERATED by scripts/gen-bill-docs.mjs — do not edit by hand. Every bill on file a roster member sponsored (s), floor-sponsored (f, Utah) or co-sponsored (c), from the same sponsor resolution as db/bill-docs.json, so each row links to a bill page that links back. bills: [sitting, number, title, status, group (enacted | passed | failed | pending), the bill page's status label, the issue keys the bill page lists]; people: roster id → [bill index, role] or [bill index, role, note] (role m: moved a unanimous-consent request; note: { d date, x line, n source name, u source URL }, the person's own act on that bill). No score, no direction.",
    bills: idx.bills,
    people: idx.people,
  }) + "\n";
}

function render(docs) {
  return JSON.stringify({
    _comment:
      "GENERATED by scripts/gen-bill-docs.mjs — do not edit by hand. One entry per /b/<sitting>/<number> document: sitting, number, chamber, stored title, and the issues it is mapped to, each with the effect line stored for that pair where one is; and from the official record (db/bill-record.json): status (st, sl), origin (o), roster-linked sponsors (sp) and the count of others (su), the key actions (h) and the record page (rs). Read by netlify/lib/share-target.ts (the body the edge writes) and scripts/gen-sitemap.mjs (the bill rows it lists). No score, no direction.",
    docs,
  }, null, 1) + "\n";
}

// The panel's copy of each page's official-record blocks. Read off the docs
// above and nothing else, so the panel and the page cannot disagree: the origin
// as written, the linked sponsors in the page's role order with the share
// index's own name (the edge's sponsorsOf rule — an id it does not name is not
// printed), the count of others, the history rows and the record page. A doc
// with no record has no entry; nothing is filled in for it.
// Shape: docs["<sitting>|<number>"] = { o: [chamber, date], sp: [[role, id,
// name], …] (role "s" sponsor, "f" floor sponsor, "c" co-sponsor), su: counts
// by role, h: [[date, stage, record text], …], rs: the record page }.
const PID_RE = /^[a-z0-9_]{1,80}$/;
export function billOfficial(docs, people) {
  const out = {};
  for (const key of Object.keys(docs).sort()) {
    const d = docs[key];
    if (!d.rs && !d.h && !d.o) continue;
    const e = {};
    if (d.o && (d.o.c || d.o.d)) e.o = [d.o.c || "", d.o.d || ""];
    const sp = [];
    for (const r of ["s", "f", "c"]) {
      for (const pid of (d.sp && d.sp[r]) || []) {
        const who = people[pid];
        if (PID_RE.test(pid) && who && who.n) sp.push([r, pid, who.n]);
      }
    }
    if (sp.length) e.sp = sp;
    if (d.su) e.su = d.su;
    if (d.h && d.h.length) e.h = d.h.filter((x) => x && x.a).map((x) => (x.u ? [x.d || "", x.a, x.x || "", x.u, x.vl || ""] : [x.d || "", x.a, x.x || ""]));
    if (d.ct && d.ct.u) e.ct = [d.ct.v || "", d.ct.l || "", d.ct.u];
    if (d.rs) e.rs = d.rs;
    // The short name a ledger-published file is known by (BAAJA): the first stored
    // name that reads as an acronym, else the first one. The page's own headline rule.
    const names = ((d.ld && d.ld.a) || []).filter((n) => typeof n === "string" && n);
    const lead = names.find((n) => /^[A-Z][A-Z0-9&.-]{1,11}$/.test(n)) || names[0] || "";
    if (lead) e.n = lead;
    out[key] = e;
  }
  return out;
}

// The short effect line of every (bill, issue) pair a bill page prints, for the
// panel's topic rows: effects["<sitting>|<number>"] = { <issue key>: line }. The
// same `l` the page writes under each topic, so the panel and the page print one
// sentence. A pair with no line, or no key, is absent; nothing is composed.
export function billEffects(docs) {
  const out = {};
  for (const key of Object.keys(docs).sort()) {
    const e = {};
    for (const x of docs[key].m || []) {
      if (x && x.k && x.l && /^[A-Za-z0-9_]+$/.test(x.k) && !e[x.k]) e[x.k] = x.l;
    }
    if (Object.keys(e).length) out[key] = e;
  }
  return out;
}

function billPlains(docs) {
  const out = {};
  for (const key of Object.keys(docs).sort()) {
    const pv = docs[key].ld && docs[key].ld.pv;
    if (pv && Object.keys(pv).length) out[key] = pv;
  }
  return out;
}

function renderOfficial(official, effects, same, plains) {
  return JSON.stringify({
    _comment:
      "GENERATED by scripts/gen-bill-docs.mjs — do not edit by hand. The official-record blocks of every bill page, for the in-app bill panel (bill-detail.js): origin [chamber, date introduced], roster-linked sponsors [role, roster id, roster name] (s sponsor, f floor sponsor, c co-sponsor) and the count of others (su), the key actions [date, stage, the record's own text] (h) and the record page (rs). The same entries as db/bill-docs.json. And `effects`: the short effect line the page prints under each topic, by bill and issue key. And `same`: the same-text families (scripts/gen-same-text.mjs, from db/vr-text-families.json) — each member's outcome and page, and the Related list — for the panel's History and Related sections. And `plains`: the ledger's provision plain-language lines, by bill and issue key, for the one-line topic summary. No score, no direction.",
    docs: official,
    effects: effects || {},
    same: same || { families: {}, byMeasure: {} },
    plains: plains || {},
  }) + "\n";
}

// The eye's index: every bill document, in the sitemap's order. Identity and
// the page's own status only — the number and title it is searched by, the
// sitting that makes the number one bill, the chamber, and the issue keys the
// page already lists as "Also touches". No score, no direction, no sponsor.
export function billSearchRows(docs) {
  return Object.values(docs)
    .sort((a, b) => a.s.localeCompare(b.s, undefined, { numeric: true }) || a.n.localeCompare(b.n, undefined, { numeric: true }))
    .map((d) => {
      const row = [d.s, d.n, searchTitle(d), d.st || "", (d.c || "").replace(/^utah /, ""), (d.m || []).map((x) => x.k).filter(Boolean)];
      // A seventh member only where a curated direction exists: { issue key: "s" | "o" }.
      const dir = {};
      for (const x of d.m || []) if (x.k && x.d) dir[x.k] = x.d;
      // A ledger-published file (S. 5653) carries its direction on the ledger's own rows
      // (yea_supports | yea_opposes), not on `m`. Same two-valued reading, from the same
      // ground-truth rows the bill page prints; it only fills a key `m` left blank.
      for (const x of (d.ld && d.ld.rows) || []) {
        if (x.k && !dir[x.k] && (x.d === "yea_supports" || x.d === "yea_opposes")) dir[x.k] = x.d === "yea_supports" ? "s" : "o";
      }
      if (Object.keys(dir).length) row.push(dir);
      return row;
    });
}

// The title a row is searched by. A ledger-published file's short names (its
// acronym, "BAAJA") are printed on its page but are not in its title, so any
// the title does not already hold follow it in parentheses — the eye searches
// by number and title, and "baaja" then finds the page. Every other row's
// title is the stored title, unchanged.
function searchTitle(d) {
  const t = d.t || "";
  const extra = ((d.ld && d.ld.a) || []).filter((a) => a && !t.toLowerCase().includes(String(a).toLowerCase()));
  return extra.length ? `${t} (${extra.join(", ")})` : t;
}

function renderSearch(rows) {
  return `// GENERATED by scripts/gen-bill-docs.mjs — do not edit by hand.
// The eye's formal-record index of bill pages: one row per /b/<sitting>/<number>
// document — [sitting, number, title, status, chamber, issue keys, and — only
// where the Voting Record curated one — { key: "s" | "o" }, whether a Yea
// supports or opposes that issue] — the same
// set db/bill-docs.json and the sitemap hold. all-seeing-eye.js loads it on
// demand and searches it by number and title; each row opens its bill page.
// Rebuilt in the same run as the bill pages, so a pass that adds or changes a
// bill cannot leave the eye behind.
window.PDX_BILL_SEARCH = [
${rows.map((r) => "  " + JSON.stringify(r)).join(",\n")}
];
`;
}

if (import.meta.url === url.pathToFileURL(process.argv[1]).href) {
  if (!CHECK) {
    const at = process.argv.indexOf("--utah-cache");
    const cache = at >= 0 ? process.argv[at + 1] : "";
    if (at >= 0 && (!cache || cache.startsWith("--"))) throw new Error("--utah-cache needs a directory");
    await collectUtahSources(ROOT, billDocs(ROOT, { baseOnly: true }), utahDownloader(cache));
  } else {
    const recordsFile = path.join(ROOT, "db", "bill-record.json");
    const records = fs.existsSync(recordsFile) ? JSON.parse(fs.readFileSync(recordsFile, "utf8")).records || {} : {};
    const { pending } = utahCandidates(billDocs(ROOT, { baseOnly: true }), ROOT, records);
    const missing = readUtahSources(ROOT).missing || {};
    const waiting = pending.filter((key) => !missing[key]);
    if (waiting.length) {
      console.error("✗ Utah bill documents need official enrolled text — run node scripts/gen-bill-docs.mjs: " + waiting.join(", "));
      process.exit(1);
    }
  }
  const docs = billDocs(ROOT);
  const out = render(docs);
  const outPeople = renderPeople(personBills(docs));
  const outSearch = renderSearch(billSearchRows(docs));
  const shareIndex = JSON.parse(read("db/share-index.json"));
  const outOfficial = renderOfficial(billOfficial(docs, shareIndex.people || {}), billEffects(docs), sameTextTable(ROOT, docs), billPlains(docs));
  if (CHECK) {
    const cur = fs.existsSync(OUT) ? fs.readFileSync(OUT, "utf8") : "";
    const curPeople = fs.existsSync(OUT_PEOPLE) ? fs.readFileSync(OUT_PEOPLE, "utf8") : "";
    const curSearch = fs.existsSync(OUT_SEARCH) ? fs.readFileSync(OUT_SEARCH, "utf8") : "";
    const curOfficial = fs.existsSync(OUT_OFFICIAL) ? fs.readFileSync(OUT_OFFICIAL, "utf8") : "";
    if (cur !== out || curPeople !== outPeople || curSearch !== outSearch || curOfficial !== outOfficial) {
      console.error("✗ db/bill-docs.json, person-bills.json, bill-search-index.js or bill-official.json is stale — run node scripts/gen-bill-docs.mjs");
      process.exit(1);
    }
    console.log("✓ db/bill-docs.json, person-bills.json, bill-search-index.js and bill-official.json are current");
  } else {
    fs.writeFileSync(OUT, out);
    fs.writeFileSync(OUT_PEOPLE, outPeople);
    fs.writeFileSync(OUT_SEARCH, outSearch);
    fs.writeFileSync(OUT_OFFICIAL, outOfficial);
    console.log(`wrote db/bill-docs.json (${Object.keys(JSON.parse(out).docs).length} bill documents), person-bills.json (${Object.keys(JSON.parse(outPeople).people).length} people), bill-search-index.js (${Object.keys(docs).length} bill pages) and bill-official.json (${Object.keys(JSON.parse(outOfficial).docs).length} official records)`);
  }
}
