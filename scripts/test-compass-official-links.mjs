#!/usr/bin/env node
// Compass chat turns markdown links to official .gov sources into labeled links
// that open in a new tab, and leaves other external links as plain text.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const overlay = readFileSync(new URL("../compass-overlay.js", import.meta.url), "utf8");
const start = overlay.indexOf("  // Allowlist: https only");
const end = overlay.indexOf("  function appendBareLinkedText");
assert.ok(start > 0 && end > start, "renderer block found");
const block = overlay.slice(start, end);

function makeDoc() {
  const mk = (tag) => ({
    tag, attrs: {}, children: [], textContent: "", className: "",
    setAttribute(k, v) { this.attrs[k] = v; },
    appendChild(c) { this.children.push(c); },
  });
  return { createElement: mk, createTextNode: (s) => ({ tag: "#text", textContent: s }) };
}
const doc = makeDoc();
const enrichFindHref = (h) => h;
const canonicalCompassBillFileRoute = () => "";
const render = new Function("doc", "enrichFindHref", "canonicalCompassBillFileRoute", "appendBareLinkedText", block + "\nreturn appendPlainLinkedText;")(doc, enrichFindHref, canonicalCompassBillFileRoute, (c, s) => c.appendChild(doc.createTextNode(s)));

function links(text) {
  const c = doc.createElement("div");
  render(c, text);
  return c.children;
}

let n = 0;
function t(name, fn) { fn(); n++; console.log("ok", name); }

t("FEC markdown link becomes a labeled link in a new tab", () => {
  const out = links("See [FEC: AIPAC PAC](https://www.fec.gov/data/committee/C00797670/) for filings.");
  const a = out.find((x) => x.tag === "a");
  assert.ok(a, "anchor created");
  assert.equal(a.textContent, "FEC: AIPAC PAC");
  assert.equal(a.attrs.href, "https://www.fec.gov/data/committee/C00797670/");
  assert.equal(a.attrs.target, "_blank");
  assert.match(a.attrs.rel, /noopener/);
});

t("congress.gov, govinfo.gov and le.utah.gov are allowed", () => {
  for (const u of ["https://www.congress.gov/bill/119th-congress/house-bill/1", "https://www.govinfo.gov/app/details/BILLS-119hr1", "https://le.utah.gov/~2026/bills/static/HB0060.html"]) {
    const a = links("[Source](" + u + ")").find((x) => x.tag === "a");
    assert.ok(a, u);
  }
});

t("non-government and unsafe links are not linked", () => {
  for (const u of ["https://example.com/x", "https://fec.gov.evil.com/x", "https://evilgov.com/x", "https://user:pw@fec.gov/x", "javascript:alert(1)", "http://www.fec.gov/x"]) {
    const out = links("[Click](" + u + ")");
    assert.ok(!out.some((x) => x.tag === "a"), u);
  }
});

t("label is set as text, never HTML", () => {
  const a = links("[<img src=x onerror=alert(1)>](https://www.fec.gov/)").find((x) => x.tag === "a");
  assert.equal(a.textContent, "<img src=x onerror=alert(1)>");
  assert.equal(a.innerHTML, undefined);
});

t("internal links still render", () => {
  const a = links("[Ted Cruz](/p/cruz)").find((x) => x.tag === "a");
  assert.ok(a);
  assert.equal(a.attrs.href, "/p/cruz");
});

const answers = readFileSync(new URL("../netlify/lib/compass-aipac-answers.mjs", import.meta.url), "utf8");
t("AIPAC answers use labeled FEC links", () => {
  assert.match(answers, /\[FEC: AIPAC PAC\]\(" \+ AIPAC_PAC_URL/);
});

console.log(n + " passed");
