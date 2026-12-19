// test-district-voice-welcome.mjs — homepage "Members: unlimited" badge and the
// /voice first-visit welcome (Dec 18, 2026).
//   node scripts/test-district-voice-welcome.mjs
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (n) => readFileSync(join(ROOT, n), "utf8");
let fails = 0, count = 0;
const ok = (c, m) => { count++; if (!c) { fails++; console.log("  ✗ " + m); } else console.log("  ✓ " + m); };

const INDEX = R("index.html");
const VOICE = R("voice.html") + "\n" + R("voice-room.js");

console.log("homepage badge");
const talk = (/<div class="pdxdest pdxdest--talk"[\s\S]*?<\/span><\/div>/.exec(INDEX) || [""])[0];
ok(/data-pdx-members-badge="1"[^>]*>Members: unlimited</.test(talk), "the Talk tile carries the Members: unlimited badge");
ok((INDEX.match(/data-pdx-members-badge/g) || []).length === 1, "the badge appears exactly once on the homepage");
ok(!/pdx-voice-welcome/.test(INDEX), "the homepage carries no District Voice welcome pop-up");
ok(/#pdx-home-destinations \.pdxdest--talk \.pdxdest-member\{/.test(INDEX), "the badge has its own quiet style");

console.log("/voice welcome");
ok(/ROOT_ID = 'pdx-voice-welcome'/.test(VOICE), "voice.html builds the welcome dialog");
ok(/setAttribute\('aria-modal', 'true'\)/.test(VOICE), "the dialog is aria-modal");
ok(/var KEY = 'pdx_voice_welcome_seen'/.test(VOICE), "dismissal is remembered in pdx_voice_welcome_seen");
ok(/Joining the people in District Voice is free for everyone/.test(VOICE), "copy: joining is free for everyone");
ok(/\$20 a year it lifts the daily limits and supports the platform/.test(VOICE), "copy: optional $20/yr Membership lifts daily limits and supports the platform");
ok(/href="\/me#membership"/.test(VOICE), "links to /me#membership");
ok(/'Escape'/.test(VOICE), "Escape closes it");
const srcs = [...VOICE.matchAll(/<script\b[^>]*\bsrc="(\/[^"]+)"/g)].map((m) => m[1]);
ok(srcs.length <= 13, "voice.html still loads " + srcs.length + " local scripts (ceiling 13)");
const inline = [...VOICE.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
let parsed = true;
for (const b of inline) { try { new Function(b); } catch (e) { parsed = false; console.log("    " + e.message); } }
ok(parsed, "every inline script in voice.html parses");

console.log(fails ? "\n" + fails + " of " + count + " failed" : "\nall " + count + " passed");
process.exit(fails ? 1 : 0);

