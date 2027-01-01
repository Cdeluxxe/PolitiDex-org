// ─────────────────────────────────────────────────────────────────────────────
// Compass Mission 4 — Live Site-Knowledge Lookup (Part 2)
// ─────────────────────────────────────────────────────────────────────────────
// Grounds Compass replies in PolitiDex's live records WITHOUT bloating the
// stance-guide-agent.mts esbuild bundle (reads db/ & root data lazily via fs):
//   1. Federal & State Voting Records Lookup (43+ states + Congressional seeds)
//      with honest gap disclosure + zero-PII missing_voting_record logging.
//   2. Bill Timelines, Roll Calls & /vote/... Confirmation Enrichment (#1899).
//   3. Sunlight Ledgers (Pharma, Healthcare, Concrete) & Campaign Funding
//      (ftm-data.js itemized filings + FEC committee summaries).
//   4. 2026 Elections & Ballot Race Lookup (state ballot files + candidates).
//   5. District Voice Status Lookup (live VOICE_SEATS + /district/<slug>).
//
// HARD GROUNDING & ZERO-PII RULES:
//   · Never fabricate votes, roll-call tallies, dollar amounts, ledger rows,
//     or election dates.
//   · Canonical PolitiDex branch/issue colors & ordering (issue-core-of.json).
//   · Zero PII in demand gap payloads.

import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import SHARE_INDEX from "../../db/share-index.json" with { type: "json" };
import { COMPASS_WVA_VIEW as WVA_SCORES, ensureLiveCompassWva } from "./compass-wva-store.mjs";
import {
  compassBillRoute,
  compassPersonRoute,
  defaultCompassEntityIndex,
  resolveCompassPerson,
  resolveCompassTopic,
} from "./compass-entity-resolver.mjs";
import { COMPASS_BILL_ROWS } from "./compass-entity-bills.mjs";
import { COMPASS_DISTRICT_SLUGS } from "./compass-district-slugs.mjs";
import {
  VOICE_SEATS,
  normalizeSeatKey,
  seatPath,
  voiceShipped,
} from "./district-voice-core.mjs";
import {
  canonicalPid,
  canonicalTopicMeta,
} from "./compass-site-knowledge.mjs";

function compareCanonicalTopicKeys(a, b) {
  const ma = canonicalTopicMeta(a);
  const mb = canonicalTopicMeta(b);
  const ba = Number.isFinite(ma.branchOrder) ? ma.branchOrder : 9999;
  const bb = Number.isFinite(mb.branchOrder) ? mb.branchOrder : 9999;
  if (ba !== bb) return ba - bb;
  const la = Number.isFinite(ma.leafOrder) ? ma.leafOrder : 9999;
  const lb = Number.isFinite(mb.leafOrder) ? mb.leafOrder : 9999;
  if (la !== lb) return la - lb;
  return String(a || "").localeCompare(String(b || ""));
}
import { sanitizePoliticianName } from "./compass-demand-gaps.mjs";

const PEOPLE_MAP = (SHARE_INDEX && SHARE_INDEX.people) || {};
const PERSON_RECORDS = (SHARE_INDEX && SHARE_INDEX.personRecord) || {};

const STATE_NAME_TO_CODE = Object.freeze({
  alabama: "al", alaska: "ak", arizona: "az", arkansas: "ar", california: "ca",
  colorado: "co", connecticut: "ct", delaware: "de", florida: "fl", georgia: "ga",
  hawaii: "hi", idaho: "id", illinois: "il", indiana: "in", iowa: "ia",
  kansas: "ks", kentucky: "ky", louisiana: "la", maine: "me", maryland: "md",
  massachusetts: "ma", michigan: "mi", minnesota: "mn", mississippi: "ms", missouri: "mo",
  montana: "mt", nebraska: "ne", nevada: "nv", "new hampshire": "nh", "new jersey": "nj",
  "new mexico": "nm", "new york": "ny", "north carolina": "nc", "north dakota": "nd", ohio: "oh",
  oklahoma: "ok", oregon: "or", pennsylvania: "pa", "rhode island": "ri", "south carolina": "sc",
  "south dakota": "sd", tennessee: "tn", texas: "tx", utah: "ut", vermont: "vt",
  virginia: "va", washington: "wa", "west virginia": "wv", wisconsin: "wi", wyoming: "wy",
});

const STATE_CODE_TO_NAME = Object.freeze(
  Object.fromEntries(
    Object.entries(STATE_NAME_TO_CODE).map(([name, code]) => [
      code,
      name.replace(/\b\w/g, (c) => c.toUpperCase()),
    ])
  )
);

const DEDICATED_BALLOT_STATES = Object.freeze(
  new Set(["az", "ca", "co", "fl", "ga", "il", "mi", "mn", "nc", "nv", "ny", "oh", "pa", "tx", "wa", "wi"])
);

const DISTRICT_SLUG_SET = new Set(COMPASS_DISTRICT_SLUGS);

// ── Runtime Repo Root & Lazy File Caches ─────────────────────────────────────
let _cachedRepoRoot = null;
export function resolveRepoRoot(explicitRoot = null) {
  if (explicitRoot) return explicitRoot;
  if (_cachedRepoRoot) return _cachedRepoRoot;
  const candidates = [];
  try {
    const here = path.dirname(fileURLToPath(import.meta.url));
    candidates.push(path.resolve(here, "../.."));
  } catch {}
  candidates.push(process.cwd());
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, "db", "share-index.json"))) {
      _cachedRepoRoot = dir;
      return dir;
    }
  }
  _cachedRepoRoot = candidates[0] || process.cwd();
  return _cachedRepoRoot;
}

function readJsonSafe(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return null;
  }
}

function readTextSafe(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    return fs.readFileSync(filePath, "utf8");
  } catch {
    return null;
  }
}

function normalizeBillNum(raw) {
  const s = String(raw || "").trim().toUpperCase().replace(/\s+/g, " ");
  if (!s) return "";
  const fed = /^(H\.?\s*R\.?|S\.?|H\.?\s*J\.?\s*RES\.?|S\.?\s*J\.?\s*RES\.?|H\.?\s*RES\.?|S\.?\s*RES\.?|H\.?\s*CON\.?\s*RES\.?|S\.?\s*CON\.?\s*RES\.?|H\.?\s*AMDT\.?|S\.?\s*AMDT\.?)\s*#?\s*(\d+)$/i.exec(s);
  if (fed) {
    const p = fed[1].replace(/\s+/g, "").replace(/\.+/g, "").toUpperCase();
    const map = {
      HR: "H.R.",
      S: "S.",
      HJRES: "H.J.Res.",
      SJRES: "S.J.Res.",
      HRES: "H.Res.",
      SRES: "S.Res.",
      HCONRES: "H.Con.Res.",
      SCONRES: "S.Con.Res.",
      HAMDT: "H.Amdt.",
      SAMDT: "S.Amdt.",
    };
    return (map[p] || fed[1]) + " " + fed[2];
  }
  const st = /^(HB|SB|HF|SF|AB|LD|LB|HJR|SJR|HCR|SCR|HR|SR|ACT)\s*#?\s*(\d+)$/i.exec(s);
  if (st) return st[1].toUpperCase() + " " + st[2];
  return s;
}

function normVotePos(raw) {
  const s = String(raw || "").trim().toLowerCase();
  if (!s) return "Unknown";
  if (s === "y" || s === "yea" || s === "aye" || s === "yes" || s === "for") return "Yea";
  if (s === "n" || s === "nay" || s === "no" || s === "against") return "Nay";
  if (s === "p" || s === "present") return "Present";
  if (s === "nv" || s === "not voting" || s === "not_voting" || s === "absent" || s === "a" || s === "e" || s === "excused") {
    return "Not Voting";
  }
  return String(raw);
}

function formatMoney(n) {
  const num = Number(n);
  if (!Number.isFinite(num)) return null;
  if (Math.abs(num) >= 1e9) return "$" + (num / 1e9).toFixed(2) + "B";
  if (Math.abs(num) >= 1e6) return "$" + (num / 1e6).toFixed(2) + "M";
  if (Math.abs(num) >= 1e3) return "$" + Math.round(num).toLocaleString("en-US");
  return "$" + num.toLocaleString("en-US");
}

function stateNameToCode(raw) {
  const s = String(raw || "").trim().toLowerCase();
  if (!s) return null;
  if (STATE_CODE_TO_NAME[s]) return s;
  if (STATE_NAME_TO_CODE[s]) return STATE_NAME_TO_CODE[s];
  return null;
}

function detectStateInText(text) {
  const lower = String(text || "").toLowerCase();
  const names = Object.keys(STATE_NAME_TO_CODE).sort((a, b) => b.length - a.length);
  for (const name of names) {
    const re = new RegExp("\\b" + name.replace(/\s+/g, "\\s+") + "\\b", "i");
    if (re.test(lower)) return { code: STATE_NAME_TO_CODE[name], name: STATE_CODE_TO_NAME[STATE_NAME_TO_CODE[name]] };
  }
  return null;
}

// ── 1. Federal Roll-Call & Issue-Seed Lazy Index ─────────────────────────────
const FEDERAL_SEED_FILES = [
  "vr-senate-seed.json",
  "vr-house-seed-119-s2.json",
  "vr-house-seed-119-s2-earlier.json",
  "vr-house-evs-backfill-seed.json",
  "vr-landmark-vote-seed.json",
  "vr-phase-a-vote-seed.json",
  "vr-gun-vote-seed.json",
  "vr-israel-vote-seed.json",
  "vr-fiscal-enforcement-vote-seed.json",
  "vr-secure-america-vote-seed.json",
  "vr-elections-vote-seed.json",
  "vr-senate-lis-backfill-seed.json",
  "vr-federal-wave-f2-vote-seed.json",
  "vr-federal-wave-f3-vote-seed.json",
  "vr-federal-wave-f4-vote-seed.json",
  "vr-federal-wave-f6-vote-seed.json",
  "vr-federal-wave-f7-vote-seed.json",
  "vr-federal-wave-f9-vote-seed.json",
  "vr-federal-wave-f11-vote-seed.json",
];

