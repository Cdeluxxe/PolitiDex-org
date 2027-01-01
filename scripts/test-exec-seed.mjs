#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════════
   ✒️ EXECUTIVE ENACTMENT RECORD — seed gate
   ═══════════════════════════════════════════════════════════════════════════
   Gates the curated action data in db/exec-action-seed.json — wave 1 (Phase 3),
   wave 2 and wave 3 — on three things the lane's honesty actually depends on:

     1. SOURCE QUALITY. Every action and every standing must cite a document a
        reader can open. This is not a style rule: "partly blocked in court" is a
        consequential public claim, and the only thing separating it from an
        accusation is the ruling behind it. So the citations are checked against
        the SHIPPED gate (window.PDXExecRecord.sourceOk) and the shipped host
        list, not against a copy of either.

     2. JSON ↔ SQL AGREEMENT. The seed exists twice — as curated JSON for the
        client and as INSERTs in the wave migrations for the database. Two copies
        of the same citations WILL drift. Every document id, every source URL and
        every issue key in the JSON is required to appear in the SQL, so drift
        fails here instead of shipping a page whose numbers disagree with the rows
        behind them. The waves are read as one body of text: an applied migration
        can never be edited, so a backfill lands in a new file and a check that
        cared which file would break on the first one.

     3. THE INVARIANTS, DRIVEN BY THE REAL DATA. execSummary() returns null when
        its buckets do not add up, which means a silent null is indistinguishable
        from "nothing on file". This file therefore asserts the summary is
        non-null AND re-derives the arithmetic independently, rather than trusting
        the guard that would have hidden the failure.

   It also proves the `against` bucket is REACHABLE. With the curated set, no issue
   lands in "acted against it" — every action either matched a stated position or
   had no directional position to check against. That is a fact about this data,
   not a property of the code, and an untested bucket that happens to read 0 is
   indistinguishable from one that can only ever read 0. So a synthetic fixture
   drives an opposing action through the shipped read path and requires the count
   to move.

   Run by `npm test` (scripts/test-*.mjs is globbed). Exits non-zero on failure.
   ═══════════════════════════════════════════════════════════════════════════ */

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { ACCOUNTABILITY_KEYS } from "./v103-chrome-seams.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (p) => readFileSync(join(ROOT, p), "utf8");
const J = (p) => JSON.parse(R(p));

let fails = 0, checks = 0;
function ok(cond, msg) {
  checks++;
  if (!cond) { fails++; console.error("  ✗ " + msg); }
}
function section(t) { console.log("\n" + t); }

const SEED = J("db/exec-action-seed.json");
const TYPES = J("db/exec-action-types.json");
const SUMKEYS = J("db/exec-summary-keys.json");
const ISSUE_KEYS = J("db/issue-keys.json").keys;
// The seed ships as SQL across one migration per wave, and every wave's rows are
// read here as one body of text: an assertion that a citation "appears in the
// migration" must not care which wave wrote it, or the first backfill would have to
// choose between editing an applied migration and failing this suite.
const MIGRATION_RELS = [
  "netlify/database/migrations/20260807000000_seed_exec_actions_wave1.sql",
  "netlify/database/migrations/20260808000000_seed_exec_actions_wave2.sql",
  "netlify/database/migrations/20260824000000_seed_exec_actions_wave3.sql",
  "netlify/database/migrations/20260826000000_seed_exec_actions_wave4.sql",
  "netlify/database/migrations/20260828000000_seed_exec_actions_wave5.sql",
  "netlify/database/migrations/20260829000000_seed_exec_actions_wave6.sql",
  "netlify/database/migrations/20260830000000_seed_exec_actions_wave7.sql",
  "netlify/database/migrations/20260831000000_seed_exec_actions_wave8.sql",
  "netlify/database/migrations/20260901000000_seed_exec_actions_wave9.sql",
  "netlify/database/migrations/20260902000000_seed_exec_actions_wave10.sql",
  "netlify/database/migrations/20260903000000_seed_exec_actions_wave11.sql",
  "netlify/database/migrations/20260905000000_seed_exec_actions_wave12.sql",
  "netlify/database/migrations/20261107000000_seed_exec_actions_wave13.sql",
  // Wave 14: the Trump–Massie pass — FISA, bump stocks, EO 14206, EO 14214.
  "netlify/database/migrations/20261205000000_seed_exec_actions_wave14.sql",
  // Wave 15: President Trump's Dec 16, 2026 veto of H.R. 185 (Epstein Files Transparency Act II), overridden Dec 17, 2026.
  "netlify/database/migrations/20270101001044_seed_exec_actions_wave15_hr185_veto.sql",
  // Wave 16: President Trump's Nov 19, 2025 signing of H.R. 4405 (Epstein Files Transparency Act, Public Law 119-38).
  "netlify/database/migrations/20270101001060_seed_exec_actions_wave16_hr4405_signing.sql",
  // Wave 17: eight 2025 Trump executive orders closing stance-only gaps.
  "netlify/database/migrations/20270101001073_exec_actions_wave17_trump_flagship.sql",
  // Wave 18: President Trump Term 1 (2017-2021) executive orders, memoranda and proclamations.
  "netlify/database/migrations/20270101001070_exec_actions_wave18_trump_term1.sql",
  // Wave 19: Executive Order 14387, elemental phosphorus and glyphosate-based herbicide supply.
  "netlify/database/migrations/20270101001068_exec_actions_wave19_eo14387.sql",
  // Wave 19: Trump-only record completion, batch 2 — 23 executive orders, 2 memoranda, 3 policy proclamations, and the sustained vetoes of H.R. 131 and H.R. 504.
  "netlify/database/migrations/20270101001069_seed_exec_actions_wave19_trump_term2_batch2.sql",
  // Wave 20: Trump-only record completion, batch 3 — 38 second-term executive orders, EO 14147 through EO 14220.
  "netlify/database/migrations/20270101001072_seed_exec_actions_wave20_trump_term2_batch3.sql",
  // Wave 21: Trump-only record completion, batch 4 — 38 second-term executive orders, EO 14223 through EO 14269.
  "netlify/database/migrations/20270101001075_seed_exec_actions_wave21_trump_term2_batch4.sql",
  // Wave 22: Trump-only record completion, batch 5 — 38 second-term executive orders, EO 14270 through EO 14316.
  "netlify/database/migrations/20270101001076_seed_exec_actions_wave22_trump_term2_batch5.sql",
  // Wave 23: Trump-only record completion, batch 6 — 38 second-term executive orders, EO 14318 through EO 14361.
  "netlify/database/migrations/20270101001077_seed_exec_actions_wave23_trump_term2_batch6.sql",
  // Wave 24: Trump-only record completion, batch 7 — 38 second-term executive orders, EO 14362 through EO 14413.
  "netlify/database/migrations/20270101001078_seed_exec_actions_wave24_trump_term2_batch7.sql",
  // Wave 25: Trump-only record completion, batch 8 — 28 second-term executive orders, EO 14414 through EO 14444.
  "netlify/database/migrations/20270101001084_seed_exec_actions_wave25_trump_term2_batch8_forward.sql",
  // Wave 26: Trump Term 1 executive actions, batch 1 — 40 first-term executive orders, EO 13769 through EO 13819.
  "netlify/database/migrations/20270101001081_seed_exec_actions_wave26_trump_term1_batch1.sql",
  // Wave 27: Trump Term 1 executive actions, batch 2 — 40 first-term executive orders, EO 13820 through EO 13865.
  "netlify/database/migrations/20270101001083_seed_exec_actions_wave27_trump_term1_batch2.sql",
  // Wave 28: Trump Term 1 executive actions, batch 3 — 40 first-term executive orders, EO 13866 through EO 13909.
  "netlify/database/migrations/20270101001085_seed_exec_actions_wave28_trump_term1_batch3.sql",
  // Wave 29: Trump Term 1 executive actions, batch 4 — 40 first-term executive orders, EO 13910 through EO 13955.
  "netlify/database/migrations/20270101001086_seed_exec_actions_wave29_trump_term1_batch4.sql",
  // Wave 30: Trump Term 1 executive actions, batch 5 — 26 first-term executive orders, EO 13956 through EO 13984.
  "netlify/database/migrations/20270101001087_seed_exec_actions_wave30_trump_term1_batch5.sql",
  // Wave 31: Trump policy proclamations and memoranda — 168 directives from both terms, 107 proclamations and 61 memoranda.
  "netlify/database/migrations/20270101001088_seed_exec_actions_wave31_trump_proclamations_memos.sql",
  // EO audit + insurer_subsidy_distortion canonical key & mappings (no weight field).
  "netlify/database/migrations/20270101001095_insurer_subsidy_distortion_add_mappings.sql",
  "netlify/database/migrations/20270101001108_rescissions_genius_curated_mapping_parity.sql",
  // Trump promise ledger: Public Law 119-21 mapped to medicaid and gov_balance as opposing actions.
  "netlify/database/migrations/20270101001111_trump_ledger_pl119_21_medicaid_budget.sql",
  // Trump promise ledger: existing executive actions mapped to the new stated-card keys
  // (national monuments, chronic disease, Guantanamo, HBCUs, Cuba). 1113 is left for the formal-notes fix.
  "netlify/database/migrations/20270101001114_trump_ledger_exec_action_new_keys.sql",
  // Wave 32: four Trump military strikes, plus a no_new_wars mapping on the Iran letter.
  "netlify/database/migrations/20270101001118_seed_exec_actions_wave32_trump_strikes_no_new_wars.sql",
  // Wave 33: the 2026 Iran war against no_new_wars.
  "netlify/database/migrations/20270101001119_seed_exec_actions_wave33_iran_war_no_new_wars.sql",
  // Wave 34: the Nigeria strike against no_new_wars.
  "netlify/database/migrations/20270101001121_seed_exec_actions_wave34_nigeria_strike_no_new_wars.sql",
  // Wave 35: ten signed laws on household costs, taxes, tariffs and housing.
  "netlify/database/migrations/20270101001122_seed_exec_actions_wave35_cost_of_living_laws.sql",
  // Trump score distortions Group B: additive PL 119-21, EO 14248, PL 115-97/116-136, PL 119-27 mappings.
  "netlify/database/migrations/20270101001124_trump_score_distortions_group_b.sql",
  // Wave 36: the July 3, 2026 pardon of Adam R. Kidan, cited to the signed warrant
  // published by the Office of the Pardon Attorney.
  "netlify/database/migrations/20270101001175_seed_exec_actions_wave36_trump_action_leads_batch1.sql",
  // Wave 37: Trump action leads, batch 1, group 1 (Federal Register documents).
  "netlify/database/migrations/20270101001177_seed_exec_actions_wave37_trump_action_leads_group1.sql",
  // Wave 38: Trump action leads, batch 1, group 2 (Federal Register documents).
  "netlify/database/migrations/20270101001178_seed_exec_actions_wave38_trump_action_leads_group2.sql",
  // Wave 39: Trump action leads, batch 1, group 3 (Federal Register documents).
  "netlify/database/migrations/20270101001179_seed_exec_actions_wave39_trump_action_leads_group3.sql",
  // Wave 40: Trump action leads, batch 1, group 4 (Federal Register documents).
  "netlify/database/migrations/20270101001180_seed_exec_actions_wave40_trump_action_leads_group4.sql",
  // Wave 41: four December 30, 2026 actions, temporarily cited to the White House.
  "netlify/database/migrations/20270101001181_seed_exec_actions_wave41_trump_dec30_2026.sql",
  // Wave 42: three December 31, 2026 actions, temporarily cited to the White House.
  "netlify/database/migrations/20270101001182_seed_exec_actions_wave42_trump_dec31_2026.sql",
  // Not a wave: the forward migration that gives wave 13's two DCPD-only
  // documents their published_dcpd standing. Standing rows only.
  "netlify/database/migrations/20261108000000_vr_exec_dcpd_publication_standing.sql"
];
const SQL = MIGRATION_RELS.map(R).join("\n");
// Forward migrations that RE-KEY seed rows rather than insert them. The waves
// above are applied and frozen, so when a later pass moves an issue row to a
// narrower key — the August 2026 umbrella split moved three of them — the only
// place that move can live is a forward migration. It is deliberately read as a
// SEPARATE body: the additive-only scan below still runs on the waves alone, so
// nothing here can excuse an UPDATE or a DELETE inside a seed wave.
// The September 2026 Iran pass is the same shape of forward migration: it ADDS a
// secondary iran_policy row to S.J. Res. 68, a document already on file, by name.
// The Ukraine and Yemen pass that followed adds a secondary yemen_policy row to
// S.J. Res. 7 the same way, and the Venezuela pass a venezuela_policy row to
// Executive Orders 14245 and 14373.
const REKEY_RELS = [
  "netlify/database/migrations/20260904000000_vr_split_umbrella_issue_keys.sql",
  "netlify/database/migrations/20261105000000_vr_iran_policy_issue_key.sql",
  "netlify/database/migrations/20261106000000_vr_ukraine_yemen_policy_issue_keys.sql",
  "netlify/database/migrations/20261116000000_vr_venezuela_policy_issue_key.sql",
  // Trump flagship: EO 14418 and EO 14419 move from immigration_reform to
  // birthright_citizenship (yea_opposes). Wave 8 is applied and frozen.
  "netlify/database/migrations/20270101001074_exec_rekey_birthright_eos_14418_14419.sql",
  // Trump single-key audit: adds audited issue rows, removes mappings of
  // routine or unsupported orders, and corrects recorded directions and keys.
  "netlify/database/migrations/20270101001091_trump_single_key_audit.sql",
  // Trump score distortions Group C: remove routine riders/mismatches and map EO 14148 Sec. 2(e).
  "netlify/database/migrations/20270101001125_trump_score_distortions_group_c.sql",
  // December 2026: Proclamation 10887 moves from yea_supports to yea_opposes on
  // pardon_power, matching Proclamation 10989.
  "netlify/database/migrations/20270101001176_exec_proc_10887_pardon_power_opposes.sql"
];
const REKEY_SQL = REKEY_RELS.map(R).join("\n").replace(/^\s*--.*$/gm, "");
const SEED_TEXT = R("db/exec-action-seed.json");

