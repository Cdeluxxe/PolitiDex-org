// ─────────────────────────────────────────────────────────────────────────────
// compass-aipac-answers.mjs — AIPAC money questions answered from FEC data
// ─────────────────────────────────────────────────────────────────────────────
// Answers "What is AIPAC?", "Has Ted Cruz taken AIPAC money?" and "Who got the
// most AIPAC money?" in chat, from FEC filings only:
//   · direct contributions: AIPAC PAC (C00797670) and NORPAC (C00247403), net
//     per cycle, from netlify/lib/compass-aipac-direct.json
//   · independent expenditures: United Democracy Project (C00799031), for or
//     against a candidate, from netlify/lib/compass-aipac-udp.json
// Third-party tracker figures (trackaipac.com) are never used.
// ─────────────────────────────────────────────────────────────────────────────
import DIRECT from "./compass-aipac-direct.json" with { type: "json" };
import UDP from "./compass-aipac-udp.json" with { type: "json" };
import { resolveCompassPerson } from "./compass-entity-resolver.mjs";
import { buildAipacGuidedPlan } from "./compass-guided-answers.mjs";

const AIPAC_PAC_URL = "https://www.fec.gov/data/committee/C00797670/";
const NORPAC_URL = "https://www.fec.gov/data/committee/C00247403/";
const UDP_URL = "https://www.fec.gov/data/committee/C00799031/";

const money = (n) => "$" + Number(n).toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });

function turn(reply, kind, extra = {}) {
  return {
    mode: "frontier",
    interrupted: false,
    fallback_to_manual: false,
    reply,
    active_topic_key: null,
    proposed_stance: null,
    suggested_topics: [],
    actions: [],
    stage_directions: null,
    saved: false,
    direct_answer: true,
    direct_answer_kind: kind,
    ...extra,
  };
}

export function aipacExplainer() {
  return [
    "AIPAC is the American Israel Public Affairs Committee, a U.S. organization that advocates for the U.S.-Israel relationship.",
    "AIPAC PAC (FEC ID C00797670) is its political action committee. The FEC lists it as a qualified, lobbyist/registrant PAC affiliated with the American Israel Public Affairs Committee. It gives money directly to candidate committees. [FEC: AIPAC PAC](" + AIPAC_PAC_URL + ")",
    "NORPAC (FEC ID C00247403) is a separate qualified PAC, registered with the FEC since 1990, that also contributes to federal candidates. [FEC: NORPAC](" + NORPAC_URL + ")",
    "United Democracy Project (FEC ID C00799031) is a super PAC, registered in January 2022. The FEC lists it as independent-expenditure-only, so it spends for or against candidates on its own and does not give money to their campaigns. [FEC: United Democracy Project](" + UDP_URL + ")",
    "PolitiDex reports these from FEC filings only.",
  ].join("\n");
}

function directLines(pid) {
  const row = DIRECT.people[pid];
  const lines = [];
  if (!row) return lines;
  for (const pac of ["aipac", "norpac"]) {
    if (!row[pac]) continue;
    const name = DIRECT.committees[pac].name;
    for (const cycle of DIRECT.cycles) {
      const amt = row[pac][cycle];
      if (!(amt > 0)) continue;
      const link = "https://www.fec.gov/data/candidate/" + row.fec + "/?cycle=" + cycle;
      lines.push("• " + cycle + ": " + money(amt) + " from " + name + " ([FEC candidate filings](" + link + "))");
    }
  }
  return lines;
}

function udpLines(pid) {
  const rows = UDP.people[pid] || [];
  const lines = [];
  for (const r of rows) {
    const link = r.fec ? " ([FEC independent expenditures](" + r.fec + "))" : "";
    if (r.kind === "refund" || !(r.amount > 0)) {
      lines.push("• " + r.cycle + ": a net refund or adjustment of " + money(Math.abs(r.amount)) + " on the " + (r.side === "oppose" ? "opposing" : "supporting") + " side, not spending" + link);
      continue;
    }
    const verb = r.side === "oppose" ? "opposing" : "supporting";
    lines.push("• " + r.cycle + ": " + money(r.amount) + " in independent expenditures " + verb + " this candidate" + link);
  }
  return lines;
}

