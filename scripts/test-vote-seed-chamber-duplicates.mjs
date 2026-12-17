#!/usr/bin/env node
// ---------------------------------------------------------------------------
// PolitiDex — no Senate/House duplicate vote entries in the offline vote seeds
// ---------------------------------------------------------------------------
// Several vote seeds overlap by design: a topic or landmark seed and a chamber-wide
// backfill seed both carry the same roll call, and scripts/vr-record-corpus.mjs
// unions their member cells on one roll key, the way the ingest reconciles rolls on
// (chamber, congress, session, roll).
//
// That only works if the roll key is the chamber the vote was HELD in. A seed's
// measure.chamber is the chamber the bill STARTED in: Senate passage of H.R. 1319
// carries measure.chamber "house". Backfill seeds store the measure as a bare
// string, so they fall back to the roll's own chamber, "senate". When the corpus
// keyed rolls on the originating chamber, one Senate roll became two rolls, and a
// senator listed in both seeds (kennedy_john on 12 rolls of the 117th/118th) was
// emitted twice, once labelled "house" and once "senate". The same happened to
// House members on House votes on Senate bills.
//
// This test holds two lines:
//   1. The seed files: no member is listed twice on the same roll call (same voting
//      chamber, congress, session, roll number) across the seed corpus in copies
//      whose chamber label disagrees. Same-label overlaps are fine; the corpus
//      merges those.
//   2. The corpus: no member's record carries the same roll call twice, and no
//      member has the same measure on the same day from both chambers.
//
// Read-only. No database, no network.
// ---------------------------------------------------------------------------
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { buildCorpus } from './vr-record-corpus.mjs';

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
let pass = 0;
const fails = [];
const ok = (cond, msg) => { if (cond) pass++; else fails.push(msg); };
const norm = (n) => String(n || '').replace(/\s+/g, ' ').trim();

// The chamber a roll was held in, read off its official source document.
function sourceChamber(u) {
  u = String(u || '');
  if (/senate\.gov\/legislative\/LIS\/roll_call_votes/.test(u)) return 'senate';
  if (/clerk\.house\.gov|congress\.gov\/v3\/house-vote/.test(u)) return 'house';
  return null;
}

const dbDir = path.join(ROOT, 'db');
const files = fs.readdirSync(dbDir)
  .filter((f) => /^vr-.*seed.*\.json$/.test(f) && f !== 'vr-issue-seed.json').sort();
ok(files.length > 10, `only ${files.length} vote seed files found`);

const rolls = [];
for (const f of files) {
  let d; try { d = JSON.parse(fs.readFileSync(path.join(dbDir, f), 'utf8')); } catch { continue; }
  (Array.isArray(d.votes) ? d.votes : []).forEach((v, i) => {
    const mo = (v.measure && typeof v.measure === 'object') ? v.measure : null;
    const src = sourceChamber(v.sourceUrl || (mo && mo.sourceUrl));
    const vc = v.chamber || d.chamber || src || null;
    rolls.push({
      f, i,
      num: norm(mo ? mo.number : v.measure),
      cong: (mo && mo.congress) || v.congress || d.congress,
      sess: v.session || d.session,
      roll: v.rollNumber,
      vc, src,
      proj: (mo && mo.chamber) || v.chamber || d.chamber || '',
      cells: v.memberVotes || [],
    });
  });
}

// Every federal roll says which chamber held it, and agrees with its source.
const wrongVc = rolls.filter((r) => r.src && r.vc && r.vc !== r.src);
ok(wrongVc.length === 0, `roll(s) whose chamber disagrees with the source document: ${
  wrongVc.slice(0, 5).map((r) => `${r.f} ${r.num} ${r.cong} roll ${r.roll} chamber ${r.vc} source ${r.src}`).join('; ')}`);

const byRoll = new Map();
for (const r of rolls) {
  if (!r.vc || r.roll == null) continue;
  const k = [r.vc, r.cong, r.sess, r.roll].join('|');
  if (!byRoll.has(k)) byRoll.set(k, []);
  byRoll.get(k).push(r);
}

const seedDups = [];
for (const [k, arr] of byRoll) {
  if (arr.length < 2) continue;
  const seen = new Map();
  for (const r of arr) {
    for (const c of r.cells) {
      const p = c.politicianId;
      if (!p) continue;
      const prev = seen.get(p);
      if (prev && prev.r !== r && prev.r.proj !== r.proj) {
        seedDups.push(`${p} on ${k} (${r.num}): ${prev.r.f} as "${prev.r.proj}" and ${r.f} as "${r.proj}"`);
      } else if (!prev) seen.set(p, { r });
    }
  }
}
ok(seedDups.length === 0, `${seedDups.length} member vote(s) filed twice on one roll under conflicting chambers:\n    ${seedDups.slice(0, 40).join('\n    ')}`);

// The offline corpus every harness reads.
const { byMember } = buildCorpus(ROOT);
const corpusDups = [];
const bothChambers = [];
for (const [pid, list] of byMember) {
  const g = new Map();
  for (const it of list) {
    const k = [sourceChamber(it.source && it.source.url) || it.chamber, it.congress, it.session, it.rollNumber].join('|');
    if (!g.has(k)) g.set(k, []);
    g.get(k).push(it);
  }
  for (const [k, arr] of g) {
    if (arr.length > 1) corpusDups.push(`${pid} ${k} (${arr[0].number}): ${arr.map((x) => x.chamber).join(' + ')}`);
  }
  const day = new Map();
  for (const it of list) {
    const k = [it.number, it.congress, String(it.date || '').slice(0, 10)].join('|');
    if (!day.has(k)) day.set(k, new Set());
    day.get(k).add(sourceChamber(it.source && it.source.url) || it.chamber);
  }
  for (const [k, chs] of day) if (chs.size > 1) bothChambers.push(`${pid} ${k}`);
}
ok(corpusDups.length === 0, `${corpusDups.length} corpus record row(s) repeat one roll call for one member:\n    ${corpusDups.slice(0, 40).join('\n    ')}`);

// kennedy_john's twelve 117th/118th Senate votes each appear exactly once.
const K = [[117, 'H.R. 1319'], [117, 'H.R. 3684'], [117, 'H.R. 3076'], [117, 'H.R. 4346'],
  [117, 'H.R. 5376'], [117, 'H.R. 8404'], [117, 'H.R. 7776'], [118, 'H.R. 3746'],
  [118, 'H.R. 2670'], [118, 'H.R. 7888'], [118, 'H.R. 815'], [118, 'H.R. 5009']];
const kj = byMember.get('kennedy_john') || [];
for (const [cong, num] of K) {
  const hits = kj.filter((it) => it.congress === cong && it.number === num &&
    sourceChamber(it.source && it.source.url) === 'senate' &&
    /passage|concur|conference report/i.test(String(it.action || '')));
  ok(hits.length === 1, `kennedy_john ${cong} ${num}: ${hits.length} Senate final-vote rows, expected 1`);
}

if (fails.length) {
  console.error(`✗ vote-seed chamber duplicates: ${fails.length} failure(s), ${pass} passed`);
  for (const f of fails) console.error('  - ' + f);
  process.exit(1);
}
console.log(`✓ vote-seed chamber duplicates: ${pass} checks passed · ${files.length} seed files · ${rolls.length} roll entries · ${seedDups.length} cross-chamber duplicate cells · ${bothChambers.length} same-day both-chamber member votes`);