const ACTIONS = (SEED.actions && SEED.actions.trump) || [];
// Routine administrative orders deliberately left unmapped (no issue, no weight).
const UNMAPPED_ADMIN_ORDERS = new Set([
  "Executive Order 14371", // holiday closure, December 24 and 26, 2025
  "Executive Order 14441", // Department of Justice order of succession
  "Executive Order 14444", // holiday closure, December 24, 2026
]);
{
  const eo14371 = ACTIONS.find((a) => a.documentId === "Executive Order 14371");
  ok(!!eo14371, "Executive Order 14371 stays on file");
  ok(!!eo14371 && Array.isArray(eo14371.issues) && eo14371.issues.length === 0,
    "Executive Order 14371 stays unmapped");
  const weighted = ACTIONS.flatMap((a) => (a.issues || []).filter((m) => "weight" in m).map((m) => `${a.documentId}/${m.issueKey}`));
  ok(weighted.length === 0, `no executive issue mapping carries a weight (${weighted.length} do)`);
  const clientText = R("exec-action-data.js");
  ok(!/"weight"\s*:/.test(clientText), "the generated client action data carries no mapping weight");
}
const PRIMARY_HOSTS = TYPES.sourceRule.primaryHosts;
// Wave 32: a narrow exception for reported military action. Directives only,
// and only a govinfo.gov House document or an individually approved post.
const REPORTED = TYPES.sourceRule.reportedActionSources;
// December 2026: a narrow exception for presidential clemency grants that are not
// published in the Federal Register or the Daily Compilation. Only a directive
// whose source of record is a signed warrant published by the Office of the
// Pardon Attorney on justice.gov qualifies.
const CLEMENCY = TYPES.sourceRule.clemencyRecordSources || null;
const clemencyOk = (a, u) => !!CLEMENCY && a.actionClass === CLEMENCY.actionClass &&
  new RegExp(CLEMENCY.warrantPattern).test(u);
// December 2026: temporary exception for seven exact White House pages only.
// Each page is bound to one action and its class. Remove an entry after swapping
// that action to its Federal Register citation.
const WHITEHOUSE = TYPES.sourceRule.whitehouseTemporarySources || null;
const whitehouseOk = (a, u) => {
  if (!WHITEHOUSE || !Object.hasOwn(WHITEHOUSE.approved, u)) return false;
  const approved = WHITEHOUSE.approved[u];
  return a.sourceUrl === u && a.documentId === approved.documentId &&
    a.actionClass === approved.actionClass &&
    !a.frCitation && !a.frDocumentNumber && !a.executiveOrderNumber;
};
const whitehouseUrls = new Set(WHITEHOUSE ? Object.keys(WHITEHOUSE.approved) : []);
const reportedOk = (a, u) => a.actionClass === REPORTED.actionClass && u === a.sourceUrl &&
  (a.status || []).some((s) => s.status === "reported_action") &&
  (new RegExp(REPORTED.houseDocumentPattern).test(u) || REPORTED.approvedPosts.includes(u));
const REJECTED = TYPES.sourceRule.rejectedUrlPatterns.map((p) => new RegExp(p, "i"));
const FORBIDDEN = new RegExp(SUMKEYS.forbidden.pattern, SUMKEYS.forbidden.flags);
const BASES = Object.keys(SEED._sourcingRules.basisValues);
// The Axis B vocabulary, taken from the summary keys rather than restated here, so
// widening the vocabulary is a data change in one file.
const STANDING_TOKENS = Object.values(SUMKEYS.buckets.actions.keys).map((v) => v.token);
const CONTESTED_TOKENS = Object.values(SUMKEYS.buckets.actions.keys)
  .filter((v) => v.contested).map((v) => v.token);

function hostOf(u) { try { return new URL(u).host.toLowerCase(); } catch (e) { return ""; } }

/* ─── the shipped read path, in a sandbox ─────────────────────────────────────
   The real stance data and the real stance resolver are loaded, not stubbed: the
   summary's issue universe is "mapped issues ∪ stated positions", so a stubbed
   stance map would test a denominator the app never uses. politician-stances.js
   provides window.ISSUE_STANCE_DATA, stance-helpers.js provides the
   _polPositionMap feeder consistency.js reads, and exec-record.js is the lane. */
const ctx = { console, JSON, Math, Date, setTimeout, clearTimeout };
ctx.window = ctx; ctx.globalThis = ctx; ctx.self = ctx;
const sandbox = vm.createContext(ctx);
for (const f of ["politician-stances.js", "stance-helpers.js", "exec-record.js"]) {
  vm.runInContext(R(f), sandbox, { filename: f });
}
const EX = ctx.window.PDXExecRecord;
ctx.window.CMP_DATA = { trump: { name: "Donald Trump" } };
const setActions = (list) => { ctx.window.EXEC_ACTIONS = { trump: list }; };
setActions(ACTIONS);

console.log("── ✒️ exec seed: curated actions ─────────────────────────────────");

/* ═════════════════════════════════════════════════════════════════════════════
   1 · SHAPE AND VOCABULARY
   Every token in the seed must already exist in a Phase 1 vocabulary. A seed that
   can introduce its own tokens can introduce an unrendered one, and the lane fails
   open by showing an action with no class rather than closed by refusing it.
   ═══════════════════════════════════════════════════════════════════════════ */
section("1 · shape and vocabulary");
// Pinned, because the point of the count is to notice a wave that silently half
// landed: five from wave 1, EO 14156 from wave 2, eleven from wave 3, ten from wave 4,
// nine from wave 5, four from wave 6. Wave 9 adds ONE, and one is the whole finding
// rather than a small wave: it is the only measure of this presidency enacted over a
// veto, so it is the only row the `overridden` token can have. Wave 10 adds five,
// and they are the first rows in the file under an issue key that did not exist
// before them: EO 13839, EO 13957, EO 14171, EO 14317 and EO 14410, all on
// civil_service_control. If that count slips, a Schedule F order has gone missing
// from the only key that can hold one. Wave 11 adds fifteen, and it is the first
// wave whose count is a DEPTH claim rather than a coverage one: eight issue rows
// were asserting a full-confidence direction match on one or two instruments, and
// fifteen documents is what reading the rest of them produced.
// Wave 12 adds THREE, and the count is small on purpose: it is a counter-directional
// wave — EO 14353, EO 14373 and Proclamation 11015, the first second-term instruments
// on the war_powers, restraint and america_first_fp chips — plus three secondary
// cost_living mappings onto documents already on file. The brief it answers asked for
// fewer strong items over many weak ones, so if this count grows without a wave note
// explaining which row went thin, something was padded rather than found.
// Raised from 732 to 736 for the four wave 32 military strikes (December 2026).
// Raised from 736 to 737 for the wave 33 Iran war letter (December 2026).
// Raised from 738 to 748 for the ten wave 35 signed laws (December 2026).
ok(ACTIONS.length === 911, `the seed carries nine hundred eleven actions — 5 from wave 1, 1 from wave 2, 11 from wave 3, 10 from wave 4, 9 from wave 5, 4 from wave 6, 8 from wave 7, 8 from wave 8, 1 from wave 9, 5 from wave 10, 15 from wave 11, 3 from wave 12, 3 from wave 13, 5 from wave 14, 1 from wave 15, 1 from wave 16, 8 from wave 17, 31 from wave 18, 1 from wave 19 EO 14387, 30 from wave 19 batch 2, 38 from wave 20 batch 3, 38 from wave 21 batch 4, 38 from wave 22 batch 5, 38 from wave 23 batch 6, 38 from wave 24 batch 7, 28 from wave 25 batch 8, 40 from wave 26 Term 1 batch 1, 40 from wave 27 Term 1 batch 2, 40 from wave 28 Term 1 batch 3, 40 from wave 29 Term 1 batch 4, 26 from wave 30 Term 1 batch 5, 168 from wave 31 Trump proclamations and memoranda, 4 from wave 32 military strikes, 1 from wave 33, 1 from wave 34 (got ${ACTIONS.length})`);

