#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// gen-official-bio-sites.mjs — OFFLINE generator for db/official-bio-sites.json
//
// An official legislature member page often links the member's own website
// ("Webpage" / "Website"). The legislature published that link, so the site it
// points to is the member's own site (page-ownership.mjs, kind
// official_bio_site) — even when its address does not carry their last name
// (repstephanie.com for Stephanie Borowicz).
//
// Reads the member pages the repo already ships
// (db/raw-ingest-openstates-member-pages-2026-12.json: official state
// legislature pages only), fetches each ONCE (public pages, polite: 2 at a time
// per host, a pause between requests), and keeps a link only when
//   · it sits on an anchor labelled web page / website / homepage / official
//     site, or right after the words "Website:" / "Web page:";
//   · it is an http(s) address on a host that is not social media, not a
//     government / chamber host (those are already judged by the ownership
//     rules), not on the bio page's own site, and not a tier-3 reference page;
//   · the link is followed (a public GET or HEAD) and the final host after
//     redirects is recorded too (a04.asmdc.org → aguiar-curry.asmdc.org), so
//     pages on the live host match; a redirect up to a broader caucus / root
//     host is dropped;
//   · no other politician's bio links the same host, and no two members'
//     links redirect to the same host (a caucus or party site listed by many
//     members is nobody's own).
// Never run by the cron or the build. Writes nothing but the one file.
//
//   node scripts/gen-official-bio-sites.mjs [--limit N] [--cache DIR] [--cached-only]
// ═══════════════════════════════════════════════════════════════════════════
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { tierThreeReason } from "../netlify/lib/page-ownership.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(root, "db/raw-ingest-openstates-member-pages-2026-12.json");
const OUT = path.join(root, "db/official-bio-sites.json");
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > -1 ? process.argv[i + 1] : d; };
const LIMIT = Number(arg("--limit", 0)) || 0;
const CACHE = arg("--cache", "");
const CACHED_ONLY = process.argv.includes("--cached-only");
const UA = "Mozilla/5.0 (compatible; PolitiDexBot/1.0; +https://politidex.fyi/crawler)";

const SOCIAL = /(^|\.)(facebook|fb|twitter|x|instagram|youtube|youtu|linkedin|tiktok|flickr|threads|bsky|truthsocial|mastodon|vimeo|pinterest|snapchat|medium|substack|wikipedia|ballotpedia|votesmart|opensecrets|followthemoney|govtrack|legiscan|openstates|google|apple|microsoft|goo|bit|t)\.(com|net|org|me|app|gl|ly|co|social)$/i;
// Link wrappers / shorteners: the live site is the host they redirect to, not these.
const WRAPPER = /(^|\.)(mimecast|bitly|tinyurl|ow\.ly|linktr\.ee|lnkd\.in|rebrand\.ly|cutt\.ly|t\.co|tiny\.cc)\./i;
export const isWrapperHost = (h) => WRAPPER.test(String(h || ""));
const GOVISH = /\.(gov|mil)$|\.gov\.[a-z]{2}$|\.state\.[a-z]{2}\.us$|\.(leg|legis|house|senate|assembly)\.[a-z.]+$/i;
export const registrable = (h) => String(h || "").toLowerCase().replace(/^www\d?\./, "").split(".").slice(-2).join(".");
export const hostOf = (u) => { try { return new URL(u).hostname.toLowerCase().replace(/^www\d?\./, ""); } catch { return ""; } };
/** Is `broader` a parent host of `specific`? asmdc.org is broader than a04.asmdc.org. */
export const isBroaderHost = (broader, specific) => {
  const b = String(broader || ""), s = String(specific || "");
  return Boolean(b && s && b !== s && s.endsWith(`.${b}`));
};
/** Hosts a stored site covers: the linked host, plus a different final host after redirects. */
export function siteHosts(site) {
  const out = [];
  for (const h of [site?.host, site?.final_host]) {
    const x = String(h || "").toLowerCase();
    if (x && !out.includes(x)) out.push(x);
  }
  return out;
};
const strip = (s) => String(s || "").replace(/<[^>]+>/g, " ").replace(/&nbsp;|&#160;/g, " ").replace(/\s+/g, " ").trim();
const LABEL = /\b(?:web ?site|web ?page|home ?page|official (?:web)?site|personal (?:web)?site)\b/i;

/** Candidate links on one bio page: [{ url, label }]. Pure. */
export function webpageLinks(html, pageUrl) {
  const out = [];
  const body = String(html || "");
  const re = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = re.exec(body))) {
    const attrs = m[1];
    const href = (attrs.match(/\bhref\s*=\s*["']([^"']+)["']/i) || [])[1];
    if (!href || !/^https?:\/\//i.test(href.trim())) continue;
    const label = [attrs.match(/aria-label\s*=\s*["']([^"']*)["']/i)?.[1], attrs.match(/\btitle\s*=\s*["']([^"']*)["']/i)?.[1], strip(m[2])].filter(Boolean).join(" ");
    const before = strip(body.slice(Math.max(0, m.index - 160), m.index));
    if (LABEL.test(label) || /\b(?:web ?site|web ?page)\s*:?\s*$/i.test(before)) out.push({ url: href.trim().replace(/&amp;/g, "&"), label: strip(label).slice(0, 80) });
  }
  const pageHost = hostOf(pageUrl);
  const seen = new Set();
  return out.filter((c) => {
    const h = hostOf(c.url);
    if (!h || seen.has(h)) return false;
    seen.add(h);
    if (registrable(h) === registrable(pageHost)) return false;
    if (SOCIAL.test(h) || GOVISH.test(h)) return false;
    if (tierThreeReason(c.url, "")) return false;
    return true;
  });
}

