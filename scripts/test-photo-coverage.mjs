#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// PolitiDex — the share / arrival pool must never open on initials
// ─────────────────────────────────────────────────────────────────────────────
// An Official Record share card is an image with a real face on it. The reader
// taps it, lands on #record=<pid>~<issue>, and the arrival sheet paints before —
// or entirely without — a Firestore round trip. If that member's only photo lives
// in Firestore, the shared card showed a face and the page it opens shows a
// party-tinted medallion instead. Same person, two different faces, one of them
// no face at all.
//
// So every member who can be the subject of a vote-derived Official Record card
// must resolve a photo from the BUNDLED tiers alone (CMP_DATA → BROWSE_PHOTOS).
// That pool is exactly the slug set of db/vr-member-map.json, because the Voting
// Record ingest attributes a roll call to a member only through that map.
//
// This test fails when someone widens the member map without adding a face, and
// when a curated photo value stops being a usable image URL. It deliberately does
// NOT assert a floor for the wider roster — initials are the honest fallback there
// and pretending otherwise would just invite invented photos.
//
//   node scripts/test-photo-coverage.mjs
//
// READ-ONLY, offline. No network, no key.
// ─────────────────────────────────────────────────────────────────────────────

import { browsePhotos, cmpData, arrivalSlugs, bundledPhoto, pageSource } from "./audit-photo-coverage.mjs";
import { readFileSync } from "node:fs";

let pass = 0;
const fails = [];
const ok = (cond, msg) => { if (cond) pass++; else fails.push(msg); };

const bp = browsePhotos();
const cmp = cmpData();
const arrivals = arrivalSlugs(); // slug → bioguide

// consistency.js's arrival sheet accepts only these forms in the photo slot; an
// emoji or a bare word there is a broken frame, not a photo.
const URLISH = /^(https?:\/\/|\/|data:image\/)/i;

// ── The bundled portraits parsed at all ──────────────────────────────────────
// ONE PORTRAIT PER PERSON (v294): a face lives on the roster row's `photo` field,
// and BROWSE_PHOTOS keeps only the people with no roster row. The pool these
// checks walk is both: every roster portrait, then whatever the map still holds.
const rosterPhotos = Object.fromEntries(Object.entries(cmp)
  .filter(([, d]) => d && d.photo && String(d.photo).trim()).map(([k, d]) => [k, String(d.photo)]));
const faces = Object.assign({}, bp, rosterPhotos);
ok(Object.keys(rosterPhotos).length > 300, `cmp-data.js carries only ${Object.keys(rosterPhotos).length} roster portraits — did the field's shape change?`);
ok(Object.keys(bp).length > 0, "BROWSE_PHOTOS parsed no entries — did the map's shape change?");
for (const k of Object.keys(bp)) ok(!cmp[k], `BROWSE_PHOTOS.${k} has a roster row — its face belongs on the row's photo field`);
ok(arrivals.size > 0, "db/vr-member-map.json yielded no slugs");

// ── Every arrival-pool member resolves a bundled photo ──────────────────────
const noFace = [];
for (const slug of [...arrivals.keys()].sort()) {
  const url = bundledPhoto(slug, bp, cmp);
  if (!url) noFace.push(`${slug} (bioguide ${arrivals.get(slug)})`);
  else ok(URLISH.test(url), `${slug}: photo value is not a usable image URL — ${url}`);
}
ok(noFace.length === 0,
  `${noFace.length} member(s) in the share/arrival pool have no bundled photo, so a shared ` +
  `#record= link opens on initials after showing a face:\n      ` + noFace.join("\n      "));

// ── Every curated value is a usable image URL, pool or not ──────────────────
const malformed = Object.entries(faces).filter(([, v]) => !URLISH.test(String(v)));
ok(malformed.length === 0,
  `the bundled portraits hold ${malformed.length} value(s) that are not an image URL: ` +
  malformed.map(([k]) => k).join(", "));

