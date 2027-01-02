// ─────────────────────────────────────────────────────────────────────────────
// share-preview — give every shared PolitiDex link its own unfurl
// ─────────────────────────────────────────────────────────────────────────────
// (SINCE WRITING: the app is several documents, not one — index.html, person.html,
// issue.html, spotlight.html, bill.html and the rooms. The mechanism below is unchanged and unaffected;
// it rewrites the head of whatever context.next() returns. See config at the
// bottom of this file.)
//
// The whole app is one index.html with one set of static Open Graph tags, so a
// pasted link to a profile, an Issue Spotlight, a bill, a ranking or a receipt has
// always unfurled as the same generic homepage card. Social scrapers do not run
// JavaScript, so the client-side meta updates the app already performs (see the
// Spotlight's setMeta) are invisible to them. The only place left to fix it is the
// edge, before the document is served.
//
// This function rewrites the HEAD for links it recognises, and does three other
// things worth naming:
//
//   1. It leaves ?views= links alone. stance-share.ts owns those and is unchanged.
//   2. It FAILS OPEN. Every unknown link, every timeout, every unexpected throw
//      returns the page exactly as it was. A preview is a nicety; the page is not.
//   3. It is the one exception to (2): a /vote/… address we can positively
//      identify as wrong gets an honest 404 instead of a silent homepage. Those
//      links used to be rewritten to index.html and quietly show the front page,
//      which is the one outcome worse than a dead link — a reader believes they
//      followed a citation and lands somewhere that looks fine.
//
// Hash links keep working untouched. Where a surface's deep link lives in the hash
// (#bill/…, #receipt=…, #issue=…) — invisible to any server — the share button now
// emits a query-string equivalent instead, and share-links.js turns it back into
// the very same hash on arrival. Nothing downstream of the hash changed.
import type { Context, Config } from "@netlify/edge-functions";
import {
  parseTarget,
  resolveTarget,
  pageTitle,
  stripPartyTag,
  canonicalPath,
  billDocPath,
  topicBillsForDoc,
  positionsPhrase,
  squeeze,
  type Resolved,
  type RecordLine,
  type BillDoc,
} from "../lib/share-target.ts";
import { installBillPagesReader } from "../lib/bill-pages-reader.ts";
import { searchMeta, T } from "../lib/search-meta.ts";
import { loadPersonShard, loadIssueShard, personSummary, issueSummary, personJsonLd, issueJsonLd, billJsonLd, injectSummary, injectJsonLd } from "../lib/seo-crawl.ts";
import shareIndex from "../../db/share-index.json" with { type: "json" };
import { compactVisibleFrom, groupHistory } from "../lib/bill-history-milestones.ts";
import { NO_RECORDED_VOTE_LINE, NO_RECORDED_VOTE_WHY, noRecordedVoteNotes } from "../lib/bill-no-recorded-vote.ts";
import { topicLinesFrom, uniqueTopicItems } from "../lib/bill-topic-line.ts";
import { statusMotion, stepMotion, stanceOf, MOTION_WORD, STANCE_WORD, extractVoteTally, headlineTallies } from "../lib/bill-timeline-stance.mjs";
import { isBillTextUrl, isUtahEnrolledXml, sourceLinkLabel } from "../lib/bill-section-link.mjs";

// /b/ addresses the snapshot does not hold are also looked up among the bill
// pages the scheduled bill job generates (Blobs "bill-pages").
installBillPagesReader();

// A person file's own address. Only this shape gets a crawl block: /p/<pid> is the
// canonical person address, and the ?p= form is a query on some other surface.
const PERSON_PATH = /^\/p\/([A-Za-z0-9_]+)\/?$/;
// The Issue File address. /issue/<slug> is a Spotlight and is already handled
// as kind "spotlight"; this pattern must not also catch it.
const TOPIC_PATH = /^\/i\/([A-Za-z0-9_-]+)\/?$/;
// A bill document's own address: /b/<sitting>/<number>, or /b/<number> cited
// alone. Served by bill.html (netlify.toml), and the only shape whose BODY this
// function writes a bill into. ?bill= on the front page is a query on another
// document and gets a head, never a body.
const BILL_DOC_PATH = /^\/b\/.+/;

// ── The one public origin ───────────────────────────────────────────────────
// The www host: the one Google has indexed, the one the apex 301s to, and the one
// every <loc> in sitemap.xml is spelled with. Hardcoded rather than taken from the
// request, and that is the whole point of the constant.
//
// WHAT THIS REPLACED, AND WHY IT MATTERED. The canonical and og:url below used to
// be built from `url.origin` — the host that happened to serve the request. Every
// address this function touches is reachable on at least three hosts: www, the
// apex (which 301s), and politidex-org.netlify.app plus a per-deploy preview
// subdomain, all of which answer 200. So /p/aaron_ford served off the netlify.app
// host declared ITSELF canonical there, and the same record served off www
// declared itself canonical on www. That is not one record with one address; it is
// the same record telling a crawler it lives in two places, each copy vouching
// for the host it arrived on. A search engine resolves that by picking one and
// dropping the rest — which is the shape of "~1,200 URLs discovered, almost no
// /p/ indexed". A self-canonical on a preview host is the same bug with a worse
// blast radius: it invites an unreleased deploy into the index under its own name.
//
// Pinning it means a /p/ page says "my address is on www" no matter which host
// answered — apex, netlify.app, or a deploy preview. The redirect still does its
// job for readers; the canonical now agrees with the sitemap on all of them.
//
// SCOPE: canonical and og:url ONLY. og:image below stays on the REQUEST origin on
// purpose — it points at this deploy's own /share-og?…&fm=png card, so a preview
// keeps rendering the preview's card rather than fetching production's. An image
// URL is not an identity claim, so it is not a host that has to be pinned.
const ORIGIN = "https://politidex.fyi";

