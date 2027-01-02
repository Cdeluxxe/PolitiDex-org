#!/usr/bin/env node
// Compass Fix #7: echo gate (Compass never hears itself) + 7s listening window.
import fs from "node:fs";
import path from "node:path";
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const js = fs.readFileSync(path.join(ROOT, "compass-overlay.js"), "utf8");
let passed = 0, failed = 0;
const check = (name, ok, detail) => { if (ok) { passed++; console.log("  ✓ " + name); } else { failed++; console.log("  ✗ " + name + (detail ? " — " + detail : "")); } };
const fn = (name) => { const i = js.indexOf("function " + name + "("); if (i < 0) return ""; let d = 0; const j = js.indexOf("{", i); for (let k = j; k < js.length; k++) { if (js[k] === "{") d++; else if (js[k] === "}") { d--; if (!d) return js.slice(i, k + 1); } } return ""; };

console.log("Echo gate");
check("ECHO_COOLDOWN_MS is ~400ms", /var ECHO_COOLDOWN_MS = 400;/.test(js));
const out = fn("compassOutputActive");
for (const tok of ["tourActive", "miniTourActive", "walkthroughActive", "introActive", "firstIntroLocked", "heroSpeechState", "andrewActive", "andrewIsPlaying()", "clipActive", "clipIsPlaying()"]) check("compassOutputActive covers " + tok, out.includes(tok));
check("echoGateClosed holds for cooldown after Compass goes quiet", /now - compassAudioQuietSince < ECHO_COOLDOWN_MS/.test(fn("echoGateClosed")));
const start = fn("startRecognitionTurn");
check("startRecognitionTurn refuses while micMuted()", /if \(micMuted\(\) \|\| recogInputFocused\) return false;/.test(start));
check("startRecognitionTurn defers while echo gate closed", /if \(echoGateClosed\(\)\) \{[\s\S]*deferRecognitionUntilQuiet/.test(start));
check("deferred retry re-checks micMuted and voiceLoop", /if \(!voiceLoop \|\| recog \|\| micMuted\(\)/.test(fn("deferRecognitionUntilQuiet")));
const onresult = start.slice(start.indexOf("r.onresult"), start.indexOf("r.onerror"));
check("onresult drops transcripts while muted or echo-gated", /micMuted\(\) \|\| echoGateClosed\(\)\) return;/.test(onresult));
check("committed transcript ignored while muted or echo-gated", /if \(micMuted\(\) \|\| echoGateClosed\(\)\) \{ afterSpokenReply\(\); return; \}/.test(start));
check("playClip stops listening before Compass clips play", /pauseRecognitionForSpeech/.test(fn("playClip").slice(0, 300)));
const andrewSrc = js.slice(js.indexOf("function playAndrew("), js.indexOf("function playAndrew(") + 2000);
const andrewFetch = andrewSrc.indexOf("fetchAndrewChunk(part, seq)");
const andrewPause = andrewSrc.indexOf("pauseRecognitionForSpeech()");
check("playAndrew stops listening before Andrew speaks", andrewPause >= 0 && andrewFetch > andrewPause);
check("listening resumes after clip / Andrew / tour end", (js.match(/resumeListeningAfterCompassAudio\(\);/g) || []).length >= 3);
check("resume after Compass audio re-checks micMuted", /micMuted\(\)/.test(fn("resumeListeningAfterCompassAudio")));

console.log("Mic mute never stops Compass");
const tmm = fn("toggleMicMuted");
check("muting the mic only stops the voice loop (never clips/tour/speech)", /stopVoiceLoop\(\)/.test(tmm) && !/stopClip\(\)|stopSpeaking\(\)|stopAndrew\(\)|finishTourReturn|endTour\(/.test(tmm));

console.log("7-second listening window");
check("VOICE_LISTEN_WINDOW_MS === 7000", /var VOICE_LISTEN_WINDOW_MS = 7000;/.test(js));
const vsd = fn("voiceSilenceDebounceMs");
check("7s window applies when mic open and Compass not guiding", /!micMuted\(\) && !compassGuidingDirection\(\)\) return VOICE_LISTEN_WINDOW_MS;/.test(vsd));
check("turn buffer uses voiceSilenceDebounceMs()", /debounceMs: voiceSilenceDebounceMs\(\),/.test(start));
const gd = fn("compassGuidingDirection");
for (const tok of ["tourActive", "miniTourActive", "walkthroughActive", "firstIntroLocked", "heroActive"]) check("guiding detection covers " + tok, gd.includes(tok));

console.log("\n" + passed + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
