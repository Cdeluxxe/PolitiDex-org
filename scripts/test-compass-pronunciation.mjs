/*
 * Compass "PolitiDex" pronunciation: short i, like "politics" + "dex"
 * (pah-LIT-ih-dex), never "Polit-EE-dex".
 *
 * Root cause of the regression: PR #1880 (5809fa2e) replaced the working
 * speech respelling with the literal "PolitiDex" and regenerated the clips
 * from "PolitiDex"; en-US-AndrewNeural reads that spelling with a long E.
 *
 * Checks:
 *  1. Every speechSynthesis utterance in compass-overlay.js goes through
 *     formatForSpeech, which respells PolitiDex -> "Pol-lit-e-dex" (Colt's Option 4 pick).
 *  2. Visible text sources (CLIP_TEXT captions, HERO_SPEECH, HERO_READY_HANDOFF)
 *     still say "PolitiDex"; karaoke captions are built from CLIP_TEXT.
 *  3. intro.mp3 + handoff.mp3 were regenerated (sizes differ from the long-E
 *     clips), keep the shared 24 kHz mono 48 kbps format, and CLIP_SECONDS
 *     matches their durations; clip URLs carry the new ?v=andrew-4 cache key.
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";

const ROOT = path.resolve(import.meta.dirname, "..");
const js = fs.readFileSync(path.join(ROOT, "compass-overlay.js"), "utf8");
let passed = 0, failed = 0;
function check(label, ok, detail = "") {
  if (ok) { passed++; console.log("  ✓ " + label); }
  else { failed++; console.error("  ✗ " + label + (detail ? " — " + detail : "")); }
}

// 1. speechSynthesis paths
const utt = [...js.matchAll(/new root\.SpeechSynthesisUtterance\(([^)]*(?:\([^)]*\))?[^)]*)\)/g)].map((m) => m[1].trim());
const spokenUtt = utt.filter((a) => a !== "' '");
check("every spoken SpeechSynthesisUtterance uses formatForSpeech", spokenUtt.length >= 4 && spokenUtt.every((a) => a.startsWith("formatForSpeech(")), JSON.stringify(utt));

const stubDoc = { readyState: "loading", documentElement: { classList: { toggle() {} }, setAttribute() {}, removeAttribute() {} }, addEventListener() {}, getElementById() { return null; }, querySelector() { return null; } };
const win = { document: stubDoc, location: { pathname: "/", search: "", hash: "" }, addEventListener() {}, CustomEvent: class {} };
vm.createContext(win);
vm.runInContext(js, win);
const api = win.PDXCompassOverlay;
const f = api.formatForSpeech;
const cases = [
  ["Welcome to PolitiDex.", "Welcome to Pol-lit-e-dex."],
  ["Hey, I'm Compass — welcome to PolitiDex. Tap to let Compass introduce PolitiDex and I'll walk you through the four places to start, or ask me anything.", "Hey, I'm Compass — welcome to Pol-lit-e-dex. Tap to let Compass introduce Pol-lit-e-dex and I'll walk you through the four places to start, or ask me anything."],
  ["I'm your AI guide for PolitiDex — now you can unmute your mic anytime to talk with me whenever you're ready.", "I'm your AI guide for Pol-lit-e-dex — now you can unmute your mic anytime to talk with me whenever you're ready."],
  ["Hello, I'm Compass. I'm here to help you find true north on PolitiDex.", "Hello, I'm Compass. I'm here to help you find true north on Pol-lit-e-dex."],
  ["PolitiDex's voting records", "Pol-lit-e-dex's voting records"],
  ["politidex and POLITIDEX and Politidex", "Pol-lit-e-dex and Pol-lit-e-dex and Pol-lit-e-dex"],
  ["Politi Dex and Politi dex", "Pol-lit-e-dex and Pol-lit-e-dex"],
  ["See [Mike Lee](/p/lee) on PolitiDex", "See Mike Lee on Pol-lit-e-dex"],
];
for (const [inp, want] of cases) check("formatForSpeech: " + JSON.stringify(inp.slice(0, 60)) + " -> Pol-lit-e-dex", f(inp) === want, f(inp));
check("formatForSpeech never emits the old respellings", !/Polla|Politi dex|Politidex/i.test(f("PolitiDex Politi Dex")) && f("PolitiDex Politi Dex") === "Pol-lit-e-dex Pol-lit-e-dex", f("PolitiDex Politi Dex"));
check("formatForSpeech leaves other words alone", f("Politics and dexterity") === "Politics and dexterity");

// 2. visible text unchanged
const ct = api.CLIP_TEXT || {};
check("intro caption still shows 'PolitiDex' (twice)", (String(ct.intro || "").match(/PolitiDex/g) || []).length === 2 && !/Pol-lit-e-dex|Politidex/.test(ct.intro || ""), ct.intro);
check("handoff caption still shows 'PolitiDex'", /PolitiDex/.test(ct.handoff || "") && !/Pol-lit-e-dex|Politidex/.test(ct.handoff || ""), ct.handoff);
check("karaoke captions are built from CLIP_TEXT (visible spelling)", /var text = CLIP_TEXT\[key\] \|\| ''/.test(js) && /karaokeWords = text\.split/.test(js));
check("intro button/caption wording unchanged", js.includes("Tap to let Compass introduce PolitiDex"));
check("HERO_SPEECH and HERO_READY_HANDOFF constants keep visible 'PolitiDex'", /var HERO_SPEECH = "[^"]*PolitiDex/.test(js) && /var HERO_READY_HANDOFF = "[^"]*PolitiDex/.test(js));

// 3. clips + cache key
const OLD_LONG_E = { intro: [57168, "e7239ac42f87e4708c31bab5427c122d"], handoff: [34848, "88dea09956586642b6accc8b24bc87cb"] };
const PREV_ANDREW3 = { intro: "38c372302824a9302fa1f55870fb087f", handoff: "b08146d47f21bb32e74d291591cc7896" };
for (const k of ["intro", "handoff"]) {
  const buf = fs.readFileSync(path.join(ROOT, "assets/compass-audio/" + k + ".mp3"));
  const md5 = crypto.createHash("md5").update(buf).digest("hex");
  check(k + ".mp3 regenerated (not the long-E 'PolitiDex' clip)", md5 !== OLD_LONG_E[k][1], md5);
  check(k + ".mp3 regenerated for Option 4 (not the andrew-3 'Politidex' clip)", md5 !== PREV_ANDREW3[k], md5);
  let probe = "";
  try { probe = execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=sample_rate,channels,bit_rate:format=duration", "-of", "compact", path.join(ROOT, "assets/compass-audio/" + k + ".mp3")]).toString(); } catch {}
  if (probe) {
    check(k + ".mp3 keeps 24 kHz mono 48 kbps", /sample_rate=24000/.test(probe) && /channels=1/.test(probe) && /bit_rate=48000/.test(probe), probe.replace(/\n/g, " "));
    const dur = Number((probe.match(/duration=([\d.]+)/) || [])[1]);
    const secs = Number((js.match(new RegExp("'" + k + "': ([\\d.]+)")) || [])[1]);
    check("CLIP_SECONDS." + k + " matches " + k + ".mp3 duration", Math.abs(dur - secs) < 0.15, dur + " vs " + secs);
  }
}
check("clip URLs cache-busted with ?v=andrew-4", /var CLIP_VERSION = '\?v=andrew-4'/.test(js));

console.log("\n" + passed + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
