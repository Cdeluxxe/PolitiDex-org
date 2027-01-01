// Utah official records, shared by fetch-bill-record.mjs and gen-bill-docs.mjs.
import { clean, day, pickActions } from "../netlify/lib/bill-record-stages.mjs";

export function utahBillId(sitting, number) {
  if (!/^\d{4}(?:GS|S\d+)$/i.test(String(sitting || ""))) return null;
  const m = /^(H|S)\.B\. (\d+)$/.exec(String(number || ""));
  return m ? m[1] + "B" + m[2].padStart(4, "0") : null;
}

export function utahRecordUrl(sitting, number) {
  const code = utahBillId(sitting, number);
  if (!code) return "";
  const session = /S\d+$/i.test(sitting) ? sitting : sitting.slice(0, 4);
  return "https://le.utah.gov/~" + session + "/bills/static/" + code + ".html";
}

// ── Utah ────────────────────────────────────────────────────────────────────
// le.utah.gov's action codes and descriptions. The description is the text the
// bill page prints, so it is what `x` carries.
function utahStage(a) {
  const code = String(a.actionCode || "");
  const t = clean(a.description);
  const ch = /^S/.test(code) || /^Senate/.test(t) ? "senate" : /^H/.test(code) || /^House/.test(t) ? "house" : "";
  const vote = clean(a.voteStr);
  const withVote = vote ? `${t} (${vote})` : t;
  if (/1st reading \(Introduced\)/i.test(t)) return ["introduced", ch, t];
  if (/Comm - (Favorable|Substitute|Amendment|Consent Calendar) Recommendation$/i.test(t)) return ["reported", ch, withVote];
  if (/Comm - (Motion to Recommend Failed|Held|Not Considered)$/i.test(t)) return ["committee_failed", ch, withVote];
  if (/Comm - (Recommends )?Returned to Rules$/i.test(t)) return ["committee_returned", ch, withVote];
  if (/\/ strike enacting clause$/i.test(t)) return ["enacting_clause_struck", ch, t];
  if (/\/ passed (3rd reading|2nd & 3rd readings)/i.test(t)) return ["passed", ch, withVote];
  if (/^(House|Senate)\/ failed$/i.test(t)) return ["failed_vote", ch, withVote];
  if (/\/ concurs with (Senate|House) amendment/i.test(t)) return ["resolved", ch, withVote];
  if (/\/ to Governor$/i.test(t)) return ["presented", "", t];
  if (/^Governor Signed$/i.test(t)) return ["signed", "", t];
  if (/^Governor Vetoed/i.test(t)) return ["vetoed", "", t];
  if (/^Became Law w(\/o|ithout) (the )?Governor'?s? Signature/i.test(t)) return ["law", "", t];
  if (/veto override/i.test(t)) return [/fail/i.test(t) ? "override_failed" : "override_passed", ch, withVote];
  if (/^(House|Senate)\/ filed$/i.test(t)) return ["filed", ch, `${t} — ${clean(a.owner)}`];
  return null;
}

export function utahPageSponsors(html) {
  const t = clean(String(html || "").replace(/<!--[\s\S]*?-->/g, " "));
  const prime = /(?<!Floor )Sponsor:\s+((?:Rep|Sen)\. [^:]+?)\s+(?:Floor Sponsor:|Drafting Attorney:)/.exec(t);
  const floor = /Floor Sponsor:\s+((?:Rep|Sen)\. [^:]+?)\s+(?:Substitute Sponsor:|Drafting Attorney:|Fiscal Analyst:)/.exec(t);
  return { prime: prime ? prime[1].trim() : "", floor: floor ? floor[1].trim() : "" };
}

export async function utahRecordFromData(sitting, number, j, getPage) {
  const m = /^(H|S)\.B\. (\d+)$/.exec(number);
  if (!m || !j) return null;
  const src = utahRecordUrl(sitting, number);
  const houseOf = (name, fallback) => (/^Sen\./.test(name) ? "S" : /^Rep\./.test(name) ? "H" : fallback || "");
  const sp = [];
  let acts;
  if (j.actionHistoryList) {
    // The current file format: names, chambers and roll-call tallies inline.
    acts = j.actionHistoryList.map((a) => ({ ...a, actionDate: day(a.actionDate) }));
    const active = (j.billVersionList || []).find((v) => v.activeVersion) || {};
    if (j.primeSponsor) sp.push({ r: "sponsor", id: j.primeSponsor, n: clean(j.primeSponsorName), h: j.primeSponsorHouse || houseOf(j.primeSponsorName, m[1]) });
    if (j.floorSponsor) sp.push({ r: "floor_sponsor", id: j.floorSponsor, n: clean(j.floorSponsorName), h: j.floorSponsorHouse || houseOf(j.floorSponsorName) });
    for (const c of active.coSponsorList || []) {
      const id = c && (c.id || c.legislator || c.sponsor);
      const n = clean(c && (c.name || c.fullName || c.sponsorName || ""));
      if (id && n) sp.push({ r: "cosponsor", id, n, h: c.house || houseOf(n) });
    }
  } else {
    // The 2023/2024 format: {date, action, location}, sponsors as codes.
    acts = (j.actionhistory || []).map((a) => ({ actionDate: day(a.date), description: a.action, owner: a.location, actionCode: "" }));
    const names = utahPageSponsors(await getPage(src));
    if (j.sponsor && names.prime) sp.push({ r: "sponsor", id: j.sponsor, n: names.prime, h: houseOf(names.prime, m[1]) });
    if (j.floorsponsor && names.floor) sp.push({ r: "floor_sponsor", id: j.floorsponsor, n: names.floor, h: houseOf(names.floor) });
  }
  const a = pickActions(acts, utahStage, false);
  const intro = a.find((x) => x.s === "introduced");
  return { src, ch: m[1] === "H" ? "house" : "senate", in: intro ? intro.d : "", sp, a };
}

