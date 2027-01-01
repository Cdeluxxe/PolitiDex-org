// ─────────────────────────────────────────────────────────────────────────────
// compass-money-votes.mjs — Compass direct answers for Money vs. Votes & bill
//                           lobbying, from /money-vs-votes.json
// ─────────────────────────────────────────────────────────────────────────────
// Answers:
//   · "Who lobbied on H.R. 1?" / "Who lobbied on S.J.Res. 18?"
//   · "Does Ted Cruz vote with donor lobbying?" / "Money vs votes for Jon Ossoff"
// Primary sources only; always includes "Shows alignment, not proof of influence."
// ─────────────────────────────────────────────────────────────────────────────
import DATA from "../../money-vs-votes.json" with { type: "json" };
import { resolveCompassPerson } from "./compass-entity-resolver.mjs";

const money = (n) => "$" + Math.round(Number(n) || 0).toLocaleString("en-US");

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

function billSlug(congress, number) {
  const m = /^(H\.R\.|S\.|H\.J\.Res\.|S\.J\.Res\.)\s*(\d+)$/i.exec(String(number || "").trim());
  if (!m) return "";
  const type = m[1].toLowerCase().replace(/\./g, "").replace(/\s+/g, "");
  return "/b/" + congress + "/" + type + "-" + m[2];
}

function normalizeBillMention(text) {
  const m = /\b(H\.?\s*R\.?|S\.?\s*J\.?\s*Res\.?|H\.?\s*J\.?\s*Res\.?|S\.?)\s*(\d+)\b/i.exec(text);
  if (!m) return null;
  const raw = m[1].toLowerCase().replace(/[^a-z]/g, "");
  const pref = raw === "hr" ? "H.R." : raw === "sjres" ? "S.J.Res." : raw === "hjres" ? "H.J.Res." : raw === "s" ? "S." : null;
  if (!pref) return null;
  return pref + " " + m[2];
}

function findBill(text) {
  const norm = normalizeBillMention(text);
  const bills = Object.values(DATA.bills || {});
  if (norm) {
    // Prefer 119th Congress, then 118th
    const matches = bills.filter((b) => b.number.toLowerCase() === norm.toLowerCase()).sort((a, b) => b.congress - a.congress);
    if (matches.length) return matches[0];
  }
  const low = text.toLowerCase();
  if (/genius act/.test(low)) return DATA.bills["119|S. 1582"] || null;
  if (/clarity act/.test(low)) return DATA.bills["119|H.R. 3633"] || null;
  if (/road to housing/.test(low)) return DATA.bills["119|H.R. 6644"] || null;
  if (/one big beautiful bill/.test(low)) return DATA.bills["119|H.R. 1"] || null;
  if (/social security fairness/.test(low)) return DATA.bills["118|H.R. 82"] || null;
  if (/fiscal responsibility act/.test(low)) return DATA.bills["118|H.R. 3746"] || null;
  if (/save act/.test(low)) return DATA.bills["119|H.R. 22"] || null;
  if (/fix our forests/.test(low)) return DATA.bills["119|H.R. 471"] || null;
  if (/speed act/.test(low)) return DATA.bills["119|H.R. 4776"] || null;
  return null;
}

function findMember(text) {
  const resolved = resolveCompassPerson(text);
  if (resolved && resolved.pid && DATA.members[resolved.pid]) return DATA.members[resolved.pid];
  const low = text.toLowerCase();
  for (const m of Object.values(DATA.members || {})) {
    const last = m.name.split(" ").slice(-1)[0].toLowerCase();
    if (low.includes(m.name.toLowerCase()) || new RegExp("\\b" + last + "\\b", "i").test(low)) {
      return m;
    }
  }
  return null;
}

export function buildCompassMoneyVotesAnswerTurn(rawText) {
  const text = String(rawText || "").trim();
  if (!text) return null;

  // 1. "Who lobbied on <bill>?"
  if (/\b(lobb(?:y|ied|ying|yists?))\b/i.test(text)) {
    const bill = findBill(text);
    if (bill) {
      const lines = [
        "**Lobbying on " + bill.number + " (" + bill.title + ", " + bill.congress + "th Congress)**",
        bill.groups.length + " tracked FEC PAC organization" + (bill.groups.length === 1 ? "" : "s") +
          " filed Senate LDA reports naming " + bill.number + " (total reported quarterly LDA spend across those filings: " +
          money(bill.totalReportedLdaSpend) + " — whole-quarter filing totals, not bill-specific).",
      ];
      for (const g of bill.groups.slice(0, 8)) {
        const pos = g.position === "support" ? "Supported" : g.position === "oppose" ? "Opposed" : "Lobbied, position not stated";
        const src = g.positionUrl ? " ([source](" + g.positionUrl + "))" : "";
        lines.push("• **" + g.name + "** — " + pos + src + " · " + g.ldaReports + " LDA report" + (g.ldaReports === 1 ? "" : "s") + " ([FEC PAC](" + g.fecUrl + "))");
      }
      const slug = billSlug(bill.congress, bill.number);
      const topicLink = bill.issues && bill.issues[0] ? " · [Topic lobbying](/i/" + bill.issues[0] + "#pdx-topic-lobbying)" : "";
      lines.push(DATA.disclaimer + (slug ? " [Open bill page](" + slug + ")" : "") + topicLink);
      return turn(lines.join("\n"), "money_vs_votes_bill");
    }
  }

  // 2. "Does <politician> vote with donor lobbying?" / "Money vs votes for <politician>"
  if (/\b(money\s*(?:vs\.?|versus)\s*votes|donor\s+lobb(?:y|ying)|vote\s+with\s+(?:their\s+|his\s+|her\s+)?donors?|follow\s+the\s+money)\b/i.test(text)) {
    const m = findMember(text);
    if (m) {
      const headline = m.hasEnoughData
        ? "**" + m.name + " — Money vs. Votes: " + m.matchPct + "%** (matched " + m.matchedVotes + " of " + m.scoredVotes + " scored votes; " + m.unscoredVotes + " unscored)."
        : "**" + m.name + " — Money vs. Votes: Not enough data yet** (" + m.scoredVotes + " of " + DATA.minScoredVotes + " scored votes needed; " + m.unscoredVotes + " unscored).";
      const lines = [
        headline,
        "FEC direct PAC contributions (2024 & 2026 cycles): " + money(m.pacSummary.totalDollars) + " across " + m.pacSummary.totalPacs + " PACs" +
          (m.fecUrl ? " ([FEC candidate filings](" + m.fecUrl + "))" : "") + ".",
      ];
      const scoredSample = (m.votes || []).filter((v) => v.voteScored).slice(0, 4);
      for (const v of scoredSample) {
        const g = v.donorGroups.find((x) => x.position !== "unstated") || v.donorGroups[0];
        const status = v.voteMatched ? "matched" : "voted opposite";
        const src = g && g.positionUrl ? " ([source](" + g.positionUrl + "))" : "";
        lines.push("• **" + v.number + "** (" + v.title + "): voted " + v.vote.toUpperCase() + " — " + status + " " + g.name + src);
      }
      lines.push(DATA.disclaimer + " Separate from Word vs Action. [Open Follow the Money on " + m.name + "'s profile](/p/" + m.pid + "#pdxsec-money-votes)");
      return turn(lines.join("\n"), "money_vs_votes_member");
    }
  }

  return null;
}