// Escape a value for an HTML double-quoted attribute.
function attr(s: string): string {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function text(s: string): string {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// Replace the content="…" of the FIRST meta tag matching an attribute selector.
// No-op when the tag is absent, so a head reshuffle can never throw.
function setMeta(html: string, sel: "property" | "name", key: string, value: string): string {
  const re = new RegExp(`(<meta\\s+${sel}="${key}"\\s+content=")[^"]*(")`, "i");
  return html.replace(re, `$1${value}$2`);
}

// Point <link rel="canonical"> at the record instead of at the homepage.
//
// index.html hardcodes one canonical href for the whole single-page app, so until
// now every shared record — every profile, Spotlight, roll call, bill, receipt —
// declared itself a duplicate of "/". That is the strongest possible instruction
// to a search engine to index none of them, and it was being sent on pages whose
// title, description and card were all already record-specific.
//
// Attribute order is not guaranteed by anything, so match either way round rather
// than assume rel comes first. As with setMeta, an absent tag is a no-op.
function setCanonical(html: string, href: string): string {
  const withRelFirst = /(<link\s+rel="canonical"\s+href=")[^"]*(")/i;
  if (withRelFirst.test(html)) return html.replace(withRelFirst, `$1${href}$2`);
  const withHrefFirst = /(<link\s+href=")[^"]*("\s+rel="canonical")/i;
  return html.replace(withHrefFirst, `$1${href}$2`);
}

// The rasterised card. Netlify's Image CDN does not convert SVG to PNG, so
// og:image points at /share-og with fm=png and that function returns a real
// image/png (1200×630). The SVG remains available at the same path without fm.
function ogImageUrl(origin: string, ogQuery: string): string {
  const q = ogQuery ? ogQuery + (ogQuery.includes("fm=") ? "" : "&fm=png") : "fm=png";
  return origin + "/share-og?" + q;
}

function applyMeta(html: string, r: Resolved, origin: string, canonical: string): string {
  const seo = searchMeta(r);
  const title = seo ? seo.title : pageTitle(r);
  const tAttr = attr(title);
  const dAttr = attr(seo ? seo.description : r.description);
  const image = ogImageUrl(origin, r.ogQuery);

  html = html.replace(/<title>[^<]*<\/title>/i, `<title>${text(title)}</title>`);
  html = setMeta(html, "property", "og:title", tAttr);
  html = setMeta(html, "property", "og:description", dAttr);
  html = setMeta(html, "property", "og:url", attr(canonical));
  html = setCanonical(html, attr(canonical));
  html = setMeta(html, "property", "og:image", attr(image));
  // Alt text should describe the IMAGE. On a comparison card the image is the two
  // facts, which is exactly what the description now carries — so a screen reader
  // gets the comparison instead of just the name.
  html = setMeta(html, "property", "og:image:alt", r.comparison ? dAttr : tAttr);
  html = setMeta(html, "name", "twitter:title", tAttr);
  html = setMeta(html, "name", "twitter:description", dAttr);
  html = setMeta(html, "name", "twitter:image", attr(image));
  html = setMeta(html, "name", "description", dAttr);
  if (seo) {
    const params = new URLSearchParams(r.ogQuery);
    const id = r.person ? r.person.pid : params.get("slug") || params.get("key") || "";
    const marker =
      '<meta name="pdx-seo" content="' + attr(r.kind) + '" data-id="' + attr(id) +
      '" data-name="' + attr(r.person ? r.person.name : r.title) +
      '" data-title="' + tAttr + '" data-description="' + dAttr +
      '" data-canonical="' + attr(canonical) + '" />';
    html = html.replace(/<meta\s+name="pdx-seo"[^>]*>/i, "");
    html = html.replace(/<\/head>/i, () => marker + String.fromCharCode(10) + "</head>");
  }

  // An article-ish surface still reads best as og:type=website here; leaving the
  // static value alone keeps this rewrite to text the reader actually sees.

  // Tell the client which record this URL is for, so the app can open it without
  // the server needing to know anything about the hash format. Read by
  // share-links.js; absent on links that need no hash (profiles, Spotlights).
  if (r.hash) {
    const boot =
      `<script>window.__PDX_SHARE_TARGET__=${JSON.stringify({ kind: r.kind, hash: r.hash })};</script>`;
    html = html.replace(/<\/head>/i, boot + "</head>");
  }
  return html;
}

// The place, in a sentence rather than in a headline.
//
// The share index caps a person's `state` field at 40 characters, which is right
// for a 1200×630 card headline and wrong here: 43 of the Utah records describe a
// district ("UT District 68 (Vernal, Uintah / Duchesne Counties)") and arrive
// clipped mid-word, sometimes with the opening parenthesis unclosed. In a headline
// that reads as an abbreviation; in a paragraph a crawler will index it reads as a
// defect. So a clipped value is cut back to its last clean boundary — the district
// without its parenthetical, or the last whole word. Nothing is added, and the
// unclipped values (every federal and statewide record) pass through untouched.
function placeText(s: string): string {
  const raw = String(s || "").trim();
  if (!raw.includes("…")) return raw;
  const head = raw.split(" (")[0];
  const base = head && !head.includes("…") ? head : raw.replace(/…$/, "").replace(/\s+\S*$/, "");
  return base.replace(/[\s(,;:·/-]+$/, "").trim();
}

// ── The crawl block ─────────────────────────────────────────────────────────
// WHY A HEAD REWRITE WAS NOT ENOUGH.
//
// /p/lee has carried its own <title>, its own canonical and its own card since
// the rewrite above shipped, and Google still indexes exactly one URL on this
// site. The reason is not the head: it is that the DOCUMENT was the homepage. All
// 757 person addresses served the same ~2.2 MB app shell, byte for byte, with
// nothing in the body that named the person — so a crawler comparing /p/lee to /
// saw two identical documents with different titles and did the only sensible
// thing, which was to keep one of them.
//
// So the body gets a short block that says who this page is about. It is the
// smallest thing that makes the document unique, and every word of it is already
// true of the page it introduces:
//
//   · the NAME, the OFFICE and the STATE — the same three fields the title and
//     the card are built from (INDEX.people). No new roster fetch, no second
//     identity table, and nothing on the anonymous critical path that was not
//     already there.
//   · the FORMAL RECORD named first, because that is what the file leads with.
//   · Word vs Action named as what it is: a narrow integrity check that applies
//     only where a stated position exists.
//   · how many documented positions are on file — the page's own "N positions",
//     curated cards plus pipeline positions on keys the curated list lacks,
//     counted in share-target.ts (positionsOnFile). A count of what the page
//     lists, not a score; omitted when there are none.
//   · up to six lines of the FORMAL RECORD ITSELF (see recordSection below).
//   · a link to the canonical address, so the block is useful to a reader who
//     arrives with JavaScript off rather than being crawler furniture.
//
// WHAT IT DELIBERATELY DOES NOT SAY. No Direction Match figure, no percentage, no
// "Accountability Score", no "complete ballot", no with/against-party tally, no
// party letter — not in the body block, and not in the title or card either.
//
// A PERSON WE CANNOT NAME IS NEVER NAMED. An unknown pid gets the GENERIC block
// instead (genericCrawlBlock below) — a person file with no name, no office, no
// state and zero issue rows. It used to get no block at all, which minted nobody
// and was still one step short: an empty seam at the top of a /p/ document is a
// seam any cache layer can fill with the last person file it happened to hold, and
// that is precisely the defect this pass fixes. An invented name would be worse
// than a duplicate page; another member's record under this pid is worse than
// both.

// ── The formal record, in the body ──────────────────────────────────────────
// A NAME IS NOT A DOCUMENT EITHER. Identity made the 757 person addresses distinct
// from the homepage; it did not make them distinct from each other. Take the name
// out of Mike Lee's block and out of John Curtis's and what is left is the same
// three sentences — so a crawler comparing two person files sees the template, and
// what it has learned is that PolitiDex holds files, not what is in them.
//
// So the block carries the SHAPE OF THE RECORD as well: up to six lines, each one
// a pattern tier and the issue it was read on, plus the two side counts where the
// profile brief already prints them.
//
// WHERE THE WORDS COME FROM. db/share-index.json's personRecord table, baked by
// scripts/gen-crawl-record.mjs, which boots the real consistency.js and reads
// formalPatternIndex.shape() / execRecordSummary.shape() — the same accessors the
// live brief renders from, in the same exec-lane-first precedence, capped and
// ordered the same way (strongest one-sided first, then the splits). There is no
// second pattern engine and no second vocabulary: this function selects strings
// and escapes them. It computes nothing.
//
// AND NOT FROM THE NETWORK. The obvious implementation is to fetch
// /api/voting-record here. That would put a database round trip in front of every
// crawl of every person address, on the one request with no session and no cache
// warmth, to render text that changes when a seed lands — not per request. The
// snapshot costs ~160 KB of static JSON the edge already imports and nothing at
// request time.
//
// THE WALLS, AGAIN, BECAUSE THIS IS THE PART THAT LOOKS LIKE A SCORE. A tier and
// an issue and two integers about one person's own record — never a percentage,
// never a ratio, never a Direction Match or Word-vs-Action figure, never a
// with/against-party tally, never a total across issues, and no arithmetic over
// any of it. "Formal record" is the heading because that is what it is: a record,
// not a grade. The one-sided rows are strong words on purpose ("Strongly opposes")
// and they are the RECORD LANE'S OWN words — the brief prints them on the page
// this block introduces, so a reader who follows the link finds the same sentence.
//
// A PERSON WITH NO READABLE PATTERN GETS NO SECTION. Not an empty list, not "no
// pattern on file" — nothing. 472 of the 800 roster records are offices with no
// roll-call lane (attorneys general, school boards, mayors) or files nobody has
// reviewed yet, and printing our curation gap as a bullet point would read as a
// finding about the person. Their addresses stay name and office, which is what
// Phase A shipped and is still true.
function recordSection(rows: RecordLine[]): string {
  const lines = rows
    .filter((x) => x && x.p && x.i)
    .slice(0, 6)
    .map((x) => {
      // pattern · issue · counts, with the tally dropped where the brief has none
      // to print. Every part is escaped: the issue labels carry "&" and are data,
      // not markup.
      const parts = [x.p, x.i, x.c || ""].filter(Boolean).map(text).join(" · ");
      return `<li>${parts}</li>`;
    });
  if (!lines.length) return "";
  return (
    `<section data-pdx-crawl-record>` +
    `<h2>Formal record</h2>` +
    `<ul>${lines.join("")}</ul>` +
    `</section>`
  );
}

// ── The address the block was written FOR ───────────────────────────────────
// data-pid carries the CANONICAL roster id, which is what the block is about.
// This attribute carries something different and equally necessary: the address
// the document was generated at. /p/mike_lee and /p/lee are one senator, so their
// blocks name the same `lee` — and a client holding a document cannot tell from
// `lee` alone whether that document belongs to the address in its own bar,
// because resolving the alias needs a table the browser has not loaded yet on the
// first paint. The arriving address, stamped verbatim, needs no table: the guard
// at the top of index.html's <body> compares two strings and neutralises the
// block when they differ, so a cache layer that hands over the wrong person's
// document cannot paint that person on somebody else's URL.
const CRAWL_STYLE =
  `<style>#pdx-crawl-person{margin:0;padding:84px 20px 22px;background:#0a0f1e;` +
  `border-bottom:1px solid rgba(255,255,255,0.08);color:#eef4ff;` +
  `font-family:'Barlow',system-ui,-apple-system,'Segoe UI',sans-serif;}` +
  `#pdx-crawl-person h1{margin:0 0 8px;font-size:1.6rem;line-height:1.15;}` +
  `#pdx-crawl-person p{margin:0 0 6px;color:#9fb4d4;font-size:.95rem;line-height:1.5;max-width:70ch;}` +
  `#pdx-crawl-person a{color:#f5c842;}` +
  `#pdx-crawl-person h2{margin:14px 0 6px;font-size:1rem;letter-spacing:.02em;color:#eef4ff;}` +
  `#pdx-crawl-person ul{margin:0 0 6px;padding:0 0 0 18px;color:#c9d8f2;` +
  `font-size:.95rem;line-height:1.55;max-width:70ch;}` +
  `#pdx-crawl-person li{margin:0 0 2px;}` +
  `#pdx-crawl-person[hidden]{display:none !important;}` +`#pdx-crawl-person .pdx-seo-summary{margin:12px 0 0;}` +`#pdx-crawl-person .pdx-seo-summary li{margin:0 0 4px;}` +`#pdx-crawl-person .pdx-seo-summary q{color:#eef4ff;}</style>`;

// A president or governor is judged on executive actions — signed and vetoed
// bills, executive orders, directives — not on votes they never cast. Vice
// presidents and lieutenant governors keep the legislative line.
function crawlRecordNoun(office: string | null | undefined): string {
  const o = String(office || "").toLowerCase();
  const exec = !!o &&
    !/vice[ -]president|lieutenant|lt\.? governor|president of the senate|senate president|president pro/.test(o) &&
    (/\bpresident\b/.test(o) || /\bgovernor\b/.test(o));
  return exec ? "formal executive record on PolitiDex" : "formal voting record on PolitiDex";
}

function personCrawlBlock(r: Resolved, canonical: string, forPath: string): string {
  const who = r.person;
  if (!who || !who.name) return "";
  // office · state · what this page is. Built from the parts that are actually
  // present, so a record with no state does not print a stray separator.
  let noun = crawlRecordNoun(who.office);
  if (T.profileKind(who.office, r.judicial) === "judicial") noun = "judicial record on PolitiDex";
  else if (T.profileKind(who.office, r.judicial) === "executive" && noun !== "formal executive record on PolitiDex") noun = "official record on PolitiDex";
  const line = [stripPartyTag(who.office), placeText(who.state), noun]
    .filter(Boolean)
    .map(text)
    .join(" · ");
  // Empty string when the snapshot holds nothing, and an empty string concatenates
  // to nothing — so the omission needs no branch and cannot half-render.
  const record = recordSection(who.record || []);
  // The position count the page prints ("N positions"), curated plus pipeline,
  // counted in share-target.ts the same way. Omitted when there are none.
  const positions = Number(who.positions) > 0
    ? `<p data-pdx-crawl-positions="${attr(String(who.positions))}">${text(positionsPhrase(Number(who.positions)))}.</p>`
    : "";
  return (
    CRAWL_STYLE +
    `<header id="pdx-crawl-person" data-pdx-crawl-person data-pid="${attr(who.pid)}"` +
    ` data-pdx-crawl-for="${attr(forPath)}">` +
    `<h1>${text(who.name)}</h1>` +
    `<p>${line}</p>` +
    `<p>Person file. Formal record first. Word vs Action is a separate integrity check only where a stated position exists.</p>` +
    positions +
    record +
    `<p><a href="${attr(canonical)}">Open the full file</a></p>` +
    (who.pid === "stephen_miller"
      ? `<p data-pdx-namesake>Looking for <a href="/p/stephen_miller_ut">Stephen Miller, the Utah House District 41 candidate</a>?</p>`
      : who.pid === "stephen_miller_ut"
        ? `<p data-pdx-namesake>Looking for <a href="/p/stephen_miller">Stephen Miller, White House Chief of Staff</a>?</p>`
        : "") +
    `</header>`
  );
}

// ── The person address we hold no record for ────────────────────────────────
// A /p/<pid> that resolves to nobody used to be handed the app shell untouched,
// which was almost right: it printed no name, so it minted nobody. What it also
// did was leave the ONE thing a document at a person address must not leave to
// chance — an empty seam where a crawl header goes. Any cache layer between the
// CDN and the paint (a service worker keyed on the wrong thing, a proxy, a
// restored tab) that hands over some other /p/<pid>'s document lands its header
// in that seam, and the page paints a real senator's office and a real senator's
// record rows on an address that is not theirs.
//
// So the seam is filled, deliberately and generically. This block says only what
// is true of every unresolved person address — that it is a person file, and that
// the record is not on screen yet — and it carries:
//
//   · NO NAME. An id nobody carries must mint nobody, which was already the rule.
//   · ZERO ISSUE ROWS. No <section data-pdx-crawl-record>, no <ul>, no <li>. Not
//     an empty list, and above all not somebody else's list.
//   · NO OFFICE and NO STATE. "U.S. Senator · Utah" on an unknown pid is the exact
//     sentence this whole pass exists to stop.
//   · the same id and the same address stamp as the real block, so the app hides
//     it on a successful open by the same path, and the client-side guard reads it
//     by the same attribute.
//
// It is NOT a 404: person-file.js resolves a handful of retired keys the build-time
// share index does not hold, so an address that looks unresolvable here can still
// open a real file a moment later. "Record still loading" is the honest thing to
// say in that window, and the sentence under it is the honest thing to say if it
// never arrives.
function genericCrawlBlock(forPath: string): string {
  return (
    CRAWL_STYLE +
    `<header id="pdx-crawl-person" data-pdx-crawl-person data-pdx-crawl-generic` +
    ` data-pdx-crawl-for="${attr(forPath)}">` +
    `<h1>Person file</h1>` +
    `<p>Person file · record still loading</p>` +
    `<p>This address names a person file on PolitiDex. If the file does not open, PolitiDex holds no record under this id.</p>` +
    `<p><a href="/">Go to PolitiDex</a></p>` +
    `</header>`
  );
}

// ── The bill document's body ────────────────────────────────────────────────
// WHY THE HEAD WAS NOT ENOUGH, AGAIN. /b/119/H.J.Res.%20131 was in the sitemap and
// every drawer pointed at it, and the server answered it with index.html: the
// bill appeared only after the homepage's JavaScript opened a panel over itself.
// This function rewrote the <head> and left the <body> the homepage's, so a
// crawler comparing that address with "/" read the same 2 MB document under a
// different title — the exact defect the person crawl block fixed for /p/.
//
// The address is its own document now (bill.html), and this is what goes in its
// body, at the one seam bill.html marks for it:
//
//   · the NUMBER, as the record prints it, as the <h1>;
//   · the SITTING in words — "119th Congress", "2024 General Session";
//   · the TITLE the archive stores for the measure;
//   · the ISSUES it is mapped to, one line each: the issue's own label, and
//     under it the effect line stored for that pair — the line the issue drawer
//     prints under the row — where one is. An issue with no stored line is
//     listed bare; a line never sits under an issue it was not stored on. A
//     measure mapped to nothing gets no list and no sentence saying so. Out of
//     db/bill-docs.json, which reads the mapping with later corrections replayed;
//     the panel's chips are untouched;
//   · a link to the canonical address;
//   · and, from the official record, the status (first), origin, sponsors and
//     the key actions — see billStatusLine and its neighbours above. Each
//     history row quotes one action entry as the record prints it; that is the
//     only record text on the page, and it is never a summary.
//
// WHAT IT DELIBERATELY DOES NOT SAY. No scraped text, no score, no percentage,
// no support/oppose direction, no "primary", no weight, no member tally. The
// effect line is what the act did to one issue; how a vote on it reads is the
// panel's business, with its sources beside it.
//   THE ONE SUMMARY IT DOES PRINT. When db/crs-bill-summaries.json holds an
//   official Congressional Research Service summary for a People's Mandate bill,
//   the page prints that blurb under the title (with "Read more" for the rest),
//   attributed to CRS, wording untouched. A bill with no CRS summary — a state
//   measure, or a federal bill CRS has not written up — keeps its title only.
//   This is not the "What this bill does" block below, which rewrites a summary
//   into short points and only appears on a generated page.
//
// A GENERATED PAGE MAY ALSO CARRY "WHAT THIS BILL DOES" (billProvisionsBlock):
// plain-language points rewritten from the bill's CRS summary (or measure
// record, an amendment's stated purpose, or a descriptive official title), each beside the source wording it
// came from, the source named and linked, and the rewriting disclosed.
//
// THE ONE EXCEPTION IS A LEDGER-PUBLISHED FILE (billLedgerBlock): a bill file
// generated from its ground-truth ledger prints the ledger's mapping rows, and
// each row carries the direction the ledger records for it, beside the quote
// and rationale it rests on. Still no weight, no primary label, no rank.
//
// A MEASURE WE DO NOT HOLD IS NEVER PRINTED. An address the archive cannot match
// gets billEmptyBlock instead — the same seam, the same id, no number in the
// <h1>, no title, no lines. Not a plausible bill; the plain answer.
// Coverage disclosure, printed right under the bill header on every bill file.
const BILL_COVERAGE_NOTE =
  `<p class="pdx-bill-coverage" data-pdx-bill-coverage>PolitiDex does not yet have every issue or provision in this bill captured. We're actively working to complete the record, and nothing is left out on purpose.</p>`;
function billSeam(html: string, block: string): string {
  if (!block) return html;
  const seam = /<!--pdx:bill-doc-->[\s\S]*?<!--\/pdx:bill-doc-->/;
  if (seam.test(html)) return html.replace(seam, () => `<!--pdx:bill-doc-->${block}<!--/pdx:bill-doc-->`);
  return injectAfterBody(html, block);
}

// "Also touches": one chip per issue the snapshot stores for this bill, each a
// link to that issue's page. Only stored mappings, in the list's own order; an
// issue with no key in the snapshot is not linked and not printed here (it still
// appears in the list below). No count, no score. The page tints each chip from
// its data-pdx-bill-tag key with the site's issue colours.
function billAlsoLine(d: BillDoc): string {
  const keyed = d.issues.filter((x) => x.key && /^[A-Za-z0-9_]+$/.test(x.key));
  if (!keyed.length) return "";
  return (
    `<p class="pdx-bill-also" data-pdx-bill-also><span class="pdx-bill-also-k">Every topic this bill touches:</span> ` +
    keyed.map((x) =>
      `<a class="pdx-bill-tag" href="/i/${attr(encodeURIComponent(x.key))}" data-pdx-bill-tag="${attr(x.key)}">${text(x.issue)}</a>`
    ).join(" ") +
    `</p>`
  );
}

// "What's packed in": an omnibus bill's parts, from the bill's own structure
// (scripts/mandate-bill-divisions.mjs → db/bill-docs.json `dv`). One row per
// division (or title), its heading, and a chip for each issue its own headings
// name — the same chips, links and colours as "Also touches". It lists topics by
// part and nothing else: no count, no score, no direction. A long list is folded
// behind its summary; a short one is open.
function billPackedBlock(d: BillDoc): string {
  const P = d.packed || [];
  if (!P.length) return "";
  const rows = P.map((u) =>
    `<li data-pdx-bill-part><span class="pdx-bill-part-k">${text(u.part)}</span> <span class="pdx-bill-part-h">${text(u.heading)}</span>` +
    (u.issues.length
      ? `<span class="pdx-bill-also">` + u.issues.map((x) =>
          `<a class="pdx-bill-tag" href="/i/${attr(encodeURIComponent(x.key))}" data-pdx-bill-tag="${attr(x.key)}">${text(x.issue)}</a>`).join(" ") + `</span>`
      : "") +
    `</li>`).join("");
  const kind = /^Division/.test(P[0].part) ? "divisions" : "titles";
  const head = `What’s packed in <span class="pdx-bill-packed-n">${P.length} ${kind}</span>`;
  return P.length > 4
    ? `<section class="pdx-bill-packed" data-pdx-bill-packed><details><summary><h2>${head}</h2></summary><ul>${rows}</ul></details></section>`
    : `<section class="pdx-bill-packed" data-pdx-bill-packed><h2>${head}</h2><ul>${rows}</ul></section>`;
}

// "All bills that touch this topic": one row per issue this bill is stored on,
// linking to that issue page's complete bill list, with a count from the same
// snapshot and up to three other bill titles. Folded when the bill touches many
// issues, so an omnibus page stays short on a phone. No score. A pole topic also
// prints "Supports N · Opposes M", counted from the Voting Record's curated
// reading of a Yea on each bill (the issue file groups the same bills by it).
function billTopicBillsBlock(d: BillDoc): string {
  const rows = topicBillsForDoc(d, 3);
  if (!rows.length) return "";
  const items = rows.map((r) => {
    const href = `/i/${attr(encodeURIComponent(r.key))}#pdx-issue-bills`;
    const label = `All bills on ${r.issue} (${r.count}) →`;
    const more = r.others.length
      ? `<ul class="pdx-bill-topics-more">` + r.others.map((h) =>
          `<li><a href="${attr(billDocPath(h))}">${text(h.number)}${h.title ? " — " + text(squeeze(h.title, 72)) : ""}</a></li>`
        ).join("") + `</ul>`
      : "";
    // Pole topics only: the generator sets a direction on no other issue, so a
    // topic with no curated side prints no split.
    const split = r.sup + r.opp > 0
      ? `<span class="pdx-bill-topics-split" data-pdx-topic-split="${r.sup}-${r.neu}-${r.opp}"><span class="pdx-bill-topics-sup">Supports ${r.sup}</span> · <span class="pdx-bill-topics-neu">Neutral ${r.neu}</span> · <span class="pdx-bill-topics-opp">Opposes ${r.opp}</span></span>`
      : "";
    return `<li data-pdx-bill-topic="${attr(r.key)}"><a class="pdx-bill-topics-all" href="${href}">${text(label)}</a>${split}${more}</li>`;
  }).join("");
  const head = rows.length === 1
    ? "Other bills on this topic"
    : `Other bills on each topic <span class="pdx-bill-topics-n">${rows.length} topics</span>`;
  const inner = `<h2>${head}</h2><ul>${items}</ul>`;
  return rows.length > 6
    ? `<section class="pdx-bill-topics" data-pdx-bill-topics><details><summary><h2>${head}</h2></summary><ul>${items}</ul></details></section>`
    : `<section class="pdx-bill-topics" data-pdx-bill-topics>${inner}</section>`;
}

// ── Who wrote it, and what happened to it ───────────────────────────────────
// Four blocks out of the official record (db/bill-record.json, read through
// gen-bill-docs.mjs), and nothing the record does not say:
//
//   · STATUS, the first line of the document. Derived from the record's own
//     actions; a failed measure's label never carries a word that reads as law
//     (scripts/test-bill-sponsors-history.mjs holds every one to that).
//   · ORIGIN — chamber, sitting, and the date it was introduced.
//   · SPONSORS — each a link to that person's file, and only people already in
//     the roster with a recorded vote. Anyone else the record lists is counted,
//     never named.
//   · HISTORY — the key actions with their dates: a fixed stage label, and
//     beside it the action entry as the record prints it. No narrative.
const MONTHS = ["Jan.", "Feb.", "Mar.", "Apr.", "May", "June", "July", "Aug.", "Sept.", "Oct.", "Nov.", "Dec."];
function dayText(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
  return m ? `${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}, ${m[1]}` : "";
}
const isoOk = (iso: string) => /^\d{4}-\d{2}-\d{2}$/.test(String(iso || ""));
const GROUP: Record<string, string> = {
  enacted: "enacted", vetoed: "failed", failed: "failed", passed_both: "passed", passed_house: "passed",
  passed_senate: "passed", adopted: "passed", confirmed: "passed", pending: "pending",
};

// Each mapped topic's side, for the browser's recolour when the page was opened
// on one topic (#pdx-topic-<key>): "key:s", "key:o", "key:b" (both sides), "key:-".
function stanceDirsAttr(d: BillDoc): string {
  const rows = (d.issues || []).filter((x) => x.key).map((x) => `${x.key}:${x.b ? "b" : x.d === "s" || x.d === "o" ? x.d : "-"}`);
  return rows.length ? ` data-pdx-stance-dirs="${attr(rows.join(" "))}"` : "";
}
function stanceLegend(dir: string): string {
  if (dir === "bill") {
    return `<p class="pdx-bill-stance-legend" data-pdx-bill-stance-legend data-pdx-legend-mode="bill">` +
      `<span class="pdx-bill-stance-sw is-support" aria-hidden="true"></span> Moved forward ` +
      `<span class="pdx-bill-stance-sw is-oppose" aria-hidden="true"></span> Blocked or failed ` +
      `<span class="pdx-bill-stance-sw is-neutral" aria-hidden="true"></span> Introduced or procedural</p>`;
  }
  if (dir !== "s" && dir !== "o") return "";
  return `<p class="pdx-bill-stance-legend" data-pdx-bill-stance-legend data-pdx-legend-mode="topic">` +
    `<span class="pdx-bill-stance-sw is-support" aria-hidden="true"></span> In line with the mapped topic ` +
    `<span class="pdx-bill-stance-sw is-oppose" aria-hidden="true"></span> Runs against the mapped topic ` +
    `<span class="pdx-bill-stance-sw is-neutral" aria-hidden="true"></span> No stance either way</p>`;
}

function billStatusLine(d: BillDoc): string {
  if (!d.status) return "";
  const dir = "bill";
  const motion = statusMotion(d.status.key, d.status.label);
  return `<p class="pdx-bill-status" data-pdx-bill-status="${attr(d.status.key)}" data-pdx-bill-group="${attr(GROUP[d.status.key] || "pending")}"${stanceAttrs(motion, dir)}${stanceDirsAttr(d)}>` +
    `<span class="pdx-bill-status-k">Status</span> ${text(d.status.label)}${stanceWord(motion, dir)}</p>`;
}


// 3-tier legislative progression for the bill page header card, the same rule the
// bill share card uses (share-record-image.js): superseded / stopped bills get the
// muted dashed slate frame, enacted bills Tier 3, bills that passed a chamber
// Tier 2, everything else Tier 1.
function billTierOf(d: BillDoc): string {
  if (d.supersededBy && d.supersededBy.number) return "superseded";
  const st = (d.status && d.status.key) || "";
  const g = GROUP[st] || "pending";
  const label = (d.status && d.status.label) || "";
  if (g === "enacted" || st === "enacted" || /\b(became law|enacted|signed into law)\b/i.test(label)) return "tier3";
  if (g === "failed" || st === "died" || st === "failed" || st === "vetoed" || st === "filed_without_action" || /\b(died|failed|vetoed|filed without)\b/i.test(label)) return "stopped";
  if (g === "passed" || /\b(passed|agreed|presented to the president|sent to the president)\b/i.test(label)) return "tier2";
  return "tier1";
}

function billSupersededBanner(d: BillDoc): string {
  if (d.supersededBy && d.supersededBy.number) {
    const href = billDocPath({ sitting: d.supersededBy.sitting || d.sitting, number: d.supersededBy.number });
    const note = d.supersededBy.note ? ` <span class="pdx-bill-superseded-note">— ${text(d.supersededBy.note)}</span>` : "";
    // One "Superseded" only: the link itself says SUPERSEDED BY <bill>, so no
    // separate SUPERSEDED badge sits beside it.
    return `<p class="pdx-bill-superseded" data-pdx-bill-superseded="${attr(d.supersededBy.number)}">` +
      `<a href="${attr(href)}">SUPERSEDED BY ${text(d.supersededBy.number)}</a>${note}</p>`;
  }
  const st = d.status && d.status.key;
  if (st === "died" || st === "filed_without_action" || st === "failed") {
    const label = st === "failed" ? "STOPPED — FAILED VOTE" : "DIED IN COMMITTEE";
    return `<p class="pdx-bill-stopped" data-pdx-bill-stopped="${attr(st)}"><span class="pdx-bill-stopped-k">Stopped</span> ${text(label)}</p>`;
  }
  return "";
}

function billOriginLine(d: BillDoc): string {
  if (!d.origin) return "";
  const ch = d.origin.chamber === "house" ? (/GS$/i.test(d.sitting) ? "Utah House" : "House")
    : d.origin.chamber === "senate" ? (/GS$/i.test(d.sitting) ? "Utah Senate" : "Senate") : "";
  const when = dayText(d.origin.date);
  // A nomination is received, an amendment submitted, everything else introduced.
  const verb = /—|^PN/.test(d.number) ? "Received" : /Amdt\./.test(d.number) ? "Submitted" : "Introduced";
  const parts = [ch, d.sittingText, when ? `${verb} ${when}` : ""].filter(Boolean);
  if (!parts.length) return "";
  return `<p class="pdx-bill-origin" data-pdx-bill-origin><span class="pdx-bill-k">Origin</span> ${parts.map(text).join(" · ")}</p>`;
}

const ROLE_WORD: Record<string, [string, string]> = {
  sponsor: ["Sponsor", "Sponsors"], floor_sponsor: ["Floor sponsor", "Floor sponsors"], cosponsor: ["Co-sponsor", "Co-sponsors"],
};
function billSponsorBlock(d: BillDoc): string {
  if (!d.status) return "";
  const nomination = d.sponsors.length === 0 && !d.others.sponsor && !d.others.cosponsor && !d.others.floor_sponsor;
  if (nomination) {
    // A nomination has no congressional sponsor, and neither does a record that
    // names none; the block says which rather than printing an empty list.
    return `<section class="pdx-bill-sponsors" data-pdx-bill-sponsors data-none="1"><h2>Sponsors</h2>` +
      `<p>${/—|^PN/.test(d.number) ? "A nomination has no congressional sponsor: the President submits it to the Senate." : "The official record names no sponsor for this measure."}</p></section>`;
  }
  const rows: string[] = [];
  for (const role of ["sponsor", "floor_sponsor", "cosponsor"] as const) {
    const who = d.sponsors.filter((x) => x.role === role);
    const more = d.others[role] || 0;
    if (!who.length && !more) continue;
    const links = who.map((x) =>
      `<a href="/p/${attr(encodeURIComponent(x.pid))}" data-pdx-bill-sponsor="${attr(x.pid)}" data-role="${role}">${text(x.name)}</a>`
    ).join(", ");
    const note = !more ? "" : `<span class="pdx-bill-more">${
      who.length ? `and ${more} more on the official record, not on file in PolitiDex`
        : more === 1 ? "named on the official record; not on file in PolitiDex"
        : `${more} named on the official record; none on file in PolitiDex`}</span>`;
    const label = ROLE_WORD[role][who.length + more === 1 ? 0 : 1];
    const body = who.length > 24
      ? `<details><summary>${who.length} on file in PolitiDex</summary>${links}</details>${note ? " " + note : ""}`
      : [links, note].filter(Boolean).join(" ");
    rows.push(`<p data-pdx-bill-role="${role}"><span class="pdx-bill-k">${text(label)}</span> ${body}</p>`);
  }
  return `<section class="pdx-bill-sponsors" data-pdx-bill-sponsors><h2>Sponsors</h2>${rows.join("")}</section>`;
}

// THE HISTORY SHOWS THE THREE MOST RECENT MILESTONES. Introduced, referred,
// reported, passed a chamber, amendment adopted, sent to the executive, signed
// or vetoed, became law: those are the milestones. The compact default prints
// the last three (or all of them, if there are three or fewer) in the record's
// order. Earlier milestones, and every in-between action, sit behind one
// "Show full timeline" <details> (styled in bill.html). Opening it reveals
// the rest, still in record order; bill.html's script also opens every
// per-milestone fold so the wording of every action is on the page. Without
// JavaScript the same <details> still opens, and the per-milestone folds
// work too. Every row is the same <li data-pdx-bill-step> as before and none
// is dropped or re-worded (bill-history-milestones.ts); this is display only.
// Stance-direction colour on a timeline row or the status pill: data-pdx-stance
// is "support" (green), "oppose" (red) or "neutral" (gray), and data-pdx-motion
// says whether the step moved the measure forward (1), blocked it (-1) or
// neither (0), so the browser can recolour for a topic in #pdx-topic-<key>.
// A visually hidden phrase repeats the colour in words (never colour alone).
function stanceAttrs(motion: number, dir: string): string {
  return ` data-pdx-motion="${motion}" data-pdx-stance="${stanceOf(motion, dir)}"`;
}
function stanceWord(motion: number, dir: string): string {
  const words = dir === "bill" ? MOTION_WORD : STANCE_WORD;
  const w = words[stanceOf(motion, dir)];
  return w ? ` <span class="pdx-sr pdx-bill-stance-w">${text(w)}</span>` : "";
}
function billStepLi(x: { date: string; stage: string; text: string; textUrl?: string; textLabel?: string }, dir = ""): string {
  const motion = stepMotion(x.stage, x.text);
  const tally = extractVoteTally(x.text);
  return `<li data-pdx-bill-step${stanceAttrs(motion, dir)}>` +
    (isoOk(x.date) ? `<time datetime="${attr(x.date)}">${text(dayText(x.date))}</time> ` : "") +
    `<b>${text(x.stage)}</b>` +
    (tally ? ` <span class="pdx-bill-vote-pill" data-pdx-vote-pill>${text(tally.label)}</span>` : "") +
    (x.text ? ` <span class="pdx-bill-step-x">${text(x.text)}</span>` : "") +
    stanceWord(motion, dir) +
    // Versioned bill text: a history row tied to one official text version
    // (e.g. the introduced text) links that version here.
    (x.textUrl ? ` <a class="pdx-bill-step-text" href="${attr(x.textUrl)}" rel="noopener" target="_blank" data-pdx-bill-step-text>${text(x.textLabel || "Read this version’s text")} ↗</a>` : "") +
    `</li>`;
}
function groupLis(g: { head: { date: string; stage: string; text: string }; rest: { date: string; stage: string; text: string }[] }, dir = ""): string {
  const li = billStepLi(g.head, dir);
  if (!g.rest.length) return li;
  const more = g.rest.length === 1 ? "1 more action" : `${g.rest.length} more actions`;
  // The fold is its own <li> right after the milestone's, so the milestone's row
  // keeps the exact markup the record tests read, and the folded rows keep it too.
  return li +
    `<li class="pdx-bill-hx-li"><details class="pdx-bill-hx" data-pdx-bill-hx><summary>${more}</summary>` +
    `<ol class="pdx-bill-hx-list">${g.rest.map((x) => billStepLi(x, dir)).join("")}</ol></details></li>`;
}
// A neutral note when the record shows a chamber passed the measure by unanimous
// consent or voice vote: no names are recorded, so nothing is credited to any member.
function billNoRecordedVoteBlock(d: BillDoc): string {
  const notes = noRecordedVoteNotes(d.history);
  if (!notes.length) return "";
  return `<div class="pdx-bill-norec" data-pdx-bill-norec>` +
    notes.map((n) =>
      `<p data-pdx-bill-norec-row data-chamber="${n.chamber}" data-kind="${n.kind}"><span class="pdx-bill-k">${n.chamber === "house" ? "House" : "Senate"}</span> ${text(NO_RECORDED_VOTE_LINE[n.kind])}</p>`
    ).join("") +
    `<p class="pdx-bill-norec-why">${text(NO_RECORDED_VOTE_WHY)}</p></div>`;
}

function billSupersedesLineage(d: BillDoc): string {
  const rows = Array.isArray(d.supersedes) ? d.supersedes.filter((x) => x && x.number) : [];
  if (!rows.length) return "";
  const links = rows.map((x) => {
    const href = billDocPath({ sitting: x.sitting || d.sitting, number: x.number });
    return `<a href="${attr(href)}">Supersedes ${text(x.number)}</a>`;
  }).join(" ");
  return `<p class="pdx-bill-supersedes" data-pdx-bill-supersedes="${attr(rows.map((x) => x.number).join(","))}">${links}</p>`;
}

function billHistoryBlock(d: BillDoc): string {
  if (!d.history.length) return "";
  const host = d.recordUrl ? new URL(d.recordUrl).hostname.replace(/^www\./, "") : "";
  const groups = groupHistory(d.history);
  const dir = "bill";
  const from = compactVisibleFrom(groups.length);
  const earlier = groups.slice(0, from);
  const visible = groups.slice(from);
  const folded = groups.reduce((n, g) => n + g.rest.length, 0);
  // The toggle appears when anything is off the compact default: earlier
  // milestones, or any in-between fold (including under the last three).
  const more = earlier.length > 0 || folded > 0;
  // Two lists so the compact default can hide the earlier one with CSS, while
  // every step stays a bare <li data-pdx-bill-step> in record order.
  const earlyOl = earlier.length
    ? `<ol class="pdx-bill-hx-main" data-pdx-bill-hx-early>${earlier.map((g) => groupLis(g, dir)).join("")}</ol>`
    : "";
  const lineage = billSupersedesLineage(d);
  return `<section class="pdx-bill-history" data-pdx-bill-history${stanceDirsAttr(d)}><h2>History · from the official record</h2>` +
    lineage +
    stanceLegend(dir) +    billNoRecordedVoteBlock(d) +
    earlyOl +
    `<ol class="pdx-bill-hx-main">${visible.map((g) => groupLis(g, dir)).join("")}</ol>` +
    (more ? `<details class="pdx-bill-hx-all" data-pdx-bill-hx-full data-pdx-bill-hx-all><summary>Show full timeline (${d.history.length} actions)</summary></details>` : "") +
    (d.recordUrl ? `<p class="pdx-bill-src">Record: <a href="${attr(d.recordUrl)}" rel="noopener" target="_blank" data-pdx-bill-record>${text(host)}</a></p>` : "") +
    // The bill text: a link to Congress.gov's text page, labelled with the newest
    // version the record lists. Only where the snapshot stores one. Never the words.
    // Versioned bill text: the current official text from the static bill data
    // (doc.ct), e.g. a Senate substitute that later replaced the introduced text.
    (d.currentText ? `<p class="pdx-bill-src" data-pdx-bill-current-text>Current official text: <a href="${attr(d.currentText.url)}" rel="noopener" target="_blank">${text(d.currentText.label || "Official text")} ↗</a></p>` : "") +
    (d.text ? `<p class="pdx-bill-src">Bill text: <a href="${attr(d.text.url)}" rel="noopener" target="_blank" data-pdx-bill-text>${text(host)}</a> · ${text(d.text.label)}${isoOk(d.text.date) ? ` (${text(dayText(d.text.date))})` : ""}</p>` : "") +
    `</section>`;
}

// ── The ledger's mapping table (a bill file published from its ledger) ──────
// Only a bill file published from a ground-truth ledger (db/bill-standard/,
// via gen-bill-docs.mjs) has one. Every mapping row the ledger holds, in the
// ledger's order, each with its issue (a link to /i/<key>) and key, its
// direction as the ledger records it, the sections it rests on, the quote from
// the text and the rationale. Above the rows, the ledger's own equality
// statement; below them, its completeness note for the mapping. The rows are a
// plain list in the template's issue-row style: no weight, no primary label,
// no rank, and the list order is the ledger's, not a ranking.
const DIRECTION_WORD: Record<string, string> = {
  yea_supports: "A yea vote supports this issue",
  yea_opposes: "A yea vote opposes this issue",
};
// The short name a file is known by, as the page's headline: the first stored
// short name that reads as an acronym (BAAJA), else the first one stored. A file
// with none (every hand-built or generated page) has no headline and the number
// leads. Split out so the header and the "Short names" line agree on which is which.
function headlineName(d: BillDoc): string {
  const names = (d.ledger && d.ledger.shortNames) || [];
  return names.find((n) => /^[A-Z][A-Z0-9&.-]{1,11}$/.test(n)) || names[0] || "";
}
function billHeadlineName(d: BillDoc): string {
  const n = headlineName(d);
  return n ? `<p class="pdx-bill-short" data-pdx-bill-short>${text(n)}</p>` : "";
}
function billShortNames(d: BillDoc): string {
  const names = (d.ledger && d.ledger.shortNames) || [];
  if (!names.length) return "";
  const lead = headlineName(d);
  const rest = names.filter((n) => n !== lead);
  if (!rest.length) return "";
  return `<p class="pdx-bill-aka" data-pdx-bill-aka><span class="pdx-bill-k">Also called</span> ${rest.map(text).join(" · ")}</p>`;
}

// Official CRS blurb under the title, when we hold one. The wording is CRS's,
// not a rewrite. "Read more" opens the rest; the citation names CRS and the
// version it summarises. A bill with no summary yields "".
function billCrsBlock(d: BillDoc): string {
  const c = d.crs;
  if (!c || !c.blurb) return "";
  const cite = c.url
    ? `<a class="pdx-bill-crs-src" href="${attr(c.url)}" target="_blank" rel="noopener">${text(c.label)} ↗</a>`
    : `<span class="pdx-bill-crs-src">${text(c.label)}</span>`;
  const more = c.more
    ? `<details class="pdx-bill-crs-more"><summary>Read more</summary><p>${text(c.more)}</p></details>`
    : "";
  return (
    `<section class="pdx-bill-crs" data-pdx-bill-crs>` +
    `<h2>What this does</h2>` +
    `<p class="pdx-bill-crs-blurb">${text(c.blurb)}</p>` +
    more +
    cite +
    `</section>`
  );
}
function billLedgerBlock(d: BillDoc): string {
  const L = d.ledger;
  if (!L || !L.rows.length) return "";
  return (
    `<section class="pdx-bill-issues pdx-bill-ledger" data-pdx-bill-ledger>` +
    `<h2>Every mapped provision · ${L.rows.length} rows</h2>` +
    (L.equality ? `<p class="pdx-bill-ledger-eq" data-pdx-bill-ledger-equality>${text(L.equality)}</p>` : "") +
    `<ul>` +
    L.rows.map((x) =>
      `<li data-pdx-bill-map data-key="${attr(x.key)}" data-direction="${attr(x.direction)}">` +
      `<span class="pdx-bill-iss-i">${x.issue ? text(x.issue) : text(x.key)}</span>` +
      `<p><span class="pdx-bill-k">Issue key</span> <a class="pdx-bill-tag" href="/i/${attr(encodeURIComponent(x.key))}" data-pdx-bill-tag="${attr(x.key)}"><code data-pdx-bill-map-key>${text(x.key)}</code></a></p>` +
      `<p><span class="pdx-bill-k">Direction</span> <span data-pdx-bill-map-direction="${attr(x.direction)}">${text(DIRECTION_WORD[x.direction] || x.direction)}</span></p>` +
      (x.refs.length ? `<p><span class="pdx-bill-k">Sections</span> <span data-pdx-bill-map-refs>${x.refs.map(text).join("; ")}</span></p>` : "") +
      (x.quote
        ? `<blockquote data-pdx-bill-map-quote${x.url ? ` cite="${attr(x.url)}"` : ""}>“${text(x.quote)}”</blockquote>` +
          `<p class="pdx-bill-src"><span data-pdx-bill-map-section>${text(x.quoteRef)}</span>` +
          (x.url ? ` · <a href="${attr(x.url)}" rel="noopener" target="_blank">${text(new URL(x.url).hostname.replace(/^www\./, ""))}</a>` : "") +
          `</p>`
        : "") +
      (x.rationale ? `<p data-pdx-bill-map-rationale><span class="pdx-bill-k">Rationale</span> ${text(x.rationale)}</p>` : "") +
      `</li>`
    ).join("") +
    `</ul>` +
    (L.completenessNote ? `<p class="pdx-bill-ledger-cn" data-pdx-bill-ledger-completeness><span class="pdx-bill-k">Completeness</span> ${text(L.completenessNote)}</p>` : "") +
    `</section>`
  );
}

// ── "What this bill does" (a generated page only) ───────────────────────────
// The bill's main provisions in plain language, written by the provisions
// generator (netlify/lib/bill-provisions-core.ts) from the bill's own official
// description, and printed directly under the topics. Every point carries the
// source wording it was rewritten from, in a disclosure a reader can open, and
// the section closes with where that wording came from and how the points were
// written. A hand-built page never has one (BillDoc.provisions is null there).
// No score, no direction, no verdict: what the bill does, said plainly.
const PROVISION_SOURCE_WORD: Record<string, string> = {
  crs_summary: "From the CRS summary",
  measure_record: "From the measure record",
  amendment_purpose: "From the amendment's stated purpose",
  official_title: "From the official title",
  bill_text: "From the official bill text",
};
function billProvisionsBlock(d: BillDoc): string {
  const P = d.provisions;
  if (!P || !P.items.length) return "";
  const host = P.source.url ? new URL(P.source.url).hostname.replace(/^www\./, "") : "";
  const quoteWord = PROVISION_SOURCE_WORD[P.source.kind] || "Source wording";
  return (
    `<section class="pdx-bill-issues pdx-bill-does" data-pdx-bill-provisions data-source="${attr(P.source.kind)}">` +
    `<h2>What this bill does</h2><ul>` +
    P.items.map((x) =>
      `<li data-pdx-bill-provision><p class="pdx-bill-does-t">${text(x.t)}</p>` +
      `<details class="pdx-bill-does-q"><summary>${text(quoteWord)}</summary>` +
      `<blockquote data-pdx-bill-provision-quote${P.source.url ? ` cite="${attr(P.source.url)}"` : ""}>“${text(x.q)}”</blockquote></details>` +
      `</li>`
    ).join("") +
    `</ul>` +
    `<p class="pdx-bill-src" data-pdx-bill-provisions-src><span class="pdx-bill-k">Source</span> ${text(P.source.label)}` +
    (P.source.url ? ` · <a href="${attr(P.source.url)}" rel="noopener" target="_blank">${text(host)}</a>` : "") +
    `</p>` +
    `<p class="pdx-bill-does-note" data-pdx-bill-provisions-note>Rewritten in plain language by an AI model from the source above, and checked so every point matches wording in that source. For the exact legal text, read the official record.</p>` +
    `</section>`
  );
}

// LOBBYING REPORTS THAT NAME THIS BILL — any federal page whose address has a
// record in Blobs "bill-lobbying" (netlify/lib/lda-bill-core.mjs): how many
// clients filed how many LD-2 reports naming the bill, and in which quarters;
// then, one tap away, each client and the firm it hired, each report's amount
// exactly as filed, the lobbyists listed on the issue entries that name the
// bill with any past government job as the filing lists it, and — only where
// the filing's own words state a side — that short clause, quoted. PolitiDex
// never labels a side, never adds the amounts up and never ranks by money.
// No record → no section. A record with no reports prints the honest empty.
const LOBBY_MONEY = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const plural = (n: number, one: string, many: string) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
function lobbyAmount(f: { amount: number | null; kind: string }): string {
  if (f.amount == null || !Number.isFinite(f.amount)) return "no amount listed";
  const v = LOBBY_MONEY.format(f.amount);
  return f.kind === "income" ? `${v} paid to the firm` : `${v} in the client's own lobbying costs`;
}
function billLobbyingBlock(d: BillDoc): string {
  const L = d.lobbying;
  if (!L || L.s !== d.sitting || L.n !== d.number) return "";
  const asOf = isoOk(String(L.asOf || "").slice(0, 10)) ? dayText(String(L.asOf).slice(0, 10)) : "";
  const span = L.years && L.years.length === 2 ? `${L.years[0]}–${String(L.years[1]).slice(2)}` : "";
  const src =
    `<p class="pdx-bill-src" data-pdx-bill-lobbying-src><span class="pdx-bill-k">Source</span> Lobbying Disclosure Act quarterly reports (LD-2), U.S. Senate Office of Public Records` +
    ` · <a href="${attr(L.search)}" rel="noopener" target="_blank">lda.gov</a>${asOf ? ` · as of ${text(asOf)}` : ""}</p>`;
  const head = `<section class="pdx-bill-issues pdx-bill-lobby" data-pdx-bill-lobbying><h2>Lobbying reports that name this bill</h2>`;
  if (!L.reports) {
    return head +
      `<p class="pdx-bill-lobby-sum" data-pdx-bill-lobbying-empty>No lobbying reports naming ${text(d.number)} were found in the ${text(span)} filings${asOf ? `, as of ${text(asOf)}` : ""}.</p>` +
      src + `</section>`;
  }
  const quarters = L.quarters.length > 3 ? `${L.quarters[0]} to ${L.quarters[L.quarters.length - 1]}` : L.quarters.join(", ");
  const sum =
    `<p class="pdx-bill-lobby-sum" data-pdx-bill-lobbying-sum>${text(plural(L.clients, "client", "clients"))} filed ${text(plural(L.reports, "lobbying report", "lobbying reports"))} that name ${text(d.number)} (${text(quarters)}).` +
    (L.withPast ? ` ${text(plural(L.withPast, "report lists", "reports list"))} a lobbyist with a past government job.` : "") + `</p>`;
  const rows = L.rows.map((r) => {
    const lob = r.lobbyists.length
      ? `<details class="pdx-bill-lobby-who" data-pdx-bill-lobbying-lobbyists><summary>Lobbyists on this issue (${r.lobbyists.length + r.moreLobbyists})</summary><ul>` +
        r.lobbyists.map((l) =>
          `<li data-pdx-bill-lobbyist><span class="pdx-bill-lobby-n">${text(l.name)}</span>` +
          (l.cp ? `<span class="pdx-bill-lobby-cp" data-pdx-bill-lobbying-covered><span class="pdx-bill-k">Past government job, as the filing lists it</span> ${text(l.cp)}</span>` : "") +
          `</li>`).join("") +
        (r.moreLobbyists ? `<li class="pdx-bill-lobby-more">and ${text(plural(r.moreLobbyists, "more lobbyist", "more lobbyists"))} in the filings</li>` : "") +
        `</ul></details>`
      : "";
    const quotes = r.quotes.map((q) =>
      `<blockquote class="pdx-bill-lobby-q" data-pdx-bill-lobbying-quote${q.url ? ` cite="${attr(q.url)}"` : ""}>“${text(q.t)}”` +
      `<span class="pdx-bill-lobby-qs">In the filing's own words, ${text(q.q)} report</span></blockquote>`).join("");
    return `<li data-pdx-bill-lobbying-row>` +
      `<p class="pdx-bill-lobby-c">${text(r.client)}</p>` +
      `<p class="pdx-bill-lobby-f"><span class="pdx-bill-k">${r.firm ? "Firm" : "Filed by"}</span> ${r.firm ? text(r.firm) : "the client itself"}</p>` +
      `<ul class="pdx-bill-lobby-fl">` + r.filings.map((f) =>
        `<li data-pdx-bill-lobbying-filing><span class="pdx-bill-lobby-qt">${text(f.q)}</span> ${text(lobbyAmount(f))}` +
        (f.url ? ` · <a href="${attr(f.url)}" rel="noopener" target="_blank">Filing</a>` : "") + `</li>`).join("") +
      `</ul>` + quotes + lob + `</li>`;
  }).join("");
  const list =
    `<details class="pdx-bill-lobby-all" data-pdx-bill-lobbying-list><summary>See the ${text(plural(L.rows.length + (L.moreRows || 0), "client and firm", "clients and firms"))}</summary>` +
    `<ul class="pdx-bill-lobby-rows">${rows}</ul>` +
    (L.moreRows ? `<p class="pdx-bill-lobby-note" data-pdx-bill-lobbying-more>${text(plural(L.moreRows, "more client or firm is", "more clients and firms are"))} not shown here. <a href="${attr(L.search)}" rel="noopener" target="_blank">See every filing on lda.gov</a>.</p>` : "") +
    `</details>`;
  const notes = [
    "Most filings do not say whether the client supports or opposes the bill. Where one does, its own words are quoted, and PolitiDex adds no label.",
    "Each amount is what the filing reported for the client's whole quarter on all issues. It is not spending on this bill alone, so the amounts are not added up.",
    "Only lobbying that federal law requires to be reported is shown. Informal or unregistered lobbying is not in this data.",
    "A past government job is shown for lobbyists listed on the same issue entry as this bill. That entry can name other bills too, so it does not mean they worked only on this one.",
    ...(L.partial ? ["This bill is named in more filings than PolitiDex reads at once, so this list shows the newest ones. lda.gov has them all."] : []),
  ];
  return head + sum + list +
    `<ul class="pdx-bill-lobby-notes" data-pdx-bill-lobbying-notes>${notes.map((n) => `<li>${text(n)}</li>`).join("")}</ul>` +
    src + `</section>`;
}

// WHAT THIS BILL DOES ON A TOPIC: the ledger's distinct concrete provision
// plains (bill-topic-line.ts), one row per unique topic. Several different
// lines become bullets in that row; identical ones are dropped. A long line
// is kept in full and expands on a tap. The rationale is a fallback only, and
// only when it does not judge. A topic with no usable sentence gets nothing.
// Display only.
function billTopicLines(d: BillDoc, key: string): string {
  if (!d.ledger || !key) return "";
  const plains = d.ledger.plains[key] || [];
  const rationale = (d.ledger.rows.find((r) => r.key === key && r.rationale) || { rationale: "" }).rationale;
  const lines = topicLinesFrom(plains, rationale);
  if (!lines.length) return "";
  const body = lines.length === 1
    ? `<p>${text(lines[0])}</p>`
    : `<ul>${lines.map((t) => `<li>${text(t)}</li>`).join("")}</ul>`;
  return (
    `<details class="pdx-bill-iss-s" data-pdx-bill-topic-line data-pdx-bill-topic-for="${attr(key)}">` +
    `<summary><span class="pdx-bill-iss-body">${body}</span>` +
    `<span class="pdx-bill-iss-more"></span></summary></details>`
  );
}

// Official legislative docket line for the masthead (e.g. "119th Congress · U.S. House of Representatives · H.R. 185").
function billDocketLine(d: BillDoc): string {
  const isState = /GS$/i.test(d.sitting);
  const ch = d.origin && d.origin.chamber === "house"
    ? (isState ? "Utah House of Representatives" : "U.S. House of Representatives")
    : d.origin && d.origin.chamber === "senate"
    ? (isState ? "Utah Senate" : "U.S. Senate")
    : "";
  const parts = [d.sittingText, ch, d.number].filter(Boolean);
  return parts.length ? `<p class="pdx-bill-docket" data-pdx-bill-docket>${parts.map(text).join(" · ")}</p>` : "";
}

// At-a-Glance headline roll-call tallies inside the masthead (e.g. House 415–5 · Senate 98–1).
// Uses flex proportions for the split bar so no percentage sign is printed in text.
function billGlanceStrip(d: BillDoc): string {
  const tallies = headlineTallies(d.history);
  if (!tallies.length) return "";
  return `<div class="pdx-bill-glance" data-pdx-bill-glance>` +
    tallies.map((t) =>
      `<span class="pdx-bill-glance-item" data-chamber="${attr(t.chamber.toLowerCase())}">` +
        `<span class="pdx-bill-glance-k">${text(t.chamber)}</span>` +
        `<strong class="pdx-bill-glance-v">${text(t.label)}</strong>` +
        `<span class="pdx-bill-glance-bar" aria-hidden="true">` +
          `<span class="is-y" style="flex:${t.yea}"></span>` +
          `<span class="is-n" style="flex:${t.nay}"></span>` +
        `</span>` +
      `</span>`
    ).join("") +
    `</div>`;
}

// TOPICS THIS BILL TOUCHES, right under the title card and above Origin / Sponsors.
// Every mapped topic is printed inline as its own pill, in a wrapped grid with no
// cap and no "See every topic" jump: the reader sees the bill's whole topic
// footprint at a glance. Header reads "Topics this bill touches (N)". Only a bill
// with mapped topics gets one. Each pill is a link to that topic's page (/i/<key>),
// the same door the chips in "Every topic this bill touches" use, and carries
// data-pdx-bill-tag so the page tints it with the site's issue colours and sorts
// the pills into canonical topic order. Where the file has a ledger, a pill also
// shows how many mapped provision rows that topic carries.
function billIssueSummary(d: BillDoc): string {
  const keyed = uniqueTopicItems(d.issues.filter((x) => x.key && /^[A-Za-z0-9_]+$/.test(x.key)));
  if (!keyed.length) return "";
  const rows = d.ledger && d.ledger.rows ? d.ledger.rows : [];
  const per = new Map<string, number>();
  for (const r of rows) per.set(r.key, (per.get(r.key) || 0) + 1);
  const n = keyed.length;
  const head = `Topics this bill touches (${n})`;
  return (
    `<section class="pdx-bill-isum" data-pdx-bill-issue-summary aria-label="${attr(head)}">` +
    `<p class="pdx-bill-isum-h"><span class="pdx-bill-isum-k">${text(head)}</span></p>` +
    `<span class="pdx-bill-isum-chips">` +
    keyed.map((x) => {
      const c = per.get(x.key) || 0;
      return `<a class="pdx-bill-tag pdx-bill-isum-chip" href="/i/${attr(encodeURIComponent(x.key))}" data-pdx-bill-tag="${attr(x.key)}"><span>${text(x.issue)}</span>${c > 0 ? `<span class="pdx-bill-isum-n" title="${c} mapped provision${c === 1 ? "" : "s"}">×${c}</span>` : ""}</a>`;
    }).join("") +
    `</span></section>`
  );
}

// Compact Origin + Sponsor metadata strip right under the masthead.
function billMetaStrip(d: BillDoc): string {
  const origin = billOriginLine(d);
  const sponsors = billSponsorBlock(d);
  if (!origin && !sponsors) return "";
  return `<div class="pdx-bill-meta" data-pdx-bill-meta>${origin}${sponsors}</div>`;
}

function billDocBlock(d: BillDoc, forPath: string): string {
  // The docket line: bill file · the sitting · the chamber it started in.
  const chamber = d.origin && d.origin.chamber === "house" ? (/GS$/i.test(d.sitting) ? "Utah House" : "House")
    : d.origin && d.origin.chamber === "senate" ? (/GS$/i.test(d.sitting) ? "Utah Senate" : "Senate") : "";
  const kicker = ["Bill file", d.sittingText, chamber].filter(Boolean).map(text).join(" · ");
  // ONE LAYOUT FOR EVERY BILL. A held bill with no topic mapped yet keeps the
  // same "Every topic this act touches" section, with a plain note in place of
  // the list, so a bill without topics reads like every other bill page. A
  // "live" document (identity only) stays as it was.
  // ONE TOPICS SECTION. The chips ("Every topic this bill touches"), the
  // other-bills counts ("Other bills on each topic") and the topic rows ("Every
  // topic this act touches") used to be three stacked blocks listing the same
  // topics. They are now one section: bigger chips at the top, then one card per
  // topic with its name linked to /i/<key>, its sentence, and its bill counts.
  // No "Quick look" door. Each card keeps id="pdx-topic-<key>" so arriving on
  // /b/…#pdx-topic-<key> still lands on that topic and recolours the timeline.
  const topicRows = new Map(topicBillsForDoc(d, 3).map((r) => [r.key, r]));
  const issues = d.issues.length
    ? (() => {
        const items = uniqueTopicItems(d.issues);
        const cards = items.map((x) => {
          const k = x.key && /^[A-Za-z0-9_]+$/.test(x.key) ? x.key : "";
          const idAttr = k ? ` id="pdx-topic-${attr(k)}" data-pdx-bill-issue-key="${attr(k)}"` : "";
          const href = k ? `/i/${attr(encodeURIComponent(k))}` : "";
          const name = k
            ? `<a class="pdx-bill-iss-i pdx-bill-iss-link" href="${href}">${text(x.issue)}</a>`
            : `<span class="pdx-bill-iss-i">${text(x.issue)}</span>`;
          const r = k ? topicRows.get(k) : undefined;
          const srcLink = x.url
            ? `<p class="pdx-bill-iss-src" data-pdx-bill-issue-src>` +
              `<a class="pdx-bill-iss-src-link" href="${attr(x.url)}" target="_blank" rel="noopener noreferrer">${text(sourceLinkLabel(x.ref || "", isBillTextUrl(x.url) || isUtahEnrolledXml(x.url)))} ↗</a>` +
              `</p>`
            : "";
          const counts = r
            ? `<p class="pdx-bill-topic-counts" data-pdx-bill-topic="${attr(k)}" data-pdx-topic-divider>` +
              `<a class="pdx-bill-topics-all" href="/i/${attr(encodeURIComponent(k))}#pdx-issue-bills">All bills on ${text(r.issue)} (${r.count}) →</a>` +
              (r.sup + r.opp > 0
                ? ` <span class="pdx-bill-topics-split" data-pdx-topic-split="${r.sup}-${r.neu}-${r.opp}"><span class="pdx-bill-topics-sup">Supports ${r.sup}</span> · <span class="pdx-bill-topics-neu">Neutral ${r.neu}</span> · <span class="pdx-bill-topics-opp">Opposes ${r.opp}</span></span>`
                : "") +
              `</p>`
            : "";
          return `<li data-pdx-bill-issue${idAttr}>${name}` +
            (x.line ? ` <span class="pdx-bill-iss-l">${text(x.line)}</span>` : "") +
            billTopicLines(d, x.key) +
            srcLink +
            counts +
            `</li>`;
        }).join("");
        return `<section class="pdx-bill-issues pdx-bill-topics-one" data-pdx-bill-issues data-pdx-bill-topics-one>` +
          `<h2>Every topic this bill touches</h2>` +
          `<ul>${cards}</ul></section>`;
      })()
    : d.held === "doc"
    ? `<section class="pdx-bill-issues pdx-bill-topics-one" data-pdx-bill-issues data-pdx-bill-issues-none data-pdx-bill-topics-one>` +
      `<h2>Every topic this bill touches</h2>` +
      `<p class="pdx-bill-issues-none">No topics are mapped to this bill yet.</p></section>`
    : "";
  return (
    `<main id="pdx-bill-doc" class="pdx-bill-doc" data-pdx-bill-doc data-pdx-bill-held="${attr(d.held)}"` +
    ` data-sitting="${attr(d.sitting)}" data-number="${attr(d.number)}"` +
    ` data-pdx-bill-for="${attr(forPath)}">` +
    // THE BILL FILE'S HEADER. One framed card, like the cover of a file: status
    // first (still the first thing on the document, above the number), the docket
    // line, the short name (BAAJA) as the headline where the file has one, the
    // number big beneath it, and the full official title in a document serif.
    // Same words as before, laid out so the page leads with what the bill is.
    // The status pill is the document's first element (the tests and the crawler
    // read it first); the card below tucks up under it like the tab of a file.
    billStatusLine(d) +
    billSupersededBanner(d) +
    `<header class="pdx-bill-head" data-pdx-bill-head data-pdx-bill-tier="${billTierOf(d)}">` +
    billDocketLine(d) +
    `<p class="pdx-bill-kicker">${kicker}</p>` +
    billHeadlineName(d) +
    `<h1 class="pdx-bill-num">${text(d.number)}</h1>` +
    (d.title ? `<p class="pdx-bill-title">${text(d.title)}</p>` : "") +
    billShortNames(d) +
    billGlanceStrip(d) +
    `</header>` +
    billIssueSummary(d) +
    billMetaStrip(d) +
    BILL_COVERAGE_NOTE +
    billCrsBlock(d) +
    billHistoryBlock(d) +
    billPackedBlock(d) +
    issues +
    billProvisionsBlock(d) +
    billLedgerBlock(d) +
    billLobbyingBlock(d) +
    // The document's ONE control. The seam is the page; this opens the panel over
    // it — roll calls, members, the bundle — and closing the panel returns here.
    // The empty below has none: there is no measure to open. Neither does a
    // file published from its ground-truth ledger alone: with no Voting Record
    // row the panel would resolve nothing and print "Could not load this bill
    // right now." A ledger file whose measure the record also holds (S. 5653)
    // keeps the control.
    (d.ledger && !d.ledger.inRecord ? "" :
    `<p class="pdx-bill-panel"><button type="button" data-pdx-bill-panel>Roll calls, members and the bundle</button></p>`) +
    `</main>`
  );
}

// The honest empty. `definite` is true when the archive answered "no such
// measure"; false when it could not be asked (a timeout, a cold database), in
// which case the page says it could not confirm rather than that nothing exists.
function billEmptyBlock(forPath: string, definite: boolean): string {
  return (
    `<main id="pdx-bill-doc" class="pdx-bill-doc" data-pdx-bill-doc data-pdx-bill-empty="${definite ? "1" : "unconfirmed"}"` +
    ` data-pdx-bill-for="${attr(forPath)}">` +
    `<p class="pdx-bill-kicker">Bill file</p>` +
    `<h1 class="pdx-bill-num">No measure on file at this address</h1>` +
    (definite
      ? `<p>PolitiDex holds no measure under this address. Rather than show you the front page and let you think the link worked, here is the plain answer: it does not resolve to a record we hold.</p>`
      : `<p>PolitiDex could not confirm a measure at this address right now. Nothing is shown in its place.</p>`) +
    `<p class="pdx-bill-open"><a href="/">Go to PolitiDex</a></p>` +
    `</main>`
  );
}

// An address a crawler should not keep: the empty bill document. Inserted ahead
// of </head> rather than replacing a tag, because bill.html ships no robots tag
// of its own — every held bill is meant to be indexed.
function noindex(html: string): string {
  return html.replace(/<\/head>/i, `<meta name="robots" content="noindex" /></head>`);
}

// Put the block as early in the body as it can go: immediately after the opening
// <body> tag, ahead of every script the shell loads. A crawler that reads the
// first few KB of the document and stops has still read who this page is about.
//
// Nothing else in the document moves. This is a single insertion at one seam — no
// reordering, no rewriting of the app's own markup — which is what keeps
// person-file.js's cold-arrival adoption working exactly as it did; the block is a
// sibling of the shell, not a wrapper around it. Once the live file opens,
// person-file.js hides this node (see crawlDone there): the real file supersedes
// the summary of it. An absent <body> tag is a no-op rather than a throw.
// A short, crawlable introduction on /i/<key>. The issue file itself is a
// JavaScript overlay, so scrapers that do not run scripts would otherwise
// see only issue.html's generic shell. Every word here also appears on the
// card and in the head. The jump is the bills list on this same page — not
// a second route.
const TOPIC_CRAWL_STYLE =
  `<style>#pdx-crawl-topic{margin:0;padding:84px 20px 22px;background:#0a0f1e;` +
  `border-bottom:1px solid rgba(255,255,255,0.08);color:#eef4ff;` +
  `font-family:'Barlow',system-ui,-apple-system,'Segoe UI',sans-serif;}` +
  `#pdx-crawl-topic .pdx-crawl-eye{margin:0 0 8px;font-family:'Barlow Condensed',sans-serif;` +
  `font-size:.8rem;font-weight:700;letter-spacing:.16em;text-transform:uppercase;` +
  `color:var(--pdx-topic-accent,#94a3b8);}` +
  `#pdx-crawl-topic h1{margin:0 0 8px;font-size:1.6rem;line-height:1.15;}` +
  `#pdx-crawl-topic p{margin:0 0 10px;color:#9fb4d4;font-size:.95rem;line-height:1.5;max-width:70ch;}` +
  `#pdx-crawl-topic a{color:#f5c842;}` +
  `#pdx-crawl-topic .pdx-crawl-jump{display:inline-block;margin-top:6px;padding:.55rem .9rem;` +
  `border:1px solid rgba(255,255,255,0.18);border-radius:999px;color:#eef4ff;` +
  `text-decoration:none;font-weight:700;font-size:.9rem;}` +
  `#pdx-crawl-topic .pdx-crawl-jump:hover{border-color:#f5c842;}` +
  `#pdx-crawl-topic[hidden]{display:none !important;}` +`#pdx-crawl-topic .pdx-seo-summary{margin:12px 0 0;}` +`#pdx-crawl-topic .pdx-seo-summary h2{margin:14px 0 6px;font-size:1rem;color:#eef4ff;}` +`#pdx-crawl-topic .pdx-seo-summary ul{margin:0 0 6px;padding:0 0 0 18px;color:#c9d8f2;font-size:.95rem;line-height:1.55;max-width:70ch;}` +`#pdx-crawl-topic .pdx-seo-summary a{color:#f5c842;}</style>`;

function topicCrawlBlock(r: Resolved, canonical: string, forPath: string): string {
  if (r.kind !== "topic" || !r.title) return "";
  const jump = attr(canonical + "#pdx-issue-bills");
  const accent = attr(r.accent || "#94a3b8");
  return (
    TOPIC_CRAWL_STYLE +
    `<header id="pdx-crawl-topic" data-pdx-crawl-topic data-pdx-crawl-for="${attr(forPath)}"` +
    ` style="--pdx-topic-accent:${accent};border-left:6px solid ${accent};">` +
    `<p class="pdx-crawl-eye">${text(r.eyebrow || "Topic")}</p>` +
    `<h1>${text(r.title)}</h1>` +
    (r.description ? `<p>${text(r.description)}</p>` : "") +
    `<p><a class="pdx-crawl-jump" href="${jump}">See all bills on this topic</a></p>` +
    `</header>`
  );
}

function injectAfterBody(html: string, block: string): string {
  if (!block) return html;
  return html.replace(/<body[^>]*>/i, (m) => m + block);
}

// The honest dead end. A 404 status (not a 200 dressed as one) with a page that
// says what was asked for, why it is not here, and where to go instead.
//
// LOCAL DEV CAVEAT: `netlify dev` cannot show you this page. Its proxy emulates
// CDN file-shadowing by re-requesting `<path>.html`, `<path>.htm` and
// `<path>/index.html` whenever a response is 404 or 403, and then falling through
// to the matching redirect rule (netlify-cli, utils/proxy.js — "The request has
// failed but we might still have a matching redirect rule … that should kick in").
// The edge chain runs in front of that origin, so our 404 is consumed as a missing
// static file and /vote/* ends up rewritten to index.html anyway. On the CDN the
// edge function runs ahead of the redirect engine and a returned Response is the
// response. share-links.js carries the client-side safety net for exactly this
// gap: an unresolved /vote/ address states plainly that it did not open.
function notFoundPage(origin: string, message: string): Response {
  const title = "That vote isn’t in PolitiDex · PolitiDex";
  const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${text(title)}</title>
<meta name="robots" content="noindex" />
<meta name="description" content="${attr(message)}" />
<meta property="og:type" content="website" />
<meta property="og:title" content="${attr(title)}" />
<meta property="og:description" content="${attr(message)}" />
<meta property="og:url" content="${attr(origin + "/")}" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${attr(title)}" />
<meta name="twitter:description" content="${attr(message)}" />
<style>
  :root { color-scheme: dark; }
  body { margin:0; min-height:100vh; display:flex; align-items:center; justify-content:center;
         background:linear-gradient(135deg,#0a0f1e,#0d1526); color:#eef4ff;
         font-family:'Barlow',system-ui,-apple-system,'Segoe UI',sans-serif; padding:24px; }
  main { max-width:620px; }
  .eyebrow { color:#f59e0b; letter-spacing:.34em; font-size:.78rem; text-transform:uppercase; margin:0 0 14px; }
  h1 { font-size:clamp(1.6rem,4vw,2.4rem); line-height:1.15; margin:0 0 16px; }
  p { color:#9fb4d4; line-height:1.6; margin:0 0 14px; }
  a { display:inline-block; margin-top:14px; padding:12px 20px; border-radius:10px;
      background:#f5c842; color:#0a0f1e; font-weight:700; text-decoration:none; }
</style>
</head>
<body>
<main>
  <p class="eyebrow">Roll-call vote</p>
  <h1>We don’t have that vote.</h1>
  <p>${text(message)}</p>
  <p>Rather than show you the front page and let you think the link worked, here’s the plain answer: this address doesn’t resolve to a record we hold.</p>
  <a href="/">Go to PolitiDex</a>
</main>
</body>
</html>`;
  return new Response(body, {
    status: 404,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "public, max-age=60",
    },
  });
}


function decodeHtml(s: string): string {
  const named: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", middot: "·", mdash: "—", ndash: "–", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", nbsp: " " };
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, k: string) => {
    if (k[0] === "#") {
      const n = k[1].toLowerCase() === "x" ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10);
      return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : all;
    }
    return named[k.toLowerCase()] ?? all;
  });
}

function htmlResponse(res: Response, html: string, extra: Record<string, string> = {}): Response {
  const headers = new Headers(res.headers);
  headers.set("content-type", "text/html; charset=utf-8");
  headers.set("cache-control", "public, max-age=300");
  headers.delete("content-length");
  headers.delete("content-encoding");
  for (const [k, v] of Object.entries(extra)) headers.set(k, v);
  return new Response(html, { status: res.status, headers });
}

// Replace the shell's existing "index, follow" tag: leaving both would send
// crawlers two contradictory instructions.
function noindexProfile(html: string): string {
  html = html.replace(/<meta\s+name="robots"\s+content="[^"]*"\s*\/?>\s*/gi, "");
  const title = "Profile not found | PolitiDex";
  const description = "PolitiDex could not find a profile at this address. Search for a politician or official from the PolitiDex homepage.";
  html = html.replace(/<title>[^<]*<\/title>/i, "<title>" + title + "</title>");
  html = setMeta(html, "name", "description", attr(description));
  html = setMeta(html, "property", "og:title", attr(title));
  html = setMeta(html, "name", "twitter:title", attr(title));
  html = setMeta(html, "property", "og:description", attr(description));
  html = setMeta(html, "name", "twitter:description", attr(description));
  // Keep the canonical element so the browser can point it at a profile that loads later.
  html = setCanonical(html, attr(ORIGIN + "/"));
  return html.replace(/<\/head>/i, '<meta name="robots" content="noindex, follow" data-pdx-unknown-profile /></head>');
}

async function unknownProfileResponse(context: Context, forPath: string): Promise<Response> {
  const bare = await context.next();
  const ct = bare.headers.get("content-type") || "";
  if (!ct.includes("text/html")) return bare;
  let html = noindexProfile(await bare.text());
  if (forPath) html = injectAfterBody(html, genericCrawlBlock(forPath));
  return htmlResponse(bare, html);
}

function districtName(key: string): string {
  const m = /^([a-z]{2})-(statehouse|hd|house|statesenate|sd|cd)-(\d+)$/.exec(key);
  if (!m) return "";
  const st = STATES_BY_CODE[m[1].toUpperCase()];
  if (!st) return "";
  if (m[2] === "statehouse" || m[2] === "hd") return st + " House District " + m[3];
  if (m[2] === "statesenate" || m[2] === "sd") return st + " Senate District " + m[3];
  return st + " Congressional District " + m[3];
}

const STATES_BY_CODE: Record<string, string> = Object.fromEntries(
  ("AL Alabama|AK Alaska|AZ Arizona|AR Arkansas|CA California|CO Colorado|CT Connecticut|DE Delaware|FL Florida|GA Georgia|HI Hawaii|ID Idaho|IL Illinois|IN Indiana|IA Iowa|KS Kansas|KY Kentucky|LA Louisiana|ME Maine|MD Maryland|MA Massachusetts|MI Michigan|MN Minnesota|MS Mississippi|MO Missouri|MT Montana|NE Nebraska|NV Nevada|NH New Hampshire|NJ New Jersey|NM New Mexico|NY New York|NC North Carolina|ND North Dakota|OH Ohio|OK Oklahoma|OR Oregon|PA Pennsylvania|RI Rhode Island|SC South Carolina|SD South Dakota|TN Tennessee|TX Texas|UT Utah|VT Vermont|VA Virginia|WA Washington|WV West Virginia|WI Wisconsin|WY Wyoming")
    .split("|").map((x) => [x.slice(0, 2), x.slice(3)])
);

async function districtResponse(url: URL, context: Context): Promise<Response> {
  const res = await context.next();
  const ct = res.headers.get("content-type") || "";
  if (res.status !== 200 || !ct.includes("text/html")) return res;
  let html = await res.text();
  let title = "";
  let description = "";
  let canonical = "";
  const path = url.pathname;
  const board = /^\/district\/([A-Za-z0-9_-]+?)(?:\/|\.html)?$/.test(path) || /^\/district-[A-Za-z0-9_-]+\.html$/.test(path);
  if (board) {
    // The board document already names its district and its one canonical
    // address (alternate spellings carry the same canonical).
    const oldTitle = decodeHtml((/<title>([^<]*)<\/title>/i.exec(html) || [])[1] || "");
    const oldCanonical = decodeHtml((/<link\s+rel="canonical"\s+href="([^"]*)"/i.exec(html) || [])[1] || "");
    if (oldTitle && /^https:\/\/politidex\.fyi\/district\/[A-Za-z0-9_-]+$/.test(oldCanonical)) {
      const name = oldTitle.replace(/\s*·\s*district board.*$/i, "").trim();
      title = T.first([
        name + ": Representatives & District Board | PolitiDex",
        name + ": District Votes & Board | PolitiDex",
        name + " District Board | PolitiDex",
        name + " | PolitiDex",
      ]) || T.words(name, 53) + " | PolitiDex";
      description = name + ": see who holds this seat, the district board and the measures on its agenda.";
      if (description.length > 155) description = T.words(name, 90) + ": district board and measures on its agenda.";
      canonical = oldCanonical;
    }
  } else if (/^\/d\/ut-(?:statehouse|hd)-68\/?$/.test(path)) {
    title = "Utah House District 68: Representative & Issues | PolitiDex";
    description = "Utah House District 68 in Vernal, Uintah and Duchesne County: its representative, local seats and the issues residents are discussing.";
    canonical = ORIGIN + "/d/ut-statehouse-68";
  } else {
    const room = /^\/d\/([a-z]{2}-[a-z]+-\d+)\/([A-Za-z0-9_-]+)\/?$/.exec(path);
    const name = room ? districtName(room[1]) : "";
    const issues = (shareIndex as unknown as { issues: Record<string, string> }).issues;
    const raw = room && Object.prototype.hasOwnProperty.call(issues, room[2]) ? issues[room[2]] : "";
    if (room && name && raw) {
      const label = raw.replace(/^[^\p{L}\p{N}]+/u, "").trim();
      title = T.first([name + ": " + label + " | PolitiDex", name + ": " + label]) || name + ": " + T.words(label, Math.max(10, 62 - name.length));
      description = "Discussion of " + label + " in " + name + ". Read what neighbors are saying about this issue.";
      canonical = ORIGIN + "/d/" + room[1] + "/" + room[2];
    }
  }
  if (!canonical) return htmlResponse(res, html);
  const image = ORIGIN + "/assets/og-image.png";
  html = html.replace(/<title>[^<]*<\/title>/i, () => "<title>" + text(title) + "</title>");
  html = setCanonical(html, attr(canonical));
  html = setMeta(html, "name", "description", attr(description));
  html = setMeta(html, "property", "og:title", attr(title));
  html = setMeta(html, "property", "og:description", attr(description));
  html = setMeta(html, "property", "og:url", attr(canonical));
  html = setMeta(html, "property", "og:image", attr(image));
  html = setMeta(html, "property", "og:image:alt", attr(title));
  html = setMeta(html, "name", "twitter:title", attr(title));
  html = setMeta(html, "name", "twitter:description", attr(description));
  html = setMeta(html, "name", "twitter:image", attr(image));
  return htmlResponse(res, html);
}

export default async (req: Request, context: Context): Promise<Response | undefined> => {
  let url: URL;
  try {
    url = new URL(req.url);
  } catch {
    return; // unparseable — not ours to fix
  }

  // "My Stances" share links belong to stance-share.ts. Leave them entirely alone.
  if (url.searchParams.has("views")) return;

  // The former shared address remains the White House official's file. An old
  // link that names Utah, or a hyphenated form of the Utah id, goes to the Utah
  // candidate instead.
  const millerPath = new RegExp("^/p/(stephen[_-]miller(?:[_-](?:ut|utah))?)[/]?$", "i").exec(url.pathname);
  if (millerPath) {
    const requested = millerPath[1].toLowerCase().replace(/-/g, "_");
    const state = (url.searchParams.get("state") || "").trim().toLowerCase();
    const utah = requested !== "stephen_miller" || state === "utah" || state === "ut";
    if (utah && url.pathname !== "/p/stephen_miller_ut") {
      const dest = new URL(url.href);
      dest.pathname = "/p/stephen_miller_ut";
      if (state === "utah" || state === "ut") dest.searchParams.delete("state");
      return new Response(null, { status: 301, headers: { Location: dest.pathname + dest.search } });
    }
  }

  if (url.pathname.startsWith("/d/") || url.pathname.startsWith("/district/") || /^\/district-[A-Za-z0-9_-]+\.html$/.test(url.pathname)) {
    try {
      if (!url.searchParams.get("p")) return await districtResponse(url, context);
    } catch {
      return;
    }
  }

  const target = parseTarget(url);
  if (!target) {
    // /p/ addresses outside the id alphabet, and sentinel ids such as /p/null.
    if (url.pathname.startsWith("/p/")) {
      try { return await unknownProfileResponse(context, ""); } catch { return; }
    }
    return; // not a share link — straight through, nothing to do
  }

  try {
    const resolved = await resolveTarget(target, url.origin);

    // THE BILL DOCUMENT. /b/<sitting>/<number> is served bill.html, and its body
    // is written here — the measure the archive holds, or the honest empty. Scoped
    // by the PATH and by the target: a ?p= riding on a /b/ path resolves to a
    // profile and is left to the code below.
    const billForPath = BILL_DOC_PATH.test(url.pathname) && target.kind === "bill" ? url.pathname : "";
    if (billForPath) {
      const doc = await context.next();
      const docCt = doc.headers.get("content-type") || "";
      if (!docCt.includes("text/html")) return doc;
      let html = await doc.text();
      let status = doc.status;
      if (resolved && !("notFound" in resolved) && resolved.bill) {
        const canonical = ORIGIN + billDocPath(resolved.bill);
        html = applyMeta(html, resolved, url.origin, canonical);
        html = billSeam(html, billDocBlock(resolved.bill, billForPath));
        html = injectJsonLd(html, billJsonLd(resolved.bill, canonical, resolved.description || undefined));
      } else {
        // Unknown sitting, unknown number, or an archive we could not ask. The
        // head is left as bill.html ships it (its canonical names no bill), the
        // body says so, and no crawler is invited to keep the address. A
        // definitive miss is a real 404 — not a 200 dressed as a page.
        const definite = !!(resolved && "notFound" in resolved);
        html = noindex(billSeam(html, billEmptyBlock(billForPath, definite)));
        if (definite) status = 404;
      }
      const docHeaders = new Headers(doc.headers);
      docHeaders.set("content-type", "text/html; charset=utf-8");
      docHeaders.set("cache-control", "public, max-age=300");
      docHeaders.delete("content-length");
      docHeaders.delete("content-encoding");
      return new Response(html, { status, headers: docHeaders });
    }

    // A link we can prove is wrong. Only /vote/ addresses get the dead-end page,
    // and only on an explicit "no such roll call" from the API — a timeout or an
    // error falls through to the normal page instead. An unknown ?bill= on the
    // front page is not a dead end: the front page is still the front page, so it
    // passes through with its own head, as it always has.
    if (resolved && "notFound" in resolved) {
      if (resolved.kind !== "vote") return;
      return notFoundPage(url.origin, resolved.message);
    }
    // A PERSON ADDRESS ALWAYS GETS A PERSON DOCUMENT — its own, or a generic one.
    // Scoped by the PATH, exactly as the block below is: /p/<pid> is the address
    // where a crawl header belongs, and the ?p= form is a query on some other
    // surface. `asked` is the arriving id, kept verbatim (not canonicalised) so
    // the stamp the client compares against is the address in its own bar.
    const asked = PERSON_PATH.exec(url.pathname);
    const forPath = asked ? "/p/" + asked[1] : "";

    if (!resolved) {
      // Unknown but not disproven. The head is left entirely alone — there is no
      // record to title, describe or canonicalise, and index.html's own canonical
      // pointing at "/" is the right answer for an address that names nothing.
      // What the body gets is the generic block: the seam is filled so no cache
      // layer can fill it with another member's header. Every other unknown link
      // still passes straight through, untouched.
      if (!forPath) {
        if (url.pathname.startsWith("/p/")) return await unknownProfileResponse(context, "");
        return;
      }
      return await unknownProfileResponse(context, forPath);
    }

    const res = await context.next();
    const ct = res.headers.get("content-type") || "";
    if (!ct.includes("text/html")) return res;

    // The canonical address of the RECORD, not of the request. Everything the
    // reader's link happened to carry — a tracking param, a stale ?p= layered on
    // an /issue/ path, the ?issue= form of a Spotlight that also has a clean
    // path — normalizes to the one address that opens this record. og:url gets
    // the same value so three shares of one record unfurl as one entity.
    if ("notFound" in resolved) return;
    const canonical = resolved.bill ? ORIGIN + billDocPath(resolved.bill)
      : target.kind === "profile" && resolved.person ? ORIGIN + "/p/" + encodeURIComponent(resolved.person.pid)
      : ORIGIN + canonicalPath(target);
    let html = applyMeta(await res.text(), resolved, url.origin, canonical);

    // The body block, on a person file's own address only. Scoped by the PATH and
    // not just by the target kind: /issue/<slug>?p=<id> resolves to a profile (the
    // profile is what is on screen) but the DOCUMENT being served is the
    // Spotlight's, and two surfaces must not both claim the same <h1>.
    if (forPath) {
      // personCrawlBlock returns "" when the resolved target carries no person
      // (a Spotlight, a bill), and injectAfterBody is a no-op on "". So a person
      // PATH whose target is not a person leaves the seam empty — which is
      // unreachable today (a /p/ path always parses as a profile) and would be
      // the safe direction if it ever were not.
      const personBlock = personCrawlBlock(resolved, canonical, forPath);
      const personShard = resolved.person ? await loadPersonShard(url.origin, resolved.person.pid) : null;
      html = injectAfterBody(html, injectSummary(personBlock, personSummary(personShard)));
      if (resolved.person && resolved.person.name) {
        html = injectJsonLd(html, personJsonLd({
          name: resolved.person.name,
          office: resolved.person.office || undefined,
          state: resolved.person.state || undefined,
          url: canonical,
          judicial: resolved.judicial,
          description: resolved.description || undefined,
          shard: personShard,
        }));
      }
    }

    // The topic file's crawl header and the "See all bills" jump, only on the
    // /i/<key> document itself. Unknown keys never reach here (resolveTarget
    // returns null and we fail open, leaving issue.html's generic head).
    const topicAsked = TOPIC_PATH.exec(url.pathname);
    if (topicAsked && resolved.kind === "topic") {
      const topicBlock = topicCrawlBlock(resolved, canonical, "/i/" + topicAsked[1]);
      const issueShard = await loadIssueShard(url.origin, topicAsked[1]);
      html = injectAfterBody(html, injectSummary(topicBlock, issueSummary(topicAsked[1], issueShard)));
      if (issueShard && issueShard.nav) {
        // Inert until the live panel opens; then it becomes the panel's topic navigation.
        html = injectAfterBody(html, '<template id="pdx-issue-nav" data-key="' + attr(topicAsked[1]) + '">' +
          issueShard.nav.core + issueShard.nav.strip + "</template>");
      }
      if (resolved.title) html = injectJsonLd(html, issueJsonLd(resolved.title, canonical));
    }

    const headers = new Headers(res.headers);
    headers.set("content-type", "text/html; charset=utf-8");
    headers.set("cache-control", "public, max-age=300");
    headers.delete("content-length");
    headers.delete("content-encoding");
    return new Response(html, { status: res.status, headers });
  } catch {
    return; // fail open — never break a page over a preview
  }
};

export const config: Config = {
  // Every path here is a clean, shareable address that netlify.toml serves by
  // rewrite. Without this function each one would unfurl — and canonicalise — as
  // whichever document it was rewritten to, rather than as the record it names.
  //
  // NOT ALL OF THEM ARE index.html ANY MORE, and nothing here had to change for
  // that. /p/* now serves /person.html, /issue/* now serves /spotlight.html, and
  // this function never knew or cared: it calls context.next(), takes whatever
  // document the rewrite chain produced, and rewrites the tags it finds in that
  // document's head. What each of those documents has to hold up its end is the
  // tag set applyMeta looks for, in the attribute order setMeta/setCanonical
  // match (property-then-content, rel-then-href) — <title>, canonical,
  // name=description, og:title/description/url/image/image:alt and
  // twitter:title/description/image. spotlight.html carries all of them in that
  // order for exactly this reason, and scripts/test-spotlight-shell.mjs pins it.
  //
  // /i/* is the Issue File. parseTarget/resolveTarget now turn a vocabulary key
  // into a title, a description and a family-coloured card, so the head can
  // name the topic instead of the generic site. A key the index does not hold
  // fails open (issue.html's own static tags), rather than inventing a heading.
  // /issue/* remains the Spotlight writeup and is a different document.
  //
  // /b/* SERVES /bill.html, and it is the one path here whose BODY is written as
  // well as its head (see billSeam): the bill document is a template with a
  // marked seam, and this function fills it with the measure or the empty.
  path: ["/", "/index.html", "/issue/*", "/vote/*", "/p/*", "/b/*", "/i/*", "/d/*", "/district/*"],
};
