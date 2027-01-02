#!/usr/bin/env node
// One roster id must identify one person across every roster source.
// The same person may appear in several files; different people may not share an id.
//   node scripts/test-roster-id-collisions.mjs
//   node scripts/test-roster-id-collisions.mjs --live   (also read the public live roster)
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { splitLiveRoster, isLegacyUtahMiller } from "../netlify/lib/roster-identity-split.mjs";
import { migrateFirestoreStephenMiller } from "../netlify/lib/migrate-firestore-stephen-miller.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

// Read source text rather than parsed objects: JSON.parse and the JavaScript
// engine silently keep only the last of two identical keys in an object literal.
function* tokens(s) {
  const re = /\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|`(?:\\[\s\S]|[^`\\])*`|[\p{L}_$][\p{L}\p{N}_$]*|[0-9]+(?:\.[0-9]+)?|[\s\S]/gu;
  for (const m of s.matchAll(re)) {
    const t = m[0], c = t[0];
    if (/\s/.test(c) || t.startsWith("//") || t.startsWith("/*")) continue;
    if (c === '"' || c === "'" ) {
      let v = t.slice(1, -1);
      if (v.includes("\\")) {
        v = v.replace(/\\(u\{[0-9a-fA-F]+\}|u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|[\s\S])/g, (_, e) => {
          if (e[0] === "u" && e.length > 1) return String.fromCodePoint(parseInt(e.slice(1).replace(/[{}]/g, ""), 16));
          if (e[0] === "x" && e.length > 1) return String.fromCharCode(parseInt(e.slice(1), 16));
          if (e === "n") return "\n";
          if (e === "t") return "\t";
          if (e === "r") return "\r";
          return e;
        });
      }
      yield { v, kind: "string", at: m.index };
    } else if (/[\p{L}_$]/u.test(c)) yield { v: t, kind: "id", at: m.index };
    else yield { v: t, kind: "punct", at: m.index };
  }
}

function person(id, fields, file) {
  const share = file === "db/share-index.json";
  const name = typeof fields.name === "string" ? fields.name
    : typeof fields.fullName === "string" ? fields.fullName
    : typeof fields.full_name === "string" ? fields.full_name
    : share && typeof fields.n === "string" ? fields.n : "";
  if (!name) return null;
  const ownId = fields.politician_id || fields.pid || fields.id;
  const office = typeof fields.office === "string" ? fields.office : share && typeof fields.o === "string" ? fields.o : undefined;
  const explicit = typeof ownId === "string" && (fields.politician_id || fields.pid || office !== undefined);
  if (office === undefined && !explicit) return null;
  return {
    id: explicit ? ownId : id,
    name,
    office: office || "",
    state: typeof fields.state === "string" ? fields.state : share && typeof fields.s === "string" ? fields.s : "",
    party: typeof fields.party === "string" ? fields.party : share && typeof fields.p === "string" ? fields.p : "",
    file,
  };
}

export function extract(s, file) {
  const ts = [...tokens(s)];
  const records = [], duplicates = [], stack = [];
  const isP = (t, v) => t && t.kind === "punct" && t.v === v;
  for (let i = 0; i < ts.length; i++) {
    const t = ts[i], top = stack[stack.length - 1];
    if (isP(t, "{") || isP(t, "[") || isP(t, "(")) {
      let key = "";
      if (top && top.type === "{" && i >= 2 && isP(ts[i - 1], ":")) key = ts[i - 2].v;
      stack.push({ type: isP(t, "{") ? "{" : t.v, key, fields: Object.create(null), props: new Map() });
      continue;
    }
    if (isP(t, "}") || isP(t, "]") || isP(t, ")")) {
      const f = stack.pop();
      if (!f) continue;
      if (f.type === "{") {
        const p = person(f.key, f.fields, file);
        if (p) records.push(p);
        for (const [k, vals] of f.props) {
          if (vals.length > 1 && vals.some((v) => v)) {
            duplicates.push(file + ": duplicate key " + k + " (" + vals.filter(Boolean).map((v) => v.name).join(" / ") + ")");
          }
        }
        const parent = stack[stack.length - 1];
        if (parent && parent.type === "{" && f.key && parent.props.has(f.key)) {
          const vals = parent.props.get(f.key);
          vals[vals.length - 1] = p;
        }
      }
      continue;
    }
    if (top && top.type === "{" && (t.kind === "string" || t.kind === "id") && isP(ts[i + 1], ":")) {
      const prev = ts[i - 1];
      if (isP(prev, "{") || isP(prev, ",")) {
        if (!top.props.has(t.v)) top.props.set(t.v, []);
        top.props.get(t.v).push(null);
        const value = ts[i + 2];
        if (value && value.kind === "string" && (isP(ts[i + 3], ",") || isP(ts[i + 3], "}"))) top.fields[t.v] = value.v;
      }
    }
  }
  return { records, duplicates };
}

const STATE_NAMES = "Alabama AL,Alaska AK,Arizona AZ,Arkansas AR,California CA,Colorado CO,Connecticut CT,Delaware DE,Florida FL,Georgia GA,Hawaii HI,Idaho ID,Illinois IL,Indiana IN,Iowa IA,Kansas KS,Kentucky KY,Louisiana LA,Maine ME,Maryland MD,Massachusetts MA,Michigan MI,Minnesota MN,Mississippi MS,Missouri MO,Montana MT,Nebraska NE,Nevada NV,New Hampshire NH,New Jersey NJ,New Mexico NM,New York NY,North Carolina NC,North Dakota ND,Ohio OH,Oklahoma OK,Oregon OR,Pennsylvania PA,Rhode Island RI,South Carolina SC,South Dakota SD,Tennessee TN,Texas TX,Utah UT,Vermont VT,Virginia VA,Washington WA,West Virginia WV,Wisconsin WI,Wyoming WY".split(",").map((x) => {
  const i = x.lastIndexOf(" ");
  return [x.slice(0, i).toLowerCase(), x.slice(i + 1)];
});
const ABBR = new Set(STATE_NAMES.map((x) => x[1]));
function stateOf(value) {
  const s = String(value || "").trim().toLowerCase().replace(/-/g, " ");
  if (!s) return "";
  for (const [name, abbr] of STATE_NAMES) {
    if (s === name || s.startsWith(name + " ") || s.startsWith(name + "·") || s.startsWith(name + ",")) return abbr;
  }
  const m = /^([a-z]{2})(?:$|[\s·,])/.exec(s);
  return m && ABBR.has(m[1].toUpperCase()) ? m[1].toUpperCase() : "";
}
function partyOf(value) {
  const p = String(value || "").trim().toLowerCase();
  if (["r", "rep", "republican"].includes(p)) return "R";
  if (["d", "dem", "democrat", "democratic"].includes(p)) return "D";
  return "";
}
function words(name) {
  return String(name).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .match(/[a-z]+/g)?.filter((w) => w.length > 1 && !["jr", "sr", "ii", "iii", "iv", "dr"].includes(w)) || [];
}
function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
function similar(a, b) {
  if (a === b) return true;
  const max = Math.max(a.length, b.length);
  return max > 0 && 1 - distance(a, b) / max >= 0.6;
}
function sameName(a, b) {
  const x = words(a), y = words(b);
  if (!x.length || !y.length) return true;
  if (x.join("") === y.join("")) return true;
  // Different given names can be nicknames; a different surname is another person.
  // Allow any shared surname component (hyphenated and compound surnames).
  const sx = x.slice(1), sy = y.slice(1);
  if (!sx.length || !sy.length) return x.some((w) => y.some((z) => similar(w, z)));
  return sx.some((w) => y.some((z) => similar(w, z))) || x.some((w) => sy.some((z) => similar(w, z)));
}

export function collisions(records) {
  const byId = new Map(), out = [];
  for (const r of records) {
    if (!/^[A-Za-z][A-Za-z0-9_-]*$/.test(r.id)) continue;
    if (!byId.has(r.id)) byId.set(r.id, new Map());
    const group = byId.get(r.id);
    const key = JSON.stringify([r.name, stateOf(r.state), partyOf(r.party)]);
    if (!group.has(key)) group.set(key, r);
  }
  for (const [id, group] of byId) {
    const list = [...group.values()];
    for (let i = 1; i < list.length; i++) {
      const a = list[0], b = list[i];
      const reasons = [];
      if (!sameName(a.name, b.name)) reasons.push("name");
      if (stateOf(a.state) && stateOf(b.state) && stateOf(a.state) !== stateOf(b.state)) reasons.push("state");
      if (partyOf(a.party) && partyOf(b.party) && partyOf(a.party) !== partyOf(b.party)) {
        // A person can change parties over a career. Different parties in
        // different states, or different parties for the same office, are collisions.
        if (reasons.includes("state") || reasons.includes("name")) reasons.push("party");
      }
      if (reasons.length) {
        const show = (r) => [r.name, r.office, r.state, r.party].filter(Boolean).join(" · ") + " [" + r.file + "]";
        out.push(id + " (" + reasons.join(", ") + "):\n  " + show(a) + "\n  " + show(b));
      }
    }
  }
  return out;
}

function rosterFiles() {
  const root = fs.readdirSync(ROOT).filter((f) => f === "cmp-data.js" || f === "spotlights-data.js" || f === "spotlights-live-data.js" || f === "hero-showcase-data.js");
  const seats = fs.readdirSync(path.join(ROOT, "roster-seats")).filter((f) => f.endsWith(".js")).map((f) => "roster-seats/" + f);
  const db = fs.readdirSync(path.join(ROOT, "db"))
    .filter((f) => f.endsWith(".json") && (/^roster-/.test(f) && f !== "roster-changes.json" || /^official-roster/.test(f) || /^raw-ingest-/.test(f) || f === "share-index.json"))
    .map((f) => "db/" + f);
  return [...root, ...seats, ...db];
}

async function main() {
  // The detector itself must catch the original defect, including a duplicate
  // key that parsing would otherwise discard.
  const sample = extract('{"same":{"name":"Stephen Miller","office":"White House Chief of Staff","state":"California","party":"R"}}', "a.json").records;
  const other = extract('{"same":{"name":"Stephen Miller","office":"Utah House candidate","state":"Utah","party":"D"}}', "b.json").records;
  assert.equal(collisions([...sample, ...other]).length, 1);
  assert.equal(collisions([sample[0], { ...sample[0], id: "different", name: "Someone Else" }]).length, 0);
  assert.equal(collisions([...sample, { ...sample[0], id: "same", name: "Tyler Clancy" }]).length, 1);
  assert.equal(extract('var x={"a":{name:"Ann Lee",office:"Senator"},"a":{name:"Ann Lee",office:"Senator"}};', "a.js").duplicates.length, 1);

  const files = rosterFiles();
  const records = [], duplicates = [];
  for (const f of files) {
    const got = extract(read(f), f);
    records.push(...got.records);
    duplicates.push(...got.duplicates);
  }
  const roster = vm.runInNewContext(read("cmp-data.js") + "\n;window.CMP_DATA;", { window: {} });
  assert.ok(Object.keys(roster).length > 1000, "cmp-data.js roster did not load");
  const fromMain = new Set(records.filter((r) => r.file === "cmp-data.js").map((r) => r.id));
  const missing = Object.keys(roster).filter((id) => !fromMain.has(id));
  assert.ok(missing.length <= Object.keys(roster).length * 0.02, "scanner missed " + missing.length + " cmp-data.js rows: " + missing.slice(0, 10).join(", "));

  assert.ok(records.filter((r) => r.file === "spotlights-data.js").length > 500, "scanner did not read the Spotlight cards");

  if (process.argv.includes("--live")) {
    const res = await fetch("https://politidex.fyi/api/roster-index");
    assert.ok(res.ok, "live roster returned " + res.status);
    const docs = splitLiveRoster((await res.json()).docs);
    for (const [id, d] of Object.entries(docs)) {
      const p = d && person(id, { ...d, id, office: d.office || "" }, "live roster");
      if (p) records.push(p);
    }
  }

  // No roster source may reintroduce the split id for the Utah candidate.
  for (const r of records) {
    assert.ok(!isLegacyUtahMiller(r.id, r), r.file + " still files the Utah candidate under stephen_miller");
  }
  assert.match(roster.stephen_miller.office, /White House/);
  assert.equal(roster.stephen_miller_ut.state, "Utah");

  const utah = { name: "Stephen Miller", office: "Utah House candidate", state: "Utah", party: "Democrat" };
  const white = { name: "Stephen Miller", office: "White House Chief of Staff", state: "California", party: "R" };
  assert.deepEqual(splitLiveRoster({ stephen_miller: utah }), { stephen_miller_ut: utah });
  const corrected = { stephen_miller: white };
  assert.equal(splitLiveRoster(corrected), corrected);
  const edited = { ...utah, bio: "Later curator edit" };
  assert.deepEqual(splitLiveRoster({ stephen_miller: utah, stephen_miller_ut: edited }), { stephen_miller_ut: edited });

  // Browser copies of the mapping must agree with the server.
  for (const f of ["firebase-boot.js", "ballot-live-roster.js"]) {
    const src = read(f);
    const start = src.indexOf(f === "firebase-boot.js" ? "function _pdxSplitLiveDocs" : "function splitLegacyMiller");
    assert.ok(start >= 0, f + " has no mapping");
    const end = src.indexOf("\n  }", start);
    let code = src.slice(start, end + 4);
    if (f === "firebase-boot.js") {
      const a = src.indexOf("function _pdxIsLegacyUtahMiller");
      code = src.slice(a, src.indexOf("\n  }", a) + 4) + "\n" + code;
    }
    const fn = vm.runInNewContext(code + "\n" + (f === "firebase-boot.js" ? "_pdxSplitLiveDocs" : "splitLegacyMiller"));
    for (const input of [{ stephen_miller: utah }, corrected, { stephen_miller: utah, stephen_miller_ut: edited }]) {
      assert.deepEqual(JSON.parse(JSON.stringify(fn(input))), JSON.parse(JSON.stringify(splitLiveRoster(input))), f);
    }
  }

  // The physical move is atomic and never overwrites an existing document.
  async function move(initial) {
    const commits = [];
    const fetchFn = async (url, opts = {}) => {
      if (opts.method === "POST") { commits.push(JSON.parse(opts.body)); return { ok: true, status: 200 }; }
      const id = url.split("/").pop();
      return id in initial
        ? { ok: true, status: 200, json: async () => initial[id] }
        : { ok: false, status: 404 };
    };
    const result = await migrateFirestoreStephenMiller({ fetchFn, token: "test", projectId: "project" });
    return { result, commits };
  }
  const legacy = { fields: { name: { stringValue: "Stephen Miller" }, state: { stringValue: "Utah" } }, updateTime: "2026-06-14T00:00:00Z" };
  const moved = await move({ stephen_miller: legacy });
  assert.equal(moved.result, "moved");
  assert.equal(moved.commits.length, 1);
  assert.deepEqual(moved.commits[0].writes[0].update.fields, legacy.fields);
  assert.match(moved.commits[0].writes[0].update.name, /politicians\/stephen_miller_ut$/);
  assert.deepEqual(moved.commits[0].writes[0].currentDocument, { exists: false });
  assert.deepEqual(moved.commits[0].writes[1].currentDocument, { updateTime: legacy.updateTime });
  assert.equal((await move({ stephen_miller: legacy, stephen_miller_ut: legacy })).commits.length, 0);
  assert.equal((await move({ stephen_miller: { fields: { state: { stringValue: "California" } }, updateTime: "x" } })).commits.length, 0);

  const found = collisions(records);
  const problems = [...duplicates, ...found];
  if (problems.length) {
    console.error(problems.join("\n"));
    console.error("\n" + problems.length + " roster id collision(s). Give each person a distinct id.");
    process.exitCode = 1;
    return;
  }

  // The Utah candidate must not inherit the White House official's positions
  // through the display-name fallback.
  const floorCtx = { window: {}, console };
  floorCtx.window = floorCtx; floorCtx.globalThis = floorCtx; floorCtx.self = floorCtx;
  vm.createContext(floorCtx);
  vm.runInContext(read("publication-floor.js"), floorCtx, { filename: "publication-floor.js" });
  const floor = floorCtx.PDXPublicationFloor || floorCtx.module?.exports;
  if (floor && floor._stanceList) {
    const src = {
      roster: { stephen_miller: white, stephen_miller_ut: utah },
      stances: { stephen_miller: [{ issueKey: "border_security" }] },
      aliases: {},
    };
    assert.equal((floor._stanceList("stephen_miller_ut", src) || []).length, 0);
    assert.equal((floor._stanceList("stephen_miller", src) || []).length, 1);
  } else {
    throw new Error("publication-floor.js did not expose _stanceList");
  }

  const share = JSON.parse(read("db/share-index.json")).people;
  assert.match(share.stephen_miller.o, /White House/);
  assert.equal(share.stephen_miller_ut.s, "Utah");
  const shareStances = JSON.parse(read("db/share-stances.json"));
  assert.ok(!Object.keys(shareStances.stances || {}).some((k) => k.startsWith("stephen_miller_ut|")));
  assert.ok(!(shareStances.positions?.stephen_miller_ut?.n > 0));

  console.log("Roster id collisions: none across " + files.length + " files and " + new Set(records.map((r) => r.id)).size + " ids.");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
