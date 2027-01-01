// seo-crawl — crawlable summary for the initial HTML of profile and issue pages.
// The summary is real, visible content inside the crawl header the edge already
// paints first. Readers and crawlers see the same words. It is not clipped,
// hidden, or placed in a noscript. When the live file mounts, person-file.js
// and issue-file.js hide that header as they already do, so the summary leaves
// with it and does not sit beside the hydrated page.
//
// The data is sharded: db/seo-crawl/person/<pid>.json and
// db/seo-crawl/issue/<key>.json. Each request fetches only its own shard from
// the published static file, so the edge bundle does not carry the corpus.

type Stance = { k?: string; q: string; vq?: number; h?: string; w?: string; d?: string; s?: string; u?: string; id?: string; n?: string };
type Vote = { d: string; pos: string; t: string; n?: string; q?: string; b?: string; h?: string; u?: string; a?: number };
type PersonCrawl = {
  score?: { pct: number; label: string; lens?: string; n?: number };
  stances?: Stance[];
  votes?: Vote[];
  related?: { id: string; n: string }[];
  utah?: number;
};
type IssueCrawl = {
  cards?: Stance[];
  bills?: { s: string; n: string; t: string }[];
};

const SAFE = /^[A-Za-z0-9_-]+$/;

export async function loadPersonShard(origin: string, pid: string): Promise<PersonCrawl | null> {
  return loadShard(origin, "person", pid);
}
export async function loadIssueShard(origin: string, key: string): Promise<IssueCrawl | null> {
  return loadShard(origin, "issue", key);
}