/* TERM SCOPE IS REAL, and this is the assertion that keeps it real.
   This line used to read `a.term === EX.currentTerm("trump")`, which was true of
   every row for six waves and was therefore enforcing the defect wave 7 exists to
   fix: while every action carried the current term, actionsFor(pid, 'all_time') and
   actionsFor(pid, '47') returned the same set, the term filter separated nothing,
   and the profile placed second-term effort next to first-term results. So the rule
   is inverted. A term must be a term — a bare numeral this lane can filter on — and
   the file must contain BOTH the current term and at least one earlier one, or the
   filter is untested by the data it filters. */
const TERMS = new Set(ACTIONS.map((a) => String(a.term || "")));
for (const a of ACTIONS) ok(/^\d{2}$/.test(String(a.term || "")), `${a.documentId || "(no documentId)"}: term "${a.term}" is an ordinal term number`);
ok(TERMS.has(EX.currentTerm("trump")), `the seed carries actions from the current term (${EX.currentTerm("trump")})`);
ok(TERMS.size > 1, `the seed carries more than one term, or the term filter is dead data (terms: ${[...TERMS].join(", ")})`);
const priorTerm = ACTIONS.filter((a) => String(a.term) !== EX.currentTerm("trump"));
ok(priorTerm.length >= 8, `at least eight actions predate the current term (got ${priorTerm.length})`);
// And the filter is exercised, not merely fed: the two scopes must disagree.
const SCOPE_ALL = EX.actionsFor("trump", { allTerms: true });
const SCOPE_CUR = EX.actionsFor("trump", {});
ok(SCOPE_ALL.kept.length > SCOPE_CUR.kept.length,
  `all_time keeps more actions than the current term — the term scope separates the record (${SCOPE_ALL.kept.length} vs ${SCOPE_CUR.kept.length})`);
ok(SCOPE_ALL.kept.length - SCOPE_CUR.kept.length === priorTerm.length,
  `every prior-term action survives the source gate and is reachable in the all-time scope (gap ${SCOPE_ALL.kept.length - SCOPE_CUR.kept.length}, prior-term rows ${priorTerm.length})`);

const seenDocIds = new Set(), seenTitles = new Map(), seenFrDocs = new Set();
for (const a of ACTIONS) {
  const id = a.documentId || "(no documentId)";
  ok(!!a.documentId, `${id}: has a documentId`);
  ok(!seenDocIds.has(a.documentId), `${id}: documentId is unique`);
  seenDocIds.add(a.documentId);
  // Official titles can repeat across terms (the 2017 and 2025 Hiring Freeze
  // memoranda are both titled "Hiring Freeze"). documentId stays globally unique;
  // the title check is scoped to the term so a duplicated row inside one term still fails.
  // Wave 21: official titles also repeat WITHIN term 47 — Executive Orders 14226 and
  // 14231 are both titled "Amendment to Duties To Address the Flow of Illicit Drugs
  // Across Our Northern Border" in the Federal Register. A repeated title is allowed
  // only when the two rows are different Federal Register documents; the same
  // document filed twice still fails.
  const titleKey = `${a.term}|${a.title}`;
  const priorTitle = seenTitles.get(titleKey);
  ok(priorTitle === undefined || (!!a.frDocumentNumber && !!priorTitle && priorTitle !== a.frDocumentNumber),
    `${id}: title is unique within term ${a.term}, unless it is a different Federal Register document`);
  if (priorTitle === undefined) seenTitles.set(titleKey, a.frDocumentNumber || null);

  ok(!!TYPES.actionClasses[a.actionClass], `${id}: actionClass "${a.actionClass}" is in exec-action-types.json`);
  ok(!!EX.CLASSES[a.actionClass], `${id}: actionClass is renderable by the shipped lane`);
  ok(/^\d{4}-\d{2}-\d{2}$/.test(a.actedAt || ""), `${id}: actedAt is an ISO date`);

  // Class-specific identity. An order without its Federal Register citation, or a
  // law without its bill identity, cannot be resolved back to a document.
  if (a.actionClass === "executive_order" && whitehouseOk(a, a.sourceUrl)) {
    // The signed order is on file before the Federal Register publishes its number.
    ok(!a.executiveOrderNumber && !a.frCitation && !a.frDocumentNumber,
      id + ": an order temporarily cited to the White House carries no invented Federal Register identity");
    ok(Date.parse(a.publishedAt) >= Date.parse(a.actedAt), id + ": publishedAt is not before actedAt");
  } else if (a.actionClass === "executive_order") {
    ok(Number.isInteger(a.executiveOrderNumber), `${id}: carries an EO number`);
    ok(/^\d+ FR \d+$/.test(a.frCitation || ""), `${id}: carries an FR citation (${a.frCitation})`);
    ok(/^\d{4}-\d{5}$/.test(a.frDocumentNumber || ""), `${id}: carries an FR document number`);
    ok(!seenFrDocs.has(a.frDocumentNumber), `${id}: FR document number is unique — one row per document`);
    seenFrDocs.add(a.frDocumentNumber);
    ok(String(a.executiveOrderNumber) === a.documentId.replace(/\D+/g, ""),
      `${id}: documentId and executiveOrderNumber agree`);
    // Published on or after signing — the reverse would mean the citation belongs
    // to a different document.
    ok(Date.parse(a.publishedAt) >= Date.parse(a.actedAt), `${id}: publishedAt is not before actedAt`);
  } else if (a.actionClass === "signed_law") {
    ok(!!a.measureNumber, `${id}: carries the bill number it was enacted from`);
    ok(Number.isInteger(a.congress), `${id}: carries a congress number`);
    ok(["house", "senate"].includes(a.chamber), `${id}: carries the originating chamber`);
    ok(/^Public Law \d+-\d+$/.test(a.documentId) || (a.publicLawPending === true && a.documentId === a.measureNumber+" ("+a.congress+"th Congress)"), `${id}: documentId is a Public Law citation`);
  }

  // Issue mappings.
  const maps = a.issues || [];
  // An order either maps to a canonical issue with a direction or is left unmapped.
  // Routine administrative orders and orders no canonical issue directly covers are
  // filed with no mapping, and must say so in their curation note.
  if (UNMAPPED_ADMIN_ORDERS.has(id)) {
    ok(maps.length === 0, `${id}: routine administrative order stays unmapped (got ${maps.length} mapping(s))`);
  } else if (maps.length === 0) {
    ok(/left unmapped/i.test(String(a._issuesNote || "")),
      `${id}: maps no issue, and its curation note says it is left unmapped`);
  } else {
    ok(maps.length > 0, `${id}: maps at least one issue`);
  }
  const primaries = maps.filter((m) => m.isPrimary);
  ok(primaries.length <= 1, `${id}: at most one primary issue (got ${primaries.length})`);
  const seenIssues = new Set();
  for (const m of maps) {
    ok(ISSUE_KEYS.includes(m.issueKey), `${id}: issueKey "${m.issueKey}" is in db/issue-keys.json`);
    ok(!seenIssues.has(m.issueKey), `${id}: issue "${m.issueKey}" mapped once`);
    seenIssues.add(m.issueKey);
    ok(!!TYPES.issueDirections[m.direction], `${id}/${m.issueKey}: direction "${m.direction}" is in the vocabulary`);
    // Executive action issue mappings carry no weight: an action either maps to
    // an issue with a direction or it does not map, and every mapped action
    // counts equally.
    ok(!("weight" in m), `${id}/${m.issueKey}: executive mapping carries no weight`);
    ok(typeof m.rationale === "string" && m.rationale.trim().length > 20,
      `${id}/${m.issueKey}: rationale explains the mapping`);
  }
}

/* ═════════════════════════════════════════════════════════════════════════════
   2 · SOURCE QUALITY — the fail-closed rule, applied to the shipped data
   ═══════════════════════════════════════════════════════════════════════════ */
section("2 · source quality");

