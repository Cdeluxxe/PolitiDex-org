// ─────────────────────────────────────────────────────────────────────────────
// mandate-bill-divisions.mjs — the parts an omnibus bill packs together
// ─────────────────────────────────────────────────────────────────────────────
// A bill that packages many unrelated things (a continuing resolution with seven
// funding acts attached; a multi-title appropriations act) cannot be tagged as one
// block of text: its keywords name everything it funds, and a list of forty issues
// says nothing. The fix is the bill's OWN structure, from the official text:
//
//   · GovInfo's BILLS (bill DTD) or PLAW (USLM) XML for the newest text version
//     BILLSTATUS lists is cut into its DIVISIONS; a bill with no divisions but
//     written as an appropriations act (legis-body style="appropriations") is cut
//     into its TITLES. Those are the "units". A bill that is neither is not an
//     omnibus here and is tagged whole, by mandate-bill-issues.mjs.
//   · Each unit's EVIDENCE is its own heading and the headings printed inside it
//     (titles, accounts, sections) — never the body paragraphs, and never another
//     unit's words. So a keyword buried in some other division's fine print can
//     not tag this one.
//   · The shared tagger (vote-actions-core.ts tagMeasure) runs once per unit on
//     that evidence; a tag is recorded under the unit that triggered it.
//
// Nothing is scored, weighed or given a direction: a unit lists the topics its own
// headings name, and that is all. The bill-level list is the union of the units'.
// ─────────────────────────────────────────────────────────────────────────────

// A small XML reader: elements with attributes, children and text. Enough for
// GovInfo's bill and USLM files; entities are decoded in text.
export function parseXml(src) {
  const root = { name: "#root", attrs: {}, kids: [] };
  const stack = [root];
  const re = /<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>|<\?[\s\S]*?\?>|<!DOCTYPE[^>]*>|<\/([A-Za-z_][\w:.-]*)\s*>|<([A-Za-z_][\w:.-]*)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g;
  let m;
  while ((m = re.exec(src))) {
    const top = stack[stack.length - 1];
    if (m[1] !== undefined) top.kids.push(m[1]);
    else if (m[2]) { if (stack.length > 1) stack.pop(); }
    else if (m[3]) {
      const el = { name: m[3], attrs: {}, kids: [] };
      for (const a of (m[4] || "").matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) el.attrs[a[1]] = a[2] ?? a[3];
      top.kids.push(el);
      if (!m[5]) stack.push(el);
    } else if (m[6] !== undefined) top.kids.push(decode(m[6]));
  }
  return root;
}
const decode = (s) => s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
const els = (n) => n.kids.filter((k) => typeof k !== "string");
const SKIP_TEXT = new Set(["sidenote", "ref", "footnote", "note", "notes"]);
export function textOf(n) {
  if (typeof n === "string") return n;
  if (SKIP_TEXT.has(n.name)) return "";
  return n.kids.map(textOf).join("");
}
const clean = (s) => s.replace(/\s+/g, " ").replace(/\s*[—–-]+\s*$/, "").trim();
function* walk(n) { for (const k of els(n)) { yield k; yield* walk(k); } }
function* walkP(n) { for (const k of els(n)) { yield [k, n]; yield* walkP(k); } }
// Headings that name a structural part — a division, title, subtitle, account or
// section — and nothing finer. A subsection's or paragraph's own run-in heading
// ("Private Cause of Action.", "Savings clause.") is a fragment of fine print, not
// the name of a part of the bill, and a parenthetical ("(including transfers of
// funds)") is boilerplate; neither is read.
const HEAD = new Set(["header", "heading"]);
const STRUCT = /^(?:division|title|subtitle|part|chapter|section|legis-body|appropriations(?:-[a-z]+)?)$/;

// A unit's heading: the first heading element that is its own (a direct child, or
// one level down inside appropriations-major), else "".
function ownHeading(u) {
  for (const k of els(u)) if (k.name === "header" || k.name === "heading") { const t = clean(textOf(k)); if (t) return t; }
  for (const k of els(u)) if (/^appropriations-major$/.test(k.name)) for (const h of els(k)) if (h.name === "header") { const t = clean(textOf(h)); if (t) return t; }
  return "";
}
// The label: "Division A" / "Title II".
function labelOf(u) {
  const kind = u.name === "division" ? "Division" : "Title";
  let v = "";
  for (const k of els(u)) if (k.name === "enum" || k.name === "num") { v = (k.attrs.value || clean(textOf(k)).replace(/^(division|title)\s+/i, "")).replace(/[—–-].*$/, "").trim(); break; }
  if (!v) v = (u.attrs.identifier || "").split("/").pop().replace(/^[dt]/, "");
  return v ? `${kind} ${v}` : kind;
}
// Every heading printed inside the unit (its titles, accounts, sections), in order, deduplicated.
function evidenceOf(u) {
  const seen = new Set(), out = [];
  const add = (t) => { t = clean(t); if (t && !/^\(/.test(t) && !seen.has(t.toLowerCase())) { seen.add(t.toLowerCase()); out.push(t); } };
  for (const [n, parent] of walkP(u)) if (HEAD.has(n.name) && STRUCT.test(parent.name)) add(textOf(n));
  return out;
}
// ALL-CAPS headings read as titles; mixed case is left as printed.
const SMALL = new Set(["a", "an", "and", "as", "at", "by", "for", "in", "of", "on", "or", "the", "to", "with"]);
export function nice(s) {
  s = clean(s);
  if (/[a-z]/.test(s)) return s.charAt(0).toUpperCase() + s.slice(1);
  return s.toLowerCase().replace(/[a-z0-9'’]+/g, (w, i) => (i > 0 && SMALL.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)));
}

// The units of an omnibus, or null when the bill is not one.
export function unitsOf(xml) {
  const tree = parseXml(xml);
  const all = [...walk(tree)];
  const divisions = all.filter((n) => n.name === "division");
  const approp = all.some((n) => (n.name === "legis-body" || n.name === "title") && n.attrs.style === "appropriations") || all.some((n) => n.name === "appropriations");
  let units = [];
  if (divisions.length >= 2) units = divisions;
  else if (approp) units = all.filter((n) => n.name === "title" && (n.attrs.style === "appropriations" || all.length));
  // Titles only when written as appropriations titles; and top-level (not nested in another title).
  if (units !== divisions) {
    const inner = new Set();
    for (const t of units) for (const n of walk(t)) if (n.name === "title") inner.add(n);
    units = units.filter((t) => !inner.has(t));
  }
  if (units.length < 2) return null;
  return units.map((u) => ({
    d: labelOf(u),
    h: nice(ownHeading(u) || ""),
    evidence: evidenceOf(u).filter((t) => t.toLowerCase() !== ownHeading(u).toLowerCase()),
    head: ownHeading(u),
  }));
}
