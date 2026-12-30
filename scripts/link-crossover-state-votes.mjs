#!/usr/bin/env node
// Links sitting state legislators who are profiled as candidates for another
// office (Colt, Dec 29, 2026), the same way the Louisiana crossovers are linked:
// their stored 'members' rows are copied into each roll's 'v' map, and
// cmp-data.js names the seat in heldOffice / heldDistrict while the display
// office stays the candidacy. Each state's build calls linkCrossovers before
// writing; run this directly to apply it to the stored files.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const CROSSOVERS = {
  md: [{ id: "adrian_boafo", state: "Maryland", office: "U.S. House Candidate (MD-5)", heldOffice: "Maryland State Delegate", heldDistrict: "HD 23", seats: [{ key: "H:Boafo" }] }],
  or: [
    { id: "david_smith", state: "Oregon", office: "U.S. Senate Candidate", heldOffice: "Oregon State Senator", heldDistrict: "SD 1", seats: [{ key: "S:Smith DB" }] },
    { id: "christine_drazan", state: "Oregon", office: "Governor Candidate", heldOffice: "Oregon State Senator", heldDistrict: "SD 26", seats: [{ key: "H:Drazan", session: "2025" }, { key: "S:Drazan", session: "2026" }] },
  ],
  sc: [
    { id: "wes_climer", state: "South Carolina", office: "U.S. House Candidate (SC-5)", heldOffice: "South Carolina State Senator", heldDistrict: "SD 5", seats: [{ key: "S:Climer, Wes" }] },
    { id: "jermaine_johnson", state: "South Carolina", office: "Governor Candidate", heldOffice: "South Carolina State Representative", heldDistrict: "HD 52", seats: [{ key: "H:Johnson, Jermaine L., Sr." }] },
  ],
};
export function crossoverCode(c, r) {
  const s = c.seats.find((x) => r.c === x.key[0] && (!x.session || String(r.s) === x.session) && x.key in (r.members || {}));
  return s ? r.members[s.key] : undefined;
}
export function loadCmp(root = ROOT) {
  const sb = { window: {} }; sb.window.window = sb.window;
  vm.runInNewContext(fs.readFileSync(path.join(root, "cmp-data.js"), "utf8"), sb);
  return sb.window.CMP_DATA || sb.CMP_DATA;
}
const NOTE = "Sitting state legislator profiled as a candidate; linked into 'v' so the profile gets the State record (Colt, Dec 29, 2026).";
export function linkCrossovers(st, votes, audit, cmp = loadCmp()) {
  const list = audit.candidateProfilesOnRollCalls || audit.crossoverCandidates;
  for (const c of CROSSOVERS[st]) {
    const p = cmp[c.id];
    if (!p || p.state !== c.state || !p.candidate || p.office !== c.office) throw new Error("Candidate profile changed: " + c.id);
    if (p.heldOffice !== c.heldOffice || p.heldDistrict !== c.heldDistrict) throw new Error("heldOffice/heldDistrict missing: " + c.id);
    let n = 0;
    for (const r of votes.rolls) {
      const code = crossoverCode(c, r);
      if (!code) continue;
      r.v = { ...r.v, [c.id]: code };
      n++;
    }
    if (!n) throw new Error("No stored rows for " + c.id);
    const a = list.find((x) => (x.id || x.politicianId) === c.id);
    if (!a) throw new Error("No audit entry for " + c.id);
    Object.assign(a, { heldOffice: c.heldOffice, heldDistrict: c.heldDistrict, linked: true, linkedRollCalls: n, note: NOTE });
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const cmp = loadCmp();
  for (const st of Object.keys(CROSSOVERS)) {
    const vf = path.join(ROOT, "db/" + st + "-legislature-votes.json"), af = path.join(ROOT, "db/" + st + "-legislature-audit.json");
    const v = JSON.parse(fs.readFileSync(vf, "utf8")), a = JSON.parse(fs.readFileSync(af, "utf8"));
    linkCrossovers(st, v, a, cmp);
    fs.writeFileSync(vf, JSON.stringify(v, null, 1) + "\n");
    fs.writeFileSync(af, JSON.stringify(a, null, 1) + "\n");
  }
  console.log("linked crossover state votes");
}
