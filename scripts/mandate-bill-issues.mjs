// ─────────────────────────────────────────────────────────────────────────────
// mandate-bill-issues.mjs — the issues and the bill text of a mandate bill, read
// from its official record
// ─────────────────────────────────────────────────────────────────────────────
// scripts/fetch-mandate-bill-records.mjs calls this once per bill, with the bill's
// GovInfo BILLSTATUS XML in hand. It adds two fields to the bill's entry in
// db/mandate-bill-record.json:
//
//   m   the issues the bill is mapped to: [{ k: issue key, l?: effect line }].
//       The mapping is the one the scheduled bill job (vote-actions-core.ts) runs
//       on every bill it publishes a page for — NOT a second engine. It reads the
//       bill the way that job reads it from the Congress.gov API: the official
//       title, the latest CRS summary (tags stripped, first 6,000 characters),
//       the legislative subject terms; tagMeasure() tags it with the register's
//       keys; the page lists the high-tier tags (pageTags(): every tag only when
//       none is high, none for a private-relief or naming bill); and each key's
//       effect line is the first sentence of the CRS summary that names that
//       topic and passes the hand-built pages' line rule (effectLinesFor()).
//       Nothing is composed, scored or given a direction. A bill with no CRS
//       summary and no subject terms yet (BILLSTATUS has none for a bill that is
//       new) is mapped from its title alone — the same as the job does — and a
//       title that names no topic maps to nothing, which is printed as nothing.
//
//   tx  the bill text: { v: the newest text version's own label ("Introduced in
//       House", "Reported to Senate"), d: its date }. The page links the text on
//       Congress.gov (<record page>/text); the words of the bill are never copied.
//
//   dv  (omnibus bills only) the bill broken into its parts: [{ d: "Division B",
//       h: its heading, m: [{ k, w }] }] — each issue under the part whose own
//       headings triggered it, w being that heading. The bill-level `m` is then
//       the union of the parts'. See scripts/mandate-bill-divisions.mjs. No score,
//       no direction.
//
// The CRS summary itself is read, to tag and to find the effect lines; it is not
// stored and not printed. (The hand-built pages say no summary, by design.)
// ─────────────────────────────────────────────────────────────────────────────
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import url from "node:url";
import * as esbuild from "esbuild";
import { tag, unx, parseCitation } from "./gen-mandate-bills.mjs";
import { unitsOf } from "./mandate-bill-divisions.mjs";

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), "..");

// vote-actions-core.ts / vote-actions-pages.ts, bundled the way the tests bundle
// them (the job is TypeScript; this script is not).
let _lib = null;
export async function loadTagger() {
  if (_lib) return _lib;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mandate-issues-"));
  const entry = path.join(dir, "entry.ts");
  fs.writeFileSync(entry,
    `export { tagMeasure, effectLinesFor } from ${JSON.stringify(path.join(ROOT, "netlify/lib/vote-actions-core.ts"))};\n` +
    `export { pageTags, effectLineOk } from ${JSON.stringify(path.join(ROOT, "netlify/lib/vote-actions-pages.ts"))};\n`);
  const out = path.join(dir, "lib.mjs");
  await esbuild.build({ entryPoints: [entry], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "silent" });
  _lib = await import(url.pathToFileURL(out).href);
  return _lib;
}

const stripHtml = (s) => unx(String(s || "").replace(/<[^>]+>/g, " "));
const block = (xml, t) => { const m = new RegExp(`<${t}>([\\s\\S]*?)</${t}>`).exec(xml); return m ? m[1] : ""; };
const items = (b) => [...String(b || "").matchAll(/<item>([\s\S]*?)<\/item>/g)].map((m) => m[1]);

