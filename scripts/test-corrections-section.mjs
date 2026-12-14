// Corrections section guard (Dec 2026): the About page has a #corrections
// section with a "Report an error" link to an existing contact path, and a
// corrections log whose entries each carry a date, what was wrong and what changed.
// Reads about.html only.
import { readFileSync } from "node:fs";
let fail = 0, pass = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log("  ✗ " + m); } };
const about = readFileSync(new URL("../about.html", import.meta.url), "utf8");
const legal = readFileSync(new URL("../legal-contact.js", import.meta.url), "utf8");

ok((about.match(/id="corrections"/g) || []).length === 1, "exactly one id=\"corrections\" anchor");
const start = about.indexOf('<section id="corrections"');
const end = start >= 0 ? about.indexOf("</section>", start) : -1;
ok(start >= 0 && end > start, "corrections <section> exists");
const sec = start >= 0 ? about.slice(start, end) : "";
const visible = sec.replace(/<!--[\s\S]*?-->/g, "");

ok(about.indexOf('<section id="methodology"') < start, "corrections section comes after the methodology section");
ok(/<h2[^>]*>CORRECTIONS<\/h2>/.test(visible), "section has the Corrections heading");
ok(/If something on PolitiDex is wrong/.test(visible), "plain intro is present");
ok(/official public record/.test(visible) && /list the fix/.test(visible), "intro says we check against the official record and list the fix");

// Report an error: mailto to the site's existing public contact address.
const link = (visible.match(/<a[^>]*id="report-error"[^>]*>[\s\S]*?<\/a>/) || [""])[0];
ok(link.length > 0, "Report an error link exists");
ok(/Report an error/.test(link), "link is labeled Report an error");
const href = (link.match(/href="([^"]+)"/) || [])[1] || "";
const email = (legal.match(/PDX_LEGAL_EMAIL\s*=\s*"([^"]+)"/) || [])[1] || "";
ok(email.length > 0, "legal-contact.js names the public contact address");
ok(href.startsWith("mailto:" + email), "Report an error goes to the existing contact address (" + href + ")");
ok(/subject=Correction/i.test(decodeURIComponent(href)), "Report an error email subject starts with Correction");
ok(visible.includes('href="#m-corrections"'), "links to the existing corrections policy");

// Log.
const logStart = visible.indexOf('<ol id="corrections-log"');
ok(logStart >= 0, "corrections log list exists");
ok(/Corrections log/.test(visible), "log has a heading");
const log = logStart >= 0 ? visible.slice(logStart, visible.indexOf("</ol>", logStart)) : "";
const items = log.split(/<li[\s>]/).slice(1);
ok(items.length >= 5 && items.length <= 10, "log has 5 to 10 entries (got " + items.length + ")");
const dates = [];
items.forEach((li, i) => {
  const d = (li.match(/<time datetime="(\d{4}-\d{2}-\d{2})"/) || [])[1];
  ok(!!d, "entry " + (i + 1) + " has a machine-readable date");
  ok(/What was wrong:/.test(li) && /What we changed:/.test(li), "entry " + (i + 1) + " says what was wrong and what changed");
  if (d) dates.push(d);
});
ok(dates.every((d, i) => i === 0 || dates[i - 1] >= d), "log is newest first");

// Sources live in an HTML comment, not in the visible page.
const comments = (sec.match(/<!--[\s\S]*?-->/g) || []).join("\n");
ok(/PR #\d+/.test(comments), "entry sources (PR numbers) are recorded in an HTML comment");
ok(!/PR #\d+/.test(visible) && !/github\.com/.test(visible), "no PR or commit refs shown on the page");

// Neutral wording, same banned list as the About methodology guard.
ok(!/Republicans|Democrats|Libertarians|bipartisan|both sides of the aisle|Utah-first|\bequity\b/i.test(visible), "no party names, 'bipartisan' or banned wording");

console.log(`corrections section: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