// whitehouse.gov is allowed by the Phase 1 rule as a LABELLED SECONDARY link only.
// Nothing in wave 1 needed one, so its total absence is asserted: if a later pass
// adds one, this line is where the decision gets made deliberately rather than by
// a copy-paste from curated marketing copy. Matched as a URL, not as a word — both
// files state the absence in prose, and a word-match would fail on its own
// documentation.
const urlsIn = (text) => new Set(text.match(/https?:\/\/[^\s"')]+/g) || []);
const SEED_URLS = urlsIn(SEED_TEXT);
const TEMPORARY_WHITEHOUSE_URLS = [
  "https://www.whitehouse.gov/presidential-actions/2026/12/to-take-certain-actions-under-the-african-growth-and-opportunity-act-and-for-other-purposes/",
  "https://www.whitehouse.gov/presidential-actions/2026/12/further-strengthening-actions-taken-to-adjust-imports-of-copper-into-the-united-states/",
  "https://www.whitehouse.gov/presidential-actions/2026/12/addressing-threats-to-the-united-states-posed-by-the-situation-in-somalia/",
  "https://www.whitehouse.gov/presidential-actions/2026/12/joint-declaration-by-the-shield-of-the-americas-on-cuba/",
  "https://www.whitehouse.gov/presidential-actions/2026/12/investigation-and-enforcement-of-the-communist-control-act-against-persons-and-organizations-involved-with-the-communist-cuban-regime/",
  "https://www.whitehouse.gov/presidential-actions/2026/12/strengthening-actions-taken-to-adjust-imports-of-automobiles-and-their-parts-into-the-united-states/",
  "https://www.whitehouse.gov/presidential-actions/2026/12/further-strengthening-american-automotive-manufacturing-and-adjusting-imports-of-automobiles-and-automobile-parts-into-the-united-states/"
];
const disallowedWhitehouse = (u) => /whitehouse[.]gov/i.test(u) &&
  !(whitehouseUrls.has(u) && TEMPORARY_WHITEHOUSE_URLS.includes(u));
ok([...whitehouseUrls].every((u) => TEMPORARY_WHITEHOUSE_URLS.includes(u)), "only the seven listed White House pages have a temporary exception");
ok(![...SEED_URLS].some(disallowedWhitehouse), "no whitehouse.gov URL in the seed except the seven temporary citations");
ok(![...urlsIn(SQL)].some(disallowedWhitehouse), "no whitehouse.gov URL in the migration except the seven temporary citations");
for (const a of ACTIONS.filter((x) => /whitehouse[.]gov/i.test(x.sourceUrl))) {
  ok(whitehouseOk(a, a.sourceUrl), a.documentId + ": White House citation belongs to this action");
  ok(/Federal Register/.test(a._citationNote || "") && /swap/i.test(a._citationNote || ""),
    a.documentId + ": temporary White House citation carries a note to swap it");
  ok(!whitehouseOk(a, "https://www.whitehouse.gov/presidential-actions/2026/12/another-action/"),
    a.documentId + ": another White House page is not admitted");
  ok(!whitehouseOk({ ...a, frCitation: "91 FR 1" }, a.sourceUrl),
    a.documentId + ": White House citation is not admitted alongside a Federal Register citation");
  for (const u of whitehouseUrls) if (u !== a.sourceUrl)
    ok(!whitehouseOk(a, u), a.documentId + ": another action's White House page is not admitted");
}
ok(!SEED_TEXT.includes("%"), "no percent sign anywhere in the seed — the no-score rule is structural");

for (const a of ACTIONS) {
  const id = a.documentId;
  ok(EX.sourceOk(a.sourceUrl), `${id}: sourceUrl passes the shipped sourceOk gate`);
  ok(PRIMARY_HOSTS.includes(hostOf(a.sourceUrl)) || reportedOk(a, a.sourceUrl) || clemencyOk(a, a.sourceUrl) || whitehouseOk(a, a.sourceUrl), `${id}: sourceUrl host "${hostOf(a.sourceUrl)}" is a primary host`);
  ok(!!(a.sourceLabel || "").trim(), `${id}: carries a sourceLabel`);
  for (const re of REJECTED) ok(!re.test(a.sourceUrl), `${id}: sourceUrl is not a ${re.source} match`);

  // The source of record must match the CLASS. A signed law cited to the Federal
  // Register, or an order cited to congress.gov, would pass every generic check
  // above while citing the wrong kind of document entirely.
  const expected = TYPES.actionClasses[a.actionClass].sourceHosts;
  ok(expected.includes(hostOf(a.sourceUrl)) || reportedOk(a, a.sourceUrl) || clemencyOk(a, a.sourceUrl) || whitehouseOk(a, a.sourceUrl),
    `${id}: cited to the source of record for a ${a.actionClass} (${expected.join(" / ")})`);

  // ── STANDING ─────────────────────────────────────────────────────────────
  // Every standing carries its own citation. An action with NO standing row is
  // legitimate (exec-record.js routes it to unstatedStanding and discloses it);
  // an action with a standing row and no ruling behind it is not.
  const statuses = a.status || [];
  const seenStatusKeys = new Set();
  for (const s of statuses) {
    const at = `${id}@${s.effectiveAt}`;
    ok(STANDING_TOKENS.includes(s.status), `${at}: status "${s.status}" is in the Axis B vocabulary`);
    ok(!!EX.STANDING[s.status], `${at}: status is renderable by the shipped lane`);
    ok(/^\d{4}-\d{2}-\d{2}$/.test(s.effectiveAt || ""), `${at}: effectiveAt is an ISO date`);
    ok(Date.parse(s.effectiveAt) >= Date.parse(a.actedAt), `${at}: standing is not dated before the action`);
    ok(!seenStatusKeys.has(s.status + s.effectiveAt), `${at}: one row per status change`);
    seenStatusKeys.add(s.status + s.effectiveAt);

    ok(EX.sourceOk(s.sourceUrl), `${at}: standing sourceUrl passes the shipped gate`);
    ok(PRIMARY_HOSTS.includes(hostOf(s.sourceUrl)) || reportedOk(a, s.sourceUrl) || clemencyOk(a, s.sourceUrl) || whitehouseOk(a, s.sourceUrl), `${at}: standing cited to a primary host (${hostOf(s.sourceUrl)})`);
    ok(!!(s.sourceLabel || "").trim(), `${at}: standing carries a sourceLabel`);
    // "Never 'a court' — an unnamed authority is not a citation."
    ok((s.authority || "").trim().length > 8, `${at}: standing names its authority`);
    ok((s.note || "").trim().length > 30, `${at}: standing says what happened`);
    ok(BASES.includes(s.basis), `${at}: basis "${s.basis}" is a declared basis value`);

    // THE LIMIT DISCLOSURE. Only court_ruling can support a claim about litigation.
    // Any weaker basis must say so IN ITS OWN NOTE, where a reader sees it — not
    // only in this file's documentation block, where nobody does. pending_litigation
    // is exempted from THIS wording and held to its own, below: a row whose whole
    // subject is a challenge cannot honestly say it says nothing about one.
    if (s.basis !== "court_ruling" && s.basis !== "pending_litigation") {
      ok(/(not (a statement about|the outcome of)|says nothing about) any challenge/i.test(s.note),
        `${at}: a ${s.basis} standing discloses that it says nothing about any challenge`);
    }
    // And the symmetric guard, which is the one that matters. Without it, a standing
    // could escape the disclosure above simply by relabelling its basis
    // `court_ruling` — the strongest claim in the vocabulary would become the easiest
    // to assert. So claiming a ruling requires citing one: a named court, and a
    // document served by a court rather than by the register.
    if (s.basis === "court_ruling") {
      ok(/court|circuit|justice|judge/i.test(s.authority),
        `${at}: a court_ruling basis names the court that ruled`);
      ok(/courtlistener\.com|uscourts\.gov|supremecourt\.gov/i.test(hostOf(s.sourceUrl)),
        `${at}: a court_ruling basis cites a court document, not a register entry (${hostOf(s.sourceUrl)})`);
    }
    // pending_litigation is the weakest basis in the vocabulary and the only one that
    // reports an unresolved state, so it carries the tightest guard. It must cite a
    // court document (a complaint is still a court filing, not a press account), name
    // the court the challenge sits in, and state IN THE NOTE that no court has
    // resolved it. That last one is the whole disclosure: without it the row reads as
    // an accusation with a citation attached, which is the failure mode this basis
    // exists to avoid.
    if (s.basis === "pending_litigation") {
      ok(/courtlistener\.com|uscourts\.gov|supremecourt\.gov/i.test(hostOf(s.sourceUrl)),
        `${at}: a pending_litigation basis cites a court document (${hostOf(s.sourceUrl)})`);
      ok(/court|circuit|judge/i.test(s.authority),
        `${at}: a pending_litigation basis names the court the challenge is pending in`);
      ok(/\bno (court|ruling)\b/i.test(s.note) && /\bruling\b/i.test(s.note),
        `${at}: a pending_litigation standing states in its note that no ruling resolves it`);
      ok(s.status === "challenged_unverified",
        `${at}: pending_litigation supports only challenged_unverified, never a ruling token`);
    }
    // A contested standing is exactly the claim that needs a source behind it, and
    // the source depends on WHO acted. Four-way now, and each widening happened for
    // the same reason: the rule kept assuming a court. Two ways was wrong because it
    // required a court_ruling for every contested token except challenged_unverified,
    // and `rescinded` is contested but is never a court's doing — it is a later
    // President revoking an earlier President's order, which the Federal Register's
    // disposition record is the authoritative register of. Under that rule a real
    // revocation could only be filed by naming a court that never ruled, so wave 7
    // could not have filed one at all. `overridden` is the third actor and the same
    // trap one branch further out: Congress passing a measure over a veto is neither
    // a court nor the President, and a rule that demanded a named court here would
    // have forced the only successful override of this presidency to be filed as
    // something it is not — which is exactly how it stayed off the file through wave
    // 8. The split keeps each claim tied to the record that can establish it: a court
    // ACTED needs the court's own ruling; a court has NOT acted needs the filing that
    // shows the challenge is live; an order was REVOKED needs the register entry; a
    // veto was OVERRIDDEN needs the chambers' own record of what they did with the
    // returned measure.
    if (CONTESTED_TOKENS.includes(s.status)) {
      const wantBasis = s.status === "challenged_unverified" ? "pending_litigation"
        : s.status === "rescinded" ? "register_disposition"
        : s.status === "overridden" ? "congressional_action_record"
        : "court_ruling";
      ok(s.basis === wantBasis, `${at}: a ${s.status} standing rests on ${wantBasis}`);
      if (s.status === "rescinded") {
        // The revoking instrument, by number and date. "Revoked" with no named
        // revoker is the same unfalsifiable claim as "a court" with no named court.
        ok(/executive order \d+|proclamation \d+|public law \d+-\d+/i.test(s.authority),
          `${at}: a rescinded standing names the instrument that revoked it`);
        ok(!/court|circuit|justice|judge/i.test(s.authority),
          `${at}: a rescinded standing does not name a court — revocation is a presidential act`);
        ok(/federalregister\.gov/i.test(hostOf(s.sourceUrl)),
          `${at}: a rescinded standing cites the register's disposition record (${hostOf(s.sourceUrl)})`);
        // Quoted, not paraphrased. The disposition note is one line and the whole
        // claim rests on it, so it goes in the note where a reader can check it.
        ok(/revoked by:/i.test(s.note),
          `${at}: a rescinded standing quotes the register's own 'Revoked by:' disposition note`);
      } else if (s.status === "overridden") {
        // THE ACTOR IS THE CLAIM. `overridden` exists because in_force, blocked and
        // struck_down all name the wrong actor, so a row that failed to name the
        // right one would give the token away for nothing. The authority must name a
        // chamber, and must NOT name a court — the mirror of the rescinded pair
        // above, and the assertion that stops this from becoming a soft synonym for
        // "the action lost".
        ok(/\b(house of representatives|senate|congress)\b/i.test(s.authority),
          `${at}: an overridden standing names the chamber that acted`);
        ok(!/court|circuit|justice|judge/i.test(s.authority),
          `${at}: an overridden standing does not name a court — an override is an act of Congress`);
        // Only a class the SHIPPED ENGINE treats as BLOCKING can be overridden. A
        // veto is the only such class, and this is what keeps the token from
        // drifting onto an executive order, where "Congress overrode it" would be a
        // constitutional claim the file cannot support. Read from EX.CLASSES rather
        // than from the types JSON, because the engine's table is the one that
        // actually inverts the direction.
        ok(EX.CLASSES[a.actionClass] && EX.CLASSES[a.actionClass].blocks === true,
          `${at}: an overridden standing sits on a blocking class (${a.actionClass})`);
      } else {
        ok(/court|circuit|justice|judge/i.test(s.authority), `${at}: a contested standing names a court`);
      }
    }
    // The human-readable case page, where one is carried alongside the opinion PDF.
    if (s.caseUrl) {
      ok(EX.sourceOk(s.caseUrl), `${at}: caseUrl passes the shipped gate`);
      ok(PRIMARY_HOSTS.includes(hostOf(s.caseUrl)), `${at}: caseUrl is on a primary host`);
    }
  }

  // THE ENACTMENT, ASSERTED ONCE PER ACTION RATHER THAN ONCE PER ROW. `overridden`
  // means the measure became law, and an override runs through two chambers on two
  // dates, so the first chamber's row correctly says the opposite — that its step
  // alone makes no law. Holding every row to the claim would have forced that row
  // to overstate what the House did. Holding the ACTION to it is the check that
  // matters: somewhere in the log the enactment has to be named, or the token has
  // been filed on an override ATTEMPT, which is exactly what the three wave-7
  // vetoes record and correctly record as in_force.
  const overrides = (a.status || []).filter((s) => s.status === "overridden");
  if (overrides.length) {
    ok(overrides.some((s) => /public law \d+-\d+|enacting the measure into law under Article I, section 7/i.test(s.note)),
      `${id}: an overridden action names the public law or two-chamber enactment under Article I, section 7`);
  }
}

/* Vote language on an EER surface. `rationale` and `note` are rendered strings, and
   the congressional lane's own curated rationales say things like "a yea vote cuts
   against expanding healthcare access" — carrying one across verbatim is the single
   most likely way vote language reaches this lane. Scoped to seed prose only,
   because `consistent` / `mixed` are legitimate tokens elsewhere in the app. */
section("3 · no vote language, no grades on rendered seed prose");
for (const a of ACTIONS) {
  const prose = [
    ...(a.issues || []).map((m) => [`${a.documentId}/${m.issueKey} rationale`, m.rationale]),
    ...(a.issues || []).filter((m) => m.plain).map((m) => [`${a.documentId}/${m.issueKey} plain`, m.plain]),
    ...(a.status || []).map((s) => [`${a.documentId}@${s.effectiveAt} note`, s.note])
  ];
  for (const [where, text] of prose) {
    const hit = String(text).match(FORBIDDEN);
    ok(!hit, `${where}: no forbidden vocabulary${hit ? ` (matched "${hit[0]}")` : ""}`);
  }
}

/* THE EXPLANATION LINE. `rationale` is the curation record — it quotes the sections
   the mapping rests on and its reader is whoever audits it. `plain` is what a
   first-time reader sees on the row: what the instrument did, and how that touches
   THIS issue. The renderer fails closed on a missing one, so nothing breaks if a
   mapping has none — but a visible action↔issue pair with no sentence is a citation
   without an explanation, which is the exact thing this field exists to end. */
section("3b · every mapping explains its own link, in a display-shaped sentence");
for (const a of ACTIONS) {
  for (const m of a.issues || []) {
    const at = `${a.documentId}/${m.issueKey}`;
    ok(typeof m.plain === "string" && m.plain.trim().length > 0,
      `${at}: no plain-language explanation — a reader sees the citation and no mechanism`);
    if (typeof m.plain !== "string" || !m.plain.trim()) continue;
    ok(m.plain.length <= 320, `${at}: the explanation runs ${m.plain.length} chars — one tight sentence, two at most`);
    // Sentence count, split on a terminator followed by a capital, so "U.S. forces"
    // and "Pub. L." do not read as two sentences.
    const sentences = m.plain.trim().split(/(?<=[.!?])\s+(?=[A-Z“"'(])/).length;
    ok(sentences <= 2, `${at}: the explanation runs ${sentences} sentences — two is the ceiling`);
    ok(m.plain.trim() === m.plain, `${at}: the explanation has leading or trailing whitespace`);
    ok(/[.!?]$/.test(m.plain.trim()), `${at}: the explanation is not a finished sentence`);
    // No legal wall. Section numbers, U.S.C. cites and public-law numbers are the
    // rationale's job; a display line that opens with one loses the reader it was
    // written for.
    ok(!/§|U\.S\.C\.|C\.F\.R\./.test(m.plain),
      `${at}: the explanation carries a code citation — that belongs in the rationale`);
  }
}

/* THE SECOND DISPLAY LINE. `plain` answers "what did it do"; `counts` answers the
   question a reader asks next and the mapping metadata cannot — why is THIS issue
   the right file for it. Optional by design: where the subject-matter link is
   obvious, the dossier derives an adequate sentence from the mapping itself. But
   where one IS curated it is rendered on the row face beside `plain`, so it is held
   to the same shape: display-sized, finished, no legal wall, and no vocabulary from
   the congressional lane. It states an AIM, never an outcome — the seed can say an
   action was aimed at a price without claiming the price moved. */
section("3c · the 'why it counts here' line is display-shaped where it exists");
for (const a of ACTIONS) {
  for (const m of a.issues || []) {
    if (!("counts" in m)) continue;
    const at = `${a.documentId}/${m.issueKey} counts`;
    ok(typeof m.counts === "string" && m.counts.trim().length > 0,
      `${at}: present but empty — drop the key rather than shipping a blank slot`);
    if (typeof m.counts !== "string" || !m.counts.trim()) continue;
    ok(m.counts.length <= 320, `${at}: runs ${m.counts.length} chars — one tight sentence, two at most`);
    const sentences = m.counts.trim().split(/(?<=[.!?])\s+(?=[A-Z“"'(])/).length;
    ok(sentences <= 2, `${at}: runs ${sentences} sentences — two is the ceiling`);
    ok(m.counts.trim() === m.counts, `${at}: has leading or trailing whitespace`);
    ok(/[.!?]$/.test(m.counts.trim()), `${at}: is not a finished sentence`);
    ok(!/§|U\.S\.C\.|C\.F\.R\./.test(m.counts),
      `${at}: carries a code citation — that belongs in the rationale`);
    const chit = m.counts.match(FORBIDDEN);
    ok(!chit, `${at}: no forbidden vocabulary${chit ? ` (matched "${chit[0]}")` : ""}`);
    // A restatement of the mapping is what the derived fallback already says. If a
    // curated sentence is going to take that slot it has to earn it by naming the
    // subject, so it may not simply be `plain` again.
    ok(m.counts.trim() !== String(m.plain || "").trim(),
      `${at}: repeats the plain line — the slot exists to say something plain does not`);
  }
}

/* ═════════════════════════════════════════════════════════════════════════════
   4 · ONE DOCUMENT PER ROW — the dedupe, held in place
   The curated spotlight data carried the day-one energy order twice under a single
   headline that also folded in a second, separate order (EO 14156). Removing the
   duplicate is only half the fix; this is the half that keeps it removed.
   ═══════════════════════════════════════════════════════════════════════════ */
section("4 · one document per row (energy dedupe)");
const SPOTLIGHT = R("acct-spotlight-data.js");
const DUP_HEADLINE = "Declared a national energy emergency to expand production";
const dupCount = SPOTLIGHT.split(DUP_HEADLINE).length - 1;
ok(dupCount <= 1, `curated spotlight carries the day-one energy headline at most once (found ${dupCount})`);

// One document per row is the rule; "one row per issue" was never the rule. Two
// actions now lead on energy_production, and that is the dedupe WORKING rather than
// failing: EO 14154 and EO 14156 are two separate documents signed the same day, and
// they carry different standings. What must never come back is the folded card — one
// row describing both — so the check is on identity, not on the issue.
const energyPrimary = ACTIONS.filter((a) => (a.issues || []).some((m) => m.isPrimary && m.issueKey === "energy_production"));
const energyIds = energyPrimary.map((a) => a.documentId);
ok(new Set(energyIds).size === energyIds.length,
  `each energy-leading action is its own document (${energyIds.join(", ")})`);
const eo14154 = ACTIONS.find((a) => a.executiveOrderNumber === 14154);
const eo14156 = ACTIONS.find((a) => a.executiveOrderNumber === 14156);
ok(!!eo14154 && !!eo14156, "EO 14154 and EO 14156 are both on file");
ok(eo14154.documentId !== eo14156.documentId && eo14154.sourceUrl !== eo14156.sourceUrl &&
   eo14154.frCitation !== eo14156.frCitation && eo14154.frDocumentNumber !== eo14156.frDocumentNumber,
  "EO 14156 is not folded into the EO 14154 row — separate id, source, citation and document number");
// The proof the split was necessary, asserted rather than argued: a single folded row
// would have had to publish one standing for two documents, and these two do not
// share one. If they ever converge this check goes quiet on its own; it fails only if
// someone merges the rows back together.
ok(eo14154.status.length >= 1 && eo14156.status.length >= 1, "both energy orders carry a standing log");
ok(EX.standingOf(eo14154) !== EX.standingOf(eo14156),
  `the two energy orders resolve to different standings (${EX.standingOf(eo14154)} / ${EX.standingOf(eo14156)})`);

/* ═════════════════════════════════════════════════════════════════════════════
   5 · JSON ↔ SQL AGREEMENT
   ═══════════════════════════════════════════════════════════════════════════ */
section("5 · the migration matches the seed");

// Migration ordering. The platform refuses a pending migration whose version sorts
// before the applied maximum, and this repo hand-picks versions ahead of the calendar
// — so the version has to be chosen, not inherited from `drizzle-kit generate`.
// What holds permanently is DEPENDENCY order: this seed inserts into
// vr_exec_action_status, so it must sort after the migration that creates it. (An
// assertion that this seed is the NEWEST migration in the tree would be true today
// and false the moment any unrelated migration lands, so it is deliberately not made
// here; scripts/test-exec-vocab.mjs holds the same chain from the other end.)
const MIG_DIR = join(ROOT, "netlify/database/migrations");
const migEntries = readdirSync(MIG_DIR);
const versionOf = (f) => (f.match(/^(\d+)/) || [])[1] || "";
const seedVersion = versionOf("20260807000000_seed_exec_actions_wave1.sql");
const versions = migEntries.map(versionOf).filter(Boolean);
ok(new Set(versions).size === versions.length, "no two migrations share a version prefix");
const standingLog = migEntries.find((f) => /_create_vr_exec_action_status$/.test(f));
ok(!!standingLog && versionOf(standingLog) < seedVersion,
  `this seed sorts after the migration that creates vr_exec_action_status (${standingLog})`);
ok(statSync(join(MIG_DIR, "20260807000000_seed_exec_actions_wave1.sql")).isFile(),
  "seeds ship as a bare .sql — no schema change, so no drizzle snapshot to chain");

// Destructive statements, with `--` comments stripped first: the header of that file
// discusses DROP and TRUNCATE by name in prose, and a scan that cannot tell prose
// from SQL would fail on its own documentation.
const SQL_CODE = SQL.replace(/^\s*--.*$/gm, "");
for (const re of [/\bDROP\b/i, /\bTRUNCATE\b/i, /\bDELETE\s+FROM\b/i, /\bALTER\s+TABLE\b/i, /\bUPDATE\s+\w+\s+SET\b/i]) {
  ok(!re.test(SQL_CODE), `migration contains no ${re.source} statement — additive only`);
}
ok(/ON CONFLICT \(measure_id, issue_key\) DO NOTHING/.test(SQL_CODE), "issue rows are idempotent");
ok(/ON CONFLICT \(measure_id, politician_id, action_type\) DO NOTHING/.test(SQL_CODE), "position rows are idempotent");
ok((SQL_CODE.match(/WHERE NOT EXISTS \(SELECT 1 FROM vr_exec_action_status/g) || []).length ===
   ACTIONS.reduce((n, a) => n + (a.status || []).length, 0),
  "every standing row is guarded by an existence check");

// Every citation and every issue key in the JSON appears in the SQL.
for (const a of ACTIONS) {
  const id = a.documentId;
  ok(SQL.includes(id), `${id}: document id appears in the migration`);
  ok(SQL_CODE.includes(a.sourceUrl), `${id}: source of record appears in the migration`);
  ok(SQL_CODE.includes(a.actedAt), `${id}: action date appears in the migration`);
  if (a.frCitation) ok(SQL.includes(a.frCitation), `${id}: FR citation appears in the migration`);
  for (const m of a.issues || []) {
    // Satisfied by an insert in a seed wave, or by a re-key in a forward
    // migration that names BOTH the new key and this action's own measure
    // identity. The identity half is what keeps this from degrading into "the
    // literal appears somewhere in the repo": a re-key of some other measure's
    // row to the same key must not stand in for this one.
    const lit = new RegExp(`'${m.issueKey}'`);
    const identity = [a.measureNumber, a.documentId].filter(Boolean);
    const rekeyed = lit.test(REKEY_SQL) && identity.some((s) => REKEY_SQL.includes(`'${s}'`));
    ok(lit.test(SQL_CODE) || rekeyed, `${id}/${m.issueKey}: issue row is in the migration`);
  }
  for (const s of a.status || []) {
    ok(SQL_CODE.includes(s.sourceUrl), `${id}@${s.effectiveAt}: standing citation appears in the migration`);
    ok(SQL_CODE.includes(s.effectiveAt), `${id}@${s.effectiveAt}: standing date appears in the migration`);
  }
}
// Direction agreement, spot-checked where it matters most: the four H.R. 1 mappings
// that cut AGAINST an issue. If the SQL quietly recorded them as yea_supports, a
// signed omnibus would read as a clean win in the 🏛️ lane and a mixed one here.
const hr1 = ACTIONS.find((a) => a.documentId === "Public Law 119-21");
const hr1Opposes = (hr1.issues || []).filter((m) => m.direction === "opposes").map((m) => m.issueKey);
ok(hr1Opposes.length === 8, `H.R. 1 carries eight opposing mappings (${hr1Opposes.join(", ")})`);
for (const k of hr1Opposes) {
  ok(new RegExp(`'${k}',\\s*(?:\\d+,\\s*)?(?:true|false),\\s*'yea_opposes'`).test(SQL_CODE),
    `H.R. 1/${k}: recorded as yea_opposes in the migration`);
}
// Every source_url the migration writes must still be openable and not an index.
for (const u of new Set(SQL_CODE.match(/https:\/\/[^\s')]+/g) || [])) {
  ok(/^https:\/\//.test(u), `migration URL is https: ${u}`);
  for (const re of REJECTED) ok(!re.test(u), `migration URL is not a directory index or fact sheet: ${u}`);
}

/* ═════════════════════════════════════════════════════════════════════════════
   6 · THE INVARIANTS, DRIVEN BY THE REAL SEED
   execSummary() returns null when its buckets disagree. That is the right failure
   mode for the app and the wrong one for a test: a null is indistinguishable from
   "nothing on file". So the arithmetic is re-derived here.
   ═══════════════════════════════════════════════════════════════════════════ */
section("6 · read-path invariants on the real seed");
const sum = EX.summary("trump");
/* TWO SUMMARIES, AND THE DIFFERENCE IS THE POINT. `sum` is the default scope, which
   is the current term — it is what the profile renders, so the label, the tip and
   the standing clause are checked against it. `sumAll` is the all-terms scope, and
   from wave 7 on it is the only one whose arithmetic can be reconciled against the
   whole file: eight of the forty-eight rows are Term 45 and the current-term scope
   is supposed to exclude them. Before wave 7 these two objects were identical and
   the distinction below would have been untestable. */
const sumAll = EX.summary("trump", { allTerms: true });
ok(!!sum, "execSummary returns a summary (a null here means an invariant failed)");
ok(!!sumAll, "execSummary returns an all-terms summary");
if (sum && sumAll) {
  const A = sum.issues, B = sum.actions, C = sumAll.byClass;
  const BA = sumAll.actions;
  ok(A.aligned + A.against + A.bothWays + A.noActionFound + A.noStance === A.total,
    "Axis A buckets sum to the issue total");
  // Summed from the vocabulary's own bucket keys rather than a hand-written list, so
  // widening Axis B cannot leave this check silently summing the old vocabulary.
  const bKeys = Object.keys(SUMKEYS.buckets.actions.keys);
  ok(bKeys.reduce((n, k) => n + (B[k] || 0), 0) === B.total,
    `Axis B buckets sum to the action total (${bKeys.length} buckets)`);
  ok(bKeys.reduce((n, k) => n + (BA[k] || 0), 0) === BA.total,
    `Axis B buckets sum to the action total in the all-terms scope too (${bKeys.length} buckets)`);
  ok(C.signed_law + C.vetoed_law + C.executive_order + C.directive === ACTIONS.length,
    "class counts sum to the actions on file");
  ok(BA.total + sumAll.unstatedStanding === ACTIONS.length, "every action is either given a standing or disclosed as lacking one");
  // The two totals are different units. Asserting they are unequal here is not a
  // style point: it means any renderer that reads one for the other produces a
  // visibly wrong number rather than a plausible one.
  ok(SUMKEYS.buckets.issues.unit !== SUMKEYS.buckets.actions.unit,
    `Axis A counts ${SUMKEYS.buckets.issues.unit}s and Axis B counts ${SUMKEYS.buckets.actions.unit}s`);

  ok(sum.score === null, "summary score is null");
  // Directives raised from 196 to 200 for the four wave 32 military strikes.
  ok(C.signed_law === 21 && C.executive_order === 519 && C.directive === 364 && C.vetoed_law === 7,
    `class split is 21 laws + 519 orders + 364 directives + 7 vetoes (got ${C.signed_law}+${C.executive_order}+${C.directive}+${C.vetoed_law})`);
  // The veto class existed in the vocabulary for six waves with no row using it.
  // Pinned so a later edit cannot quietly empty it again: an unexercised class is a
  // pipeline nobody has proven works.
  ok(C.vetoed_law > 0, "the vetoed_law class is exercised by real data, not only declared in the vocabulary");

  // "Upgrade or hold" — verified as an outcome, not a promise. Every item in every
  // wave cleared the source gate, and every one carries a citable standing.
  ok(sum.dropped === 0, `no action was held back for a weak source (dropped ${sum.dropped})`);
  // Every action carries a cited standing. Wave 13's two DCPD-only documents —
  // NSPM-2 and the June 23, 2025 War Powers letter — were the exception until the
  // published_dcpd basis gave them one, and they are pinned BY NAME to that token so
  // neither can drift to in_force and no other action can ride in on it.
  // Wave 32 adds the March 28, 2025 Yemen War Powers letter, also DCPD-only.
  const DCPD_ONLY = ["NSPM-2", "Presidential Letter, DCPD-202500715", "Presidential Letter, DCPD-202500505"];
  const uncited = ACTIONS.filter((a) => !(a.status || []).length).map((a) => a.documentId).sort();
  ok(uncited.length === 0, `every action has a cited standing (uncited: ${uncited.join(", ") || "none"})`);
  ok(sum.unstatedStanding === 0, `no current-term action lacks a cited standing (uncited ${sum.unstatedStanding})`);
  ok(sumAll.dropped === 0, `no prior-term action was held back for a weak source either (dropped ${sumAll.dropped})`);
  ok(sumAll.unstatedStanding === 0, `no prior-term action lacks a cited standing (uncited ${sumAll.unstatedStanding})`);
  const dcpdRows = ACTIONS.filter((a) => (a.status || []).some((s) => s.status === "published_dcpd"))
    .map((a) => a.documentId).sort();
  ok(JSON.stringify(dcpdRows) === JSON.stringify([...DCPD_ONLY].sort()),
    `only the three DCPD-only documents carry published_dcpd (got ${dcpdRows.join(", ") || "none"})`);
  for (const a of ACTIONS) {
    for (const s of a.status || []) {
      if (s.status !== "published_dcpd") continue;
      ok(s.basis === "published_dcpd", `${a.documentId}: published_dcpd rests on the published_dcpd basis`);
      ok(/govinfo\.gov\/content\/pkg\/DCPD-\d{9}\//.test(a.sourceUrl) && s.sourceUrl === a.sourceUrl,
        `${a.documentId}: published_dcpd cites the DCPD package the row already cites`);
      ok(!a.frCitation && !a.frDocumentNumber && !a.executiveOrderNumber,
        `${a.documentId}: published_dcpd is never filed on a document with Federal Register standing`);
      ok(EX.standingOf(a) === "published_dcpd", `${a.documentId}: the shipped gate honours its published_dcpd standing`);
    }
  }
  // Wave 32: exactly these three rows use the reported_action exception.
  const REPORTED_ONLY = ["Presidential Letter, CDOC-119hdoc92","Presidential Letter, CDOC-119hdoc124","Presidential Letter, CDOC-119hdoc139","Presidential Statement, Truth Social 117862674195337436","Presidential Statement, Truth Social 115782683955516402"];
  const reportedRows = ACTIONS.filter((a) => (a.status || []).some((s) => s.status === "reported_action")).map((a) => a.documentId).sort();
  ok(JSON.stringify(reportedRows) === JSON.stringify([...REPORTED_ONLY].sort()),
    `only the five wave 32 to 34 reports carry reported_action (got ${reportedRows.join(", ") || "none"})`);
  ok(REPORTED.approvedPosts.length === 2 && REPORTED.approvedPosts.every((u) => /^https:\/\/truthsocial\.com\/@realDonaldTrump\/\d+$/.test(u)),
    "two approved posts, on Trump's own account");
  for (const a of ACTIONS.filter((a) => REPORTED_ONLY.includes(a.documentId))) {
    ok(reportedOk(a, a.sourceUrl) && a.status[0].basis === "reported_action", `${a.documentId}: fits the reported-action exception`);
    ok(EX.standingOf(a) === "reported_action", `${a.documentId}: the shipped gate honours reported_action`);
    const other = "https://truthsocial.com/@realDonaldTrump/1";
    ok(EX.standingOf({ ...a, sourceUrl: other, status: [{ ...a.status[0], sourceUrl: other }] }) === null, `${a.documentId}: an unapproved post gets no standing`);
    ok(EX.standingOf({ ...a, frCitation: "90 FR 1" }) === null, `${a.documentId}: never alongside a Federal Register citation`);
  }
  const strikes = ACTIONS.filter((a) => (a.issues || []).some((m) => m.issueKey === "no_new_wars" && m.direction === "opposes"));
  ok(strikes.length === 7, `seven strikes cut against no_new_wars (got ${strikes.length})`);
  ok(/published in the Daily Compilation/.test(sum.label), "the label names the Daily Compilation standing");
  ok(!/no confirmed standing on file/.test(sum.label), "the label no longer reports uncited documents");

  // Axis B is doing real work: EO 14248 is partly blocked, so the standing clause is
  // sticky and `contested` must be true.
  ok(B.partlyBlocked === 1, `one action is partly blocked (got ${B.partlyBlocked})`);
  ok(sum.contested === true, "the summary reports the record as contested");
  ok(/Standing: /.test(sum.label), "the standing clause is present in the label whenever anything is contested");

  // The framing leads. Not a disclaimer underneath the numbers — the first clause.
  ok(sum.label.startsWith(EX.FRAMING), `the label leads with "${EX.FRAMING}"`);
  ok(!sum.label.includes("%"), "the label carries no percent sign");
  const labHit = sum.label.match(FORBIDDEN);
  ok(!labHit, `the generated label uses no forbidden vocabulary${labHit ? ` (matched "${labHit[0]}")` : ""}`);
  const tip = EX.summaryTip(sum);
  ok(!tip.includes("%"), "the tip carries no percent sign");
  const tipHit = tip.match(FORBIDDEN);
  ok(!tipHit, `the tip uses no forbidden vocabulary${tipHit ? ` (matched "${tipHit[0]}")` : ""}`);

  // noActionFound is coverage, and it is nonzero here — so the disclosure that it is
  // coverage rather than a finding must actually be shown.
  // noActionFound is coverage, not a finding — and from wave 12 on it is ZERO on the
  // real seed. The one row that carried it was `restraint`: a stated position whose
  // only instruments were two term-45 vetoes, so the current-term scope had a stated
  // position and nothing on file to test it against. EO 14353 and Proclamation 11015
  // closed that. Asserting `> 0` on live data would now be asserting that a coverage
  // hole stays open, which is the opposite of what this file is for — so the count is
  // pinned at zero here and the DISCLOSURE is proved on a pool that reopens a hole.
  // The accountability stances pass (Nov 2026) reopened exactly three holes: its
  // stated positions on three new keys have no action on file yet.
  // Wave 15 (H.R. 185 veto) covers epstein_files_transparency, leaving 2 of the 3 accountability keys without an executive action.
  // Wave 17 (Trump flagship gap fill). The count pin above went stale on main before
  // this wave: later stated-position waves filed Trump cards on keys with no
  // executive action, and origin/main reads noActionFound 58 against the old pin of
  // ACCOUNTABILITY_KEYS.length - 1 (2). This wave files eight executive orders that
  // close eight of those holes (trans_athletes, religious_liberty, back_police,
  // veterans, gov_regulation, nuclear_power, english_official_language, ivf_access)
  // and adds nine stated positions on record-only topics whose formal actions are
  // signed laws outside this executive seed (usaid_foreign_aid, gov_waste, medicaid,
  // water_storage, snap_benefits, econ_smallbiz, health_rural, gov_services,
  // tech_innovation): 58 - 8 + 9 = 59. Rather than re-pin a bare number, the holes
  // are pinned BY KEY, so a new stated position with no executive action, or a hole
  // that quietly closes, still fails here.
  // X stance sweep (Dec 27, 2026): five stated positions from Trump's own X posts on
  // section_230, medicare, health_price_transparency, immigrant_benefits and
  // fisa_surveillance have no current-term executive action on file, so they join the
  // pinned holes: 62 + 5 = 67.
  // Wave 19 (EO 14387, December 2026): the pinned list had gone stale on this branch
  // after later Trump stance cards (election_security, enviro_energy, food_safety,
  // food_drug_safety, healthcare_market, pesticide_rules, scotus_reform) reopened
  // holes, reading 74 against the pin of 67. EO 14387 then files current-term
  // action on rural_ag, pesticide_rules and public_health_vs_chemical_liability,
  // closing those three: 74 - 3 = 71, pinned by key below.
  // Batch 2 (wave 19, thirty second-term actions) closes fifteen of the seventy-one pinned holes: asylum_rules, bail_reform, cannabis_reform, edu_parental, flag_burning, free_speech, housing_first_time, immig_legal, immigrant_benefits, institutional_homebuyers, military_pay_families, pro_life, sanctuary_cities, usaid_foreign_aid, water_storage. 71 - 15 = 56, pinned by key below.
  // Batch 6 (wave 23, thirty-eight second-term executive orders) closes four pinned holes: datacenter_growth, guard_authority, retirement_savings, russia_sanctions. 36 - 4 = 32.
  // Batch 7 (wave 24, thirty-eight second-term executive orders) closes two pinned holes: medicaid, snap_benefits. 32 - 2 = 30.
  // Batch 8 (wave 25, twenty-eight second-term executive orders) closes one pinned hole: food_drug_safety, because EO 14424 directs USDA to modernize meat inspection to focus on core food safety. 30 - 1 = 29.
  // Single-key audit (Dec 28, 2026): audited mappings close three pinned holes: border_wall, fisa_surveillance and nuclear_weapons. 29 - 3 = 26.
  // Trump promise ledger (Dec 28, 2026): the Bitcoin & crypto adoption card adds bitcoin_crypto_support
  // with no executive action on file, and Public Law 119-21 is now mapped to medicaid and gov_balance,
  // closing those two holes: 26 + 1 - 2 = 25, pinned by key below.
  // Trump promise ledger after merging #2021 (Dec 28, 2026): the new stated cards add
  // keys with no current-term executive action on file. Migration 1114 maps current-term
  // actions to national_monuments_heritage, chronic_disease_research, hbcu_funding and
  // cuba_policy, and maps EO 14233, EO 14178, EO 14330 and EO 14405 to
  // bitcoin_crypto_support, so those are tested. guantanamo_detention stays here because
  // its only mapped action, EO 13823, is from the first term, and this pin counts
  // current-term actions only. The true count is 38, pinned by key below.
  // Sides review (Dec 29, 2026): EO 14339 was the only executive action mapped to
  // guard_authority. It creates a D.C. Guard unit and a federally organized force
  // coordinated with adjutants general, which takes no clear side on keeping the
  // Guard under the governor, so that mapping was removed and the hole reopens. 38 + 1 = 39 after merging #2030.
  // Wave 33: EO 14216 only ordered recommendations, so ivf_access has no action. 39 + 1 = 40.
  // Wave 35: signed laws now cover child_care, child_tax_credit, farm_programs, health_rural, medicare, no_tax_on_tips, snap_benefits and taiwan_support. 40 - 8 = 32.
  // Trump score distortions (Dec 31, 2026): debt_ceiling, proof_of_citizenship and remittance_restrictions now have current-term actions, while removing EO 14276 (seafood) reopens food_safety: 32 - 3 + 1 = 30.
  const NO_ACTION_FOUND_KEYS = ["ivf_access", "guard_authority", "corporate_tax_rate", "counter_extremism", "daca_dreamers", "election_security", "estate_tax", "fed_independence", "food_safety", "foreign_election_interference", "government_shutdowns", "guantanamo_detention", "healthcare_market", "interrogation_policy", "long_term_care", "mail_voting", "nato_commitment", "originalist_judges", "paid_leave", "power_of_purse", "scotus_reform", "section_230", "senate_filibuster", "social_security", "stock_trading_ban", "syria_policy", "teacher_tenure", "term_limits", "wealth_inequality_tax_fairness"];
  const noActionFoundKeys = Object.keys(ctx.window._polPositionMap("trump", ctx.window.CMP_DATA.trump) || {})
    .filter((k) => EX.issue("trump", k).token === "said_not_done").sort();
  ok(A.noActionFound === NO_ACTION_FOUND_KEYS.length &&
     JSON.stringify(noActionFoundKeys) === JSON.stringify([...NO_ACTION_FOUND_KEYS].sort()),
    `stated positions with no current-term executive action are exactly the ${NO_ACTION_FOUND_KEYS.length} pinned keys (noActionFound ${A.noActionFound}; got ${noActionFoundKeys.join(", ")})`);
  {
    const pmap = ctx.window._polPositionMap("trump", ctx.window.CMP_DATA.trump) || {};
    const holeKey = Object.keys(pmap).sort().find((k) => {
      setActions(ACTIONS.filter((a) => !(a.issues || []).some((m) => m.issueKey === k)));
      return EX.issue("trump", k).token === "said_not_done";
    });
    ok(!!holeKey, "stripping every action for a stated position reopens a coverage hole to test the disclosure with");
    const holed = EX.summary("trump");
    setActions(ACTIONS);
    ok(holed && holed.issues.noActionFound > 0, `the reopened hole is counted (${holeKey})`);
    ok(/no action found/.test(holed.label), "the label names the coverage hole in words");
    ok(/coverage, not a finding/.test(EX.summaryTip(holed)), "the tip says in words that no-action-found is coverage");
  }

  /* ALL-TERMS SCOPE. This assertion used to read `all.actions.total === B.total`,
     with a comment explaining that everything on file was term 47 so the two scopes
     agreed. That agreement was the defect. The scopes must now disagree by exactly
     the number of prior-term rows, and the rescinded standings the first term
     contributes must be visible in the wider scope and only there. */
  ok(sumAll.actions.total - B.total === priorTerm.length,
    `the all-terms scope sees every prior-term action and the current-term scope sees none of them (${sumAll.actions.total} vs ${B.total}, ${priorTerm.length} prior-term rows)`);
  /* Five, not four, from wave 10 on: EO 13839 was revoked by the succeeding
     President and stayed revoked. EO 13957 was revoked by the same order on the same
     day and is NOT the fifth — it was reinstated in 2025, standingOf() takes the
     latest row, and it therefore reads in force. That the two orders share a
     revocation date and diverge here is the whole reason the append-only log exists,
     so the number is pinned at the count that can only be right if the reinstatement
     row is being read. SEVEN from wave 11: EO 13799, revoked by EO 13820 five months
     after it was signed, and EO 13813, revoked by EO 14009 in the succeeding term.
     Both were added as DEPTH on rows that were reading confident on one instrument,
     and both are revoked — which is the point. A depth pass that only found surviving
     instruments would be selecting, not reading. */
  ok(sumAll.actions.rescinded === 68 && B.rescinded === 1,
    `the revoked orders are reachable in the all-terms scope, and the one revoked current-term order (EO 14237) in the current scope (all ${sumAll.actions.rescinded}, current ${B.rescinded})`);
  ok(sum.allTimeTotal === ACTIONS.length, "the all-time total counts every sourced action");
  ok(sum.allTimeTotal > B.total,
    "the current-term summary discloses a larger all-time figure rather than presenting its own total as the whole record");
}

// Per-issue reads: score is null on every one, and the primary issue of each action
// resolves to a verdict token with the action attached. The scope is chosen per row —
// a Term 45 document is by design NOT reachable in the current-term scope, so asking
// for it there and calling the absence a failure would be testing the filter backwards.
for (const a of ACTIONS) {
  const primary = (a.issues || []).find((m) => m.isPrimary) || (a.issues || [])[0];
  // An intentionally unmapped order is attached to no issue, so there is no
  // per-issue read to make for it.
  if (!primary) {
    ok(/left unmapped/i.test(String(a._issuesNote || "")), `${a.documentId}: has no issue mapping and its curation note says it is left unmapped`);
    continue;
  }
  const scope = String(a.term) === EX.currentTerm("trump") ? {} : { allTerms: true };
  const res = EX.issue("trump", primary.issueKey, scope);
  ok(res.score === null, `${primary.issueKey}: per-issue score is null`);
  ok(res.actions.some((x) => x.documentId === a.documentId), `${primary.issueKey}: ${a.documentId} is attached to its primary issue`);
  ok(res.token !== "no_record", `${primary.issueKey}: resolves to a verdict, not an empty record`);
  if (scope.allTerms) {
    ok(!EX.issue("trump", primary.issueKey, {}).actions.some((x) => x.documentId === a.documentId),
      `${primary.issueKey}: ${a.documentId} is a prior-term document and does not leak into the current-term scope`);
  }
}
/* A VETO INVERTS, AND THIS IS THE ASSERTION THAT SAYS SO IN BOTH DIRECTIONS.
   The mapping on a veto row states what the VETOED MEASURE would have done, because
   that is what the column means in the congressional lane it shares. The lane must
   report the opposite — the act blocked the measure. Getting this backwards is not a
   loud failure: it silently files a veto of a resolution terminating the border
   emergency as an action AGAINST border security, which reads as balance and is the
   flattering error, not the obvious one. Both readings are therefore pinned: the
   mapping the seed carries, and the direction the lane reports off it. */
{
  const vetoes = ACTIONS.filter((a) => a.actionClass === "vetoed_law");
  ok(vetoes.length === 7, `seven vetoes are on file to check the inversion against (got ${vetoes.length})`);
  for (const v of vetoes) {
    for (const m of v.issues || []) {
      const flipped = EX.issueDirection(v, m);
      ok(flipped && flipped !== m.direction,
        `${v.documentId}/${m.issueKey}: a blocking class must invert its mapping (mapped ${m.direction}, reported ${flipped})`);
    }
  }
  // A non-blocking class must NOT invert, or the fix would be a new bug pointing the
  // other way.
  for (const a of ACTIONS.filter((x) => x.actionClass !== "vetoed_law")) {
    for (const m of a.issues || []) {
      ok(EX.issueDirection(a, m) === m.direction,
        `${a.documentId}/${m.issueKey}: a non-blocking class reports its mapping unchanged`);
    }
  }
  // The worked example, end to end. H.J. Res. 46 would have terminated the border
  // emergency — mapped 'opposes' — and the veto kept it, so the lane reads it as
  // advancing border_security, the same way EO 13767 does. Two documents, one
  // direction: the issue must NOT read "both ways" off them.
  const hj = ACTIONS.find((a) => a.documentId === "H.J. Res. 46 (116th Congress)");
  const hjMap = hj.issues.find((m) => m.issueKey === "border_security");
  ok(hjMap.direction === "opposes", "H.J. Res. 46's mapping describes the resolution, which cut against border_security");
  ok(EX.issueDirection(hj, hjMap) === "advances", "the veto of it is read as advancing border_security");
  const bsAll = EX.issue("trump", "border_security", { allTerms: true });
  // Single-key audit (Dec 28, 2026): the vetoed FY2021 NDAA now carries a
  // border_security mapping describing the bill (advances). The veto blocked it, so
  // that one action reads opposes; every other border_security action advances.
  const bsOpp = bsAll.actions.filter((x) => x.direction !== "advances").map((x) => x.documentId);
  ok(bsOpp.length === 1 && bsOpp[0] === "H.R. 6395 (116th Congress)",
    "every border_security action runs one way except the vetoed FY2021 NDAA (got " + (bsOpp.join(",") || "none") + ")");
  const ndaaBs = bsAll.actions.find((x) => x.documentId === "H.R. 6395 (116th Congress)");
  ok(!!ndaaBs && ndaaBs.inverted === true && ndaaBs.mappedDirection === "advances" && ndaaBs.direction === "opposes",
    "the NDAA veto is read against the bill's border_security direction");
  const shown = bsAll.actions.find((x) => x.documentId === "H.J. Res. 46 (116th Congress)");
  ok(shown.inverted === true && shown.mappedDirection === "opposes",
    "the per-issue read shows its work: the mapped direction and the inversion are both carried");
}

// EO 14248 is the worked example: four rulings, and the current standing is the
// latest of them — which is the whole reason the log is append-only. It became four
// in wave 9, and the fourth is the case for append-only stated as data rather than
// as a principle. The third row told readers that claims touching Sections 2(b) and
// 3(a) were left for further proceedings; those proceedings ended in a final
// judgment three months later. Editing that row would have left no trace that the
// app ever said it. The token is unchanged across all four, which is the second half
// of the point: a standing can be corrected without the headline moving.
const eo14248 = ACTIONS.find((a) => a.executiveOrderNumber === 14248);
ok(eo14248.status.length === 4, `EO 14248 carries four standing rows (got ${eo14248.status.length})`);
ok(EX.standingOf(eo14248) === "partly_blocked", "EO 14248's current standing is the latest ruling on file");
ok(new Set(eo14248.status.map((s) => s.sourceUrl)).size === 4, "each of the four rulings carries its own citation");
ok(eo14248.status[eo14248.status.length - 1].effectiveAt === "2026-03-31",
  "EO 14248's latest row is the final judgment, appended rather than substituted");

/* THE OVERRIDE, PINNED END TO END. Wave 7 recorded this gap in its own header and
   could not close it: the vocabulary had no token for a veto Congress overrode, so
   the most consequential veto of the term stayed off the file rather than being
   filed as something it was not. These lines are what stop it going back. */
{
  const ndaa = ACTIONS.find((a) => a.documentId === "H.R. 6395 (116th Congress)");
  ok(!!ndaa, "the FY2021 defense authorization is on file — the one measure enacted over a veto");
  ok(ndaa.actionClass === "vetoed_law", "it is filed as a veto, not laundered into a generic action");
  ok(EX.standingOf(ndaa) === "overridden", `its current standing is overridden (got ${EX.standingOf(ndaa)})`);
  // The three wave-7 vetoes are the control. Every one of them held, and every one
  // is in_force — so `overridden` is not simply what a veto row gets, and in_force
  // on a veto still means what it always meant.
  const hr185 = ACTIONS.find((a) => a.documentId === "H.R. 185 (119th Congress)");
  ok(!!hr185, "the Epstein Files Transparency Act II (H.R. 185) veto is on file — the second measure enacted over a veto");
  ok(hr185 && hr185.actionClass === "vetoed_law", "H.R. 185 is filed as a veto, not laundered into a generic action");
  ok(hr185 && EX.standingOf(hr185) === "overridden", `H.R. 185 current standing is overridden (got ${hr185 && EX.standingOf(hr185)})`);
  const held = ACTIONS.filter((a) => a.actionClass === "vetoed_law" && EX.standingOf(a) !== "overridden");
  ok(held.length === 5 && held.every((a) => EX.standingOf(a) === "in_force"),
    "the five vetoes that held are still in_force — the token distinguishes, it does not relabel");
  const overridden = ACTIONS.filter((a) => EX.standingOf(a) === "overridden");
  ok(overridden.length === 2, `exactly two actions on file were overridden (got ${overridden.length})`);
}

/* ═════════════════════════════════════════════════════════════════════════════
   7 · THE NEGATIVE BUCKETS ARE REACHABLE
   Wave 1 puts nothing in `against` and nothing in `bothWays`. That is a true fact
   about this data — every action either advances an issue the figure says they
   support, or cuts against one they say they oppose, and the second of those is
   alignment, not opposition. But a bucket reading 0 because nothing landed in it is
   indistinguishable from one reading 0 because nothing CAN, and the second would
   make this lane a scoreboard with extra steps. These two fixtures prove which it
   is. Both are synthetic, both are torn down, and the teardown is asserted.
   ═══════════════════════════════════════════════════════════════════════════ */
section("7 · the negative buckets are reachable, not decorative");
const baseline = EX.summary("trump");
const fixture = (issueKey, direction, status) => ({
  actionClass: "executive_order",
  documentId: "TEST — synthetic fixture, not real data",
  title: "Synthetic fixture action",
  actedAt: "2025-06-01", term: "47",
  sourceUrl: "https://www.federalregister.gov/documents/2025/06/01/2025-99999/synthetic-fixture",
  sourceLabel: "Fixture",
  issues: [{ issueKey, direction, isPrimary: true, rationale: "Fixture." }],
  status: status || []
});

// (a) `against`. The issue is CHOSEN FROM THE DATA rather than named. This check was
// originally written against crypto_cbdc, which was a stated 'support' with nothing
// on file; wave 3 gave that issue two real advancing actions, which would have turned
// the fixture into a `bothWays` case while the assertion still said `against`. A
// hardcoded key does not fail when the data moves under it — it quietly starts
// proving something else.
//
// Wave 8 moved the data again, and further than that: it filled the LAST stated
// `support` position that had nothing on file (immigration_reform), so the pool this
// check used to draw from is now empty. That is the milestone, not a defect — every
// position this figure states in support is now testable against a document. But it
// means the fixture can no longer be built by APPENDING to the real seed, because
// there is no longer an issue for which appending is the first action.
//
// So the fixture now STRIPS instead. It picks a stated `support` issue, removes every
// real action touching it, confirms the issue falls to `said_not_done` in that
// stripped pool, and then adds the opposing fixture to the same pool. The proof is
// unchanged and its force is unchanged — an opposing action on a stated support
// position must land in `against` and must leave `noActionFound` — and the baseline it
// is measured against is the stripped pool rather than the shipped one. `baseline`
// above stays on the real seed, because (b) and the teardown check still need it.
const positionMap = ctx.window._polPositionMap("trump", ctx.window.CMP_DATA.trump) || {};
const strippedPool = (key) => ACTIONS.filter((a) => !(a.issues || []).some((m) => m.issueKey === key));
const noActionKey = Object.keys(positionMap).sort().find((k) => {
  if (positionMap[k].stance !== "support") return false;
  setActions(strippedPool(k));
  return EX.issue("trump", k).token === "said_not_done";
});
ok(!!noActionKey, "a stated 'support' position reads said_not_done once its actions are stripped, to drive the against fixture");
const POOL = noActionKey ? strippedPool(noActionKey) : ACTIONS;
setActions(POOL);
const strippedBase = EX.summary("trump");
setActions([...POOL, fixture(noActionKey, "opposes")]);
const vsAgainst = EX.summary("trump");
ok(!!vsAgainst, "the summary survives an action that cuts against a stated position");
if (vsAgainst && strippedBase) {
  ok(vsAgainst.issues.against === strippedBase.issues.against + 1,
    `an opposing action lands in against (${noActionKey}: ${strippedBase.issues.against} → ${vsAgainst.issues.against})`);
  ok(vsAgainst.issues.noActionFound === strippedBase.issues.noActionFound - 1,
    "the issue leaves coverage when an action for it arrives");
  ok(new RegExp("acted against it on " + vsAgainst.issues.against).test(vsAgainst.label),
    "the label reports the opposing action in words");
  // No citable standing on this fixture, so it must be DISCLOSED rather than assumed.
  ok(vsAgainst.unstatedStanding === strippedBase.unstatedStanding + 1, "an action with no citable standing is disclosed, not assumed in force");
  ok(/no confirmed standing on file/.test(vsAgainst.label), "the label discloses the uncited standing");
}

// (b) `bothWays`. deportations already has two advancing actions; one opposing action
// on the same issue must read as both directions rather than resolving to whichever
// side has more behind it. This is the check that a count never becomes a majority.
setActions([...ACTIONS, fixture("deportations", "opposes")]);
const vsBoth = EX.summary("trump");
if (vsBoth && baseline) {
  ok(vsBoth.issues.bothWays === baseline.issues.bothWays + 1,
    `advancing and opposing actions on one issue read as both ways (${baseline.issues.bothWays} → ${vsBoth.issues.bothWays})`);
  ok(vsBoth.issues.aligned === baseline.issues.aligned - 1,
    "the issue leaves aligned rather than staying there on a count of two-against-one");
}

setActions(ACTIONS); // teardown — every later read is back on the real seed
const restored = EX.summary("trump");
// Compared against the baseline taken before the first fixture, not against hard
// zeros. The real seed DOES carry an `against` issue now — H.R. 1 tested against the
// stated commitment to reduce the debt — and pinning zero here would quietly demand
// that the seed never contain a contradiction.
ok(restored.unstatedStanding === baseline.unstatedStanding &&
   restored.issues.against === baseline.issues.against &&
   restored.issues.bothWays === baseline.issues.bothWays,
  "fixtures torn down; the real seed is unchanged");

/* ─── result ──────────────────────────────────────────────────────────────── */
console.log("");
if (fails) {
  console.error(`✗ exec seed: ${fails} of ${checks} checks failed`);
  process.exit(1);
}
console.log(`✓ exec seed: ${checks} checks passed — ${ACTIONS.length} actions, ${ACTIONS.reduce((n, a) => n + (a.status || []).length, 0)} cited standings, JSON ⇄ SQL in agreement`);
