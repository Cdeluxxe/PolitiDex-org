#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-ca-contested-boards-voice.mjs — California's contested boards take a
// voice, behind the gate every voiced board uses
// ─────────────────────────────────────────────────────────────────────────────
// California's contested State Assembly and State Senate boards (one per race
// in ca-ballot-2026.js) are on the composer's three lists, so a comment and a
// poll vote go through the SAME handlers every other voiced board uses. This
// suite drives those real handlers (district-board-voice-core, district-board-
// poll-core, residency-vendor-core) over an in-memory fake, and asserts what
// was written.
//
// WHAT THIS SUITE PROVES:
//   1. A CALIFORNIA BOARD loads the composer and the poll: its document carries
//      both hosts and both modules, both modules' seat lists name it, its
//      BOARDS row is composer: true, the server's gate names it, its general
//      room names the sitting member, and dd_districts has its row. Exactly
//      the contested California seats are voiced; no other California
//      legislative seat and no statewide room is.
//   2. AN UNVERIFIED POST OR VOTE on every one of those seats — signed out,
//      anonymous, no row, a location_match row, a pending row, a member with
//      no row, a body that claims a zip or residency — is 403 and writes
//      nothing.
//   3. THE DAILY CAP: a verified non-member gets 3 comments and 5 votes a
//      Mountain-time day, refused with the line that names the cap; a member
//      has no daily cap.
//   4. A RESIDENCY FLAG FOR ONE SEAT does not open a neighbouring seat — the
//      other chamber, another contested seat, a federal seat in the state or
//      a board in another state.
//   5. THE COUNTS ENDPOINT answers these seats and returns only aggregates.
//   6. NO EQUITY LANGUAGE and no pay button on any board.
//   7. EXISTING VOICED BOARDS are unchanged: every one of them is still on all
//      three lists with HEAD's row, and only California's rows were added.
//
//   node scripts/test-ca-contested-boards-voice.mjs
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { makeSandbox } from "./gen-hero-showcase.mjs";
import { HEAD, AT, PRE_CA_WA, PASS_WORKER, DECLARED_MIGRATIONS, undoMsVtMiTnEdits, withoutEveryBoardVoice, isEveryBoardSeat } from "./state-leg-harness.mjs";
// What THIS pass added is measured against the commit it was built on, so the
// check stays exact after the pass lands; "nothing else moved" stays on HEAD.
const BASE = AT(PRE_CA_WA);
import { planBoards, STATE_LEG_BOARD_SEATS, STATE_LEG_VOICED_STATES } from "./gen-district-boards.mjs";
import { COMPOSER_SEATS, LOCKED_LINE, handle as voiceHandle, seatHash } from "../netlify/lib/district-board-voice-core.mjs";
import { handle as pollHandle } from "../netlify/lib/district-board-poll-core.mjs";
import { CAP_COPY, DAILY_COMMENTS, DAILY_VOTES, accountHash } from "../netlify/lib/membership-core.mjs";
import { coveredSeats } from "../netlify/lib/residency-vendor-core.mjs";
import { SEAT_HOLDERS } from "../netlify/lib/seat-holders.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
// v517 put every read-only board on the composer lists; this suite pins an
// earlier voice pass, so its list comparisons read the files with v517's
// rows taken back out (state-leg-harness.mjs withoutEveryBoardVoice).
const RX = (f) => withoutEveryBoardVoice(f, R(f));
const HX = (f) => withoutEveryBoardVoice(f, HEAD(f));

