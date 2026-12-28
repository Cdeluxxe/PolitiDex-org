// Regression: the "Read the Spotlight" button on a /stances issue detail must open
// a spotlight whose PRIMARY issue is that issue, never one that only lists it as a
// secondary key. "Expand Healthcare Access" (healthcare) used to open the Veterans
// spotlight because veterans lists healthcare as a community key and sits earlier.
import fs from "node:fs";
import vm from "node:vm";

let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) { pass++; console.log("  ✓ " + msg); } else { fail++; console.log("  ✗ " + msg); } };
const read = (f) => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");

const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(read("spotlight-index.js"), ctx);
const S = ctx.window.PDXSpotlight;

// Same selection rule stance-library.js applies to the button.
function pick(key) {
  const hits = S.forIssueKey(key) || [];
  return hits.find((h) => h && h.primaryIssueKey === key) || null;
}

const lib = read("stance-library.js");
ok(lib.includes("hits[hi].primaryIssueKey === issueKey"), "stance-library.js picks the spotlight whose primary issue is this key");
ok(!/spot = \(SA\.forIssueKey\(issueKey\) \|\| \[\]\)\[0\]/.test(lib), "stance-library.js no longer takes the first forIssueKey hit blindly");

const hc = S.forIssueKey("healthcare") || [];
ok(hc.length > 0 && hc[0].slug.startsWith("veterans-military"), "precondition: raw forIssueKey('healthcare') lists the Veterans spotlight first (secondary mention)");
const hcPick = pick("healthcare");
ok(!hcPick || hcPick.primaryIssueKey === "healthcare", "Expand Healthcare Access never routes to a spotlight about another issue" + (hcPick ? " (" + hcPick.slug + ")" : " (no primary spotlight, button hidden)"));

// Every issue key that has a primary spotlight resolves to one of its primary spotlights.
const rows = S.list();
const primaries = [...new Set(rows.map((r) => r.primaryIssueKey).filter(Boolean))];
const wrong = primaries.filter((k) => { const p = pick(k); return !p || p.primaryIssueKey !== k; });
ok(wrong.length === 0, "every key with a primary spotlight routes to it (" + primaries.length + " keys)" + (wrong.length ? ": " + wrong.join(", ") : ""));

// Keys that only appear as secondary mentions never route to an unrelated spotlight.
const all = new Set();
rows.forEach((r) => [r.primaryIssueKey].concat(r.communityIssueKeys || [], r.standsIssueKeys || []).forEach((k) => k && all.add(k)));
const secondaryOnly = [...all].filter((k) => !primaries.includes(k));
const badSecondary = secondaryOnly.filter((k) => pick(k));
ok(badSecondary.length === 0, "secondary-only keys hide the button instead of opening another issue's spotlight (" + secondaryOnly.length + " keys)");

console.log((fail ? "✗" : "✓") + " stances spotlight link: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
