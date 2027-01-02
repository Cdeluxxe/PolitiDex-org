#!/usr/bin/env node
// Checks the reusable LDA lobbying context generator: topics come from config,
// a side is assigned only when the filing text matches a rule, and amendments
// replace the report they amend.
import { buildTopic, dedupeReports, positionOf } from "./gen-lda-lobbying.mjs";

let failed = 0;
function ok(name, cond) {
  if (cond) console.log("  ✓ " + name);
  else { failed++; console.log("  ✗ " + name); }
}

const topic = {
  key: "example",
  title: "Example",
  match: "\\bhemp\\b",
  positions: [
    { key: "for_ban", label: "For" },
    { key: "against_or_delay", label: "Against" },
    { key: "unclear", label: "Position not stated" },
  ],
  textRules: [
    { position: "for_ban", pattern: "closing the loophole for hemp" },
    { position: "against_or_delay", pattern: "oppose.{0,40}hemp ban" },
  ],
  industryChecks: [{ key: "pharma_medical", label: "Pharmaceutical or medical industry", pattern: "pharma" }],
};

const filing = (over) => ({
  uuid: over.uuid, url: "https://lda.gov/filings/public/filing/" + over.uuid + "/print/",
  type: over.type || "Q1", typeLabel: over.type || "Q1", year: 2025, period: "first_quarter",
  posted: over.posted || "2025-04-01", income: over.income ?? 10000, expenses: null,
  registrant: "Firm", registrantId: over.registrantId || 1, client: over.client, clientId: over.clientId || over.client,
  clientDesc: over.desc || "", activities: over.activities,
});

const raw = [
  filing({ uuid: "a", client: "SAM", clientId: 2, activities: [{ code: "AGR", text: "Closing the loophole for hemp Delta-8" }] }),
  filing({ uuid: "b", client: "Roundtable", clientId: 3, activities: [{ code: "AGR", text: "Issues related to hemp and hemp products" }] }),
  filing({ uuid: "c", client: "Sunflora", clientId: 4, desc: "Pharmaceutical Manufacturing", type: "RR", income: null, activities: [{ code: "AGR", text: "Outreach regarding hemp legalization provisions in the Farm Bill." }] }),
  filing({ uuid: "d", client: "Steel Co", clientId: 5, activities: [{ code: "TRD", text: "Issues related to steel" }] }),
  filing({ uuid: "e", client: "Amended", clientId: 6, type: "Q1", posted: "2025-04-02", income: 5000, activities: [{ code: "AGR", text: "hemp policy" }] }),
  filing({ uuid: "f", client: "Amended", clientId: 6, type: "1A", posted: "2025-05-02", income: 7000, activities: [{ code: "AGR", text: "hemp policy" }] }),
];

const built = buildTopic(topic, raw);
const by = Object.fromEntries(built.clients.map((c) => [c.name, c]));
ok("matches only activities whose text matches the topic", !by["Steel Co"]);
ok("filing text that states a side places the client", by.SAM && by.SAM.position === "for_ban");
ok("filing text that does not state a side stays position not stated", by.Roundtable && by.Roundtable.position === "unclear");
ok("amendment replaces the original report", by.Amended && by.Amended.reports === 1 && by.Amended.amount === 7000);
ok("registration without a quarterly report is listed with no reported spending", by.Sunflora && by.Sunflora.amount === 0 && by.Sunflora.reports === 0);
const pharma = built.industryChecks[0];
ok("industry check finds a pharmaceutical client even on a registration", pharma.found && pharma.clients.some((c) => c.name === "Sunflora"));
ok("each kept filing keeps its LDA url", built.clients.every((c) => c.filings.every((f) => /^https:\/\/lda\.gov\//.test(f.url))));

const both = positionOf([
  filing({ uuid: "g", client: "Both", activities: [{ code: "AGR", text: "Closing the loophole for hemp" }] }),
  filing({ uuid: "h", client: "Both", activities: [{ code: "AGR", text: "oppose the hemp ban" }] }),
], topic);
ok("conflicting filing text stays position not stated", both.position === "unclear");

if (failed) { console.log(failed + " failed"); process.exit(1); }
console.log("lda lobbying context tests passed");