// ── No duplicate keys ───────────────────────────────────────────────────────
// browsePhotos() returns an object, so a duplicate key would silently win and
// quietly replace a curated photo. Count the source lines instead — reading the
// same page source browsePhotos() parses, so the two cannot disagree about where
// the map lives. (It moved from an inline block in index.html into compare-hub.js
// during the first-paint pass; pageSource() spans the document and the scripts it
// loads, so neither this check nor the parse cares which file it sits in.)
const html = pageSource();
const open = html.indexOf("var BROWSE_PHOTOS = {");
const body = html.slice(open, html.indexOf("\n    };", open));
const seen = new Set(); const dups = [];
for (const m of body.matchAll(/^\s*([A-Za-z0-9_]+)\s*:\s*'/gm)) {
  if (seen.has(m[1])) dups.push(m[1]); else seen.add(m[1]);
}
ok(dups.length === 0, `BROWSE_PHOTOS declares ${dups.length} duplicate key(s), so a curated photo is being overwritten: ${dups.join(", ")}`);
ok(seen.size === Object.keys(bp).length,
  `line-scan found ${seen.size} keys but the parsed map has ${Object.keys(bp).length}`);

// ── Hosts stay on the trusted, already-used set ─────────────────────────────
// Not a style rule — a new host is a new availability and a new trust dependency
// for faces on an accountability app. Widen this list deliberately, not by accident.
const ALLOWED = new Set([
  "raw.githubusercontent.com",   // unitedstates/images — official congressional portraits
  "upload.wikimedia.org",        // Wikimedia Commons, hashed thumb form (legacy)
  "commons.wikimedia.org",       // Wikimedia Commons, hash-independent Special:FilePath
  "bioguide.congress.gov",       // official Bioguide portraits
  "le.utah.gov",                 // official Utah legislature portraits
  "insurance.utah.gov",          // official Utah agency portrait
  // Person photos wave 1 (v326): official .gov / .us hosts only, one per host a
  // stored portrait sits on. A campaign site, a website-builder CDN, or an .org /
  // .net / .com host is never added here; those rows keep the building.
  "ag.hawaii.gov",
  "ago.mo.gov",
  "ago.nebraska.gov",
  "ago.vermont.gov",
  "ago.wv.gov",
  "alison.legislature.state.al.us",
  "apps.senate.virginia.gov",
  "atg.sd.gov",
  "attorneygeneral.delaware.gov",
  "attorneygeneral.nd.gov",
  "attorneygeneral.utah.gov",
  "beaver.utah.gov",
  "bidenwhitehouse.archives.gov",
  "cdn.ilga.gov",
  "cdn.www.sba.gov",
  "coag.gov",
  "docs.legis.wisconsin.gov",
  "dojmt.gov",
  "gc.nh.gov",
  "georgewbush-whitehouse.archives.gov",
  "governor.ohio.gov",
  "historycms.house.gov",
  "images.house.mo.gov",
  "ironcountyut.gov",
  "ivinsutah.gov",
  "jobs.utah.gov",
  "kane.utah.gov",
  "leg.colorado.gov",
  "leg.wa.gov",
  "legislature.ky.gov",
  "lrl.texas.gov",
  "ltgov.georgia.gov",
  "ltgovhosemann.ms.gov",
  "malegislature.gov",
  "mayor.lacity.gov",
  "media.api.sf.gov",
  "mgaleg.maryland.gov",
  "mn.gov",
  "nephi.utah.gov",
  "oag.maryland.gov",
  "obamawhitehouse.archives.gov",
  "oklahoma.gov",
  "portal.ct.gov",
  "pub.njleg.gov",
  "riag.ri.gov",
  "schools.utah.gov",
  "senate.la.gov",
  "senate.michigan.gov",
  "senate.texas.gov",
  "sheriff.utahcounty.gov",
  "sos.oregon.gov",
  "trumpwhitehouse.archives.gov",
  "washingtonutah.gov",
  "www.ag.ky.gov",
  "www.alabamaag.gov",
  "www.azleg.gov",
  "www.capitol.tn.gov",
  "www.chicago.gov",
  "www.cms.gov",
  "www.daggettcounty.gov",
  "www.daviscountyutah.gov",
  "www.doj.nh.gov",
  "www.doj.state.or.us",
  "www.draperutah.gov",
  "www.fbi.gov",
  "www.federalreserve.gov",
  "www.flsenate.gov",
  "www.fortworthtexas.gov",
  "www.ftc.gov",
  "www.garfield.utah.gov",
  "www.heberut.gov",
  "www.herriman.gov",
  "www.hhs.gov",
  "www.houstontx.gov",
  "www.in.gov",
  "www.kaysville.gov",
  "www.kslegislature.gov",
  "www.laytoncityutah.gov",
  "www.leg.state.nv.us",
  "www.legis.ga.gov",
  "www.lrl.mn.gov",
  "www.maine.gov",
  "www.mass.gov",
  "www.michigan.gov",
  "www.midwaycityut.gov",
  "www.murray.utah.gov",
  "www.nasa.gov",
  "www.ncleg.gov",
  "www.njoag.gov",
  "www.nm.gov",
  "www.nyc.gov",
  "www.nysenate.gov",
  "www.oag.state.va.us",
  "www.ohiosenate.gov",
  "www.oregonlegislature.gov",
  "www.pa.gov",
  "www.palegis.us",
  // State legislator photos, pass 1 (Dec 2026): official legislature portraits
  "nyassembly.gov",
  "www.house.mn.gov",
  "legislature.maine.gov",
  "www.phila.gov",
  "www.phoenix.gov",
  "www.richcounty.gov",
  "www.saltlakecounty.gov",
  "www.sanpetecountyutah.gov",
  "www.scag.gov",
  "www.scstatehouse.gov",
  "www.sec.gov",
  "www.senate.ca.gov",
  "www.senate.michigan.gov",
  "www.senate.mo.gov",
  "www.senatedems.ct.gov",
  "www.sjc.utah.gov",
  "www.slc.gov",
  "www.sos.alabama.gov",
  "www.summitcountyutah.gov",
  "www.tooelecity.gov",
  "www.wasatchcounty.gov",
  "www.washco.utah.gov",
  "www.westjordan.utah.gov",
  "www.whitehouse.gov",
  "www.wvc-ut.gov",
  "www.wyocourts.gov",
  // CAMPAIGN PORTRAITS (wave 1b, v327). Only for a row with no official portrait
  // anywhere: the person's own campaign site, naming the same person and office or
  // candidacy, one single portrait served from that site's own domain (never a CDN,
  // news site or third party). An official portrait is never replaced by one of these.
  // Each host is recorded with its reason in PORTRAIT_SWEEP.md.
  // campaign-hosts:begin
  "jamie4sanjuan.com",
  "marshajudkins.com",
  "nickbrownforag.com",
  "sheriffjaredrigby.org",
  "teamkaufusi.com",
  "www.bilzerianforcongress.com",
  "www.brycedunford.com",
  "www.gartenforsenate.com",
  // Wave 1c (v328): a portrait embedded on the person's own campaign page whose file
  // the site's builder serves. The toml pins each builder CDN to that campaign
  // site's own folder, so the proxy cannot fetch another customer's images.
  "hogan4schools.com",
  "images.squarespace-cdn.com",
  "cdn.prod.website-files.com",
  // Wave 1d (v329): the same person on their own campaign site, whatever office
  // it names. Wix's media host is shared, so the toml pins it to the one site
  // owner's media prefix.
  "jarettwaite.com",
  "static.wixstatic.com",
  // campaign-hosts:end
  // FACEBOOK PORTRAITS (wave 1d, v329). Only for a row with no official or
  // campaign portrait: the profile photo of the person's OWN Facebook Page, a Page
  // that names them as running for or holding the seat, stored as the Graph
  // picture endpoint for that Page (fbcdn file URLs are signed and expire). The
  // toml pins the endpoint to each Page; the face prints "Facebook photo · not an
  // official portrait." under it.
  // facebook-hosts:begin
  "graph.facebook.com",
  // facebook-hosts:end
]);
const strayHosts = new Map();
for (const [k, v] of Object.entries(faces)) {
  if (!/^https?:\/\//i.test(String(v))) continue; // root-relative/data: handled above
  const h = (String(v).split("/")[2] || "").toLowerCase();
  if (!ALLOWED.has(h)) strayHosts.set(h, [...(strayHosts.get(h) || []), k]);
}
ok(strayHosts.size === 0,
  `the bundled portraits point at ${strayHosts.size} host(s) outside the trusted set: ` +
  [...strayHosts].map(([h, ks]) => `${h} (${ks.slice(0, 4).join(", ")})`).join("; "));

// ── The roster-correction tier agrees with the bundled one ──────────────────
// _getPhotoUrl() prefers PROFILES[pid].photo — the live Firestore roster — over
// every bundled tier, so BROWSE_PHOTOS cannot repair a stored portrait that is
// not dead but simply the WRONG PERSON. `kennedy` was filed with K000404
// (Kimberlyn King-Hinds, MP) instead of K000403, an image that loads, so no
// onerror ever reported it. firebase-boot.js therefore carries PDX_PHOTO_FIX and
// applies it to every document as it lands.
//
// That makes it a THIRD copy of a portrait url, and the drift is invisible: the
// roster tier would keep winning with one face while BROWSE_PHOTOS holds another,
// and both load. So each correction is pinned to the curated map here — same pid,
// same url, host inside ALLOWED — and the map is required to be applied at every
// PROFILES write site, because a correction that misses one ingest path is a fix
// that works until the fallback runs.
const fbSrc = readFileSync(new URL("../firebase-boot.js", import.meta.url), "utf8");
const fixOpen = fbSrc.indexOf("var PDX_PHOTO_FIX = {");
ok(fixOpen !== -1, "firebase-boot.js declares no PDX_PHOTO_FIX map, so a roster portrait naming the wrong person can no longer be corrected");
if (fixOpen !== -1) {
  const fixBody = fbSrc.slice(fixOpen, fbSrc.indexOf("};", fixOpen));
  const fixes = [...fixBody.matchAll(/^\s*([A-Za-z0-9_]+)\s*:\s*'([^']+)'/gm)].map((m) => [m[1], m[2]]);
  ok(fixes.length > 0, "PDX_PHOTO_FIX parsed no entries — did the map's shape change?");
  for (const [pid, url] of fixes) {
    ok(URLISH.test(url), `PDX_PHOTO_FIX.${pid} is not a usable image URL — ${url}`);
    const host = (url.split("/")[2] || "").toLowerCase();
    ok(ALLOWED.has(host),
      `PDX_PHOTO_FIX.${pid} points at ${host}, which is outside the trusted portrait set — ` +
      `a correction may not introduce a host the share card's proxy will refuse`);
    // Pinned to the roster field now (v294): the bundled copy of the same face.
    ok(bundledPhoto(pid, bp, cmp) === url,
      `PDX_PHOTO_FIX.${pid} and the roster field ${pid}.photo disagree about which face belongs to this person, ` +
      `and both urls load, so nothing at runtime would report it:\n      fix   ${url}\n      bundle ${bundledPhoto(pid, bp, cmp) || "(no entry)"}`);
  }
  // Every ingest path publishes through the corrector. The light index, the
  // full-collection fallback and the lazy full fetch each assign PROFILES[id];
  // one raw assignment is enough to serve the wrong face on a slow network.
  const writes = [...fbSrc.matchAll(/PROFILES\[[^\]]*\]\s*=\s*([^;\n]*)/g)].map((m) => m[1].trim());
  const raw = writes.filter((w) => !w.startsWith("_pdxFixPhoto("));
  ok(writes.length >= 3, `firebase-boot.js has only ${writes.length} PROFILES write site(s) — the ingest paths moved, so this pin no longer covers them`);
  ok(raw.length === 0,
    `${raw.length} PROFILES write site(s) in firebase-boot.js bypass _pdxFixPhoto, so a corrected portrait ` +
    `reverts on that path: ` + raw.join(" | "));
}

// ── …and the Image CDN allowlist says the same thing ────────────────────────
// The share card (profile-card.js) cannot hotlink a portrait: a cross-origin
// bitmap taints its canvas and toBlob() then throws in the reader's share
// gesture. So it fetches the face through /.netlify/images, which only resolves
// hosts named in netlify.toml's remote_images.
//
// That makes the toml a SECOND copy of the list above, and the failure mode when
// the two drift is silent in the worst way: the proxy 404s, the card draws a
// monogram, and that is indistinguishable from "this person has no photo on
// file". Nothing in the app or the test suite would report it. So the lists are
// pinned to each other here — add a host in one place and this fails until it is
// added in the other.
const toml = readFileSync(new URL("../netlify.toml", import.meta.url), "utf8");
const imgBlock = /remote_images\s*=\s*\[([\s\S]*?)\n\s*\]/.exec(toml);
ok(!!imgBlock, "netlify.toml declares no remote_images list, so the share card cannot proxy any portrait and every card loses its face");
if (imgBlock) {
  // TOML basic strings escape a backslash as \\, so the regex the CDN compiles is
  // the unescaped form. Compare hosts, not patterns: the path part is deliberately
  // loose in the toml and there is nothing here to check it against.
  const patterns = [...imgBlock[1].matchAll(/"([^"]+)"/g)].map((m) => m[1].replace(/\\\\/g, "\\"));
  const hostOf = (p) => p.replace(/\\/g, "").replace(/^\^?https?:\/\//i, "").split("/")[0].toLowerCase();
  const proxied = new Set(patterns.map(hostOf).filter(Boolean));
  const unproxied = [...ALLOWED].filter((h) => !proxied.has(h));
  const unvetted = [...proxied].filter((h) => !ALLOWED.has(h));
  ok(unproxied.length === 0,
    `${unproxied.length} trusted portrait host(s) are missing from netlify.toml remote_images, so the share card will silently draw a monogram for anyone whose photo lives there: ${unproxied.join(", ")}`);
  ok(unvetted.length === 0,
    `netlify.toml lets the Image CDN fetch from ${unvetted.length} host(s) this test has not vetted — our origin should not proxy anything we would not point an <img> at: ${unvetted.join(", ")}`);
  // The patterns are regexes, so an unescaped dot in one of them turns every
  // separator into a wildcard and rawXgithubusercontent.com becomes proxyable.
  const loose = patterns.filter((p) => /(^|[^\\])\.(?![*+])/.test(p.replace(/\/\.\*$/, "/")));
  ok(loose.length === 0,
    `${loose.length} remote_images pattern(s) leave a dot unescaped, so a look-alike host can be proxied through our origin: ${loose.join(", ")}`);
}

// ── A non-official face says so, and only a non-official face ───────────────
// Waves 1b-1d (v327-v329) filed portraits for rows with no official portrait:
// from the person's own campaign site (photoSource "campaign") or the profile
// photo of their own Facebook Page (photoSource "facebook"). roster-portrait.js
// turns that mark into the one line the person file and the share card print
// under the face. So the mark is pinned to the host: every face on a campaign
// or Facebook host carries the matching mark, nothing else does, and an
// official .gov / .us face never does.
{
  const src = readFileSync(new URL("./test-photo-coverage.mjs", import.meta.url), "utf8");
  const block = (tag) => {
    const b = src.indexOf("// " + tag + "-hosts:" + "begin"), e = src.indexOf("// " + tag + "-hosts:" + "end");
    return new Set([...src.slice(b, e).matchAll(/^\s*"([a-z0-9.-]+)",/gm)].map((m) => m[1]));
  };
  const HOSTS = { campaign: block("campaign"), facebook: block("facebook") };
  ok(HOSTS.campaign.size > 0 && HOSTS.facebook.size > 0, "the campaign-hosts / facebook-hosts blocks parsed no hosts");
  const sourceOf = (h) => Object.keys(HOSTS).find((k) => HOSTS[k].has(h)) || "";
  const unmarked = [], stray = [], official = [];
  for (const [pid, row] of Object.entries(cmp)) {
    if (!row || !row.photo) { if (row && row.photoSource) stray.push(pid); continue; }
    const h = (String(row.photo).split("/")[2] || "").toLowerCase();
    const want = sourceOf(h);
    if (want && row.photoSource !== want) unmarked.push(`${pid} (${h} wants "${want}")`);
    if (row.photoSource && row.photoSource !== want) stray.push(pid);
    if (row.photoSource && /\.(gov|us)$/.test(h)) official.push(pid);
  }
  ok(unmarked.length === 0, `${unmarked.length} non-official face(s) carry no matching mark, so they would print the wrong disclosure or none: ${unmarked.join(", ")}`);
  ok(stray.length === 0, `${stray.length} row(s) carry a photoSource that does not match the host their face is on: ${stray.join(", ")}`);
  ok(official.length === 0, `${official.length} official .gov / .us face(s) are marked non-official: ${official.join(", ")}`);
  ok(Object.keys(bp).every((k) => !sourceOf((String(bp[k]).split("/")[2] || "").toLowerCase())),
    "the curated map holds a campaign or Facebook face, which no row can mark");
  // Facebook faces are the Page picture endpoint and nothing else: a signed fbcdn
  // file URL expires within days and would turn into a dead face.
  for (const [pid, row] of Object.entries(cmp)) {
    if (row && row.photoSource === "facebook")
      ok(/^https:\/\/graph\.facebook\.com\/[A-Za-z0-9.-]+\/picture\?type=large$/.test(row.photo),
        `${pid}'s Facebook face is not the Page picture endpoint: ${row.photo}`);
  }
  // A builder CDN or Facebook's Graph host serves everybody's images, so the proxy
  // may only reach the folder of the one site or Page a face came from.
  const SHARED = new Set(["images.squarespace-cdn.com", "cdn.prod.website-files.com", "static.wixstatic.com", "img1.wsimg.com", "graph.facebook.com"]);
  const tomlSrc = readFileSync(new URL("../netlify.toml", import.meta.url), "utf8");
  const blk = (/remote_images\s*=\s*\[([\s\S]*?)\n\s*\]/.exec(tomlSrc) || [])[1] || "";
  const pats = [...blk.matchAll(/"([^"]+)"/g)].map((m) => m[1].replace(/\\\\/g, "\\").replace(/\\/g, ""));
  const open = pats.filter((p) => { const u = p.replace(/^https?:\/\//, ""); const [h, ...rest] = u.split("/"); return SHARED.has(h) && rest.join("/").replace(/\.\*$/, "").length < 8; });
  ok(open.length === 0, `remote_images lets the proxy reach a whole shared host rather than one site's or Page's folder: ${open.join(", ")}`);
  for (const [pid, row] of Object.entries(cmp)) {
    if (!row || !row.photoSource) continue;
    const h = (String(row.photo).split("/")[2] || "").toLowerCase();
    if (!SHARED.has(h)) continue;
    ok(pats.some((p) => row.photo.startsWith(p.replace(/\.\*$/, ""))),
      `${pid}'s face on ${h} is outside every pinned remote_images folder, so the share card would draw the monogram`);
  }
}

// ── Report ──────────────────────────────────────────────────────────────────
if (fails.length) {
  console.error(`✗ photo coverage: ${fails.length} failure(s), ${pass} passed\n`);
  for (const f of fails) console.error("  ✗ " + f);
  process.exit(1);
}
console.log(`✓ ${pass} assertions passed — share/arrival pool photo coverage ` +
  `(${arrivals.size}/${arrivals.size} bundled faces, ${Object.keys(bp).length} curated entries)`);
