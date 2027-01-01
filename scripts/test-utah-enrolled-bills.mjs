#!/usr/bin/env node
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  parseUtahEnrolled, enrolledUtahUrls, utahTopicDetails, collectUtahSources,
  applyUtahSources, readUtahSources,
} from "./utah-enrolled-bills.mjs";
import { effectOk } from "./gen-bill-docs.mjs";
import { auditBillDoc, verifyBillLive, resolveOfficialTextUrl } from "./verify-bill-sections.mjs";
import { isUtahEnrolledXml } from "../netlify/lib/bill-section-link.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const courtsUrl = "https://le.utah.gov/Session/2026/bills/enrolled/SB0134.xml";
const courts = '<leg billnum="SB0134" sess="2026GS"><info></info><tbox><st>Court Amendments</st></tbox>' +
  '<lt><gdhead>General Description:</gdhead><gd>This bill amends statutory provisions related to judges and justices.</gd>' +
  '<hphead>Highlighted Provisions:</hphead><hp>This bill:' +
  '<hl level="1">increases the number of Utah district court judges;</hl>' +
  '<hl level="1">increases the number of Utah Supreme Court justices;</hl></hp><gdhead>Money Appropriated in this Bill:</gdhead></lt>' +
  '<bdy><enact>Be it enacted by the Legislature of the state of Utah:</enact>' +
  '<bsec><secline>Section 1, Section 78A-1-103 is amended to read:</secline><catline>78A-1-103. Number of district court judges.</catline>' +
  '<subsection>The number of district court judges is 33 in the Third Judicial District.</subsection></bsec>' +
  '<bsec><secline>Section 2, Section 78A-3-101 is amended to read:</secline><catline>78A-3-101. Number of justices.</catline>' +
  '<subsection>The Supreme Court consists of <amend ea="erase">five</amend>seven justices.</subsection></bsec>' +
  '<bsec><secline>Section 3. Effective Date.</secline><sectionText>This bill takes effect May 6, 2026.</sectionText></bsec></bdy></leg>';

const repealUrl = "https://le.utah.gov/Session/2025S2/bills/enrolled/HB2001.xml";
const repeal = '<leg billnum="HB2001" sess="2025S2"><lt><gdhead>General Description:</gdhead>' +
  '<gd>This bill repeals H.B. 267, Public Sector Labor Union Amendments, Laws of Utah, 2025 General Session.</gd><hphead>Highlighted Provisions:</hphead><hp>This bill:<hl level="1">repeals H.B. 267, Public Sector Labor Union Amendments, which the Legislature passed during the 2025 General Session.</hl></hp><gdhead>Money Appropriated in this Bill:</gdhead></lt>' +
  '<bdy><enact>Be it enacted by the Legislature of the state of Utah:</enact>' +
  '<bsec><secline>Section 1. Repealer.</secline><sectionText>H.B. 267, Public Sector Labor Union Amendments, Laws of Utah, 2025 General Session is repealed.</sectionText></bsec>' +
  '<bsec><secline>Section 2. Effective Date.</secline><sectionText>This bill takes effect February 8, 2026.</sectionText></bsec></bdy></leg>';

let passed = 0;
async function test(name, fn) {
  try { await fn(); } catch (e) { process.exitCode = 1; console.error('FAILED:', name, e); return; }
  passed++;
  console.log("✓ " + name);
}

await test("only enrolled official documents are selected", () => {
  const meta = { billVersionList: [{ billDocs: [
    { fileType: "Introduced", url: "/Session/2026/bills/introduced/SB0134.xml" },
    { fileType: "Enrolled", url: "/Session/2026/bills/enrolled/SB0134.xml" },
    { fileType: "Enrolled", url: "https://example.com/SB0134.xml" },
  ] }] };
  assert.deepEqual(enrolledUtahUrls(meta, "", "2026GS", "S.B. 134"), [courtsUrl]);
  const page = "setBill4('/~2021/bills/hbillint/HB0098.htm','Introduced');setBill4('/~2021/bills/hbillenr/HB0098.htm','Enrolled');";
  assert.deepEqual(enrolledUtahUrls({}, page, "2021GS", "H.B. 98"), ["https://le.utah.gov/~2021/bills/hbillenr/HB0098.htm"]);
  assert.equal(parseUtahEnrolled("<html>Request Rejected</html>", "2026GS", "S.B. 134", courtsUrl), null);
  assert.equal(parseUtahEnrolled(courts, "2026GS", "S.B. 135", courtsUrl), null);
});

