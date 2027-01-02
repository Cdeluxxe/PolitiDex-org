#!/usr/bin/env node
// Shared mobile profile layout for executive, legislative and judicial profiles.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const ROOT = path.resolve(import.meta.dirname, "..");
const R = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const src = R("compact-wva-v3.js");
function extract(name) {
  const start = src.indexOf("  function " + name + "(");
  assert.ok(start >= 0, name);
  const open = src.indexOf("{", src.indexOf(")", start));
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    if (src[i] === "{") depth++;
    else if (src[i] === "}" && --depth === 0) return src.slice(start, i + 1);
  }
  throw new Error("unterminated " + name);
}
const names = ["executiveLenses", "executiveBody", "executiveExplainer", "executiveInfoHtml",
  "governorLenses", "boardApprovalFactor", "governorInfoHtml", "governorShowingSummary",
  "lensChecksHtml", "lensEarlyHtml", "lensFlowHtml", "lensControlsHtml"];
let tested = 12;
let current;
let emptyBundled = false;
const counts = () => ({
  all: 260, focused: 99, bundled: emptyBundled ? 0 : 161,
  signed: 10, ordered: 4, board: 0
});
const scores = () => Object.fromEntries(
  ["all", "focused", "bundled", "gov_ordered", "gov_board"].map(k => [k, { pct: 100 }])
);
const window = {
  PDXBranchFair: { lensScores: scores },
  PDXVotingRecord: {
    usesGovernorLenses: pid => pid === "gov",
    governorLensFlags: () => ({ signed: true, ordered: false, board: false }),
    governorLensFromFlags: () => "bundled"
  }
};
const ui = {
  window, deckSlots: {}, deckFromSlots: null, lensExplainOpen: false,
  lensCounts: counts, noteDeckRotation() {},
  executiveLenses: pid => pid === "pres",
  execOnly: pid => pid === "exec",
  esc: s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"),
  deckTipHtml: () => "",
  headerLensRead: () => ({ counts: { tested } })
};
vm.createContext(ui);
vm.runInContext(names.filter(n => !["executiveLenses", "executiveBody", "executiveExplainer", "executiveInfoHtml"].includes(n)).map(extract).join("\n"), ui);
ui.executiveExplainer = () => "Actions included in this view.";
ui.executiveInfoHtml = () => "";

const tally = exec => '<div class="pdxv3-bottom">' +
  '<button class="pdxv3-tile pdxv3-word"><span class="hd"><span class="ci">✒️</span>Word</span><span class="big">86</span><span class="sm">of 157 stated stances</span><span class="sm">tested</span><span class="btn">🧩 Evidence &amp; Sources</span></button>' +
  '<button class="pdxv3-mid"><span class="l">Word vs Action</span><div class="pdxv3-chips"><span>47 Backed up</span><span>23 Says one thing, does another</span></div></button>' +
  '<button class="pdxv3-tile pdxv3-action"><span class="hd"><span class="ci">🗳️</span>Action</span><span class="big">28</span><span class="sm">' + (exec ? "Actions" : "Votes") + '</span><span class="sm">across 114 topics</span><span class="btn">' + (exec ? "All Actions" : "All Votes") + '</span></button></div>';

const require = createRequire(import.meta.url);
let playwright = null;
for (const mod of ["playwright-core", "playwright", "/tmp/pw-tools/node_modules/playwright-core", "/tmp/pd730/node_modules/playwright-core"]) {
  try { playwright = require(mod); break; } catch {}
}
if (!playwright) {
  console.log("Skipped: playwright-core not installed");
  process.exit(0);
}
const exe = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find(p => fs.existsSync(p));
const browser = await playwright.chromium.launch({ ...(exe ? { executablePath: exe } : {}), args: ["--no-sandbox"] });
let checks = 0;
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await page.setContent('<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><style>*{box-sizing:border-box}body{margin:0;background:#0a0f1e;color:#fff;font-family:sans-serif}main{padding:0 45px}</style><main><section class="pdxv3-hm" id="profile"></section></main>');
  await page.addStyleTag({ content: R("compact-wva-v3.css") });
  await page.addStyleTag({ content: R("wva-lens.css") });

  for (const width of [360, 390, 414]) {
    await page.setViewportSize({ width, height: 844 });
    for (current of ["pres", "gov", "exec", "sen", "judge"]) {
      for (const lens of ["all", "focused", "bundled"]) {
        for (const mode of ["early", "full", "empty"]) {
          tested = mode === "full" ? 40 : 12;
          emptyBundled = mode === "empty";
          const html = ui.lensControlsHtml(current, lens);
          await page.evaluate(content => { document.getElementById("profile").innerHTML = content; }, html + tally(current === "pres" || current === "gov" || current === "exec"));
          const result = await page.evaluate(() => {
            const cards = [...document.querySelectorAll(".pdxv3-lens-btn")];
            const deck = cards[0]?.parentElement;
            const details = document.querySelector(".pdxv3-deck-details");
            const errors = [];
            if (!details) errors.push("missing details below filters");
            else if (details.getBoundingClientRect().top < deck.getBoundingClientRect().bottom - 1) errors.push("details are not below filters");
            for (const card of cards) {
              const children = [...card.children];
              if (children.map(c => c.className).join(",") !== "lb,pdxv3-deck-pct") errors.push("unexpected filter content: " + card.textContent);
              const r = card.getBoundingClientRect();
              const boxes = children.map(c => {
                const range = document.createRange();
                range.selectNodeContents(c);
                return range.getBoundingClientRect();
              });
              for (const b of boxes) {
                if (b.left < r.left - 1 || b.right > r.right + 1 || b.top < r.top - 1 || b.bottom > r.bottom + 1) errors.push("overflow: " + card.textContent);
                if (Math.abs((b.left + b.right) / 2 - (r.left + r.right) / 2) > 2) errors.push("not centered: " + card.textContent);
              }
              if (boxes.length === 2) {
                const first = children[0].getBoundingClientRect(), last = children[1].getBoundingClientRect();
                const mid = (first.top + last.bottom) / 2;
                if (Math.abs(mid - (r.top + r.bottom) / 2) > 5) errors.push("not vertically centered: " + card.textContent);
              }
            }
            for (const note of document.querySelectorAll(".pdx-early-note")) {
              if (note.closest(".pdxv3-lens-btn")) errors.push("early-record note inside filter");
            }
            const word = document.querySelector(".pdxv3-word").getBoundingClientRect();
            const action = document.querySelector(".pdxv3-action").getBoundingClientRect();
            if (Math.abs(word.top - action.top) > 1 || word.right > action.left) errors.push("Word and Action are not side by side");
            if (word.height > 125 || action.height > 125) errors.push("tallies are too tall: " + word.height + ", " + action.height);
            if (document.documentElement.scrollWidth > innerWidth + 1) errors.push("horizontal page overflow");
            return { errors, count: cards.length, early: document.querySelector(".pdxv3-lens-note .pdx-early-note")?.textContent || "" };
          });
          const label = current + " / " + lens + " / " + mode + " / " + width + "px";
          assert.deepEqual(result.errors, [], label);
          assert.ok(result.count >= 2, label + " renders filters");
          if (["sen", "judge", "exec"].includes(current)) {
            const expectsEarly = mode !== "full" && !(mode === "empty" && lens === "bundled");
            assert.equal(!!result.early, expectsEarly, label + " early-record note");
          }
          checks++;
        }
      }
    }
  }
} finally {
  await browser.close();
}
console.log("✓ compact mobile profile layout: " + checks + " branch, filter and width combinations passed");
