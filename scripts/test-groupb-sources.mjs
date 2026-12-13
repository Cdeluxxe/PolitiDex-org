#!/usr/bin/env node
// test-groupb-sources.mjs — 2026-12-13 Group B sources (FOCUS_LIST_SOURCES_GROUPB in
// netlify/lib/raw-ingest-source-types.mjs): official pages for focus-list Group B people who had zero stance cards.
//   · the list exists, has 12 rows for exactly the six people it names, and is merged into FOCUS_LIST_SOURCES;
//   · every person is in Group B of db/priority-people.json and has a roster row;
//   · every row is a clean https page on an official .gov host or the candidate's own campaign site, counts as a
//     campaign or official page, and sits once in the person's roster row;
//   · mixed-speaker transcripts, third-person Beshear pages and blocked hosts are not in the list.
import fs from "node:fs";
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log("  ✗ " + m); } };
const _log = console.log; console.log = () => {};
const types = await import("../netlify/lib/raw-ingest-source-types.mjs");
const core = await import("../netlify/lib/raw-ingest-core.mjs");
const locker = await import("../netlify/lib/evidence-locker-core.mjs");
console.log = _log;

const G = types.FOCUS_LIST_SOURCES_GROUPB;
const PIDS = ["zohran_mamdani", "mehmet_oz", "kelly_loeffler", "ratcliffe", "frederick_haynes", "kim_reynolds"];
const HOSTS = {
  zohran_mamdani: ["www.nyc.gov"], mehmet_oz: ["www.cms.gov"], kelly_loeffler: ["www.sba.gov"],
  ratcliffe: ["www.cia.gov"], frederick_haynes: ["www.haynesforcongress.com"], kim_reynolds: ["governor.iowa.gov"],
};
const prio = JSON.parse(fs.readFileSync(new URL("../db/priority-people.json", import.meta.url), "utf8"));
const groupB = new Set((prio.groups?.B?.people || []).map((p) => (typeof p === "string" ? p : p.pid)));

console.log("── Group B sources, 2026-12-13");
ok(Array.isArray(G) && G.length === 12, "Group B list exists with 12 rows (" + (G || []).length + ")");
ok(types.FOCUS_LIST_SOURCES_GROUPB_CHECKED === "2026-12-13", "check date recorded");
ok((G || []).every((s) => types.FOCUS_LIST_SOURCES.includes(s)), "every Group B row is merged into FOCUS_LIST_SOURCES");
ok((G || []).every((s) => PIDS.includes(s.politician_id)) && PIDS.every((pid) => (G || []).some((s) => s.politician_id === pid)), "lists exactly the six people it names");
for (const pid of PIDS) {
  ok(groupB.has(pid), pid + ": is in Group B of the focus list");
  ok(core.ROSTER.some((r) => r.politician_id === pid), pid + ": is on the roster");
  const rows = (G || []).filter((s) => s.politician_id === pid);
  ok(rows.length >= 1 && rows.length <= 3, pid + ": 1 to 3 pages (" + rows.length + ")");
  ok(rows.every((s) => HOSTS[pid].includes(new URL(s.url).hostname)), pid + ": every page is on the expected official or campaign host");
}
for (const s of G || []) {
  const u = new URL(s.url);
  ok(u.protocol === "https:" && !/[?#]/.test(s.url), s.url + ": clean https url");
  ok(!s.box_blocked && !s.source_class, s.url + ": plain page row");
  ok(/^(official|campaign) /.test(s.source_type), s.url + ": labelled official or campaign");
  ok(locker.isCampaignOrOfficial(s.source_type, s.url), s.url + ": counts as a campaign or official page");
  ok(typeof s.found_on === "string" && s.found_on.length > 0, s.url + ": found_on recorded");
  const r = core.ROSTER.find((x) => x.politician_id === s.politician_id);
  ok((r?.sources || []).filter((x) => x.url === s.url).length === 1, s.url + ": once in " + s.politician_id + "'s roster row");
}
ok(!(G || []).some((s) => /transcript--|CHRG-|DCPD-|governor\.ky\.gov|web\.archive\.org|mn\.gov/.test(s.url)), "mixed-speaker transcripts, third-person Beshear pages, archive snapshots and unloadable Walz pages are left out");
ok(new Set((G || []).map((s) => s.url)).size === (G || []).length, "no Group B page is listed twice");
ok(new Set(types.FOCUS_LIST_SOURCES.map((s) => s.url)).size === types.FOCUS_LIST_SOURCES.length, "no URL listed twice in FOCUS_LIST_SOURCES");

console.log("\n" + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