await test("HTML enrolled text omits deleted language", () => {
  const html = '<div id="content">1&nbsp;General Description:<br/>2&nbsp;This bill creates a library program.<br/>' +
    '3&nbsp;Highlighted Provisions:<br/>4&nbsp;▸ creates a library program for rural communities;<br/>Money Appropriated in this Bill: None<br/>' +
    '5&nbsp;Be it enacted by the Legislature of the state of Utah:<br/>' +
    '6&nbsp;Section 1. Section 9-7-101 is enacted to read:<br/>7&nbsp;[<strike>Old library rules.</strike>] <u>There is created a library program for rural communities.</u><br/></div>';
  const p = parseUtahEnrolled(html, "2021GS", "H.B. 98", "https://le.utah.gov/~2021/bills/hbillenr/HB0098.htm");
  assert.equal(p.sections.length, 1);
  assert.ok(!p.sections[0].text.includes("Old library rules"));
  assert.match(utahTopicDetails(p, { i: "Libraries", k: "libraries" }, "", "enacted", effectOk).l, /library program for rural communities/);
});

await test("repealing a named bill produces one valid sentence", () => {
  const p = parseUtahEnrolled(repeal, "2025S2", "H.B. 2001", repealUrl);
  const d = utahTopicDetails(p, { i: "Union & Bargaining Rights", k: "union_rights" }, "", "enacted", effectOk);
  assert.ok(d);
  assert.equal(d.l, "Repeals House Bill 267, Public Sector Labor Union Amendments (2025).");
  assert.equal(effectOk(d.l), d.l);
  assert.equal(d.r, "Sec. 1");
});

await test("effect line and citation refer to the same enacted provision", () => {
  const p = parseUtahEnrolled(courts, "2026GS", "S.B. 134", courtsUrl);
  assert.ok(!p.sections[1].text.includes("five"));
  const topic = { i: "Checks on Courts", k: "judicial_check" };
  const d = utahTopicDetails(p, topic, "Section 2. Adds two Utah Supreme Court seats.", "enacted", effectOk);
  assert.equal(d.l, "Increases the Utah Supreme Court to seven justices.");
  assert.equal(d.r, "Sec. 2");
  assert.equal(decodeURIComponent(d.u.split("#:~:text=")[1]), "Section 2,");
  const district = utahTopicDetails(p, { i: "District court judges", k: "district_judges" }, "Increases district court judges.", "enacted", effectOk);
  assert.equal(district.r, "Sec. 1");
  assert.match(district.l, /district court judges/);
});