// What the tagger reads, out of one BILLSTATUS file.
export function readBillText(xml) {
  // Amendments, related bills, committee reports and the like carry their own
  // text versions, summaries and titles; the bill's are what is left.
  const bill = ((/<bill>[\s\S]*<\/bill>/.exec(xml) || [xml])[0])
    .replace(/<(relatedBills|amendments|committees|committeeReports|cboCostEstimates|laws|notes)>[\s\S]*?<\/\1>/g, "");
  // The bill's own <title>: the one directly under <bill>, not a title in a block.
  const top = bill.replace(/<(titles|textVersions|summaries|subjects|actions|sponsors|cosponsors)>[\s\S]*?<\/\1>/g, "");
  const sums = [...block(bill, "summaries").matchAll(/<summary>([\s\S]*?)<\/summary>/g)].map((m) => ({
    at: tag(m[1], "updateDate") || tag(m[1], "actionDate"),
    text: stripHtml(block(m[1], "text")),
  })).filter((s) => s.text).sort((a, b) => b.at.localeCompare(a.at));
  const texts = items(block(bill, "textVersions")).map((it) => ({ v: tag(it, "type"), d: tag(it, "date").slice(0, 10), u: [...it.matchAll(/<url>([^<]*)<\/url>/g)].map((m) => unx(m[1])).find((u) => /\.xml$/i.test(u)) || "" }))
    .filter((t) => t.v && /^\d{4}-\d{2}-\d{2}$/.test(t.d)).sort((a, b) => b.d.localeCompare(a.d));
  return {
    title: tag(top, "title"),
    summary: sums.length ? sums[0].text.slice(0, 6000) : "",
    policyArea: tag(block(bill, "policyArea"), "name") || null,
    subjects: items(block(block(bill, "subjects"), "legislativeSubjects")).map((it) => tag(it, "name")).filter(Boolean),
    text: texts[0] ? { v: texts[0].v, d: texts[0].d } : null,
    // The newest version that has an XML file: the structure the breakdown reads.
    textXmlUrl: (texts.find((t) => t.u) || {}).u || "",
  };
}

// HAND-CHECKED REMOVALS. The tagger reads keywords; a person read the text. A tag
// listed here was looked at against the bill's own words and does not hold up, so
// it is not printed. Per bill, optionally per division/title (`d`); `why` is the
// finding. The shared tagger is not touched — this list is the only place a tag
// is taken out, and it is read by the tests.
export const SKIP = {
  "119|H.R. 3554": [
    { k: "term_limits", why: "A lifetime lobbying ban on former Members (revolving door). The text has no term limit; the hit was the word 'Members of Congress' in the title." },
  ],
  "119|H.R. 302": [
    { k: "housing", why: "A water-rights bill. 'housing' came from a summary pattern; the text never mentions housing." },
  ],
  "119|H.R. 8469": [
    { k: "pro_choice", why: "The only match was the CRS subject 'Sex and reproductive health'; the text covers fertility treatment and adoption reimbursement for veterans, with no abortion provision." },
    { k: "tobacco_nicotine", why: "The CRS subject 'Drug, alcohol, tobacco use' is a substance-use label; the text has no tobacco or nicotine word." },
    { k: "foreign_balance", why: "Matched the words 'Department of Defense' in a heading; military construction and the Army Corps' cemeteries are not about foreign engagement." },
    { k: "congress_oversight", d: "Title II", why: "'Office of Inspector General' is an audit office; kept as audit_spending only." },
    { k: "social_security", d: "Title II", why: "'Compensation and pensions' are veterans' benefits, not Social Security or Medicare." },
  ],
  "119|H.R. 5371": [
    { k: "school_choice", d: "Division B", why: "'Rural housing voucher account' is a housing voucher, not a school voucher." },
    { k: "gov_waste", d: "Division B", why: "'Hazardous waste management' is environmental cleanup, not government waste." },
    { k: "restraint", d: "Division B", why: "'Food for Peace Title II grants' is food aid; the keyword matched 'peace'." },
    { k: "climate_action", d: "Division B", why: "Rural electrification and telecom loans; no climate provision named in the heading." },
    { k: "gov_regulation", d: "Division B", why: "An agency's name ('Marketing and Regulatory Programs'), not a red-tape provision." },
    { k: "congress_oversight", d: "Division B", why: "'Office of Inspector General' is an audit office; kept as audit_spending only." },
    { k: "back_police", d: "Division C", why: "'Salaries, Officers and Employees' are Senate staff, not law enforcement." },
    { k: "immig_fentanyl", d: "Division C", why: "A Senate caucus on international narcotics control, not border or fentanyl enforcement." },
    { k: "gov_services", d: "Division C", why: "A public-service training center; the match was the words 'public service'." },
    { k: "gov_balance", d: "Division C", why: "The same deficit-reduction heading is already tagged cut_spending and national_debt." },
    { k: "privacy_rights", d: "Division C", why: "A limit on surveillance equipment from certain vendors: a procurement rule, not privacy." },
    { k: "foreign_balance", d: "Division D", why: "Matched 'Department of Defense' in a heading." },
    { k: "social_security", d: "Division D", why: "'Compensation and pensions' are veterans' benefits." },
    { k: "congress_oversight", d: "Division D", why: "'Office of Inspector General' is an audit office; kept as audit_spending only." },
    { k: "gov_services", d: "Division F", why: "The word 'Medicaid' alone; the extenders are health-program extensions." },
    { k: "gov_regulation", d: "Division F", why: "Nonprescription drug (OTC monograph) fees, not red tape." },
    { k: "housing_support", d: "Division F", why: "Outreach for low-income Medicare programs, not housing." },
    { k: "states_federal_power", d: "Division F", why: "A 'Savings clause' heading." },
    { k: "social_security", d: "Division G", why: "Veterans' entitlement restoration, not Social Security or Medicare." },
    { k: "rural_ag", d: "Division G", why: "A VA rural health network; not farm or rural-community policy." },
    { k: "power_of_purse", d: "Division G", why: "An extension of a homeless-program authorization; kept as homeless." },
    { k: "judicial_check", d: "Division G", why: "An annual-report extension; the match was the word 'authority'." },
  ],
};
const skipped = (billKey, k, d) => (SKIP[billKey] || []).some((s) => s.k === k && (!s.d || s.d === d));

