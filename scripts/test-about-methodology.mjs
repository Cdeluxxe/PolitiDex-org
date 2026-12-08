// About page guard: methodology v1.4 is consistent, party-neutral, and does not
// promise what the site does not do. Reads about.html and mandate.html only.
import { readFileSync } from "node:fs";
let fail = 0, pass = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log("  ✗ " + m); } };
const about = readFileSync(new URL("../about.html", import.meta.url), "utf8");
const mandate = readFileSync(new URL("../mandate.html", import.meta.url), "utf8");
const visible = about.replace(/<!--[\s\S]*?-->/g, "").replace(/<style[\s\S]*?<\/style>/g, "").replace(/<script[\s\S]*?<\/script>/g, "");

ok(/\(v1\.4\)/.test(about) && /Methodology <a[^>]*>v1\.4/.test(about), "page and footer say v1.4");
ok(/\| v1\.4 +\| Dec 2026/.test(about), "markdown changelog has the v1.4 row");
for (const id of ["m-sides", "m-batches", "m-money", "m-lobbying", "m-mandate"]) {
  ok(about.includes(`id="${id}"`) && about.includes(`href="#${id}"`), `${id} section and jump link exist`);
}
ok(!/twelve Core National Issues/.test(visible.replace(/It said twelve before\./, "").replace(/and twelve Core National Issues\./, "")), "no 'twelve Core National Issues' claim");
ok(/thirteen Core National Issues/.test(visible), "says thirteen Core National Issues");
const coreCount = (readFileSync(new URL("../alignment-tool.js", import.meta.url), "utf8").match(/\{ key: '[a-z_]+', label: '[^']+',\s*\n\s*blurb:/g) || []).length;
ok(coreCount === 13, "alignment-tool.js has 13 core issues (got " + coreCount + ")");
ok((visible.match(/<span class="text-gold-400 font-700">\d+\.<\/span>/g) || []).length === 13, "the core issue grid lists 13");
ok(!/83\.8%/.test(visible) && !/rounded to 78%/.test(visible), "the retired-formula math slip is gone");
ok(!/real time as new submissions/i.test(visible) && !/Scores update in real time/i.test(visible), "no real-time-submissions claim");
ok(!/Republicans|Democrats|Libertarians|bipartisan|both sides of the aisle|Utah-first|\bequity\b/i.test(visible), "no party names, 'bipartisan' or banned wording in visible About text");
ok(/Bill Sides/.test(visible) && /One side per bill per topic/.test(visible), "bill sides section says one side per bill per topic");
ok(/Lobbying reports that name this bill/.test(visible), "lobbying section names the live bill-page heading");
ok(!/bipartisan/i.test(mandate), "mandate.html has no Bipartisan tag or word");
ok(!/both parties|not a partisan issue/i.test(mandate), "mandate.html has no both-parties / partisan line");

// Word vs Action tiers (Dec 7, #1491): every stated position weighs the same,
// however it is worded; only a tracked promise in the promise list sits in the
// pledge tier. The About page must not bring back the old "Pledge ×3 = explicit
// commitment" claim.
const wa = readFileSync(new URL("../word-action.js", import.meta.url), "utf8");
const learn = readFileSync(new URL("../pdx-learn.js", import.meta.url), "utf8");
ok(!/Pledge <span[^>]*>×3<\/span>/.test(about), "About: no 'Pledge ×3' tier card");
ok(!/An explicit commitment in their own words/.test(about + wa), "no 'explicit commitment in their own words' pledge gloss");
ok(!/promoted to the pledge tier/.test(about), "About: no 'promise promoted to the pledge tier'");
ok(!/formal commitment outranks/.test(about), "About: no 'formal commitment outranks' line");
ok(/Every stated position counts the same, however it is worded/.test(visible), "About: says every stated position counts the same");
ok(!/weighted by how firmly/.test(wa + learn), "profile help text no longer says 'weighted by how firmly it was said'");
const w = (k) => { const m = wa.match(new RegExp(k + ":\\s*\\{[^}]*weight:\\s*(\\d+)")); return m ? Number(m[1]) : NaN; };
ok(w("pledge") === 3 && w("position") === 2 && w("branding") === 1, "word-action.js weights are tracked promise 3, stated position 2, branding 1");
ok(/tier = 'position';/.test(wa) && !/promoted \? 'pledge'/.test(wa), "stated positions are never moved up to the pledge tier");
console.log(fail ? `✗ about methodology: ${fail} failed, ${pass} passed` : `✓ about methodology: all ${pass} assertions passed`);
process.exit(fail ? 1 : 0);
