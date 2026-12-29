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
ok(/fourteen Core National Issues/.test(visible), "says fourteen Core National Issues");
const coreCount = (readFileSync(new URL("../alignment-tool.js", import.meta.url), "utf8").match(/\{ key: '[a-z_]+', label: '[^']+',\s*\n\s*blurb:/g) || []).length;
ok(coreCount === 14, "alignment-tool.js has 14 core issues (got " + coreCount + ")");
ok((visible.match(/<span class="text-gold-400 font-700">\d+\.<\/span>/g) || []).length === 14, "the core issue grid lists 14");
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
// Equal weights (Dec 10, Colt OK): tracked promise, stated position and branding all count 1x.
ok(w("pledge") === 1 && w("position") === 1 && w("branding") === 1, "word-action.js weights are tracked promise 1, stated position 1, branding 1");
ok(!/Counts (most|more|least)/.test(wa), "word-action.js has no 'Counts most / more / least' tier wording");
ok(!/tracked promise ×3|stated position ×2|branding ×1/i.test(visible), "About: no x3 / x2 / x1 tier weights");
ok(!/counts less than a stated position|counts more\. A signature|Only a tracked promise[^.]*counts more/.test(visible), "About: no tier says one kind of word counts more or less");
ok(/Every promise, position and campaign issue counts the same/.test(visible), "About: says every promise, position and campaign issue counts the same");
ok(!/counting 3×|counted 2×|counted 1×|the lightest word there is|heaviest/.test(wa + learn), "word-action.js and pdx-learn.js do not rank kinds of word");
ok(/tier = 'position';/.test(wa) && !/promoted \? 'pledge'/.test(wa), "stated positions are never moved up to the pledge tier");
// "The number" card: the percentage is the average of each tested issue's own
// alignment score (word-action.js exactTopicPct), labelled on the five-tier ladder.
const numCard = (visible.match(/>The number<\/div>\s*<p[^>]*>([\s\S]*?)<\/p>/) || [])[1] || "";
ok(numCard.length > 0, "About: 'The number' card found");
ok(!/weighted average|weighted mean|outcome score/i.test(visible), "About: no 'weighted average' / 'outcome score' wording for the percentage");
ok(!/moves the number more/.test(visible), "About: no claim that a deeper record moves the number more");
// Dec 28 (Colt): topic scores use each topic's actual match percentage, and the
// five-tier ladder labels every score. "Mixed counts half" is gone.
ok(/average of each tested issue&#39;s own alignment score/.test(numCard) && /every tested issue counting equally/.test(numCard), "About: 'The number' says the percentage is the average of each tested issue's own alignment score");
ok(/85–100% Backed up/.test(numCard) && /70–84% Mostly backs it up/.test(numCard) && /50–69% Mixed record/.test(numCard) && /30–49% Mostly contradicts/.test(numCard) && /0–29% Says one thing, does another/.test(numCard), "About: 'The number' lists the five-tier ladder");
ok(!/count half|count in full|count zero/i.test(visible), "About: no 'Mixed counts half' / full / zero wording remains");
ok(/Every item counts the same/.test(numCard) && /each separate idea in a bill is mapped to its topic and counts 1/.test(numCard) && /one bill can count more than once on the same topic/.test(numCard) && !/3×|count up to/.test(numCard), "About: 'The number' says every item counts the same, each separate idea in a bill counts 1 on its topic, and names no multiplier");
ok(/function exactTopicPct\(tested\)[\s\S]*?Math\.max\(0, Math\.min\(100, sc\)\) \* fw/.test(wa), "word-action.js exactTopicPct averages each tested topic's own score");
ok(/var pct = publishable \? exactTopicPct\(tested\) : null;/.test(wa), "word-action.js read() uses the exact per-topic average (exactTopicPct), not applied weights");
// Limited record (#1514, merged): small records still show their number, labeled.
ok(/only 1 tested item still shows its number, labeled <strong[^>]*>Limited record<\/strong>, as an early read, not a full grade/.test(numCard), "About: 'The number' says 1-2 item profiles still show a labeled Limited record, an early read not a full grade");
ok(/Small records are labeled, not hidden/.test(visible) && /Limited record: based on 1 item/.test(visible) && /early read, not a full grade/.test(visible), "About: Limited record card says small records still show a labeled number, an early read not a full grade");
ok(/return 'Limited record: based on ' \+ n \+ ' item'/.test(wa), "word-action.js limited label is 'Limited record: based on N item(s)'");
console.log(fail ? `✗ about methodology: ${fail} failed, ${pass} passed` : `✓ about methodology: all ${pass} assertions passed`);
process.exit(fail ? 1 : 0);