// What counts as one evidence unit's tags: the shared tagger run on ONE heading at
// a time. A key is recorded under the first heading that triggers it, and that
// heading is kept (w) so a reader can see what the tag rests on.
function tagUnit(L, billKey, u) {
  const hit = new Map();
  for (const h of [u.head, ...u.evidence].filter(Boolean)) {
    const r = L.tagMeasure({ billKey: "", measureType: "bill", title: h, shortTitle: null, summary: "" });
    for (const d of r.detail) if (!hit.has(d.key) && !skipped(billKey, d.key, u.d)) hit.set(d.key, h);
  }
  return [...hit].map(([k, w]) => ({ k, w: w.length > 90 ? w.slice(0, 87) + "…" : w })).sort((a, b) => a.k.localeCompare(b.k));
}

// → { m?: [{ k, l? }], dv?: [{ d, h, m: [{ k, w }] }], tx?: { v, d } } for one bill.
// `textXml` is the newest text version's XML; given, a bill written as an omnibus
// (divisions, or appropriations titles — mandate-bill-divisions.mjs) is broken into
// its parts and tagged part by part. Any other bill is tagged whole.
export async function issuesAndText(xml, billKey, textXml = "") {
  const L = await loadTagger();
  const { tagMeasure, effectLinesFor, pageTags, effectLineOk } = L;
  const t = readBillText(xml);
  const units = textXml ? unitsOf(textXml) : null;
  if (units) {
    const dv = units.map((u) => ({ d: u.d, h: u.h, m: tagUnit(L, billKey, u) }));
    const union = [...new Set(dv.flatMap((u) => u.m.map((x) => x.k)))].sort();
    return { ...(union.length ? { m: union.map((k) => ({ k })) } : {}), dv, ...(t.text ? { tx: t.text } : {}), _read: { units: dv.length } };
  }
  // The bill job's own key ("us-119-hr-3838"), so a reviewed correction on file for the bill applies here too.
  const [cg, ...cit] = billKey.split("|"); const pc = parseCitation(cit.join("|"));
  const res = tagMeasure({ billKey: `us-${cg}-${pc.code}-${pc.num}`, measureType: "bill", title: t.title, shortTitle: null, summary: t.summary, policyArea: t.policyArea, subjects: t.subjects });
  const keys = pageTags({ topicTags: res.tags, tagDetail: res.detail }).filter((k) => !skipped(billKey, k));
  const lines = effectLinesFor({ measureType: "bill", title: t.title, summary: t.summary }, keys);
  const m = keys.map((k) => { const l = effectLineOk(lines[k]); return l ? { k, l } : { k }; });
  return { ...(m.length ? { m } : {}), ...(t.text ? { tx: t.text } : {}), _read: { summary: !!t.summary, subjects: t.subjects.length, policyArea: t.policyArea } };
}