async function loadShard(origin: string, kind: "person" | "issue", id: string): Promise<any> {
  if (!SAFE.test(id)) return null;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 1500);
  try {
    const res = await fetch(new URL("/db/seo-crawl/" + kind + "/" + id + ".json", origin), {
      signal: ctrl.signal,
      headers: { accept: "application/json" },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

const SUMMARY_STYLE =
  "<style>#pdx-crawl-person .pdx-seo-summary,#pdx-crawl-person .pdx-seo-summary *,#pdx-crawl-topic .pdx-seo-summary,#pdx-crawl-topic .pdx-seo-summary *{font-family:system-ui,-apple-system,'Segoe UI',sans-serif}" +
  "#pdx-crawl-person .pdx-seo-summary ul,#pdx-crawl-topic .pdx-seo-summary ul{max-width:600px}</style>";

function text(s: unknown): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function attr(s: unknown): string {
  return text(s);
}

function billPath(sitting: string, number: string): string {
  return "/b/" + encodeURIComponent(sitting) + "/" + encodeURIComponent(number);
}

function posWord(pos: string): string {
  const p = String(pos || "").toLowerCase();
  if (p === "yea" || p === "yes" || p === "aye") return "Yea";
  if (p === "nay" || p === "no") return "Nay";
  if (p === "signed") return "Signed";
  if (p === "vetoed") return "Vetoed";
  if (p === "present") return "Present";
  if (p === "not_voting" || p === "not voting") return "Not voting";
  return pos ? pos.charAt(0).toUpperCase() + pos.slice(1) : "";
}

function stanceItem(card: Stance, who?: string): string {
  const issue = card.k ? '<a href="/i/' + attr(encodeURIComponent(card.k)) + '">' + text(card.h || card.k) + "</a>" : text(card.h || "");
  const person = card.id ? '<a href="/p/' + attr(encodeURIComponent(card.id)) + '">' + text(who || card.n || card.id) + "</a>: " : "";
  // Only entries the generator identified as the politician's verbatim words get quotation marks.
  const quote = card.vq === 1
    ? '<span class="pdx-seo-quote" data-verbatim="1">“' + text(card.q) + "”</span>"
    : '<span class="pdx-seo-description">' + text(card.q) + "</span>";
  const bits: string[] = [];
  if (card.d) bits.push("<time datetime=\"" + attr(card.d) + "\">" + text(card.d) + "</time>");
  if (card.u) bits.push('<a href="' + attr(card.u) + '" rel="nofollow noopener">' + text(card.s || "Source") + "</a>");
  else if (card.s) bits.push(text(card.s));
  return "<li>" + person + (issue ? issue + ": " : "") + quote + (bits.length ? " (" + bits.join(", ") + ")" : "") + "</li>";
}

function mentionsBill(title: string, number: string): boolean {
  const parts = String(number || "").match(/[A-Za-z]+|\d+/g) || [];
  if (!parts.length) return false;
  return new RegExp("(?<![A-Za-z0-9])" + parts.join("[\\s.]*") + "(?![A-Za-z0-9])", "i").test(title);
}

function billLabel(number: string | undefined, title: string): string {
  const n = String(number || "").trim();
  const t = String(title || "").trim();
  if (!n) return t || "Vote";
  if (!t) return n;
  if (mentionsBill(t, n)) {
    const parts = n.match(/[A-Za-z]+|\d+/g) || [];
    const lead = new RegExp("^" + parts.join("[\\s.]*") + "(?![A-Za-z0-9])[\\s,;:·–—-]*", "i");
    const m = lead.exec(t);
    if (m) {
      const rest = t.slice(m[0].length);
      return rest ? n + " · " + rest : n;
    }
    return t;
  }
  return n + " · " + t;
}

function voteItem(v: Vote): string {
  const label = billLabel(v.n, v.t || (v.n ? "" : v.q || ""));
  const link = v.b
    ? '<a href="' + attr(billPath(...(v.b.split("|") as [string, string]))) + '">' + text(label) + "</a>"
    : v.h
      ? '<a href="' + attr(v.h) + '">' + text(label) + "</a>"
      : text(label);
  const src = v.u ? ' <a href="' + attr(v.u) + '" rel="nofollow noopener">Official record</a>' : "";
  const when = v.d ? ' · <time datetime="' + attr(v.d) + '">' + text(v.d) + "</time>" : "";
  return "<li>" + text(posWord(v.pos)) + " on " + link + when + (src ? " ·" + src : "") + "</li>";
}

export function personSummary(rec: PersonCrawl | null | undefined): string {
  if (!rec) return "";
  const parts: string[] = [];
  if (rec.score) {
    const lens = rec.score.lens ? " (" + text(rec.score.lens) + ")" : "";
    parts.push("<p>Word vs Action: " + text(String(rec.score.pct)) + "% · " + text(rec.score.label) + lens + "</p>");
  }
  if (rec.stances && rec.stances.length) {
    parts.push("<h2>Stated positions</h2><ul>" + rec.stances.map((c) => stanceItem(c)).join("") + "</ul>");
  }
  if (rec.votes && rec.votes.length) {
    const actions = rec.votes.every((v) => v.a);
    parts.push("<h2>" + (actions ? "Recent key actions" : "Recent key votes") + "</h2><ul>" + rec.votes.map(voteItem).join("") + "</ul>");
  }
  const links: string[] = [];
  if (rec.utah) links.push('<a href="/utah">Utah politicians</a>');
  for (const r of rec.related || []) {
    links.push('<a href="/p/' + attr(encodeURIComponent(r.id)) + '">' + text(r.n) + "</a>");
  }
  if (links.length) parts.push("<h2>Related profiles</h2><p>" + links.join(" · ") + "</p>");
  if (!parts.length) return "";
  return SUMMARY_STYLE + '<section class="pdx-seo-summary" data-pdx-seo-summary>' + parts.join("") + "</section>";
}

export function issueSummary(key: string, rec: IssueCrawl | null | undefined): string {
  if (!rec) return "";
  const parts: string[] = [];
  if (rec.cards && rec.cards.length) {
    parts.push("<h2>Stated positions</h2><ul>" + rec.cards.map((c) => stanceItem({ ...c, k: undefined, h: "" })).join("") + "</ul>");
  }
  if (rec.bills && rec.bills.length) {
    parts.push(
      "<h2>Bills on this issue</h2><ul>" +
        rec.bills.map((b) => '<li><a href="' + attr(billPath(b.s, b.n)) + '">' + text(billLabel(b.n, b.t)) + "</a></li>").join("") +
        "</ul>",
    );
  }
  if (!parts.length) return "";
  return SUMMARY_STYLE + '<section class="pdx-seo-summary" data-pdx-seo-summary>' + parts.join("") + "</section>";
}

function ld(obj: unknown): string {
  return '<script type="application/ld+json" data-pdx-seo-ld>' + JSON.stringify(obj).replace(/</g, "\\u003c") + "</script>";
}

export function personJsonLd(opts: { name: string; office?: string; state?: string; url: string; judicial?: boolean }): string {
  const person: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: opts.name,
    url: opts.url,
  };
  if (opts.office) person.jobTitle = opts.office;
  if (opts.state) person.homeLocation = { "@type": "Place", name: opts.state };
  const crumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "PolitiDex", item: "https://politidex.fyi/" },
      ...(opts.state && /utah/i.test(opts.state) || (opts.state && /^UT\b/.test(opts.state))
        ? [{ "@type": "ListItem", position: 2, name: "Utah", item: "https://politidex.fyi/utah" }]
        : []),
      { "@type": "ListItem", position: opts.state && (/utah/i.test(opts.state) || /^UT\b/.test(opts.state)) ? 3 : 2, name: opts.name, item: opts.url },
    ],
  };
  return ld(person) + ld(crumbs);
}

export function issueJsonLd(name: string, url: string): string {
  return ld({
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "PolitiDex", item: "https://politidex.fyi/" },
      { "@type": "ListItem", position: 2, name: name, item: url },
    ],
  });
}

export function injectSummary(block: string, summary: string): string {
  if (!block || !summary) return block;
  if (block.includes("</header>")) return block.replace("</header>", summary + "</header>");
  return block + summary;
}

export function injectJsonLd(html: string, snippet: string): string {
  if (!snippet || html.includes("data-pdx-seo-ld")) return html;
  return html.replace(/<\/head>/i, snippet + "</head>");
}