function personFromQuestion(text) {
  let t = String(text || "");
  t = t.replace(/\b(?:united democracy project|aipac(?:'s|’s)?(?: pac)?|norpac)\b/gi, " ");
  t = t.replace(/\b(?:has|have|had|did|does|do|is|was|were|taken|take|received|receive|get|got|getting|accept|accepted|spend|spent|spending|any|much|money|funds?|funding|donations?|contributions?|from|the|a|an|to|of|on|for|by|about|how|what|who|which|tell|me|show|please|compass)\b/gi, " ");
  t = t.replace(/[?'".,!]/g, " ").replace(/\s+/g, " ").trim();
  if (!t) return null;
  const r = resolveCompassPerson(t);
  if (r && r.status === "one" && r.person) return r.person;
  if (r && r.status === "many" && Array.isArray(r.people) && r.people.length) {
    // AIPAC / NORPAC / UDP are federal FEC filings only: prefer a unique
    // candidate with FEC filings on file, or a unique federal officeholder.
    const withFec = r.people.filter((p) => Boolean(DIRECT.people[p.pid] || (UDP.people[p.pid] && UDP.people[p.pid].length)));
    if (withFec.length === 1) return withFec[0];
    const federal = r.people.filter((p) => /\b(?:u\.?s\.?\s*(?:senator|representative)|president|vice president)\b/i.test(String(p.office || "")));
    if (federal.length === 1) return federal[0];
  }
  return null;
}

// Each list item is its own sentence in the spoken and banner versions.
function joinAnswerParts(parts) {
  return parts.map(function (part, i) {
    var line = String(part || "").trim();
    if (/^(?:•|\d+\.)\s/.test(line) && line && !/[.!?:][)"'”’]*$/.test(line)) line += ".";
    return line;
  }).join("\n");
}

function personAnswer(person) {
  const pid = person.pid;
  const direct = directLines(pid);
  const udp = udpLines(pid);
  const parts = [];
  if (direct.length) {
    parts.push("Yes. FEC filings show these net direct contributions to " + person.name + ":");
    parts.push(...direct);
  } else {
    parts.push("FEC filings on PolitiDex show no direct contributions from AIPAC PAC or NORPAC to " + person.name + " in the 2024 or 2026 cycles.");
  }
  if (udp.length) {
    parts.push("United Democracy Project, the super PAC, reported:");
    parts.push(...udp);
  } else {
    parts.push("No United Democracy Project independent expenditures for or against " + person.name + " are matched to this profile in those cycles.");
  }
  parts.push("Sources: [AIPAC PAC on the FEC](" + AIPAC_PAC_URL + "), [NORPAC on the FEC](" + NORPAC_URL + "), [United Democracy Project on the FEC](" + UDP_URL + "). Profile: [" + person.name + "](" + person.route + ").");
  return joinAnswerParts(parts);
}

function topAnswer() {
  const totals = [];
  for (const [pid, row] of Object.entries(DIRECT.people)) {
    let sum = 0;
    for (const pac of ["aipac", "norpac"]) {
      for (const v of Object.values(row[pac] || {})) if (v > 0) sum += v;
    }
    if (sum > 0) totals.push({ pid, sum, fec: row.fec });
  }
  totals.sort((a, b) => b.sum - a.sum || a.pid.localeCompare(b.pid));
  const top = totals.slice(0, 10);
  const lines = [
    "Top 10 by net direct contributions from AIPAC PAC and NORPAC combined, 2024 and 2026 cycles, from FEC filings:",
  ];
  top.forEach((t, i) => {
    const name = displayName(t.pid);
    lines.push((i + 1) + ". " + name + ": " + money(t.sum) + " ([FEC](https://www.fec.gov/data/candidate/" + t.fec + "/))");
  });
  lines.push("This counts money given directly to candidate committees. It does not count United Democracy Project independent expenditures, which are spending for or against a candidate, not money the candidate received.");
  lines.push("Some candidates United Democracy Project spent for or against are not on PolitiDex, so they are not in this list.");
  lines.push("Sources: [AIPAC PAC on the FEC](" + AIPAC_PAC_URL + "), [NORPAC on the FEC](" + NORPAC_URL + ").");
  return joinAnswerParts(lines);
}

let NAMES = null;
function displayName(pid) {
  if (!NAMES) {
    NAMES = new Map();
    // Resolve by slug; the resolver accepts a roster id.
    return lookupName(pid);
  }
  return NAMES.get(pid) || lookupName(pid);
}
function lookupName(pid) {
  const r = resolveCompassPerson(pid.replace(/_/g, " "));
  const name = r && r.status === "one" && r.person && r.person.pid === pid ? r.person.name : null;
  const fallback = pid.split("_").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
  const out = name || fallback;
  if (NAMES) NAMES.set(pid, out);
  return out;
}

const AIPAC_RE = /\b(?:aipac|norpac|united democracy project)\b/i;

export function buildCompassAipacAnswerTurn(text) {
  const raw = String(text || "").trim();
  if (!raw || raw.length > 300 || !AIPAC_RE.test(raw)) return null;
  if (/\b(?:compare|versus|vs\.?)\b/i.test(raw)) return null;
  if (/\b(?:show|open|take me|go to|navigate)\b/i.test(raw) && !/\?/.test(raw) && !/\b(?:what|who|has|did|how)\b/i.test(raw)) return null;

  if (/\bwho\b.*\b(?:most|top|largest|biggest)\b|\b(?:most|top)\b.*\b(?:money|recipients?|funded)\b/i.test(raw)) {
    return turn(topAnswer(), "aipac_top");
  }
  if (/^\s*(?:what(?:'s| is| are)|who(?:'s| is)|explain|tell me about)\b/i.test(raw) && !/\b(?:taken|received|got|money|donat|contribut|fund|spend|spent)/i.test(raw)) {
    return turn(aipacExplainer(), "aipac_explainer");
  }
  if (/\b(?:money|funds?|funding|donat|contribut|taken|received|backed|spent|spend|support(?:ed)? by)\b/i.test(raw)) {
    const person = personFromQuestion(raw);
    if (!person) return turn("I can look up FEC records for AIPAC PAC, NORPAC and United Democracy Project by politician. Name the person, for example \"Has Ted Cruz taken AIPAC money?\"", "aipac_person_missing");
    const direct = directLines(person.pid);
    const udp = udpLines(person.pid);
    const plan = buildAipacGuidedPlan({ person, hasFilings: direct.length > 0 || udp.length > 0, directCount: direct.length, udpCount: udp.length });
    const reply = personAnswer(person) + (plan && plan.followup ? "\n\n" + plan.followup : "");
    return turn(reply, "aipac_person", plan ? {
      stage_directions: {
        navigate: { route: plan.route, label: plan.label },
        guided_answer: plan,
      },
    } : {});
  }
  if (/\bwhat\b/i.test(raw)) return turn(aipacExplainer(), "aipac_explainer");
  return null;
}