let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(a === b, `${m} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const has = (h, n, m) => ok(String(h).indexOf(n) >= 0, `${m} — "${n}" missing`);
const section = (t) => console.log(`\n   ── ${t}`);
const must = (c, m) => { if (!c) { console.error(`✗ ca contested boards voice: STALE HARNESS — ${m}`); process.exit(2); } };

const CA = (() => { const w = {}; w.window = w; vm.runInContext(R("ca-ballot-2026.js"), vm.createContext(w)); return w.PDXCaBallot; })();
const PLAN = planBoards().boards;
const LEG = PLAN.filter((b) => b.stateLeg);
const VOICED = LEG.filter((b) => b.seat.startsWith("ca-") && !isEveryBoardSeat(b.seat));
const RACE_SEATS = CA.RACES.map((r) => r.seat).sort();
must(VOICED.length === RACE_SEATS.length && VOICED.length > 0, "the plan voices no California contested boards");
// The one board the suite walks in full: Assembly 74.
const SAMPLE = VOICED.find((b) => b.seat === "ca-statehouse-74");
must(SAMPLE, "Assembly 74 has no voiced board");
const MIG = "netlify/database/migrations/20261201000000_dd_districts_california_contested_board_seats.sql";
const SQL = existsSync(join(ROOT, MIG)) ? R(MIG) : "";

// ── THE FAKE ────────────────────────────────────────────────────────────────
// The real handlers' dependencies, in memory, with the cap counters and a
// clock, so the daily cap is the real code's and not a stand-in.
const NOON = new Date("2026-10-27T18:00:00Z"); // noon MDT
function fakeStore(rows, opts = {}) {
  const s = { residency: rows.slice(), takes: [], votes: [], written: [], clock: NOON };
  const member = opts.member ? { status: "active", currentPeriodEnd: null } : null;
  s.deps = {
    now: () => s.clock,
    async verifyUser(req) {
      const h = req.headers.get("authorization") || "";
      if (!h.startsWith("Bearer ")) return null;
      const t = h.slice(7);
      if (t === "anon") return { uid: "anon-uid", isAnonymous: true };
      return { uid: t, isAnonymous: false };
    },
    async findResidency(seatKey, hash) {
      return s.residency.find((r) => r.seatKey === seatKey && r.authorHash === hash) || null;
    },
    async findVendorVerified(pairs) {
      return s.residency.filter((r) => pairs.some((p) => p.seatKey === r.seatKey && p.authorHash === r.authorHash));
    },
    async issueExists(k) { return ["housing", "water", "transit", "schools", "taxes", "parks"].includes(k); },
    async findMembership(h) { return member && opts.memberHash === h ? member : null; },
    async listPosts() { return s.takes.slice(); },
    async listGeneral() { return []; },
    async countPostsSince(seatKey, hash, since) {
      return s.takes.filter((t) => t.seatKey === seatKey && t.authorHash === hash && t.createdAt >= since).length;
    },
    async insertPost(v) {
      const { capSince, ...row } = v;
      if (capSince && s.takes.filter((t) => t.seatKey === v.seatKey && t.authorHash === v.authorHash && t.createdAt >= capSince).length >= DAILY_COMMENTS) return null;
      s.takes.push({ ...row, createdAt: s.clock });
      return { id: s.takes.length, issueKey: v.issueKey, body: v.body, createdAt: s.clock.toISOString() };
    },
    async countVotes(seatKey) {
      const m = new Map();
      for (const v of s.votes.filter((x) => x.seatKey === seatKey)) {
        const k = `${v.issueKey}|${v.choice}`;
        m.set(k, { issueKey: v.issueKey, choice: v.choice, v: (m.get(k)?.v || 0) + 1 });
      }
      return [...m.values()];
    },
    async myVotes(seatKey, hash) { return s.votes.filter((v) => v.seatKey === seatKey && v.authorHash === hash); },
    async countVotesSince(seatKey, hash, since) {
      return s.votes.filter((v) => v.seatKey === seatKey && v.authorHash === hash && v.updatedAt >= since).length;
    },
    async upsertVote(v) {
      if (v.capSince && s.votes.filter((x) => x.seatKey === v.seatKey && x.authorHash === v.authorHash && x.updatedAt >= v.capSince).length >= (v.capLimit || 1)) return false;
      s.votes = s.votes.filter((x) => !(x.seatKey === v.seatKey && x.authorHash === v.authorHash && x.issueKey === v.issueKey));
      s.votes.push({ seatKey: v.seatKey, issueKey: v.issueKey, authorHash: v.authorHash, choice: v.choice, updatedAt: s.clock });
      return true;
    },
  };
  return s;
}
const hdr = (token) => ({ "content-type": "application/json", ...(token ? { authorization: "Bearer " + token } : {}) });
const postTo = (url, body, token) => new Request(url, { method: "POST", headers: hdr(token), body: JSON.stringify(body) });
const comment = (seat, token, body = "A short take on housing.", issueKey = "housing") =>
  postTo("https://politidex.fyi/api/district-board-voice", { seat, issueKey, body }, token);
const vote = (seat, token, choice = "support", issueKey = "housing") =>
  postTo("https://politidex.fyi/api/district-board-poll", { seat, issueKey, choice }, token);
const vendorRow = (uid, seatKey, extra) => ({ seatKey, authorHash: seatHash(uid, seatKey), status: "verified", method: "vendor", ...extra });

// ═════════════════════════════════════════════════════════════════════════════
section("1 · a California board loads the composer and the poll");
// ═════════════════════════════════════════════════════════════════════════════
const client = (f, g) => { const w = makeSandbox(); vm.runInContext(R(f), vm.createContext(w), { filename: f }); return w[g]; };
const DC = client("district-composer.js", "PDXDistrictComposer");
const DP = client("district-poll.js", "PDXDistrictPoll");
const DB = client("district-board.js", "PDXDistrictBoard");
must(DC && DC.COMPOSER_SEATS && DP && DP.POLL_SEATS && DB, "the composer, the poll or the board module did not load");
{
  const b = SAMPLE;
  const doc = R(`district-${b.alias}.html`);
  has(doc, '<script defer src="/district-composer.js"></script>', `${b.alias}: the document loads the composer`);
  has(doc, '<script defer src="/district-poll.js"></script>', `${b.alias}: …and the poll`);
  has(doc, `<div id="pdx-district-composer" data-pdxdc-seat="${b.alias}"`, `${b.alias}: the composer host names this seat`);
  has(doc, `<div id="pdx-district-poll" data-pdxdp-seat="${b.alias}"`, `${b.alias}: the poll host names this seat`);
}
for (const b of VOICED) {
  ok(Object.prototype.hasOwnProperty.call(DC.COMPOSER_SEATS, b.alias), `${b.alias}: district-composer.js mounts here`);
  ok(Object.prototype.hasOwnProperty.call(DP.POLL_SEATS, b.alias), `${b.alias}: district-poll.js mounts here`);
  eq((DB.board(b.alias) || {}).composer, true, `${b.alias}: its BOARDS row takes a voice`);
  eq(COMPOSER_SEATS[b.seat], b.alias, `${b.alias}: the server's gate names it`);
  const race = CA.RACES.find((r) => r.seat === b.seat);
  const inc = race && race.field.find((c) => c.incumbent);
  eq((SEAT_HOLDERS[b.seat] || {}).pid, inc && inc.pid, `${b.alias}: its general room's holder is the sitting member`);
  eq((SEAT_HOLDERS[b.seat] || {}).name, inc && inc.name, `${b.alias}: …named as the ballot names them`);
  has(SQL, `\t('${b.seat}', 'CA', '${b.chamber}', ${b.district}, 'California State ${b.chamber === "statesenate" ? "Senate" : "Assembly"} District ${b.district}'),`.replace(/,$/, ""), `${b.alias}: dd_districts gets its row`);
}
{
  eq(JSON.stringify(VOICED.map((b) => b.seat).sort()), JSON.stringify(RACE_SEATS), "the voiced California boards are exactly the seats with a race");
  ok(STATE_LEG_VOICED_STATES.has("ca"), "California is a voiced state");
  ok(RACE_SEATS.every((s) => STATE_LEG_BOARD_SEATS.has(s)), "every voiced seat is a contested seat");
  const caKeys = Object.keys(COMPOSER_SEATS).filter((k) => /^ca-(?:statehouse|statesenate)-\d+$/.test(k)).sort();
  eq(JSON.stringify(caKeys), JSON.stringify(RACE_SEATS), "the server's gate holds no other California legislative seat");
  ok(!Object.keys(COMPOSER_SEATS).some((k) => /^ca-gov/.test(k) && !isEveryBoardSeat(k)), "no statewide California room was opened (ca-gov is v517's)");
  const seeded = [...SQL.matchAll(/^\t\('([a-z]{2}-(?:statehouse|statesenate)-\d+)', /gm)].map((m) => m[1]).sort();
  eq(JSON.stringify(seeded), JSON.stringify(RACE_SEATS), "the dd_districts seed is exactly the voiced California seats");
  ok(/^INSERT INTO "dd_districts"/m.test(SQL) && /ON CONFLICT \("district_id"\) DO NOTHING;\s*$/.test(SQL), "…inserted, ON CONFLICT DO NOTHING");
  ok(!/\b(?:ALTER|CREATE|DROP|DELETE|UPDATE|TRUNCATE)\b/.test(SQL.replace(/^--.*$/gm, "")), "…and nothing but rows");
  const OLD = R("netlify/database/migrations/20261130000000_dd_districts_contested_legislative_board_seats.sql");
  ok(!/'ca-state/.test(OLD), "the earlier seed holds no California row, so this one adds rather than repeats");
}

// ═════════════════════════════════════════════════════════════════════════════
section("2 · an unverified post or vote on any of those seats is 403 and writes nothing");
// ═════════════════════════════════════════════════════════════════════════════
{
  const UID = "uid-ref";
  for (const b of VOICED) {
    const cases = [
      ["signed out", [], null, {}],
      ["anonymous", [], "anon", {}],
      ["no residency row", [], UID, {}],
      ["a location_match row", [vendorRow(UID, b.seat, { method: "location_match" })], UID, {}],
      ["a pending vendor row", [vendorRow(UID, b.seat, { status: "pending" })], UID, {}],
      ["a member with no residency row", [], UID, { member: true, memberHash: accountHash(UID) }],
    ];
    for (const [why, rows, token, opts] of cases) {
      const s = fakeStore(rows, opts);
      const r1 = await voiceHandle(comment(b.alias, token), s.deps);
      const r2 = await pollHandle(vote(b.alias, token), s.deps);
      const r3 = await voiceHandle(postTo("https://politidex.fyi/api/district-board-voice", { seat: b.alias, room: "general", body: "General." }, token), s.deps);
      eq(r1.status, 403, `${b.alias} · ${why}: comment is 403`);
      eq(r2.status, 403, `${b.alias} · ${why}: vote is 403`);
      eq(r3.status, 403, `${b.alias} · ${why}: a general-room comment is 403`);
      eq(s.takes.length + s.votes.length, 0, `${b.alias} · ${why}: nothing written`);
      if (why === "no residency row") eq((await r1.json()).error, LOCKED_LINE, `${b.alias}: the refusal is the locked line`);
    }
    // A typed zip, a saved location or a claimed residency in the body is not read.
    const s = fakeStore([]);
    const forged = postTo("https://politidex.fyi/api/district-board-voice",
      { seat: b.alias, issueKey: "housing", body: "x", zip: "92054", state: "CA", district: String(b.district), verified: true, residency: "verified", method: "vendor" }, UID);
    eq((await voiceHandle(forged, s.deps)).status, 403, `${b.alias}: a body that claims residency is still 403`);
    const forgedVote = postTo("https://politidex.fyi/api/district-board-poll",
      { seat: b.alias, issueKey: "housing", choice: "support", zip: "92054", verified: true }, UID);
    eq((await pollHandle(forgedVote, s.deps)).status, 403, `${b.alias}: a vote that claims residency is still 403`);
    eq(s.takes.length + s.votes.length, 0, `${b.alias}: …and writes nothing`);
  }
}

// ═════════════════════════════════════════════════════════════════════════════
section("3 · the daily cap: 3 comments and 5 votes a Mountain day for a non-member; none for a member");
// ═════════════════════════════════════════════════════════════════════════════
eq(DAILY_COMMENTS, 3, "the cap is 3 comments a day");
eq(DAILY_VOTES, 5, "…and 5 poll votes a day");
for (const b of VOICED) {
  const UID = `uid-${b.alias}`;
  const s = fakeStore([vendorRow(UID, b.seat)]);
  const POLL_ISSUES = ["housing", "water", "transit", "schools", "taxes", "parks"];
  for (let i = 0; i < DAILY_COMMENTS; i++) {
    eq((await voiceHandle(comment(b.alias, UID, `Take ${i + 1}.`), s.deps)).status, 201, `${b.alias}: verified non-member comment ${i + 1} lands`);
  }
  const extra = await voiceHandle(comment(b.alias, UID, "Another thing."), s.deps);
  eq(extra.status, 429, `${b.alias}: …a further comment the same day is refused`);
  const sj = await extra.json();
  eq(sj.code, "daily_cap", `${b.alias}: …coded as the daily cap`);
  eq(sj.error, CAP_COPY.comment, `${b.alias}: …with the line that names the cap`);
  for (let i = 0; i < DAILY_VOTES; i++) {
    eq((await pollHandle(vote(b.alias, UID, "support", POLL_ISSUES[i]), s.deps)).status, 200, `${b.alias}: poll vote ${i + 1} lands`);
  }
  const v2 = await pollHandle(vote(b.alias, UID, "support", POLL_ISSUES[DAILY_VOTES]), s.deps);
  eq(v2.status, 429, `${b.alias}: …a further vote the same day is refused`);
  eq((await v2.json()).error, CAP_COPY.vote, `${b.alias}: …with the line that names the cap`);
  eq(s.takes.length + s.votes.length, DAILY_COMMENTS + DAILY_VOTES, `${b.alias}: 3 comments and 5 votes on file`);
  // 23:59 MDT is still the same Mountain day; 00:01 is the next one.
  s.clock = new Date("2026-10-28T05:59:00Z");
  eq((await voiceHandle(comment(b.alias, UID, "Late."), s.deps)).status, 429, `${b.alias}: 23:59 Mountain is still today`);
  s.clock = new Date("2026-10-28T06:01:00Z");
  eq((await voiceHandle(comment(b.alias, UID, "Next day."), s.deps)).status, 201, `${b.alias}: the next Mountain day opens again`);
  eq((await pollHandle(vote(b.alias, UID, "support", "water"), s.deps)).status, 200, `${b.alias}: …for a vote too`);
  const MID = `member-${b.alias}`;
  const m = fakeStore([vendorRow(MID, b.seat)], { member: true, memberHash: accountHash(MID) });
  for (let i = 0; i < 3; i++) eq((await voiceHandle(comment(b.alias, MID, `Post ${i}.`), m.deps)).status, 201, `${b.alias}: member comment ${i + 1} lands`);
  eq((await pollHandle(vote(b.alias, MID, "support", "housing"), m.deps)).status, 200, `${b.alias}: member vote 1 lands`);
  eq((await pollHandle(vote(b.alias, MID, "oppose", "housing"), m.deps)).status, 200, `${b.alias}: …a changed vote lands`);
  eq((await pollHandle(vote(b.alias, MID, "support", "water"), m.deps)).status, 200, `${b.alias}: …and a vote on a second issue`);
}
for (const line of Object.values(CAP_COPY)) {
  ok(/a day on this seat/.test(line), `the refusal names the daily cap: ${line}`);
  ok(!/\$|member|upgrade|pay|unlock|premium|subscribe|join|price|dollar/i.test(line), `the refusal does not mention money: ${line}`);
}
{
  // Tallies stay public, and reading stays free.
  const b = SAMPLE;
  const UID = "uid-public";
  const s = fakeStore([vendorRow(UID, b.seat)]);
  await voiceHandle(comment(b.alias, UID), s.deps);
  await pollHandle(vote(b.alias, UID), s.deps);
  const pub = await (await pollHandle(new Request(`https://politidex.fyi/api/district-board-poll?seat=${b.alias}`), s.deps)).json();
  eq(pub.polls.find((p) => p.issueKey === "housing")?.support, 1, "a signed-out reader reads the tally");
  const read = await (await voiceHandle(new Request(`https://politidex.fyi/api/district-board-voice?seat=${b.alias}`), s.deps)).json();
  eq(read.posts.length, 1, "…and the comment");
  ok(!/uid-public|authorHash|"member"/.test(JSON.stringify([pub, read])), "neither answer carries the uid, an author hash or a membership flag");
  const gen = await (await voiceHandle(new Request(`https://politidex.fyi/api/district-board-voice?seat=${b.alias}&room=general`), s.deps)).json();
  eq(gen.general && gen.general.holder && gen.general.holder.pid, "davies_ca", "the general room names the sitting member");
  eq(gen.general && gen.general.holder && gen.general.holder.name, "Laurie Davies", "…by name");
}

// ═════════════════════════════════════════════════════════════════════════════
section("4 · a residency flag for one seat does not open a neighbouring seat");
// ═════════════════════════════════════════════════════════════════════════════
for (const b of VOICED) {
  const UID = `uid-nb-${b.alias}`;
  const s = fakeStore([vendorRow(UID, b.seat)]);
  eq((await voiceHandle(comment(b.alias, UID), s.deps)).status, 201, `${b.alias}: its own flag opens it`);
  const near = VOICED.filter((x) => x.seat !== b.seat).map((x) => x.alias);
  // Voiced federal neighbours only: a read-only board (the election-day
  // wave's CA-2 among them) takes no comment from anybody, so it answers 404.
  const fed = PLAN.filter((x) => x.federal && !isEveryBoardSeat(x.seat) && x.seat.startsWith("ca-")).slice(0, 2).map((x) => x.alias);
  const far = ["nv-sd-8", "az-sd-4", "ut-hd-16"].filter((a) => Object.values(COMPOSER_SEATS).includes(a));
  ok(near.length >= 1 && fed.length >= 1 && far.length >= 2, `${b.alias}: neighbours to test exist`);
  for (const alias of [...near, ...fed, ...far]) {
    const before = s.takes.length + s.votes.length;
    eq((await voiceHandle(comment(alias, UID), s.deps)).status, 403, `${b.alias}'s flag does not open ${alias}'s composer`);
    eq((await pollHandle(vote(alias, UID), s.deps)).status, 403, `${b.alias}'s flag does not open ${alias}'s poll`);
    eq(s.takes.length + s.votes.length, before, `${alias}: nothing written`);
  }
  // A row filed under a neighbour carrying this seat's hash is not that seat's.
  const nb = VOICED.find((x) => x.alias === near[0]);
  const swapped = fakeStore([{ seatKey: nb.seat, authorHash: seatHash(UID, b.seat), status: "verified", method: "vendor" }]);
  eq((await voiceHandle(comment(nb.alias, UID), swapped.deps)).status, 403, `${nb.alias}: a row carrying ${b.alias}'s hash opens nothing`);
  // One check binds only seats in California, whatever is sent.
  const got = coveredSeats(b.alias, [b.seat, "az-statesenate-4", "ut-statehouse-16", "nv-statesenate-8"]);
  eq(got[0], b.seat, `${b.alias}: the board's own seat is first in the check`);
  ok(got.every((k) => k.startsWith("ca-")), `${b.alias}: no seat outside California is bound — ${JSON.stringify(got)}`);
}

// ═════════════════════════════════════════════════════════════════════════════
section("5 · the counts endpoint answers these seats and returns only aggregates");
// ═════════════════════════════════════════════════════════════════════════════
{
  const FN = R("netlify/functions/district-board.mts");
  for (const b of VOICED) ok(new RegExp(`"${b.seat}": 1,`).test(FN), `${b.seat}: the counts endpoint answers it`);
  const selects = [...FN.matchAll(/\.select\(\{([^}]*)\}\)/g)].map((m) => m[1].trim());
  ok(selects.length >= 8, "the Function's queries could be read");
  for (const sel of selects) {
    for (const f of sel.split(",").map((x) => x.trim()).filter(Boolean)) {
      ok(/^v: count(?:Distinct)?\(/.test(f) || /^issueKey: [a-zA-Z]+\.issueKey$/.test(f) || /^h: [a-zA-Z]+\.authorHash$/.test(f),
        `district-board.mts selects only counts and issue keys — "${f}"`);
    }
  }
  ok(/countDistinct\(voicePeople\.h\)/.test(FN), "the author-hash union is only ever counted");
  const resp = (/return json\(\{\s*seat,([\s\S]*?)\n    \}\);/.exec(FN) || [])[1] || "";
  ok(resp.length > 0 && !/\b(?:uid|userId|authorHash|email|name|address|pid)\b/.test(resp), "the response names no person field");
  // Outside the generated seat table, the Function is HEAD's.
  const strip = (src) => String(src).replace(/(@generated district-boards begin[^\n]*\n)[\s\S]*?(\n[^\n]*@generated district-boards end)/, "$1$2");
  // Washington's density pass (scripts/test-wa-contested-boards-voice.mjs)
  // taught this normalizer one more shape, a seat elected by position; it is
  // lifted back out here and pinned there.
  const noPosition = (src) => String(src)
    .replace(/\/\/ A seat elected by position \(Washington's House\)[^\n]*\n\/\/ alias [^\n]*\nconst POSITION_KEY_RE = [^\n]*\n\n/, "")
    .replace(" || POSITION_KEY_RE.test(s)) return s;", ") return s;")
    .replace(/  const pm = \/\^\(\[a-z\]\{2\}\)-hd-[^\n]*\n  if \(pm\) return [^\n]*\n/, "");
  eq(noPosition(strip(FN)), noPosition(strip(HEAD("netlify/functions/district-board.mts"))), "the counts endpoint's code did not move");
  // The Mississippi, Vermont, Michigan and Tennessee pass widened that shape to
  // either chamber (declared in state-leg-harness.mjs); it is lifted out too.
  const FN0 = undoMsVtMiTnEdits("netlify/functions/district-board.mts", FN);
  eq(noPosition(strip(FN0)), strip(BASE("netlify/functions/district-board.mts")), "…and this pass changed none of it");
}

// ═════════════════════════════════════════════════════════════════════════════
section("6 · no equity language and no pay button on any board");
// ═════════════════════════════════════════════════════════════════════════════
{
  const BANNED = /\b(?:equity|stocks?|units?|shares?|shareholders?|earn(?:s|ed|ing|ings)?|profits?|dividends?|investors?|invest(?:ing|ment|ments)?|form\s*c|crowdfund\w*)\b/i;
  const live = (s) => s.replace(/<!--[\s\S]*?-->/g, "").replace(/<script[\s\S]*?<\/script>/g, "").replace(/<style[\s\S]*?<\/style>/g, "")
    .replace(/<(a|span) class="pdxpa-name"[^>]*>[^<]*<\/\1>/g, " ").replace(/<a [^>]*>Open [^<]*’s file ›<\/a>/g, " ")
    .replace(/<[^>]+>/g, " ");
  for (const b of VOICED) {
    const doc = R(`district-${b.alias}.html`);
    const m = BANNED.exec(live(doc));
    ok(!m, `district-${b.alias}.html: no equity language${m ? ` ("${m[0]}")` : ""}`);
  }
  for (const f of readdirSync(ROOT).filter((x) => /^district-.*\.html$/.test(x))) {
    ok(!/\/api\/membership|checkout\.stripe|\$20|become a member/i.test(R(f)), `${f}: no pay button`);
  }
  const copy = [JSON.stringify(CAP_COPY), R("ca-ballot-2026.js"), R(MIG)].join("\n");
  const m = BANNED.exec(copy.replace(/\/\/[^\n]*/g, "").replace(/^--.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, ""));
  ok(!m, `the cap, the California races and the migration carry no equity language${m ? ` ("${m[0]}")` : ""}`);
  for (const f of ["district-composer.js", "district-poll.js"]) ok(!/checkout\.stripe|\$20/.test(R(f)), `${f}: no checkout or price`);
}

// ═════════════════════════════════════════════════════════════════════════════
section("7 · existing voiced boards are unchanged");
// ═════════════════════════════════════════════════════════════════════════════
{
  const caSeat = (k) => /^ca-(?:statehouse|statesenate)-\d+$/.test(k);
  const caAlias = (a) => /^ca-(?:hd|sd)-\d+$/.test(a);
  // The server's gate: every HEAD row is still there with the same alias, and
  // the California rows this pass added (against the commit it was built on)
  // are exactly its contested seats.
  const gateOf = (src) => new Map([...String(src).matchAll(/^  "([a-z0-9_-]+)": "([a-z0-9_-]+)",$/gm)].map((m) => [m[1], m[2]]));
  const gNow = gateOf(RX("netlify/lib/district-board-voice-core.mjs")), gWas = gateOf(HX("netlify/lib/district-board-voice-core.mjs"));
  ok(gWas.size > 100, "HEAD's server gate could be read");
  for (const [k, a] of gWas) eq(gNow.get(k), a, `${k}: still on the server gate as ${a}`);
  const gBase = gateOf(BASE("netlify/lib/district-board-voice-core.mjs"));
  ok(gBase.size > 100, "the pre-pass server gate could be read");
  eq(JSON.stringify([...gNow.keys()].filter((k) => !gBase.has(k) && /^ca-/.test(k)).sort()), JSON.stringify(RACE_SEATS), "the server gate's only new rows are California's");
  ok([...gNow.keys()].every((k) => gWas.has(k)), "the server gate holds no row beyond HEAD's");
  const aliasesIn = (src) => [...String(src).matchAll(/^    '([a-z0-9_-]+)': 1,$/gm)].map((m) => m[1]);
  for (const f of ["district-composer.js", "district-poll.js"]) {
    const now = aliasesIn(RX(f)), was = aliasesIn(HX(f)), base = aliasesIn(BASE(f));
    ok(was.every((a) => now.includes(a)), `${f}: no row was dropped`);
    ok(now.every((a) => was.includes(a)), `${f}: no row beyond HEAD's`);
    const added = now.filter((a) => !base.includes(a) && /^ca-/.test(a)).sort();
    eq(JSON.stringify(added), JSON.stringify(VOICED.map((b) => b.alias).sort()), `${f}: the only new rows are California's`);
    ok(added.every(caAlias), `${f}: …and every one is a California legislative board`);
  }
  const rowsOf = (src) => new Map([...String(src).matchAll(/^    '([a-z0-9_-]+)': \{ seat: .*$/gm)].map((m) => [m[1], m[0]]));
  const now = rowsOf(RX("district-board.js")), was = rowsOf(HX("district-board.js"));
  for (const [k, line] of was) eq(now.get(k), line, `${k}: BOARDS row unchanged`);
  const base = rowsOf(BASE("district-board.js"));
  // The election-day wave's read-only California boards (eight House seats and
  // the governor) are that wave's, held by test-election-day-wave-2026.mjs.
  const EDAY = JSON.parse(R("db/election-day-wave-2026-11.json"));
  const EDAY_SEATS = new Set([...EDAY.usHouseDistrictSet.map((r) => r.seat), ...EDAY.governorStates.map((c) => `${c}-gov`)]);
  eq(JSON.stringify([...now.keys()].filter((k) => !base.has(k) && /^ca-/.test(k) && !EDAY_SEATS.has(k)).sort()), JSON.stringify(RACE_SEATS), "BOARDS: the only new rows are California's");
  for (const [k, line] of now) if (caSeat(k)) ok(/ composer: true, /.test(line), `${k}: its row says it takes a voice`);
  const holdersNow = SEAT_HOLDERS;
  const HH = (() => { const src = HEAD("netlify/lib/seat-holders.mjs"); return new Map([...String(src).matchAll(/^  "([a-z0-9_-]+)": (\{.*\}),$/gm)].map((m) => [m[1], m[2]])); })();
  ok(HH.size > 100, "HEAD's seat-holder table could be read");
  for (const [k, v] of HH) eq(JSON.stringify(holdersNow[k]), JSON.stringify(JSON.parse(v)), `${k}: general-room holder unchanged`);
  // Every existing board document is HEAD's bytes.
  for (const f of readdirSync(ROOT).filter((x) => /^district-.*\.html$/.test(x))) {
    const w = HEAD(f);
    ok(w === null ? /^district-(?:ca-(?:hd|sd)-\d+|wa-(?:hd|sd)-\d+(?:-p\d)?)\.html$/.test(f) ||
      EDAY_SEATS.has(f.replace(/^district-|\.html$/g, "").replace("-cd-", "-house-")) : R(f) === w, `${f}: unchanged`);
  }
  const TOML = R("netlify.toml");
  ok(![...TOML.matchAll(/from = "([^"]+)"/g)].some((m) => /^\/district\/.*\*/.test(m[1])), "no /district/* splat");
  // The worker: this pass moved it one version (from the commit it was built
  // on to v484, with its changelog entry), it is at least that version now and
  // never more than one step past HEAD, and it precaches nothing new.
  const ver = (src) => Number((/const CACHE_VERSION = 'v(\d+)';/.exec(src || "") || [])[1]);
  eq(ver(BASE("sw.js")) + 1, PASS_WORKER.ca, "sw.js: this pass moved CACHE_VERSION exactly one step");
  has(R("sw.js"), `// v${PASS_WORKER.ca} - CALIFORNIA, ONE CONTESTED CYCLE, AND ITS BOARDS TAKE A VOICE.`, "sw.js: …and its changelog entry says why");
  ok(ver(R("sw.js")) >= PASS_WORKER.ca && ver(R("sw.js")) <= ver(HEAD("sw.js")) + 1, "sw.js: CACHE_VERSION is at least that version, and at most one step past HEAD");
  const pre = (src) => (src.match(/^  '\/[^']*',$/gm) || []).sort().join("\n");
  // Frozen precache baseline: the worker list as it stands after later passes
  // (USA Voice, related-issues, my-stances) — the commit this pass was built on
  // predates them, so the list is pinned here rather than read from that commit.
  // v622: the precache is the gateway shell only. The pin reads the same
  // comma-terminated entry lines pre() reads, so '/firebase-boot.js' (the last
  // entry, no trailing comma) is not among them.
  const PRECACHE_BASELINE = [
    "/",
    "/app.css",
    "/css/tailwind.css",
  ].map((p) => `  '${p}',`).sort().join("\n");
  eq(pre(R("sw.js")), PRECACHE_BASELINE, "sw.js: this pass precached nothing new");
  eq(pre(R("sw.js")), pre(HEAD("sw.js")), "sw.js: the precache list is unchanged");
  for (const f of ["/district-composer.js", "/district-poll.js", "/district-board.js"]) ok(!R("sw.js").includes(`  '${f}',`), `sw.js runtime-caches ${f} (not on the v622 gateway-only precache)`);
  const migs = readdirSync(join(ROOT, "netlify/database/migrations"));
  const newSince = (rd) => migs.filter((f) => rd(`netlify/database/migrations/${f}`) === null && rd(`netlify/database/migrations/${f}/migration.sql`) === null);
  eq(JSON.stringify(newSince(BASE).filter((f) => /california/.test(f))), JSON.stringify([MIG.split("/").pop()]), "the one new migration is the California dd_districts seed");
  ok(newSince(HEAD).every((f) => DECLARED_MIGRATIONS.includes(f)), `every migration not yet in HEAD is a declared one — ${newSince(HEAD).join(", ")}`);
}

console.log(`\n${failures.length ? "✗" : "✓"} ca contested boards voice: ${passed} passed, ${failures.length} failed`);
for (const f of failures.slice(0, 50)) console.log("   ✗ " + f);
process.exit(failures.length ? 1 : 0);
