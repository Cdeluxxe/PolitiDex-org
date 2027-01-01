// Search metadata, separate from the share-image card content.
// The title functions below are also embedded in the browser scripts that set
// document.title after load; scripts/test-seo-phase1.mjs keeps them identical.
import shareIndex from "../../db/share-index.json" with { type: "json" };
import scoresFile from "../../db/compass-wva-scores.json" with { type: "json" };
import billDocsFile from "../../db/bill-docs.json" with { type: "json" };
import type { Resolved } from "./share-target.ts";

function pdxSeoTitles() {
  function clean(v) { return String(v == null ? "" : v).replace(/\s+/g, " ").trim(); }
  function first(list) {
    for (var i = 0; i < list.length; i++) if (list[i] && list[i].length <= 65) return list[i];
    return "";
  }
  function words(s, max) {
    s = clean(s);
    if (s.length <= max) return s;
    var cut = s.slice(0, max + 1);
    var at = cut.lastIndexOf(" ");
    if (at > 0) cut = cut.slice(0, at);
    else cut = s.slice(0, max);
    for (;;) {
      var next = cut.replace(/[\s,;:.\-–—(&]+$/, "").replace(/\s+(?:a|an|and|or|the|of|to|for|in|on|with|by|from|as|at)$/i, "");
      var open = next.lastIndexOf("(");
      if (open > next.lastIndexOf(")")) next = next.slice(0, open);
      if ((next.match(/[“"]/g) || []).length === 1) next = next.replace(/[“"][^”"]*$/, "");
      if (next === cut) break;
      cut = next;
    }
    return cut.trim();
  }
  function profileKind(office, judicial) {
    if (judicial) return "judicial";
    var o = clean(office).toLowerCase();
    if (!o) return "legislative";
    if (/\b(judges?|magistrate|judicial|justice|supreme court|court of appeals|district court)\b/.test(o) && !/department of justice/.test(o)) return "judicial";
    if (/\b(senator|representative|assembly member|assemblyman|assemblywoman|delegate|legislator|congressman|congresswoman|speaker|council|councilman|councilwoman|councilmember|alderman)\b/.test(o)) return "legislative";
    if (/\bboard\b/.test(o)) return "legislative";
    if (/\b(governor|president|mayor|sheriff|attorney general|secretary|treasurer|auditor|comptroller|controller|superintendent|county executive|city manager|director|administrator|ambassador|envoy|prosecutor|district attorney|county attorney|clerk|assessor|recorder|chief of staff|advisor|adviser|counselor|czar)\b/.test(o)) {
      if (/\b(vice[ -]president|lieutenant governor|lt\.? governor)\b/.test(o)) return "executive";
      if (/\b(senate|house) (president)\b|president of the senate|president pro tem/.test(o)) return "legislative";
      return "executive";
    }
    return "legislative";
  }
  function profile(name, alias, place, office, judicial) {
    name = clean(name);
    alias = clean(alias);
    var who = alias && name.toLowerCase().indexOf(alias.toLowerCase()) < 0 ? name + " (" + alias + ")" : name;
    var list = [];
    var kind = profileKind(office, judicial);
    if (kind !== "legislative") {
      var label = name + (place ? " (" + place + ")" : "");
      var fullLabel = who + (place ? " (" + place + ")" : "");
      var other = kind === "judicial"
        ? [fullLabel + ": Rulings, Record & Positions | PolitiDex", label + ": Rulings, Record & Positions | PolitiDex",
           label + ": Rulings & Positions | PolitiDex", label + ": Judicial Record | PolitiDex",
           label + ": Rulings & Record", label + " | PolitiDex", label]
        : [fullLabel + ": Record & Positions | PolitiDex", label + ": Record & Positions | PolitiDex",
           label + ": Public Record | PolitiDex", label + ": Record & Positions", label + " | PolitiDex", label];
      for (var j = 0; j < other.length; j++) if (other[j].length <= 60) return other[j];
      return words(name, 47) + " | PolitiDex";
    }
    var fullSuffix = " Voting Record & Positions: Words vs. Votes | PolitiDex";
    // The full requested title is already 63 characters for Mike Lee. Keep it
    // for names of ordinary length and shorten only longer names.
    if (place && (who + " (" + place + ")" + fullSuffix).length <= 70) return who + " (" + place + ")" + fullSuffix;
    if (!place && (who + fullSuffix).length <= 70) return who + fullSuffix;
    if (place) {
        return first([
          who + " (" + place + ") Voting Record & Positions | PolitiDex",
          name + " (" + place + "): Votes & Positions | PolitiDex",
          name + " (" + place + ") Voting Record | PolitiDex",
          name + " (" + place + ") Votes | PolitiDex",
          name + " (" + place + "): Votes & Positions"
        ]) || name + " (" + place + "): Votes";
      }
      list.push(
        who + " Voting Record & Positions: Words vs. Votes | PolitiDex",
        ...(who !== name ? [who + " Voting Record & Positions | PolitiDex", who + ": Votes & Positions | PolitiDex"] : []),
        name + " Voting Record & Positions: Words vs. Votes | PolitiDex",
        who + " Voting Record & Positions | PolitiDex",
        name + " Voting Record & Positions | PolitiDex",
        who + ": Votes & Positions | PolitiDex",
        name + ": Votes & Positions | PolitiDex",
        name + " Voting Record | PolitiDex"
      );
    return first(list) || words(name, 43) + " Record | PolitiDex";
  }
  function topic(label, spotlight, place) {
    label = clean(String(label || "").replace(/^[^\p{L}\p{N}]+/u, "")).replace(/(?:…|\.\.\.)$/, "");
    var list = spotlight
      ? [label + ": Issue Guide & Positions | PolitiDex", label + ": Issue Guide | PolitiDex", label + " Guide | PolitiDex", label + " | PolitiDex"]
      : [label + ": Where Politicians Stand vs. How They Vote | PolitiDex", label + ": Where Politicians Stand vs. How They Vote", label + ": Positions vs. Votes | PolitiDex", label + ": Words vs. Votes | PolitiDex", label + ": Positions vs. Votes", label + " | PolitiDex"];
    if (place) {
      var p = clean(place);
      if (p && !/^(national|u\.s\.|united states)$/i.test(p) && p.length <= 24 && label.toLowerCase().indexOf(p.toLowerCase()) < 0) {
        list = [label + " in " + p + (spotlight ? ": Issue Guide | PolitiDex" : ": Positions vs. Votes | PolitiDex"), label + " (" + p + ") | PolitiDex", label + " (" + p + ")"];
      }
    }
    var found = first(list);
    if (found) return found;
    var parts = label.split(/\s+:\s+|:\s+/);
    if (parts.length > 1 && parts[0].length >= 12) {
      var head = parts[0] + (spotlight ? ": Issue Guide | PolitiDex" : ": Positions vs. Votes | PolitiDex");
      if (head.length <= 65) return head;
    }
    return words(label, spotlight ? 40 : 37) + (spotlight ? ": Issue Guide | PolitiDex" : ": Positions vs. Votes | PolitiDex");
  }
  return { clean: clean, first: first, words: words, profile: profile, profileKind: profileKind, topic: topic };
}

export const T = pdxSeoTitles();

type Idx = {
  people: Record<string, { n: string; o?: string; s?: string }>;
  judicialPeople?: Record<string, { n: string; o?: string; s?: string }>;
  searchAliases?: Record<string, string>;
  spotlights: Record<string, { t: string; pl?: string; d?: string }>;
  issues: Record<string, string>;
};
const IDX = shareIndex as unknown as Idx;

type ScoreRow = { def?: string; lenses?: Record<string, [number, number]> };
const SCORES = (scoresFile as unknown as { people: Record<string, ScoreRow> }).people || {};

export function verdict(pct: number): string {
  const p = Math.round(pct);
  if (p >= 85) return "Backed up";
  if (p >= 70) return "Mostly backs it up";
  if (p >= 50) return "Mixed record";
  if (p >= 30) return "Mostly contradicts";
  return "Says one thing, does another";
}

function scoreFor(pid: string): number | null {
  const row = Object.prototype.hasOwnProperty.call(SCORES, pid) ? SCORES[pid] : undefined;
  const v = row && row.def && row.lenses ? row.lenses[row.def]?.[0] : undefined;
  return typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 100 ? Math.round(v) : null;
}

const own = <V,>(o: Record<string, V> | undefined, k: string): V | undefined =>
  o && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined;

function sentence(parts: string[]): string {
  let out = "";
  for (const raw of parts) {
    const p = T.clean(raw);
    if (!p) continue;
    const next = out ? out + " " + p : p;
    if (next.length <= 155) out = next;
  }
  if (out) return out;
  const p = T.clean(parts.find((x) => T.clean(x)) || "");
  return T.words(p, 154).replace(/[.]$/, "") + ".";
}
function dot(s: string): string {
  s = T.clean(s);
  return !s ? "" : /[.!?]$/.test(s) ? s : s + ".";
}
function place(s: string): string {
  let v = T.clean(s).split("·")[0].trim();
  v = v.replace(/\s*\([^)]*\)?/g, "").replace(/[^ ]*(?:…|\.\.\.).*$/, "").trim();
  return v;
}

let nameCounts: Map<string, string[]> | null = null;
function peopleNamed(name: string): string[] {
  if (!nameCounts) {
    nameCounts = new Map();
    for (const table of [IDX.people, IDX.judicialPeople || {}]) {
      for (const [id, p] of Object.entries(table)) {
        const k = T.clean(p.n).toLowerCase();
        const list = nameCounts.get(k) || [];
        list.push(id);
        nameCounts.set(k, list);
      }
    }
  }
  return nameCounts.get(T.clean(name).toLowerCase()) || [];
}

const STATES: Record<string, string> = {};
("AL Alabama|AK Alaska|AZ Arizona|AR Arkansas|CA California|CO Colorado|CT Connecticut|DE Delaware|FL Florida|GA Georgia|HI Hawaii|ID Idaho|IL Illinois|IN Indiana|IA Iowa|KS Kansas|KY Kentucky|LA Louisiana|ME Maine|MD Maryland|MA Massachusetts|MI Michigan|MN Minnesota|MS Mississippi|MO Missouri|MT Montana|NE Nebraska|NV Nevada|NH New Hampshire|NJ New Jersey|NM New Mexico|NY New York|NC North Carolina|ND North Dakota|OH Ohio|OK Oklahoma|OR Oregon|PA Pennsylvania|RI Rhode Island|SC South Carolina|SD South Dakota|TN Tennessee|TX Texas|UT Utah|VT Vermont|VA Virginia|WA Washington|WV West Virginia|WI Wisconsin|WY Wyoming")
  .split("|").forEach((x) => { STATES[x.slice(3)] = x.slice(0, 2); });

export function profileQualifier(pid: string, name: string, state: string, office: string): string {
  const ids = peopleNamed(name);
  if (ids.length < 2) return "";
  // If exactly one person with this name holds federal office or is a governor,
  // that person keeps the plain title and the others are qualified.
  const prominent = ids.filter((id) => {
    const p = own(IDX.people, id);
    return !!p && /^(U\.S\. (Senator|Representative)|Governor|.*President)$/i.test(T.clean(p.o || ""));
  });
  if (prominent.length === 1 && prominent[0] === pid) return "";
  const st = place(state);
  const same = ids.filter((id) => {
    const p = own(IDX.people, id) || own(IDX.judicialPeople, id);
    return p && place(p.s || "") === st;
  });
  const short = STATES[st] || st;
  if (same.length <= 1 && st) return short;
  const kind = /senat/i.test(office) ? "Senate" : /governor/i.test(office) ? "Governor" : /represent|house/i.test(office) ? "House" : "";
  return [short, kind].filter(Boolean).join(" ") || pid;
}

function billName(d: { title: string; number: string }): string {
  let t = T.clean(d.title);
  const n = T.clean(d.number);
  if (n) {
    const prefix = new RegExp("^" + n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*[—–:-]+\\s*", "i");
    t = t.replace(prefix, "");
  }
  return t.replace(/\.$/, "");
}

function shortBillName(d: { title: string; number: string }): string {
  let t = billName(d);
  // Drop explanatory parentheticals at the end, keeping the measure's name.
  t = t.replace(/\s*\([^()]*\)\s*$/, "").trim() || t;
  t = t.replace(/[“”"]/g, "").trim();
  return t || T.clean(d.number) || "Legislation";
}

function voterChamber(d: NonNullable<Resolved["bill"]>): string {
  const c = T.clean(d.chamber).toLowerCase();
  const voted = new Set<string>();
  for (const h of d.history || []) {
    const a = String(h.stage || "") + " " + String(h.text || "");
    if (!/\b(pass(?:ed|age)|fail(?:ed)?|vote[ds]?|yeas|roll no|record vote|adopted|rejected)\b/i.test(a)) continue;
    if (/\bsenate\b/i.test(String(h.stage || ""))) voted.add("senate");
    if (/\bhouse\b/i.test(String(h.stage || ""))) voted.add("house");
  }
  if (voted.size > 1) return c.startsWith("utah") || !/^\d+$/.test(d.sitting || "") ? "Legislators" : "Congress";
  if (c === "house") return "the House";
  if (c === "senate") return "the Senate";
  if (c === "utah house") return "the Utah House";
  if (c === "utah senate") return "the Utah Senate";
  return "Legislators";
}

function billTitleBase(d: NonNullable<Resolved["bill"]>, distinguish: boolean): string {
  const full = shortBillName(d);
  const noYear = full.replace(/\s+of\s+(?:19|20)\d{2}$/i, "");
  const chamber = voterChamber(d);
  const generic = chamber.startsWith("the Utah") ? chamber.replace("the Utah ", "the ") : chamber;
  const number = T.clean(d.number);
  const state = d.sitting && !/^\d+$/.test(d.sitting) ? "Utah " : "";
  const id = /utah/i.test(number) ? number : state + number;
  const list: string[] = [];
  const add = (name: string) => {
    list.push(
      name + ": How " + chamber + " Voted | PolitiDex",
      name + ": How " + generic + " Voted | PolitiDex",
      name + ": How Legislators Voted | PolitiDex",
    );
  };
  if (distinguish) {
    const tag = state + d.sitting.slice(0, 4);
    const suffix = /^\d+$/.test(d.sitting) ? number + ", " + ordinal(d.sitting) + " Congress" : state + d.sitting.slice(0, 4) + " " + number;
    const brief = /^\d+$/.test(d.sitting) ? number + ", " + (d.origin?.date || "").slice(0, 4) : tag;
    const tags = [suffix, brief.replace(/, $/, ""), id + " " + ordinal(d.sitting)];
    for (const tg of tags) {
      const tail = " (" + tg + ")";
      list.push(full + tail + ": How " + generic + " Voted | PolitiDex");
      list.push(noYear + tail + ": How " + generic + " Voted | PolitiDex");
    }
    for (const tg of tags) {
      const tail = " (" + tg + ")";
      const end = ": Votes | PolitiDex";
      const room = 65 - tail.length - end.length;
      if (room >= 12) list.push(T.words(noYear, room) + tail + end);
    }
    const end = ": Who Voted | PolitiDex";
    return T.first(list) || (T.words(noYear, Math.max(8, 65 - end.length - id.length - 3)) + " (" + id + ")" + end);
  }
  add(full);
  if (noYear !== full) add(noYear);
  list.push(
    noYear + ": How " + chamber + " Voted",
    noYear + ": How Legislators Voted",
    noYear + ": Who Voted How | PolitiDex",
    noYear + ": Votes | PolitiDex",
  );
  const found = T.first(list);
  if (found) return found;


  // A long title keeps the bill number, so the measure remains identifiable.
  if (number) {
    const body = full.replace(/^(?:a bill|an act)\s+to\s+/i, "").replace(/^(?:a\s+)?(?:joint |concurrent )?resolution\s+(?:to\s+)?/i, "");
    const tails = [
      "): How " + chamber + " Voted | PolitiDex",
      "): How Legislators Voted | PolitiDex",
      "): Votes | PolitiDex",
      "): Votes",
    ];
    const lead = id + " (";
    for (const tail of tails) {
      const room = 65 - lead.length - tail.length;
      if (body.length <= room) return lead + body + tail;
    }
    const votes = "): Votes | PolitiDex";
    const room = 65 - lead.length - votes.length;
    return lead + T.words(body, Math.max(8, room)) + votes;
  }
  return T.words(noYear, 45) + ": Votes | PolitiDex";
}

function ordinal(n: string): string {
  if (!/^\d+$/.test(n)) return n;
  const v = Number(n);
  const m = v % 100;
  return v + (m >= 11 && m <= 13 ? "th" : v % 10 === 1 ? "st" : v % 10 === 2 ? "nd" : v % 10 === 3 ? "rd" : "th");
}

let billTitles: Map<string, number> | null = null;
function billTitle(r: Resolved): string {
  const d = r.bill!;
  if (!billTitles) {
    billTitles = new Map();
    const docs = (billDocsFile as unknown as { docs: Record<string, any> }).docs || {};
    for (const x of Object.values(docs)) {
      const doc = {
        sitting: String(x.s || ""), number: String(x.n || ""), chamber: String(x.c || ""),
        title: String(x.t || ""), origin: x.o ? { chamber: x.o.c || "", date: x.o.d || "" } : null,
        history: (x.h || []).map((h: any) => ({ stage: h.a || "", text: h.x || "" })),
      } as unknown as NonNullable<Resolved["bill"]>;
      const t = billTitleBase(doc, false).toLowerCase();
      billTitles.set(t, (billTitles.get(t) || 0) + 1);
    }
  }
  const t = billTitleBase(d, false);
  return (billTitles.get(t.toLowerCase()) || 0) > 1 ? billTitleBase(d, true) : t;
}

let topicTitles: Map<string, string[]> | null = null;
function topicDuplicate(label: string, key: string, spotlight: boolean): boolean {
  if (!topicTitles) {
    topicTitles = new Map();
    const add = (t: string, id: string) => {
      const k = t.toLowerCase();
      topicTitles!.set(k, [...(topicTitles!.get(k) || []), id]);
    };
    for (const [k, v] of Object.entries(IDX.issues)) add(T.topic(v, false, ""), "i:" + k);
    for (const [k, v] of Object.entries(IDX.spotlights)) add(T.topic(v.t, true, ""), "s:" + k);
  }
  const list = topicTitles.get(T.topic(label, spotlight, "").toLowerCase()) || [];
  return list.some((id) => id !== (spotlight ? "s:" : "i:") + key);
}

export function searchMeta(r: Resolved): { title: string; description: string; qualifier?: string; alias?: string } | null {
  if (r.kind === "profile" && r.person) {
    const p = r.person;
    const alias = own(IDX.searchAliases, p.pid) || "";
    const qualifier = profileQualifier(p.pid, p.name, p.state, p.office);
    const who = p.name + (alias ? " (" + alias + ")" : "");
    const loc = place(p.state);
    let office = T.clean(r.subtitle ? r.subtitle.split(" · ")[0] : p.office).replace(/^[^\p{L}\p{N}]+/u, "");
    const ident = [office, loc && !office.toLowerCase().includes(loc.toLowerCase()) && loc !== "U.S." && loc !== "National" ? loc : ""].filter(Boolean).join(", ");
    const kind = T.profileKind(p.office, r.judicial);
    const score = kind === "judicial" ? null : scoreFor(p.pid);
    const scoreText = score === null ? "" : "Word vs Action: " + score + "% (" + verdict(score) + ").";
    const lead = dot(who + (ident ? ", " + ident : ""));
    const leadWho = dot(who);
    let options: string[][];
    if (kind === "judicial") {
      options = [[lead, "See this judge's rulings, record and positions."], [leadWho, "See this judge's rulings, judicial record and positions on PolitiDex."]];
    } else if (scoreText) {
      options = [
        [scoreText && lead.length + 1 + scoreText.length <= 155 ? lead : leadWho, scoreText, "Compare stated positions with the official record."],
      ];
    } else if (kind === "executive") {
      options = [[lead, "See positions, official actions and how their words compare with the record."], [leadWho, "See positions and official actions compared with the record on PolitiDex."]];
    } else {
      options = [[lead, "See voting record, positions and how their words compare with the official record."], [lead, "Compare stated positions with the official record."], [leadWho, "Compare stated positions with the official record on PolitiDex."]];
    }
    const description = sentence(options.find((o) => o.filter(Boolean).join(" ").length <= 155) || options[options.length - 1]);
    return { title: T.profile(p.name, alias, qualifier, p.office, r.judicial), description, qualifier, alias };
  }

  if (r.kind === "bill" && r.bill) {
    const d = r.bill;
    const name = shortBillName(d);
    const chamber = voterChamber(d);
    const where = /^\d+$/.test(d.sitting) ? ordinal(d.sitting) + " Congress" : /^(20\d\d)/.test(d.sitting) ? "Utah, " + d.sitting.slice(0, 4) : d.sitting;
    const id = (d.number || "") + (where ? " (" + where + ")" : "");
    const fullLead = dot((name && name !== d.number ? name + ", " : "") + id);
    const shortLead = dot(T.words(name, 75) + ", " + id);
    let lead = fullLead.length <= 110 ? fullLead : shortLead;
    if (lead.length > 95) lead = dot(T.words(name, Math.max(25, 90 - id.length)) + ", " + id);
    const status = d.status?.key;
    const statusText: Record<string, string> = {
      enacted: "Status: enacted.", failed: "Status: failed.", pending: "Status: pending.",
      passed_house: "Status: passed the House.", passed_senate: "Status: passed the Senate.",
      passed_both: "Status: passed both chambers.", adopted: "Status: adopted.",
      vetoed: "Status: vetoed.", confirmed: "Status: confirmed.",
    };
    const vote = "See how " + (chamber === "Legislators" ? "legislators" : chamber) + " voted and read the official record.";
    const st = status && statusText[status] || "";
    const voteText = [vote, "See how legislators voted and read the bill.", "See votes and bill details."]
      .find((v) => [lead, st, v].filter(Boolean).join(" ").length <= 155) || "";
    return {
      title: billTitle(r),
      description: sentence([lead, st, voteText, "Official bill text and sources."]),
    };
  }

  if (r.kind === "topic" || r.kind === "spotlight") {
    const spotlight = r.kind === "spotlight";
    const key = decodeURIComponent(r.ogQuery.split("&")[0] === "" ? "" : new URLSearchParams(r.ogQuery).get(spotlight ? "slug" : "key") || "");
    const label = T.clean(r.title);
    let qualifier = "";
    if (topicDuplicate(label, key, spotlight)) {
      const pl = spotlight ? T.clean(r.subtitle.split("·")[0]) : "";
      qualifier = pl && !/^national$/i.test(pl) && pl.length <= 24 ? pl : T.words(key.replace(/[-_]/g, " "), 22);
    }
    const title = T.topic(label, spotlight, qualifier);
    let description: string;
    if (spotlight) {
      const original = own(IDX.spotlights, key)?.d || r.description;
      const clean = T.clean(original).replace(/(?:…|\.\.\.)$/, "");
      if (clean.length <= 155) description = dot(clean);
      else {
        const sentences = clean.match(/.*?[.!?](?=\s|$)/g) || [];
        const whole = sentences.map((x) => x.trim()).reduce((a, b) => (a ? a + " " + b : b).length <= 155 ? (a ? a + " " + b : b) : a, "");
        const clause = clean.slice(0, 155).replace(/[,;:—]\s*[^,;:—]*$/, "").trim();
        description = whole.length >= 60 ? whole : clause.length >= 60 && clause.length <= 155 ? dot(clause) : dot(T.words(clean, 154));
      }
    } else {
      description = sentence([dot(label), "See where politicians stand and how they vote, with sourced positions and official bill records."]);
      if (description === dot(label)) description = sentence([dot(label), "Compare politicians' positions with their votes."]);
    }
    return { title, description, qualifier };
  }

  if (r.kind === "rank") {
    const label = r.title.replace(/^Who backs up their words on /, "");
    const title = T.first([
      label + ": Politician Rankings | PolitiDex",
      T.words(label, 33) + ": Politician Rankings | PolitiDex",
    ]) || T.words(label, 53) + " | PolitiDex";
    return { title, description: sentence([dot(label), "Compare politicians by their documented positions and recorded votes."]) };
  }
  return null;
}