let _fedCache = null;
function loadFederalCache(repoRoot) {
  if (_fedCache && _fedCache.root === repoRoot) return _fedCache;
  const dbDir = path.join(repoRoot, "db");

  const memberMapRaw = readJsonSafe(path.join(dbDir, "vr-member-map.json"));
  const bioguideToPid = new Map();
  const lisToPid = new Map();
  const nameStateToPid = new Map();
  const entries = Array.isArray(memberMapRaw?.members)
    ? memberMapRaw.members
    : Array.isArray(memberMapRaw)
      ? memberMapRaw
      : memberMapRaw && typeof memberMapRaw === "object"
        ? Object.entries(memberMapRaw).map(([k, v]) => (typeof v === "object" ? { ...v, _k: k } : { _k: k, pid: v }))
        : [];
  for (const m of entries) {
    const pid = canonicalPid(m.pid || m.politicianId || m.politician_id || m.id || "");
    if (!pid) continue;
    if (m.bioguideId || m.bioguide) bioguideToPid.set(String(m.bioguideId || m.bioguide).toUpperCase(), pid);
    if (m.lisMemberId || m.lis) lisToPid.set(String(m.lisMemberId || m.lis).toUpperCase(), pid);
    if (m._k && /^[A-Z]\d{6}$/.test(m._k)) bioguideToPid.set(m._k, pid);
    if (m.lastName && m.state) {
      nameStateToPid.set(String(m.lastName).toLowerCase() + "|" + String(m.state).toLowerCase(), pid);
    }
  }

  // Also map SHARE_INDEX federal members by lastName|stateCode for Senate LIS votes
  for (const [pid, p] of Object.entries(PEOPLE_MAP)) {
    if (!p || !p.n || !p.s) continue;
    if (!/u\.?s\.?\s+(senat|rep|house)/i.test(p.o || "")) continue;
    const st = stateNameToCode(p.s);
    if (!st) continue;
    const parts = String(p.n).trim().split(/\s+/);
    const last = (parts[parts.length - 1] || "").replace(/[^a-zA-Z'-]/g, "").toLowerCase();
    if (last && !nameStateToPid.has(last + "|" + st)) {
      nameStateToPid.set(last + "|" + st, pid);
    }
  }

  const issueSeedRaw = readJsonSafe(path.join(dbDir, "vr-issue-seed.json"));
  const billIssueMap = new Map();
  const seedList = Array.isArray(issueSeedRaw?.mappings)
    ? issueSeedRaw.mappings
    : Array.isArray(issueSeedRaw?.entries)
      ? issueSeedRaw.entries
      : Array.isArray(issueSeedRaw)
        ? issueSeedRaw
        : [];
  for (const row of seedList) {
    const num = normalizeBillNum(row.number || row.billNumber || row.measureNumber || "");
    const cong = Number(row.congress || 0);
    const key = row.issueKey || row.issue_key;
    if (!num || !key) continue;
    for (const mapKey of [cong ? cong + "|" + num : num, num]) {
      if (!billIssueMap.has(mapKey)) billIssueMap.set(mapKey, new Set());
      billIssueMap.get(mapKey).add(String(key).toLowerCase());
    }
  }

  const byRoute = new Map();
  const byBill = new Map();
  const byPid = new Map();

  for (const fname of FEDERAL_SEED_FILES) {
    const data = readJsonSafe(path.join(dbDir, fname));
    if (!data) continue;
    const votes = Array.isArray(data.votes)
      ? data.votes
      : Array.isArray(data.rollCalls)
        ? data.rollCalls
        : Array.isArray(data.rolls)
          ? data.rolls
          : [];
    for (const v of votes) {
      const congress = Number(v.congress || data.congress || 0);
      const chamber = String(v.chamber || data.chamber || "").toLowerCase();
      const session = Number(v.session || data.session || 1);
      const rollNumber = Number(v.rollNumber || v.roll || 0);
      if (!congress || !chamber || !rollNumber) continue;
      const route = "/vote/" + congress + "/" + chamber + "/" + session + "/" + rollNumber;
      const m = v.measure || {};
      const billNumber = normalizeBillNum(m.number || v.billNumber || "");
      const billTitle = String(m.title || v.title || v.question || "").trim();
      const totals = v.totals && typeof v.totals === "object"
        ? {
            yea: Number(v.totals.yea ?? v.totals.yeas ?? 0),
            nay: Number(v.totals.nay ?? v.totals.nays ?? 0),
            present: Number(v.totals.present ?? 0),
            notVoting: Number(v.totals.notVoting ?? v.totals.not_voting ?? 0),
          }
        : null;

      const issueKeys = Array.from(
        billIssueMap.get(congress + "|" + billNumber) ||
          billIssueMap.get(billNumber) ||
          []
      ).sort(compareCanonicalTopicKeys);

      const rc = {
        jurisdiction: "federal",
        congress,
        chamber,
        session,
        rollNumber,
        voteDate: String(v.voteDate || v.date || "").slice(0, 10),
        question: String(v.question || "").trim(),
        actionType: String(v.actionType || "").trim(),
        result: String(v.result || "").trim(),
        totals,
        billNumber: billNumber || null,
        billTitle,
        issueKeys,
        route,
        billRoute: billNumber ? compassBillRoute(String(congress), billNumber) : null,
        sourceUrl: v.sourceUrl || m.sourceUrl || null,
        sourceLabel: v.sourceLabel || m.sourceLabel || null,
      };

      if (!byRoute.has(route)) {
        byRoute.set(route, rc);
        if (billNumber) {
          for (const bk of [congress + "|" + billNumber, billNumber]) {
            if (!byBill.has(bk)) byBill.set(bk, []);
            byBill.get(bk).push(rc);
          }
        }
      }

      const mvList = Array.isArray(v.memberVotes) ? v.memberVotes : [];
      for (const mv of mvList) {
        let pid = canonicalPid(mv.politicianId || mv.pid || "");
        if (!pid && mv.bioguideId) pid = bioguideToPid.get(String(mv.bioguideId).toUpperCase()) || "";
        if (!pid && mv.lisMemberId) pid = lisToPid.get(String(mv.lisMemberId).toUpperCase()) || "";
        const mvState = stateNameToCode(mv.state || "");
        if (!pid && mv.lastName && mvState) {
          pid = nameStateToPid.get(String(mv.lastName).toLowerCase() + "|" + mvState) || "";
        }
        if (!pid && mv.name && mvState) {
          const last = String(mv.name).split(/[\s,]+/)[0].toLowerCase();
          pid = nameStateToPid.get(last + "|" + mvState) || "";
        }
        if (!pid) continue;
        if (!byPid.has(pid)) byPid.set(pid, []);
        const list = byPid.get(pid);
        if (!list.some((x) => x.route === route)) {
          list.push({
            ...rc,
            position: normVotePos(mv.vote || mv.position || mv.cast),
          });
        }
      }
    }
  }

  for (const list of byPid.values()) {
    list.sort((a, b) => String(b.voteDate || "").localeCompare(String(a.voteDate || "")));
  }

  _fedCache = { root: repoRoot, byRoute, byBill, byPid, billIssueMap };
  return _fedCache;
}

// ── State Legislature Lazy Cache (reads ONLY requested state on demand) ──────
const _stateCache = new Map();
let _ingestedStatesCache = null;

export function getIngestedStates(opts = {}) {
  const root = resolveRepoRoot(opts.repoRoot);
  if (_ingestedStatesCache && _ingestedStatesCache.root === root) {
    return _ingestedStatesCache.states;
  }
  const dbDir = path.join(root, "db");
  const set = new Set();
  try {
    for (const f of fs.readdirSync(dbDir)) {
      const m = /^([a-z]{2})-legislature-votes\.json$/.exec(f);
      if (m && STATE_CODE_TO_NAME[m[1]]) set.add(m[1]);
    }
    if (fs.existsSync(path.join(dbDir, "vr-utah-vote-seed.json")) || fs.existsSync(path.join(dbDir, "vr-utah-bills.json"))) {
      set.add("ut");
    }
  } catch {}
  const states = Array.from(set).sort();
  _ingestedStatesCache = { root, states };
  return states;
}

function loadStateVotes(stateCode, repoRoot) {
  const code = String(stateCode || "").toLowerCase();
  if (!code || !STATE_CODE_TO_NAME[code]) return null;
  const cacheKey = repoRoot + "|" + code;
  if (_stateCache.has(cacheKey)) return _stateCache.get(cacheKey);

  const dbDir = path.join(repoRoot, "db");
  const voteFile = path.join(dbDir, code + "-legislature-votes.json");
  const data = readJsonSafe(voteFile);

  const slugName = STATE_CODE_TO_NAME[code].toLowerCase().replace(/\s+/g, "-");
  const billsFile = path.join(dbDir, "vr-" + slugName + "-bills.json");
  const billsMeta = readJsonSafe(billsFile);

  const billIssues = new Map();
  const billsList = Array.isArray(billsMeta?.bills)
    ? billsMeta.bills
    : Array.isArray(billsMeta?.acts)
      ? billsMeta.acts
      : [];
  for (const b of billsList) {
    const bNum = normalizeBillNum(b.billNum || b.billNumber || b.number || "");
    const sess = String(b.session || "");
    const keys = new Set();
    if (b.issueKey) keys.add(String(b.issueKey).toLowerCase());
    if (Array.isArray(b.issues)) {
      for (const it of b.issues) {
        const k = typeof it === "string" ? it : it?.issueKey || it?.key;
        if (k) keys.add(String(k).toLowerCase());
      }
    }
    if (Array.isArray(b.mappings)) {
      for (const mp of b.mappings) {
        if (mp?.issueKey) keys.add(String(mp.issueKey).toLowerCase());
      }
    }
    if (bNum && keys.size) {
      const sorted = Array.from(keys).sort(compareCanonicalTopicKeys);
      if (sess) billIssues.set(sess + "|" + bNum, sorted);
      billIssues.set(bNum, sorted);
    }
  }

  if (!data && code === "ut") {
    const utSeed = readJsonSafe(path.join(dbDir, "vr-utah-vote-seed.json"));
    const utRolls = [];
    const utBills = {};
    if (utSeed && Array.isArray(utSeed.votes || utSeed.rollCalls)) {
      for (const v of utSeed.votes || utSeed.rollCalls) {
        const bNum = normalizeBillNum(v.billNumber || v.measure?.number || "");
        const sess = String(v.session || "2025GS");
        if (bNum && !utBills[sess + "|" + bNum]) {
          utBills[sess + "|" + bNum] = {
            title: v.measure?.title || v.title || bNum,
            officialTitle: v.measure?.title || v.title || bNum,
            session: sess,
            billNum: bNum,
            outcome: v.result || "",
            sourceUrl: v.sourceUrl || null,
          };
        }
        const vMap = {};
        for (const mv of Array.isArray(v.memberVotes) ? v.memberVotes : []) {
          const pid = canonicalPid(mv.politicianId || mv.pid || "");
          if (pid) vMap[pid] = mv.vote || mv.position || "";
        }
        utRolls.push({
          b: bNum,
          s: sess,
          c: String(v.chamber || "").toLowerCase().startsWith("s") ? "S" : "H",
          d: String(v.voteDate || v.date || "").slice(0, 10),
          m: v.question || v.motion || "",
          r: v.result || "",
          t: v.totals ? [Number(v.totals.yea || 0), Number(v.totals.nay || 0), Number(v.totals.notVoting || 0)] : null,
          u: v.sourceUrl || null,
          v: vMap,
        });
      }
    }
    const packed = utRolls.length
      ? {
          state: "UT",
          stateName: "Utah",
          legislature: "Utah State Legislature",
          session: "2025 General Session",
          bills: utBills,
          rolls: utRolls,
          billIssues,
        }
      : null;
    _stateCache.set(cacheKey, packed);
    return packed;
  }

  const packed = data ? { ...data, billIssues } : null;
  _stateCache.set(cacheKey, packed);
  return packed;
}

// Identity keys for one roll call, used to dedupe live DB rows against the saved
// static archives (db/<st>-legislature-votes.json, federal seed files) so a vote
// present in both is listed once. A member can cast several votes on one bill on
// one day (rule, recommit, passage), so bill + date alone is not an identity.
function voteChamberKey(c) {
  const s = String(c || "").trim().toLowerCase();
  if (s === "s" || s === "senate" || s === "upper") return "senate";
  if (s === "h" || s === "house" || s === "lower" || s === "assembly") return "house";
  return s;
}
function voteTextKey(s) {
  return String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
function voteIdentityKeys(v) {
  const keys = [];
  const route = String(v.route || "");
  if (/^\/vote\/\d+\/(house|senate)\/[12]\/\d+$/.test(route)) keys.push("route:" + route);
  const bill = normalizeBillNum(v.billNumber || "").replace(/\s+/g, "");
  const day = String(v.voteDate || "").slice(0, 10);
  const ch = voteChamberKey(v.chamber);
  if (bill && day) {
    const motion = voteTextKey(v.question || v.motion);
    if (motion) keys.push("bdcm:" + bill + "|" + day + "|" + ch + "|" + motion);
    if (v.rollNumber != null && v.rollNumber !== "") keys.push("bdcr:" + bill + "|" + day + "|" + ch + "|" + String(v.rollNumber));
  }
  const src = String(v.sourceUrl || "").trim();
  if (src) keys.push("src:" + src + "|" + bill);
  return keys;
}

// ── Capability 1: Federal & State Voting Records Lookup ──────────────────────
// Named bills a visitor asks about by nickname rather than number.
const NAMED_BILL_PATTERNS = [
  [/\bepstein\s+(?:files?\s+)?(?:transparency\s+)?(?:act\s+)?(?:ii|2)\b/i, { number: "H.R. 185", label: "Epstein Files Transparency Act II" }],
  [/\bepstein(?:\s+files?)?\b/i, { number: "H.R. 4405", label: "Epstein Files Transparency Act" }],
  [/\bdebt\s+(?:ceiling|limit)\b/i, { number: "H.R. 3746", label: "Fiscal Responsibility Act of 2023 (debt ceiling)", titleRe: /fiscal responsibility act|debt\s+(?:ceiling|limit)/i }],
  [/\b(?:one\s+)?big\s+beautiful\s+bill\b|\bobbb\b/i, { number: "H.R. 1", label: "One Big Beautiful Bill Act" }],
  [/\binflation\s+reduction\s+act\b/i, { number: "H.R. 5376", label: "Inflation Reduction Act" }],
  [/\binfrastructure\s+(?:bill|law|act)\b/i, { number: "H.R. 3684", label: "Infrastructure Investment and Jobs Act" }],
  [/\bchips\s+(?:and\s+science\s+)?act\b/i, { number: "H.R. 4346", label: "CHIPS and Science Act" }],
  [/\bfarm\s+bill\b/i, { number: null, label: "Farm Bill", titleRe: /farm bill|farm, food/i }],
  [/\blaken\s+riley\s+act\b/i, { number: "H.R. 29", label: "Laken Riley Act" }],
  [/\bgenius\s+act\b/i, { number: null, label: "GENIUS Act", titleRe: /genius act/i }],
  [/\bsave\s+act\b/i, { number: "H.R. 22", label: "SAVE Act" }],
];

export function detectNamedBillInText(text) {
  const t = String(text || "");
  for (const [re, bill] of NAMED_BILL_PATTERNS) if (re.test(t)) return bill;
  return null;
}

function voteMatchesNamedBill(v, bill) {
  if (bill.number && normalizeBillNum(v.billNumber) === normalizeBillNum(bill.number)) return true;
  if (bill.titleRe && bill.titleRe.test(String(v.billTitle || "") + " " + String(v.question || ""))) return true;
  return false;
}

// Word vs Action score and flips from db/compass-wva-scores.json, appended to
// Part 2 grounding so vote answers can cite the same figures the profile shows.
function wvaLinesForPid(pid) {
  const row = WVA_SCORES && WVA_SCORES.people && WVA_SCORES.people[pid];
  if (!row) return [];
  const out = [];
  const labels = (WVA_SCORES.lensLabels || {})[row.exec ? "executive" : "legislator"] || {};
  const word = (pct) => (pct >= 85 ? "Backed up" : pct >= 70 ? "Mostly backs it up" : pct >= 50 ? "Mixed record" : pct >= 30 ? "Mostly contradicts" : "Says one thing, does another");
  const def = row.lenses && row.def && row.lenses[row.def];
  if (def) {
    out.push("- Word vs Action on the profile, default lens '" + (labels[row.def] || row.def) + "': " + def[0] + "% (" + word(def[0]) + ") across " + def[1] + " tested issue(s).");
    const others = Object.entries(row.lenses).filter(([l]) => l !== row.def).map(([l, v]) => (labels[l] || l) + ": " + v[0] + "% (" + word(v[0]) + ")");
    if (others.length) out.push("  Other lenses: " + others.join("; ") + ".");
  }
  if (Array.isArray(row.flips) && row.flips.length) {
    out.push("- Stance flips on file (" + row.flips.length + "):");
    for (const f of row.flips.slice(0, 8)) out.push("  · " + f[0] + ": " + (f[1] || "") + (f[2] ? ". " + f[2] + "." : ""));
  }
  return out;
}

export async function lookupVotingRecord(pidOrPerson, opts = {}) {
  const root = resolveRepoRoot(opts.repoRoot);
  const pid = canonicalPid(typeof pidOrPerson === "string" ? pidOrPerson : pidOrPerson?.pid || pidOrPerson?.id || "");
  const person = PEOPLE_MAP[pid] || null;
  const topicKey = opts.topicKey ? String(opts.topicKey).toLowerCase() : null;
  const billFilter = opts.billNumber ? normalizeBillNum(opts.billNumber) : null;

  if (!pid || !person) {
    return {
      found: false,
      politician: null,
      jurisdiction: null,
      votes: [],
      totalVotesOnFile: 0,
      disclosure: null,
      gap: null,
    };
  }

  const politician = {
    id: pid,
    name: person.n || pid,
    office: person.o || "",
    state: person.s || "",
    party: person.p || "",
    route: compassPersonRoute(pid),
    recordRoute: compassPersonRoute(pid) + "#record",
  };

  const votes = [];
  const stateCode = stateNameToCode(person.s);
  const isStateOffice = /state\s+(senat|house|rep|assemb|legis)|governor|delegate|assemblymember/i.test(person.o || "");

  const liveKeys = new Set();
  const liveSeen = new Set();
  if (typeof opts.loadLiveVotingRecord === "function") {
    try {
      const liveRows = await opts.loadLiveVotingRecord(pid);
      if (Array.isArray(liveRows)) {
        for (const r of liveRows) {
          if (!r || typeof r !== "object") continue;
          const bNum = normalizeBillNum(r.billNumber || r.measureNumber || r.number || "");
          const ids = voteIdentityKeys({ ...r, billNumber: bNum, route: r.route || "" });
          // The same roll call can arrive twice from the live loader (e.g. vr_*
          // rows plus the state mirror); keep the first copy only.
          if (ids.length && ids.some((k) => liveSeen.has(k))) continue;
          for (const k of ids) {
            liveSeen.add(k);
            liveKeys.add(k);
          }
          votes.push({
            jurisdiction: r.jurisdiction || (isStateOffice ? "state" : "federal"),
            state: r.state || (isStateOffice ? person.s : null),
            billNumber: bNum || null,
            billTitle: String(r.title || r.billTitle || "").trim(),
            chamber: String(r.chamber || "").trim(),
            session: String(r.session || r.congress || "").trim(),
            voteDate: String(r.voteDate || r.date || "").slice(0, 10),
            position: normVotePos(r.position || r.vote),
            result: String(r.result || "").trim(),
            totals: r.totals || null,
            issueKeys: Array.isArray(r.issueKeys)
              ? r.issueKeys.map((k) => String(k).toLowerCase()).sort(compareCanonicalTopicKeys)
              : r.issueKey
                ? [String(r.issueKey).toLowerCase()]
                : [],
            route: r.route || politician.recordRoute,
            sourceUrl: r.sourceUrl || null,
          });
        }
      }
    } catch {}
  }

  let stateIngested = true;
  if (stateCode) {
    const stData = loadStateVotes(stateCode, root);
    if (!stData) {
      if (isStateOffice) stateIngested = false;
    } else {
      const rolls = Array.isArray(stData.rolls) ? stData.rolls : [];
      const billsMap = stData.bills || {};
      for (const r of rolls) {
        if (!r || !r.v || !Object.prototype.hasOwnProperty.call(r.v, pid)) continue;
        const bNum = normalizeBillNum(r.b || "");
        const bMeta = billsMap[r.s + "|" + r.b] || billsMap[r.s + "|" + bNum] || billsMap[bNum] || {};
        const issueKeys =
          stData.billIssues?.get(r.s + "|" + bNum) ||
          stData.billIssues?.get(bNum) ||
          [];
        const ch = r.c === "S" ? "Senate" : r.c === "H" ? "House" : String(r.c || "");
        const tally = Array.isArray(r.t) && r.t.length >= 2
          ? { yea: Number(r.t[0] || 0), nay: Number(r.t[1] || 0), present: 0, notVoting: Number(r.t[2] || 0) }
          : null;
        if (liveKeys.size) {
          const staticIds = voteIdentityKeys({
            billNumber: bNum,
            voteDate: String(r.d || "").slice(0, 10),
            chamber: ch,
            motion: String(r.m || "").trim(),
            rollNumber: null,
            sourceUrl: r.u || bMeta.sourceUrl || null,
          });
          if (staticIds.some((k) => liveKeys.has(k))) continue; // already listed from the live record
        }
        votes.push({
          jurisdiction: "state",
          state: stData.stateName || person.s,
          legislature: stData.legislature || (person.s + " Legislature"),
          billNumber: bNum,
          billTitle: String(bMeta.title || bMeta.officialTitle || bNum).trim(),
          outcome: String(bMeta.outcome || r.r || "").trim(),
          chamber: ch,
          session: String(r.s || stData.session || "").trim(),
          voteDate: String(r.d || "").slice(0, 10),
          motion: String(r.m || "").trim(),
          position: normVotePos(r.v[pid]),
          result: String(r.r || "").trim(),
          totals: tally,
          issueKeys,
          route: politician.recordRoute,
          sourceUrl: r.u || bMeta.sourceUrl || null,
        });
      }
    }
  }

  const fed = loadFederalCache(root);
  const fedVotes = fed.byPid.get(pid) || [];
  for (const fv of fedVotes) {
    if (liveKeys.size && voteIdentityKeys(fv).some((k) => liveKeys.has(k))) continue; // already listed from the live record
    if (!votes.some((x) => x.route === fv.route && x.billNumber === fv.billNumber)) {
      votes.push(fv);
    }
  }

  votes.sort((a, b) => String(b.voteDate || "").localeCompare(String(a.voteDate || "")));

  const totalVotesOnFile = votes.length;
  let filtered = votes;
  if (billFilter) {
    filtered = filtered.filter((v) => normalizeBillNum(v.billNumber) === billFilter);
  }
  const namedBill = opts.namedBill || null;
  if (!billFilter && namedBill) {
    filtered = filtered.filter((v) => voteMatchesNamedBill(v, namedBill));
  }
  if (topicKey) {
    const topicMeta = canonicalTopicMeta(topicKey);
    filtered = filtered.filter((v) => {
      if (v.issueKeys && v.issueKeys.includes(topicKey)) return true;
      if (topicMeta.branchKey && v.issueKeys && v.issueKeys.some((k) => canonicalTopicMeta(k).branchKey === topicMeta.branchKey)) {
        return true;
      }
      return false;
    });
  }

  const shareRec = PERSON_RECORDS[pid] || null;
  const shareRecCount = shareRec && typeof shareRec === "object"
    ? Object.values(shareRec).reduce((acc, row) => acc + Number(row?.a || 0) + Number(row?.g || 0), 0)
    : 0;

  if (filtered.length > 0) {
    return {
      found: true,
      politician,
      jurisdiction: filtered[0].jurisdiction || (isStateOffice ? "state" : "federal"),
      votes: filtered.slice(0, 8),
      billAsked: billFilter || (namedBill ? namedBill.label : null),
      totalMatched: filtered.length,
      totalVotesOnFile,
      shareRecordCount: shareRecCount,
      disclosure: null,
      gap: null,
    };
  }

  const topicMeta = topicKey ? canonicalTopicMeta(topicKey) : null;
  let disclosure;
  if (isStateOffice && !stateIngested && person.s) {
    disclosure = "PolitiDex has not ingested the " + person.s + " state legislative voting record yet, so there are no recorded floor votes on file for " + politician.name + ".";
  } else if (!billFilter && namedBill) {
    disclosure = "PolitiDex does not have a recorded vote for " + politician.name + " on the " + namedBill.label + " in its current voting-record archive (view their profile at " + politician.recordRoute + ").";
  } else if (billFilter) {
    disclosure = "PolitiDex does not have a recorded vote for " + politician.name + " on " + billFilter + " in its current voting-record archive (view their profile at " + politician.recordRoute + ").";
  } else if (topicMeta) {
    disclosure = "PolitiDex does not have recorded floor votes for " + politician.name + " tagged to " + topicMeta.issueLabel + " yet" + (totalVotesOnFile > 0 ? " (" + totalVotesOnFile + " votes on other issues are on file at " + politician.recordRoute + ")." : " (view their profile at " + politician.route + ").");
  } else {
    disclosure = "PolitiDex does not have an ingested roll-call voting record on file for " + politician.name + " yet (view their profile at " + politician.route + ").";
  }

  const gap = {
    kind: "missing_voting_record",
    politician_id: pid,
    politician_name: politician.name,
    topic_id: topicMeta ? topicMeta.issueKey : null,
    topic_label: topicMeta ? topicMeta.issueLabel : null,
    branch_id: topicMeta ? topicMeta.branchKey : null,
    query_category: "voting_record_lookup",
  };

  return {
    found: false,
    politician,
    jurisdiction: isStateOffice ? "state" : "federal",
    stateIngested,
    votes: [],
    totalMatched: 0,
    totalVotesOnFile,
    shareRecordCount: shareRecCount,
    disclosure,
    gap,
  };
}

// ── Capability 2: Bill Timelines, Roll Calls & /vote/... Enrichment (#1899) ─
export async function lookupCompassRollCall(congress, chamber, session, roll, opts = {}) {
  const c = Number(congress);
  const ch = String(chamber || "").toLowerCase();
  const s = Number(session || 1);
  const r = Number(roll);
  if (!c || (ch !== "house" && ch !== "senate") || (s !== 1 && s !== 2) || !r) return null;

  const route = "/vote/" + c + "/" + ch + "/" + s + "/" + r;
  if (typeof opts.loadLiveRollCall === "function") {
    try {
      const live = await opts.loadLiveRollCall({ congress: c, chamber: ch, session: s, roll: r });
      if (live && typeof live === "object") return { ...live, route };
    } catch {}
  }
  const fed = loadFederalCache(resolveRepoRoot(opts.repoRoot));
  return fed.byRoute.get(route) || null;
}

export async function enrichVoteNavigationTurn(turn, opts = {}) {
  if (!turn || !turn.entity_jump || turn.entity_jump.kind !== "vote" || turn.entity_jump.status !== "match") {
    return turn;
  }
  const route = turn.entity_jump.route || turn.stage_directions?.navigate?.route;
  const m = /^\/vote\/(\d+)\/(house|senate)\/([12])\/(\d+)$/.exec(String(route || ""));
  if (!m) return turn;

  const rc = await lookupCompassRollCall(Number(m[1]), m[2], Number(m[3]), Number(m[4]), opts);
  if (!rc) return turn;

  const parts = [];
  if (rc.billNumber) {
    const esc = rc.billNumber.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const cleanTitle = rc.billTitle && rc.billTitle.toLowerCase() !== rc.billNumber.toLowerCase()
      ? rc.billTitle.replace(new RegExp("^" + esc + "\\s*[—–:-]?\\s*", "i"), "").trim()
      : "";
    parts.push(cleanTitle ? rc.billNumber + " (" + cleanTitle.slice(0, 90) + ")" : rc.billNumber);
  } else if (rc.billTitle) {
    parts.push(rc.billTitle.slice(0, 90));
  }
  if (rc.totals && (rc.totals.yea || rc.totals.nay)) {
    const resWord = rc.result ? rc.result.toLowerCase() + " " : "";
    const nvPart = rc.totals.notVoting ? ", " + rc.totals.notVoting + " not voting" : "";
    parts.push(resWord + rc.totals.yea + "–" + rc.totals.nay + nvPart);
  } else if (rc.result) {
    parts.push(rc.result.toLowerCase());
  }

  if (!parts.length) return turn;

  const label = turn.stage_directions?.navigate?.label || ("Roll Call #" + m[4]);
  const enrichedReply = "Opening " + label + " — " + parts.join(", ") + " (Session " + m[3] + ").";

  return {
    ...turn,
    reply: enrichedReply,
    entity_jump: {
      ...turn.entity_jump,
      bill_number: rc.billNumber || null,
      bill_title: rc.billTitle || null,
      totals: rc.totals || null,
      result: rc.result || null,
      vote_date: rc.voteDate || null,
    },
  };
}

export async function lookupBillRecord(query, opts = {}) {
  const root = resolveRepoRoot(opts.repoRoot);
  const raw = String(query || "").trim();
  if (!raw) return { found: false, bill: null, disclosure: null };

  const stHit = detectStateInText(raw);
  const stateBillMatch = /\b(HB|SB|HF|SF|AB|LD|LB|HJR|SJR|HCR|SCR)\s*#?\s*(\d+)\b/i.exec(raw);
  if (stHit && stateBillMatch) {
    const bNum = normalizeBillNum(stateBillMatch[1] + " " + stateBillMatch[2]);
    const stData = loadStateVotes(stHit.code, root);
    if (!stData) {
      return {
        found: false,
        bill: null,
        disclosure: "PolitiDex has not ingested " + stHit.name + "'s state legislative bills yet, so " + stHit.name + " " + bNum + " is not on file.",
      };
    }
    const matchingRolls = (stData.rolls || []).filter((r) => normalizeBillNum(r.b) === bNum);
    const billsMap = stData.bills || {};
    const bEntry = Object.entries(billsMap).find(([k, v]) => normalizeBillNum(v?.billNum || k.split("|")[1] || k) === bNum);
    const bMeta = bEntry ? bEntry[1] : null;
    if (bMeta || matchingRolls.length) {
      const timeline = matchingRolls
        .map((r) => ({
          date: String(r.d || "").slice(0, 10),
          chamber: r.c === "S" ? "Senate" : r.c === "H" ? "House" : String(r.c || ""),
          action: String(r.m || r.r || "Floor vote").trim(),
          result: String(r.r || "").trim(),
          tally: Array.isArray(r.t) ? { yea: Number(r.t[0] || 0), nay: Number(r.t[1] || 0), notVoting: Number(r.t[2] || 0) } : null,
          sourceUrl: r.u || null,
        }))
        .sort((a, b) => a.date.localeCompare(b.date));

      const issueKeys = stData.billIssues?.get(bNum) || [];
      const issues = issueKeys.map((k) => canonicalTopicMeta(k));
      return {
        found: true,
        bill: {
          jurisdiction: "state",
          state: stData.stateName || stHit.name,
          legislature: stData.legislature || (stHit.name + " Legislature"),
          billNumber: bNum,
          session: String(bMeta?.session || matchingRolls[0]?.s || stData.session || ""),
          title: String(bMeta?.title || bMeta?.officialTitle || bNum),
          officialTitle: String(bMeta?.officialTitle || bMeta?.title || bNum),
          outcome: String(bMeta?.outcome || matchingRolls[0]?.r || "").trim(),
          timeline,
          issues,
          route: "/library?mode=legislation",
          sourceUrl: bMeta?.sourceUrl || matchingRolls[0]?.u || null,
        },
        disclosure: null,
      };
    }
    return {
      found: false,
      bill: null,
      disclosure: "PolitiDex does not have " + stHit.name + " " + bNum + " in its curated " + stHit.name + " legislative record yet.",
    };
  }

  const fed = loadFederalCache(root);
  const fedNumMatch = /\b(H\.?\s*R\.?|S\.?|H\.?\s*J\.?\s*Res\.?|S\.?\s*J\.?\s*Res\.?|H\.?\s*Res\.?|S\.?\s*Res\.?|H\.?\s*Amdt\.?)\s*#?\s*(\d+)\b/i.exec(raw);
  const congMatch = /\b(11[5-9]|12[0-5])(?:st|nd|rd|th)?\s+congress\b/i.exec(raw);
  const requestedCong = congMatch ? Number(congMatch[1]) : null;

  let targetNum = fedNumMatch ? normalizeBillNum(fedNumMatch[1] + " " + fedNumMatch[2]) : null;
  let targetSitting = requestedCong ? String(requestedCong) : null;
  let matchedRow = null;

  if (targetNum) {
    const matches = COMPASS_BILL_ROWS.filter((r) => normalizeBillNum(r[1]) === targetNum);
    if (matches.length) {
      matchedRow = (targetSitting && matches.find((r) => r[0] === targetSitting)) || matches[matches.length - 1];
      targetSitting = matchedRow[0];
    }
  } else {
    const cleanQ = raw.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
    const stop = new Set(["what", "is", "the", "about", "tell", "me", "bill", "act", "happened", "with", "status", "timeline", "vote", "tally", "roll", "call", "of", "on", "for", "in", "to"]);
    const words = cleanQ.split(" ").filter((w) => w.length >= 3 && !stop.has(w));
    if (words.length >= 2) {
      let best = null;
      let bestScore = 0;
      for (const r of COMPASS_BILL_ROWS) {
        const t = String(r[2] || "").toLowerCase();
        const hits = words.filter((w) => t.includes(w)).length;
        if (hits >= 2 && hits / words.length >= 0.5 && hits > bestScore) {
          bestScore = hits;
          best = r;
        }
      }
      if (best) {
        matchedRow = best;
        targetSitting = best[0];
        targetNum = normalizeBillNum(best[1]);
      }
    }
  }

  if (targetNum) {
    const rollCalls =
      (targetSitting && fed.byBill.get(targetSitting + "|" + targetNum)) ||
      fed.byBill.get(targetNum) ||
      [];
    if (matchedRow || rollCalls.length) {
      const sitting = targetSitting || String(rollCalls[0]?.congress || "");
      const title = matchedRow ? matchedRow[2] : (rollCalls[0]?.billTitle || targetNum);
      const issueKeySet = new Set();
      for (const rc of rollCalls) {
        for (const k of rc.issueKeys || []) issueKeySet.add(k);
      }
      const extraKeys = fed.billIssueMap.get(sitting + "|" + targetNum) || fed.billIssueMap.get(targetNum);
      if (extraKeys) for (const k of extraKeys) issueKeySet.add(k);
      const issues = Array.from(issueKeySet).sort(compareCanonicalTopicKeys).map((k) => canonicalTopicMeta(k));

      const timeline = rollCalls
        .map((rc) => ({
          date: rc.voteDate,
          chamber: rc.chamber === "senate" ? "Senate" : "House",
          action: rc.question || rc.actionType || "Roll-call vote",
          result: rc.result,
          tally: rc.totals,
          voteRoute: rc.route,
          sourceUrl: rc.sourceUrl,
        }))
        .sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));

      const billRoute = sitting ? compassBillRoute(sitting, targetNum) : null;
      return {
        found: true,
        bill: {
          jurisdiction: "federal",
          congress: sitting ? Number(sitting) : null,
          billNumber: targetNum,
          title,
          timeline,
          rollCalls: rollCalls.slice(0, 6),
          issues,
          route: billRoute || rollCalls[0]?.route || "/library?mode=legislation",
          voteRoutes: rollCalls.slice(0, 4).map((rc) => rc.route),
          sourceUrl: rollCalls[0]?.sourceUrl || null,
        },
        disclosure: null,
      };
    }
    return {
      found: false,
      bill: null,
      disclosure: "PolitiDex does not have a bill page or roll-call record for " + targetNum + " on file yet. You can browse tracked legislation at /library?mode=legislation.",
    };
  }

  return { found: false, bill: null, disclosure: null };
}

// ── Capability 3A: Sunlight Ledgers Lookup ───────────────────────────────────
let _sunlightCache = null;
function loadSunlightLedgers(repoRoot) {
  if (_sunlightCache && _sunlightCache.root === repoRoot) return _sunlightCache;
  _sunlightCache = {
    root: repoRoot,
    pharma: readJsonSafe(path.join(repoRoot, "sunlight-pharma-ledger.json")),
    healthcare: readJsonSafe(path.join(repoRoot, "sunlight-healthcare-ledger.json")),
    concrete: readJsonSafe(path.join(repoRoot, "sunlight-concrete-ledger.json")),
  };
  return _sunlightCache;
}

export function lookupSunlightLedger(query, opts = {}) {
  const root = resolveRepoRoot(opts.repoRoot);
  const ledgers = loadSunlightLedgers(root);
  const lower = String(query || "").toLowerCase();

  const wantsPharma = /\b(pharma|drug\s+pric|medicare\s+negoti|open\s+payments|orange\s+book|purple\s+book|pbm|eli\s+lilly|pfizer|merck|abbvie|johnson\s*&\s*johnson|j&j|rebate|10-k)\b/i.test(lower);
  const wantsHealthcare = /\b(healthcare|hospital|price\s+posting|intermountain|utah\s+valley\s+hospital|form\s+990|cms\s+ownership)\b/i.test(lower);
  const wantsConcrete = /\b(concrete|udot|aggregate|quarry|geneva\s+rock|daq|dogm|highway\s+bid|mining\s+permit)\b/i.test(lower);

  if (wantsPharma && ledgers.pharma) {
    const p = ledgers.pharma;
    const facts = [];
    const companies = Array.isArray(p.sec_10k) ? p.sec_10k : [];
    const matchedCo = companies.find((c) => c.company && lower.includes(c.company.toLowerCase().split(" ")[0]));
    if (matchedCo) {
      facts.push(
        "SEC 10-K (" + matchedCo.company + ", filed " + matchedCo.filed + "): revenue " + formatMoney(matchedCo.revenue) +
        (matchedCo.net_income != null ? ", net income " + formatMoney(matchedCo.net_income) : "") +
        (matchedCo.r_and_d != null ? ", R&D " + formatMoney(matchedCo.r_and_d) : "")
      );
    } else if (companies.length) {
      facts.push("SEC 10-K filings tracked for " + companies.length + " major pharma companies (" + companies.map((c) => c.company).join(", ") + ")");
    }
    if (p.open_payments) {
      const op = p.open_payments;
      facts.push("CMS Open Payments (" + (op.program_year || "latest") + "): total " + formatMoney(op.all_payment_records_amount) + ", general " + formatMoney(op.general_amount) + ", research " + formatMoney(op.research_amount));
    }
    if (p.orange_book) {
      const ob = p.orange_book;
      facts.push("FDA Orange Book (" + (ob.file_date || "") + "): " + ob.nda_applications + " NDA applications, " + ob.distinct_patents + " distinct patents (median " + ob.median_per_nda + ", mean " + ob.mean_per_nda + " per NDA)");
    }
    if (p.medicare_negotiation) {
      const mn = p.medicare_negotiation;
      const c26 = Array.isArray(mn.ipay_2026_rows) ? mn.ipay_2026_rows.length : 0;
      const c27 = Array.isArray(mn.ipay_2027_rows) ? mn.ipay_2027_rows.length : 0;
      const c28 = Array.isArray(mn.ipay_2028_rows) ? mn.ipay_2028_rows.length : 0;
      facts.push("Medicare Drug Price Negotiation: " + c26 + " IPAY 2026 drugs, " + c27 + " IPAY 2027 drugs, " + c28 + " IPAY 2028 drugs");
    }
    return {
      found: true,
      ledger: "pharma",
      title: p.title || "Sunlight Pharma & Drug Pricing",
      asOf: p.as_of || null,
      route: "/sunlight-pharma",
      hubRoute: "/sunlight",
      facts,
      matchedCompany: matchedCo || null,
    };
  }

  if (wantsHealthcare && ledgers.healthcare) {
    const h = ledgers.healthcare;
    const facts = [];
    const rows = Array.isArray(h.hospital_rows) ? h.hospital_rows : [];
    const matchedHosp = rows.find((r) => r.name && lower.includes(r.name.toLowerCase().slice(0, 18)));
    if (h.hospitals) {
      facts.push("Utah hospitals tracked: " + h.hospitals.count + " (" + (h.hospitals.source || "CMS") + ")");
    }
    if (h.price_posting && h.price_posting.counts) {
      const c = h.price_posting.counts;
      facts.push("CMS Price Posting compliance (checked " + (h.price_posting.checked_on || h.as_of) + "): " + Object.entries(c).map(([k, v]) => k + "=" + v).join(", "));
    }
    if (matchedHosp) {
      facts.push("Hospital match: " + matchedHosp.name + " (" + matchedHosp.city + ", " + matchedHosp.county + " County — " + (matchedHosp.cms_ownership || matchedHosp.type) + ")");
    }
    if (h.open_payments) {
      facts.push("Utah Open Payments (" + (h.open_payments.program_year || "") + "): general " + formatMoney(h.open_payments.general_total) + ", research " + formatMoney(h.open_payments.research_total));
    }
    return {
      found: true,
      ledger: "healthcare",
      title: h.title || "Sunlight Healthcare — Utah",
      asOf: h.as_of || null,
      route: "/sunlight-healthcare",
      hubRoute: "/sunlight",
      facts,
      matchedHospital: matchedHosp || null,
    };
  }

  if (wantsConcrete && ledgers.concrete) {
    const c = ledgers.concrete;
    const udot = Array.isArray(c.udot) ? c.udot : [];
    const daq = Array.isArray(c.daq_sites) ? c.daq_sites : [];
    const dogm = Array.isArray(c.dogm_permits) ? c.dogm_permits : [];
    const facts = [
      "UDOT highway projects tracked: " + udot.length,
      "Utah DAQ aggregate/concrete sites tracked: " + daq.length,
      "Utah DOGM mining permits tracked: " + dogm.length,
    ];
    const matchedSite = daq.find((s) => s.OWN_OPERATOR_NAME && lower.includes(s.OWN_OPERATOR_NAME.toLowerCase().split(" ")[0]));
    if (matchedSite) {
      facts.push("Matched DAQ site: " + matchedSite.NAME + " (" + matchedSite.SITE_CITY + ", " + matchedSite.SITE_COUNTY + " County — " + matchedSite.OWN_OPERATOR_NAME + ")");
    }
    return {
      found: true,
      ledger: "concrete",
      title: "Sunlight Concrete — Utah",
      asOf: c.asOf || null,
      route: "/sunlight-concrete",
      hubRoute: "/sunlight",
      facts,
    };
  }

  const available = [];
  if (ledgers.pharma) available.push("Pharma & Drug Pricing (/sunlight-pharma, as of " + ledgers.pharma.as_of + ")");
  if (ledgers.healthcare) available.push("Healthcare — Utah (/sunlight-healthcare, as of " + ledgers.healthcare.as_of + ")");
  if (ledgers.concrete) available.push("Concrete — Utah (/sunlight-concrete, as of " + ledgers.concrete.asOf + ")");
  available.push("Banking (/sunlight-banking)", "Rocky Mountain Power Rate Case (/sunlight/rocky-mountain-power)");

  return {
    found: true,
    ledger: "hub",
    title: "Sunlight Governance",
    asOf: ledgers.pharma?.as_of || ledgers.healthcare?.as_of || null,
    route: "/sunlight",
    hubRoute: "/sunlight",
    facts: ["Live Sunlight Governance ledgers on PolitiDex: " + available.join("; ")],
  };
}

// ── Capability 3B: Campaign Funding Lookup (ftm-data.js) ─────────────────────
let _fundingCache = null;
function loadFundingCache(repoRoot) {
  if (_fundingCache && _fundingCache.root === repoRoot) return _fundingCache;
  let getRecord = null;

  const src = readTextSafe(path.join(repoRoot, "ftm-data.js"));
  if (src) {
    try {
      const sandbox = {
        document: {
          readyState: "loading",
          addEventListener() {},
          getElementById() { return null; },
          querySelector() { return null; },
          querySelectorAll() { return []; },
        },
        console,
      };
      sandbox.window = sandbox;
      sandbox.self = sandbox;
      sandbox.globalThis = sandbox;
      vm.runInNewContext(src, sandbox, { timeout: 250 });
      if (typeof sandbox._pdxFinanceRecord === "function") {
        getRecord = (key) => {
          try { return sandbox._pdxFinanceRecord(key) || null; } catch { return null; }
        };
      }
    } catch {}
  }

  _fundingCache = { root: repoRoot, getRecord };
  return _fundingCache;
}

export function lookupCampaignFunding(pidOrPerson, opts = {}) {
  const root = resolveRepoRoot(opts.repoRoot);
  const pid = canonicalPid(typeof pidOrPerson === "string" ? pidOrPerson : pidOrPerson?.pid || pidOrPerson?.id || "");
  const person = PEOPLE_MAP[pid] || null;
  if (!pid || !person) {
    return { found: false, politician: null, funding: null, disclosure: null };
  }

  const politician = {
    id: pid,
    name: person.n || pid,
    office: person.o || "",
    state: person.s || "",
    party: person.p || "",
    route: compassPersonRoute(pid),
    moneyRoute: compassPersonRoute(pid) + "#money",
  };

  const fc = loadFundingCache(root);
  const lastNameKey = pid.includes("_") ? pid.split("_").pop() : pid;
  let rec = fc.getRecord ? fc.getRecord(pid) : null;
  if (!rec && fc.getRecord && lastNameKey !== pid) {
    const candidate = fc.getRecord(lastNameKey);
    if (candidate && candidate.name && candidate.name.toLowerCase() === politician.name.toLowerCase()) {
      rec = candidate;
    }
  }

  if (!rec || !(Number(rec.totalRaised) > 0)) {
    return {
      found: false,
      politician,
      funding: null,
      disclosure: "PolitiDex does not have an itemized campaign-funding filing or FEC summary on file for " + politician.name + " yet. You can check their profile at " + politician.moneyRoute + " or browse Follow the Money at /money.",
    };
  }

  const topDonors = Array.isArray(rec.topDonors)
    ? rec.topDonors.slice(0, 5).map((d) => ({
        name: d.name,
        amount: d.amount,
        amountFormatted: formatMoney(d.amount),
        type: d.type || null,
      }))
    : [];

  return {
    found: true,
    politician,
    funding: {
      totalRaised: Number(rec.totalRaised),
      totalRaisedFormatted: formatMoney(rec.totalRaised),
      disbursements: null,
      disbursementsFormatted: null,
      cashOnHand: null,
      cashOnHandFormatted: null,
      coverageEnd: null,
      topDonors,
      sectors: rec.sectors && Object.keys(rec.sectors).length ? rec.sectors : null,
      source: rec.source || null,
      moneyRoute: politician.moneyRoute,
      hubRoute: "/money",
    },
    disclosure: null,
  };
}

// ── Capability 4: Elections & Ballot Race Lookup ─────────────────────────────
let _electionCache = null;
function loadElectionCache(repoRoot) {
  if (_electionCache && _electionCache.root === repoRoot) return _electionCache;
  const wave = readJsonSafe(path.join(repoRoot, "db", "election-day-wave-2026-11.json"));
  const repsByDist = readJsonSafe(path.join(repoRoot, "db", "federal-reps-by-district.json"));

  const candidatesByState = new Map();
  for (const [pid, p] of Object.entries(PEOPLE_MAP)) {
    const office = String(p?.o || "");
    if (!/\bcandidate\b/i.test(office)) continue;
    const code = stateNameToCode(p?.s);
    if (!code) continue;
    if (!candidatesByState.has(code)) candidatesByState.set(code, []);
    candidatesByState.get(code).push({
      id: pid,
      name: p.n || pid,
      office,
      party: p.p || "",
      route: compassPersonRoute(pid),
    });
  }

  _electionCache = { root: repoRoot, wave, repsByDist, candidatesByState };
  return _electionCache;
}

export function lookupElectionBallot(query, opts = {}) {
  const root = resolveRepoRoot(opts.repoRoot);
  const ec = loadElectionCache(root);
  const lower = String(query || "").toLowerCase();
  const stHit = detectStateInText(lower);

  const wantsGov = /\bgovernor|gubernatorial\b/i.test(lower);
  const wantsSenate = /\bu\.?s\.?\s+senat|\bsenate\b/i.test(lower) && !/\bstate\s+senat/i.test(lower);
  const wantsHouse = /\bu\.?s\.?\s+house|\bcongressional\b|\bcd[-\s]?\d+/i.test(lower);

  const govStates = Array.isArray(ec.wave?.governorStates) ? ec.wave.governorStates : [];
  const senateSpecials = ec.wave?.senateSpecials ? Object.keys(ec.wave.senateSpecials) : [];

  if (stHit) {
    const cands = ec.candidatesByState.get(stHit.code) || [];
    let filtered = cands;
    if (wantsGov) filtered = cands.filter((c) => /governor/i.test(c.office));
    else if (wantsSenate) filtered = cands.filter((c) => /u\.?s\.?\s+senat/i.test(c.office));
    else if (wantsHouse) filtered = cands.filter((c) => /u\.?s\.?\s+house/i.test(c.office));

    const hasDedicatedPage = DEDICATED_BALLOT_STATES.has(stHit.code);
    const ballotRoute = hasDedicatedPage ? "/ballot/" + stHit.code : "/ballot";
    const hasGovRace = govStates.includes(stHit.code);
    const hasSenateSpecial = senateSpecials.includes(stHit.code);

    const facts = ["Election date: November 3, 2026"];
    if (hasDedicatedPage) facts.push("Dedicated state ballot guide: " + ballotRoute);
    if (hasGovRace) facts.push(stHit.name + " has a 2026 gubernatorial race on the November 3 ballot");
    if (hasSenateSpecial) facts.push(stHit.name + " has a 2026 U.S. Senate special election on the November 3 ballot");
    facts.push("Profiled 2026 candidates on PolitiDex in " + stHit.name + ": " + filtered.length + " matching (" + cands.length + " total in state)");

    return {
      found: true,
      electionDate: "2026-11-03",
      state: stHit.name,
      stateCode: stHit.code,
      route: ballotRoute,
      ballotHubRoute: "/ballot",
      candidates: filtered.slice(0, 8),
      totalCandidatesInState: cands.length,
      hasDedicatedStateBallot: hasDedicatedPage,
      facts,
    };
  }

  const facts = [
    "General Election Date: November 3, 2026",
    "2026 Governor races tracked in election wave: " + govStates.length + " states",
    "2026 U.S. Senate special elections tracked: " + (senateSpecials.map((c) => STATE_CODE_TO_NAME[c] || c.toUpperCase()).join(", ") || "FL, OH"),
    "Dedicated state ballot guides live for " + DEDICATED_BALLOT_STATES.size + " states (" + Array.from(DEDICATED_BALLOT_STATES).map((c) => c.toUpperCase()).join(", ") + ")",
    "Use /ballot to build your ballot or /find to look up your exact districts by ZIP",
  ];
  return {
    found: true,
    electionDate: "2026-11-03",
    state: null,
    stateCode: null,
    route: "/ballot",
    ballotHubRoute: "/ballot",
    candidates: [],
    totalCandidatesInState: 0,
    hasDedicatedStateBallot: false,
    facts,
  };
}

// ── Capability 5: District Voice Status Lookup ───────────────────────────────
export function lookupDistrictVoiceStatus(query, opts = {}) {
  const raw = String(query || "").trim();
  const liveSeats = Object.keys(VOICE_SEATS).map((seatKey) => ({
    seatKey,
    route: seatPath(seatKey),
    shortAlias: seatKey.replace("-statehouse-", "-hd-").replace("-statesenate-", "-sd-").replace("-house-", "-cd-"),
  }));

  const slugMatch = /\b([a-z]{2}-(?:hd|sd|cd|statehouse|statesenate|house)-[1-9][0-9]*)\b/i.exec(raw);
  let requestedSeat = null;
  let requestedDistrictSlug = null;
  let isLiveVoice = false;
  let hasDistrictBoard = false;

  if (slugMatch) {
    const token = slugMatch[1].toLowerCase();
    requestedSeat = normalizeSeatKey(token) || token;
    isLiveVoice = voiceShipped(requestedSeat);
    const shortSlug = requestedSeat
      .replace("-statehouse-", "-hd-")
      .replace("-statesenate-", "-sd-")
      .replace("-house-", "-cd-");
    if (DISTRICT_SLUG_SET.has(shortSlug)) {
      requestedDistrictSlug = shortSlug;
      hasDistrictBoard = true;
    } else if (DISTRICT_SLUG_SET.has(token)) {
      requestedDistrictSlug = token;
      hasDistrictBoard = true;
    }
  }

  const facts = [
    "Live residency-gated District Voice seat(s): " + liveSeats.map((s) => s.seatKey + " (" + s.shortAlias + ") at " + s.route).join(", "),
    "Access rule: reading District Voice polls and takes is free and public for everyone; voting in the seat's live poll and posting one short take is residency-gated to verified neighbours in that seat.",
    "Design rule: District Voice has NO scores, NO percentages, and NO comment sections on politician profiles.",
  ];

  let route = "/voice";
  if (requestedSeat) {
    if (isLiveVoice) {
      route = seatPath(requestedSeat);
      facts.unshift("Requested seat " + requestedSeat + ": District Voice IS LIVE at " + route + (requestedDistrictSlug ? " (district board: /district/" + requestedDistrictSlug + ")" : "") + ".");
    } else {
      route = requestedDistrictSlug ? "/district/" + requestedDistrictSlug : "/voice";
      facts.unshift(
        "Requested seat " + requestedSeat + ": residency-gated District Voice polls/takes are NOT live for this seat yet (currently live for Utah House District 68 at /d/ut-statehouse-68 and rolling out seat by seat)." +
        (hasDistrictBoard ? " Its public District Board is live at /district/" + requestedDistrictSlug + "." : "")
      );
    }
  }

  return {
    found: true,
    liveSeats,
    requestedSeat,
    requestedDistrictSlug,
    isLiveVoice,
    hasDistrictBoard,
    route,
    voiceHubRoute: "/voice",
    facts,
  };
}

// ── Intent Detection & Unified Dispatcher ────────────────────────────────────
const WVA_GUARD_RE = /\b(word\s+vs\.?\s+action|say\s+vs\.?\s+do|says\s+vs\.?\s+does|back(?:s|ed)?\s+up|walk(?:s)?\s+the\s+talk|contradict|wva\b)/i;
const VOTING_RECORD_RE = /\b(how\s+did\b.*\bvote|voting\s+record|roll[\s-]*call|floor\s+vote|voted\s+(?:on|for|against)|cast\s+(?:a|their|his|her)\s+vote|did\s+.+\s+vote\s+(?:yes|no|yea|nay|for|against|on)|\bvoted\s+(?:yes|no|yea|nay))\b/i;
const BILL_QUERY_RE = /\b(H\.?\s*R\.?\s*\d+|S\.?\s*\d+|H\.?\s*J\.?\s*Res\.?\s*\d+|S\.?\s*J\.?\s*Res\.?\s*\d+|(?:HB|SB|HF|SF|AB)\s*#?\s*\d+|bill\s+timeline|what\s+(?:is|happened\s+with)\s+(?:the\s+)?.+(?:act|bill))\b/i;
const SUNLIGHT_RE = /\b(sunlight\s+(?:ledger|pharma|healthcare|concrete|governance|banking)|pharma\s+ledger|healthcare\s+ledger|concrete\s+ledger|open\s+payments|orange\s+book|purple\s+book|medicare\s+negotiation|hospital\s+price\s+posting|udot\s+(?:bid|project)|dogm\s+permit|daq\s+site|eli\s+lilly\s+10-k)\b/i;
const FUNDING_RE = /\b(who\s+funds?|campaign\s+(?:fund|financ|donor|money|contribution|receipt)|top\s+donors?|how\s+much\s+(?:money\s+)?did\b.+\braise|total\s+raised|cash\s+on\s+hand|follow\s+the\s+money|fec\s+(?:filing|summary|receipts))\b/i;
const ELECTION_RE = /\b(who\s+is\s+running|2026\s+(?:ballot|election|race|senate|house|governor)|upcoming\s+(?:election|race)|november\s+3,?\s+2026|on\s+(?:my|the)\s+ballot|state\s+ballot\s+guide|ballot\s+races?)\b/i;
const DISTRICT_VOICE_RE = /\b(district\s+voice|voice\s+room|ut-statehouse-68|ut-hd-68|residency[\s-]*gated\s+voice|is\s+voice\s+live)\b/i;

export function detectSiteKnowledgeP2Intent(text) {
  const raw = String(text || "").trim();
  if (!raw || raw.length > 360) return null;
  if (WVA_GUARD_RE.test(raw)) return null;

  if (DISTRICT_VOICE_RE.test(raw)) return "district_voice_lookup";
  if (SUNLIGHT_RE.test(raw)) return "sunlight_ledger_lookup";
  if (FUNDING_RE.test(raw)) return "campaign_funding_lookup";
  if (VOTING_RECORD_RE.test(raw)) return "voting_record_lookup";
  if (ELECTION_RE.test(raw)) return "election_ballot_lookup";
  if (BILL_QUERY_RE.test(raw)) return "bill_lookup";
  return null;
}

function findPersonInText(raw, index) {
  const direct = resolveCompassPerson(raw, index);
  if (direct.status === "one") return direct.person;

  const cleaned = raw
    .replace(/\b(how\s+did|did|who\s+funds?|show\s+me|what\s+is|tell\s+me\s+about|how\s+much\s+money\s+did|voting\s+record\s+(?:for|of)|campaign\s+(?:funding|donors?|finance)\s+(?:for|of)|top\s+donors?\s+(?:for|of)|vote\s+on.*|voted\s+on.*|raise\b.*)\b/gi, " ")
    .replace(/['’]s\b/g, "")
    .replace(/[?!.,;:()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (cleaned) {
    const res = resolveCompassPerson(cleaned, index);
    if (res.status === "one") return res.person;
    const tokens = cleaned.split(" ");
    for (let len = Math.min(3, tokens.length); len >= 2; len--) {
      for (let i = 0; i <= tokens.length - len; i++) {
        const sub = tokens.slice(i, i + len).join(" ");
        const subRes = resolveCompassPerson(sub, index);
        if (subRes.status === "one") return subRes.person;
      }
    }
    // Single surnames ("Massie") in a longer sentence: accept only a unique
    // surname or slug match, never a loose prefix.
    for (const tok of tokens) {
      if (tok.length < 4 || P2_NON_NAME_TOKENS.has(tok)) continue;
      const subRes = resolveCompassPerson(tok, index);
      if (subRes.status === "one" && ["slug", "surname", "lastname", "alias", "nickname", "initials"].includes(subRes.how)) return subRes.person;
    }
  }
  return null;
}

const P2_NON_NAME_TOKENS = new Set(["vote", "voted", "votes", "friend", "says", "said", "true", "that", "this", "they", "them", "their", "debt", "ceiling", "limit", "bill", "bills", "files", "guns", "taxes", "border", "what", "when", "where", "which", "about", "does", "have", "with", "from", "record", "score"]);

export function siteKnowledgeP2PromptBlock(k) {
  if (!k || !k.matched) return "";
  const lines = [
    "",
    "LIVE POLITIDEX SITE KNOWLEDGE — PART 2 (GROUNDED — CITE ONLY THESE VERIFIED FACTS):",
    "- Hard rule: NEVER invent votes, roll-call tallies, dollar amounts, ledger rows, bill dates, or race outcomes not listed below.",
  ];

  if (k.disclosure) {
    lines.push('- HONEST GAP DISCLOSURE (REQUIRED): State plainly: "' + k.disclosure + '"');
  }

  if (k.intent === "voting_record_lookup" && k.votingRecord) {
    const vr = k.votingRecord;
    if (vr.politician) {
      lines.push("- Politician: " + vr.politician.name + " (" + [vr.politician.office, vr.politician.state, vr.politician.party].filter(Boolean).join(" · ") + ") — record route: " + vr.politician.recordRoute);
    }
    if (vr.found && vr.votes.length) {
      lines.push("- Verified floor votes" + (vr.billAsked ? " on " + vr.billAsked : "") + " (" + vr.totalMatched + " matched of " + vr.totalVotesOnFile + " on file):");
      for (const v of vr.votes.slice(0, 6)) {
        const tallyStr = v.totals ? v.totals.yea + "–" + v.totals.nay + (v.totals.notVoting ? " (" + v.totals.notVoting + " NV)" : "") : "";
        const issueStr = (v.issueKeys || []).slice(0, 2).map((ik) => canonicalTopicMeta(ik).issueLabel).join(", ");
        lines.push(
          "  · " + (v.billNumber || "Roll Call") + " (" + [v.chamber, v.voteDate].filter(Boolean).join(" ") + "): voted " + v.position + ' — "' + v.billTitle + '"' +
          (tallyStr ? " [tally " + tallyStr + "]" : "") +
          (v.outcome ? " — " + v.outcome : "") +
          (issueStr ? " [" + issueStr + "]" : "") +
          " (" + v.route + ")"
        );
      }
    }
  }

  if (k.intent === "voting_record_lookup" && k.votingRecord && k.votingRecord.politician) {
    for (const l of wvaLinesForPid(k.votingRecord.politician.id)) lines.push(l);
  }

  if (k.intent === "bill_lookup" && k.billRecord?.found && k.billRecord.bill) {
    const b = k.billRecord.bill;
    lines.push("- Verified Bill: " + b.billNumber + ' — "' + b.title + '" (' + (b.jurisdiction === "state" ? b.state + " " + b.session : b.congress + "th Congress") + ") — route: " + b.route);
    if (b.outcome) lines.push("- Outcome: " + b.outcome);
    if (b.issues && b.issues.length) {
      lines.push("- Canonical Issues (branch order): " + b.issues.map((i) => i.issueLabel + " [" + (i.branchLabel || "Core") + "]").join("; "));
    }
    if (b.timeline && b.timeline.length) {
      lines.push("- Verified Timeline / Roll Calls:");
      for (const step of b.timeline.slice(0, 6)) {
        const tStr = step.tally ? step.tally.yea + "–" + step.tally.nay : "";
        lines.push("  · " + (step.date || "n/a") + " " + step.chamber + ": " + step.action + " (" + step.result + (tStr ? ", " + tStr : "") + ")" + (step.voteRoute ? " — " + step.voteRoute : ""));
      }
    }
  }

  if (k.intent === "sunlight_ledger_lookup" && k.sunlightLedger) {
    const sl = k.sunlightLedger;
    lines.push("- Verified Sunlight Ledger: " + sl.title + (sl.asOf ? " (as of " + sl.asOf + ")" : "") + " — route: " + sl.route);
    for (const f of sl.facts || []) lines.push("  · " + f);
  }

  if (k.intent === "campaign_funding_lookup" && k.campaignFunding) {
    const cf = k.campaignFunding;
    if (cf.politician) {
      lines.push("- Politician: " + cf.politician.name + " — funding route: " + cf.politician.moneyRoute);
    }
    if (cf.found && cf.funding) {
      const f = cf.funding;
      if (f.totalRaisedFormatted) lines.push("  · Total raised / receipts: " + f.totalRaisedFormatted + (f.coverageEnd ? " (as of " + f.coverageEnd + ")" : ""));
      if (f.cashOnHandFormatted) lines.push("  · Cash on hand: " + f.cashOnHandFormatted);
      if (f.disbursementsFormatted) lines.push("  · Disbursements: " + f.disbursementsFormatted);
      if (f.topDonors && f.topDonors.length) {
        lines.push("  · Top donors/industries: " + f.topDonors.map((d) => d.name + " (" + d.amountFormatted + ")").join("; "));
      }
      if (f.source) lines.push("  · Source: " + f.source);
    }
  }

  if (k.intent === "election_ballot_lookup" && k.electionBallot) {
    const eb = k.electionBallot;
    lines.push("- Verified 2026 Ballot / Election Data — route: " + eb.route);
    for (const f of eb.facts || []) lines.push("  · " + f);
    if (eb.candidates && eb.candidates.length) {
      lines.push("  · Profiled candidates: " + eb.candidates.map((c) => c.name + " (" + (c.party || "?") + " — " + c.office + ", " + c.route + ")").join("; "));
    }
  }

  if (k.intent === "district_voice_lookup" && k.districtVoice) {
    const dv = k.districtVoice;
    lines.push("- Verified District Voice Status — route: " + dv.route + " (hub: " + dv.voiceHubRoute + ")");
    for (const f of dv.facts || []) lines.push("  · " + f);
  }

  return lines.join("\n");
}

export async function resolveCompassSiteKnowledgeP2(text, opts = {}) {
  const intent = detectSiteKnowledgeP2Intent(text);
  if (!intent) return { matched: false, intent: null, promptBlock: "", gap: null, disclosure: null };

  const index = opts.entityIndex || defaultCompassEntityIndex();
  const base = {
    matched: true,
    intent,
    politician: null,
    unprofiledName: null,
    topic: null,
    stanceHit: null,
    stanceTotalCount: 0,
    topTrackedTopics: [],
    wvaSummary: null,
    topicWva: null,
    votingRecord: null,
    billRecord: null,
    sunlightLedger: null,
    campaignFunding: null,
    electionBallot: null,
    districtVoice: null,
    routes: [],
    gap: null,
    disclosure: null,
    promptBlock: "",
  };

  if (intent === "voting_record_lookup") {
    const person = findPersonInText(text, index);
    const topicRes = resolveCompassTopic(text, null);
    const topicMeta = topicRes.status === "one" ? canonicalTopicMeta(topicRes.key) : null;
    const billMatch = /\b(H\.?\s*R\.?\s*\d+|S\.?\s*\d+|(?:HB|SB|HF|SF|AB)\s*#?\s*\d+)\b/i.exec(text);
    const billNumber = billMatch ? normalizeBillNum(billMatch[1]) : null;
    const namedBill = billNumber ? null : detectNamedBillInText(text);

    if (!person) {
      const stHit = detectStateInText(text);
      if (stHit) {
        const ingested = getIngestedStates(opts);
        const hasState = ingested.includes(stHit.code);
        base.disclosure = hasState
          ? null
          : "PolitiDex has not ingested " + stHit.name + "'s state legislative voting record yet (" + ingested.length + " of 50 states are currently live).";
        if (!hasState) {
          base.gap = {
            kind: "missing_voting_record",
            politician_id: null,
            politician_name: sanitizePoliticianName(stHit.name + " Legislature"),
            topic_id: topicMeta ? topicMeta.issueKey : null,
            topic_label: topicMeta ? topicMeta.issueLabel : null,
            branch_id: topicMeta ? topicMeta.branchKey : null,
            query_category: "voting_record_lookup",
          };
        }
        base.votingRecord = { found: hasState, state: stHit.name, stateCode: stHit.code, votes: [], totalVotesOnFile: 0 };
        base.routes = ["/tracker", "/library?mode=legislation"];
        base.promptBlock = siteKnowledgeP2PromptBlock(base);
        return base;
      }
      return { matched: false, intent: null, promptBlock: "", gap: null, disclosure: null };
    }

    const vr = await lookupVotingRecord(person, {
      ...opts,
      topicKey: topicMeta?.issueKey || null,
      billNumber,
      namedBill,
    });
    base.politician = vr.politician;
    base.topic = topicMeta;
    base.votingRecord = vr;
    if (vr && vr.politician && vr.politician.id) await ensureLiveCompassWva(vr.politician.id);
    base.gap = vr.gap;
    base.disclosure = vr.disclosure;
    base.routes = [vr.politician?.recordRoute, ...vr.votes.slice(0, 3).map((v) => v.route)].filter(Boolean);
    base.promptBlock = siteKnowledgeP2PromptBlock(base);
    return base;
  }

  if (intent === "bill_lookup") {
    const br = await lookupBillRecord(text, opts);
    base.billRecord = br;
    base.disclosure = br.disclosure;
    if (br.found && br.bill) {
      base.routes = [br.bill.route, ...(br.bill.voteRoutes || [])].filter(Boolean);
    }
    base.promptBlock = siteKnowledgeP2PromptBlock(base);
    return base;
  }

  if (intent === "sunlight_ledger_lookup") {
    const sl = lookupSunlightLedger(text, opts);
    base.sunlightLedger = sl;
    base.routes = [sl.route, sl.hubRoute].filter(Boolean);
    base.promptBlock = siteKnowledgeP2PromptBlock(base);
    return base;
  }

  if (intent === "campaign_funding_lookup") {
    const person = findPersonInText(text, index);
    if (!person) {
      base.routes = ["/money"];
      base.campaignFunding = { found: false, politician: null, funding: null };
      base.disclosure = "You can browse verified campaign-finance filings for profiled officials on Follow the Money at /money.";
      base.promptBlock = siteKnowledgeP2PromptBlock(base);
      return base;
    }
    const cf = lookupCampaignFunding(person, opts);
    base.politician = cf.politician;
    base.campaignFunding = cf;
    base.disclosure = cf.disclosure;
    base.routes = [cf.politician?.moneyRoute, "/money"].filter(Boolean);
    base.promptBlock = siteKnowledgeP2PromptBlock(base);
    return base;
  }

  if (intent === "election_ballot_lookup") {
    const eb = lookupElectionBallot(text, opts);
    base.electionBallot = eb;
    base.routes = [eb.route, eb.ballotHubRoute].filter(Boolean);
    base.promptBlock = siteKnowledgeP2PromptBlock(base);
    return base;
  }

  if (intent === "district_voice_lookup") {
    const dv = lookupDistrictVoiceStatus(text, opts);
    base.districtVoice = dv;
    base.routes = [dv.route, dv.voiceHubRoute].filter(Boolean);
    base.promptBlock = siteKnowledgeP2PromptBlock(base);
    return base;
  }

  return { matched: false, intent: null, promptBlock: "", gap: null, disclosure: null };
}