async function fetchPage(url, tries = 2) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: { "user-agent": UA, accept: "text/html" }, redirect: "follow", signal: AbortSignal.timeout(20000) });
      if (r.ok) return { html: await r.text(), final: r.url };
      if (r.status === 404 || r.status === 410) return { html: "", final: r.url, status: r.status };
    } catch {}
    await new Promise((s) => setTimeout(s, 800));
  }
  return null;
}

/** Follow redirects on a linked site (GET, HEAD if GET is refused). { final } or null. */
async function resolveSite(url, tries = 2) {
  const opts = { headers: { "user-agent": UA, accept: "text/html" }, redirect: "follow", signal: AbortSignal.timeout(15000) };
  for (let i = 0; i < tries; i++) {
    for (const method of ["GET", "HEAD"]) {
      try {
        const r = await fetch(url, { ...opts, method });
        if (r.url) return { final: r.url, status: r.status };
      } catch {}
    }
    await new Promise((s) => setTimeout(s, 800));
  }
  return null;
}

async function main() {
  const src = JSON.parse(fs.readFileSync(SRC, "utf8"));
  let entries = Object.entries(src.politicians);
  if (LIMIT) entries = entries.slice(0, LIMIT);
  const byHost = new Map();
  for (const e of entries) { const h = hostOf(e[1].url); (byHost.get(h) || byHost.set(h, []).get(h)).push(e); }
  const found = {}; let fetched = 0, failed = 0;
  if (CACHE) fs.mkdirSync(CACHE, { recursive: true });
  const cachePath = (pid) => path.join(CACHE, `${pid}.json`);
  const workHost = async (list) => {
    for (const [pid, p] of list) {
      let page = CACHE && fs.existsSync(cachePath(pid)) ? JSON.parse(fs.readFileSync(cachePath(pid), "utf8")) : null;
      if (!page) {
        if (CACHED_ONLY) { failed++; continue; }
        page = await fetchPage(p.url);
        if (page && CACHE) fs.writeFileSync(cachePath(pid), JSON.stringify(page));
        await new Promise((s) => setTimeout(s, 250));
      }
      if (!page) { failed++; continue; }
      fetched++;
      const links = webpageLinks(page.html, page.final || p.url);
      if (links.length) found[pid] = { bio: p.url, state: p.state, sites: links };
    }
  };
  // 2 workers per host, many hosts at once.
  const jobs = [];
  for (const list of byHost.values()) {
    const half = Math.ceil(list.length / 2);
    jobs.push(list.slice(0, half), list.slice(half));
  }
  let next = 0;
  await Promise.all(Array.from({ length: 24 }, async () => { while (next < jobs.length) { const j = jobs[next++]; if (j.length) await workHost(j); } }));
  // Follow each linked site and record the host it lands on (a short caucus
  // alias often 301s to the member's live host).
  const siteCache = CACHE ? path.join(CACHE, "_sites") : "";
  if (siteCache) fs.mkdirSync(siteCache, { recursive: true });
  const siteKey = (u) => String(u).replace(/[^a-zA-Z0-9]+/g, "_").slice(0, 180);
  const unique = [...new Map(Object.values(found).flatMap((f) => f.sites).map((s) => [s.url, s.url])).keys()];
  const finals = new Map();
  let resolved = 0, resolveFailed = 0;
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(12, unique.length || 1) }, async () => {
    while (i < unique.length) {
      const u = unique[i++];
      const cp = siteCache ? path.join(siteCache, `${siteKey(u)}.json`) : "";
      let r = cp && fs.existsSync(cp) ? JSON.parse(fs.readFileSync(cp, "utf8")) : null;
      if (!r) {
        r = await resolveSite(u);
        if (cp && r) fs.writeFileSync(cp, JSON.stringify(r));
        await new Promise((s) => setTimeout(s, 200));
      }
      if (r?.final) { finals.set(u, r.final); resolved++; } else resolveFailed++;
    }
  }));
  for (const f of Object.values(found)) for (const s of f.sites) {
    const fin = finals.get(s.url);
    if (fin) { s.final_url = fin; s.final_host = hostOf(fin); }
  }

  // A host listed by more than one politician — as the bio's link OR as the
  // host that link redirects to — is nobody's own.
  const owners = new Map();
  const claim = (h, pid) => { if (!h) return; (owners.get(h) || owners.set(h, new Set()).get(h)).add(pid); };
  for (const [pid, f] of Object.entries(found)) for (const s of f.sites) {
    if (!isWrapperHost(hostOf(s.url))) claim(hostOf(s.url), pid);
    if (s.final_host && s.final_host !== hostOf(s.url) && !isWrapperHost(s.final_host)) claim(s.final_host, pid);
  }
  const shared = [...owners].filter(([, s]) => s.size > 1).map(([h]) => h).sort();
  const uniqueOwner = (h) => h && (owners.get(h)?.size || 0) === 1;
  const okHost = (h, pageUrl) => h && !SOCIAL.test(h) && !GOVISH.test(h) && !tierThreeReason(`https://${h}/`, "");
  const politicians = {};
  let sites = 0, redirected = 0, finalDroppedShared = 0, finalDroppedRoot = 0;
  const rootDropped = [];
  for (const pid of Object.keys(found).sort()) {
    const keep = [];
    for (const s of found[pid].sites) {
      const host = hostOf(s.url);
      const fh = s.final_host && s.final_host !== host ? s.final_host : "";
      const finalOk = fh && uniqueOwner(fh) && okHost(fh) && !isWrapperHost(fh) && !isBroaderHost(fh, host);
      if (isWrapperHost(host)) {
        // A Mimecast / shortener link is not their site; the host it lands on may be.
        if (!finalOk) continue;
        keep.push({ host: fh, url: s.final_url || s.url, label: s.label });
        continue;
      }
      if (!uniqueOwner(host)) continue;
      const row = { host, url: s.url, label: s.label };
      if (fh) {
        if (isBroaderHost(fh, host)) { finalDroppedRoot++; rootDropped.push(`${host} → ${fh}`); }
        else if (!uniqueOwner(fh) || !okHost(fh) || isWrapperHost(fh)) { finalDroppedShared++; }
        else { row.final_host = fh; row.final_url = s.final_url; redirected++; }
      }
      keep.push(row);
    }
    if (!keep.length) continue;
    politicians[pid] = { bio: found[pid].bio, state: found[pid].state, sites: keep };
    sites += keep.length;
  }
  const doc = {
    _note: "Sites an official state legislature member page links as the member's own web page (page-ownership.mjs official_bio_site). Generated OFFLINE by scripts/gen-official-bio-sites.mjs from the official member pages in db/raw-ingest-openstates-member-pages-2026-12.json; public pages only. When the linked address redirects to a different host, that final host is recorded too (and counts as theirs). Hosts linked by more than one member, and final hosts that several members redirect to or that are a broader caucus / root of the linked host, are dropped. The cron and the build never fetch for it; re-run the script to refresh.",
    version: "official-bio-sites-2026-12-v2",
    fetched_on: new Date().toISOString().slice(0, 10),
    summary: { bio_pages_read: fetched, bio_pages_failed: failed, sites_resolved: resolved, sites_resolve_failed: resolveFailed, politicians_with_site: Object.keys(politicians).length, sites, sites_with_final_host: redirected, shared_hosts_dropped: shared.length, final_hosts_dropped_shared: finalDroppedShared, final_hosts_dropped_root: finalDroppedRoot },
    shared_hosts_dropped: shared,
    ...(rootDropped.length ? { final_hosts_dropped_root: [...new Set(rootDropped)].sort() } : {}),
    politicians,
  };
  fs.writeFileSync(OUT, JSON.stringify(doc, null, 1) + "\n");
  console.log(JSON.stringify(doc.summary));
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