await test("generator saves records, drops bills without official text, and is stable", async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "utah-enrolled-test-"));
  const warn = console.warn;
  try {
    fs.mkdirSync(path.join(tmp, "db"));
    const write = (f, v) => fs.writeFileSync(path.join(tmp, f), JSON.stringify(v));
    const historical = { s: "2020GS", n: "H.B. 1", t: "Historical bill", c: "utah house", m: [{ i: "History", k: "history", u: "https://le.utah.gov/~2020/bills/static/HB0001.html" }] };
    write("db/bill-docs.json", { docs: { "2020GS|H.B. 1": historical } });
    write("db/bill-record.json", { records: { "2020GS|H.B. 1": { src: historical.m[0].u, a: [] } } });
    const fresh = () => ({
      "2020GS|H.B. 1": structuredClone(historical),
      "2025S2|H.B. 2001": { s: "2025S2", n: "H.B. 2001", t: "Public Sector Labor Union Modification", c: "utah house", m: [{ i: "Union Rights", k: "union_rights" }] },
      "2026GS|H.B. 2": { s: "2026GS", n: "H.B. 2", t: "Introduced only", c: "utah house", m: [{ i: "Other", k: "other" }] },
    });
    const requested = [];
    const download = async (u) => {
      requested.push(u);
      if (u === "https://le.utah.gov/data/2025S2/HB2001.json") return JSON.stringify({
        billVersionList: [{ activeVersion: true, billDocs: [{ fileType: "Enrolled", url: "/Session/2025S2/bills/enrolled/HB2001.xml" }] }],
        actionHistoryList: [
          { actionDate: "2025-12-09", description: "House/ 1st reading (Introduced)", actionCode: "H" },
          { actionDate: "2025-12-10", description: "Governor Signed", actionCode: "" },
        ],
      });
      if (u === repealUrl) return repeal;
      if (u === "https://le.utah.gov/data/2026GS/HB0002.json") return JSON.stringify({ actionHistoryList: [], billVersionList: [
        { billDocs: [{ fileType: "Introduced", url: "/Session/2026/bills/introduced/HB0002.xml" }] },
      ] });
      if (u === "https://le.utah.gov/~2026/bills/static/HB0002.html") return "<html>No enrolled text</html>";
      throw new Error("Unexpected download: " + u);
    };
    console.warn = () => {};
    await collectUtahSources(tmp, fresh(), download);
    const records = JSON.parse(fs.readFileSync(path.join(tmp, "db/bill-record.json"))).records;
    assert.equal(records["2025S2|H.B. 2001"].src, "https://le.utah.gov/~2025S2/bills/static/HB2001.html");
    assert.ok(!requested.some((u) => u.includes("HB0001") || u.includes("/introduced/")));
    const apply = () => {
      const docs = fresh();
      applyUtahSources(docs, tmp, records, { published: [] }, (doc, s, n, rec) => {
        doc.st = "enacted"; doc.sl = "Enacted"; doc.rs = rec.src;
        doc.h = rec.a.map((a) => ({ d: a.d, a: a.s, x: a.x }));
      }, effectOk);
      return docs;
    };
    const docs = apply();
    assert.deepEqual(Object.keys(docs).sort(), ["2020GS|H.B. 1", "2025S2|H.B. 2001"]);
    assert.deepEqual(docs["2020GS|H.B. 1"], historical);
    assert.deepEqual(auditBillDoc("2025S2|H.B. 2001", docs["2025S2|H.B. 2001"], { records }).flags, []);
    assert.match(readUtahSources(tmp).missing["2026GS|H.B. 2"].reason, /No official enrolled text/);
    write("db/bill-docs.json", { docs });
    assert.deepEqual(apply(), docs);

    const before = fs.readFileSync(path.join(tmp, "db/utah-enrolled-bills.json"), "utf8");
    await assert.rejects(collectUtahSources(tmp, fresh(), async () => { throw new Error("network outage"); }), /network outage/);
    assert.equal(fs.readFileSync(path.join(tmp, "db/utah-enrolled-bills.json"), "utf8"), before);
  } finally {
    console.warn = warn;
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

await test("verifier accepts and reads official Utah enrolled XML only from official URLs", async () => {
  assert.equal(isUtahEnrolledXml(courtsUrl + "#:~:text=Section%202,"), true);
  assert.equal(isUtahEnrolledXml("https://le.utah.gov/~2024/bills/xmlEnrolled/HB0412.xml"), true);
  for (const u of [
    "https://le.utah.gov/~2026/bills/static/SB0134.html/extra.xml",
    "https://le.utah.gov/Session/2026/bills/introduced/SB0134.xml",
    "https://example.com/Session/2026/bills/enrolled/SB0134.xml",
    "https://le.utah.gov.example.com/Session/2026/bills/enrolled/SB0134.xml",
  ]) assert.equal(isUtahEnrolledXml(u), false, u);
  const doc = { s: "2026GS", n: "S.B. 134", c: "utah senate", t: "Court Amendments",
    m: [{ i: "Checks on Courts", k: "judicial_check", l: "Increases the Utah Supreme Court to seven justices.", r: "Sec. 2", u: courtsUrl + "#:~:text=Section%202," }] };
  assert.deepEqual(await resolveOfficialTextUrl("2026GS|S.B. 134", doc), { url: courtsUrl, format: "utah" });
  const flags = auditBillDoc("2026GS|S.B. 134", doc).flags.map((f) => f.kind);
  assert.ok(!flags.includes("non_text_source_url"));
  assert.ok(!flags.includes("missing_section_anchor"));
  const live = await verifyBillLive("2026GS|S.B. 134", doc, async () => new Response(courts, { status: 200 }));
  assert.equal(live.citationsValid, true, JSON.stringify(live));
  const overview = structuredClone(doc);
  overview.m[0].u = "https://le.utah.gov/~2026/bills/static/SB0134.html";
  overview.m[0].u = "https://le.utah.gov/data/2026GS/SB0134.xml";
  assert.ok(auditBillDoc("2026GS|S.B. 134", overview).flags.some((f) => f.kind === "non_text_source_url"));
});

await test("published bills built from enrolled text retain official records and citations", () => {
  const sources = readUtahSources(ROOT);
  const docs = JSON.parse(fs.readFileSync(path.join(ROOT, "db/bill-docs.json"))).docs;
  const records = JSON.parse(fs.readFileSync(path.join(ROOT, "db/bill-record.json"))).records;
  for (const [key, source] of Object.entries(sources.bills)) {
    const doc = docs[key];
    assert.ok(doc, key);
    assert.equal(source.kind, "enrolled", key);
    assert.deepEqual(auditBillDoc(key, doc, { records }).flags, [], key);
    for (const x of doc.m) {
      assert.equal(x.u.split("#")[0], source.url, key);
      const sec = source.sections.find((s) => x.r === "Sec. " + s.n);
      assert.ok(sec, key + " " + x.r);
    }
  }
  for (const key of Object.keys(sources.missing)) assert.equal(docs[key], undefined, key);
});

console.log("✓ test-utah-enrolled-bills: " + passed + " passed");
