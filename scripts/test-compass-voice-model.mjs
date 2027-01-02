#!/usr/bin/env node
// Recorded Compass voice uses supported transcription models and browser formats.
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { stripTypeScriptTypes } from "node:module";


const root = path.resolve(import.meta.dirname, "..");
const DEFAULT_VOICE_MODEL = fs.readFileSync(path.join(root, "netlify/lib/stance-guide-agent-core.mjs"), "utf8").match(/DEFAULT_VOICE_MODEL = "([^"]+)"/)[1];
const source = fs.readFileSync(path.join(root, "netlify/functions/stance-guide-agent.mts"), "utf8");
const start = source.indexOf("async function callVoiceModel");
const end = source.indexOf("// ── 3-tier Compass usage caps", start);
assert(start >= 0 && end > start);
const js = stripTypeScriptTypes(source.slice(start, end));

function make(failing) {
  const calls = [];
  class GoogleGenAI {
    models = {
      generateContent: async (req) => {
        calls.push(req);
        if (failing.includes(req.model)) throw new Error("unknown_model " + req.model);
        return { text: " Hello hello " };
      }
    };
  }
  const fn = new Function("process", "GoogleGenAI", "DEFAULT_VOICE_MODEL", js + "\nreturn callVoiceModel;")(
    { env: { GEMINI_API_KEY: "test" } }, GoogleGenAI, DEFAULT_VOICE_MODEL
  );
  return { fn, calls };
}

assert.notEqual(DEFAULT_VOICE_MODEL, "gemini-2.5-pro");
for (const mime of ["audio/ogg;codecs=opus", "audio/webm;codecs=opus", "audio/mp4"]) {
  const { fn, calls } = make([]);
  assert.deepEqual(await fn({ audioBase64: "AAAA", mimeType: mime, model: DEFAULT_VOICE_MODEL }), { transcript: "Hello hello" });
  assert.equal(calls[0].contents[0].parts[1].inlineData.mimeType, mime.split(";")[0]);
}
{
  const { fn, calls } = make(["gemini-2.5-pro"]);
  assert.equal((await fn({ audioBase64: "AAAA", mimeType: "audio/ogg", model: "gemini-2.5-pro" })).transcript, "Hello hello");
  assert.deepEqual(calls.map(c => c.model), ["gemini-2.5-pro", DEFAULT_VOICE_MODEL]);
}
{
  const { fn, calls } = make([DEFAULT_VOICE_MODEL]);
  await fn({ audioBase64: "AAAA", mimeType: "audio/webm", model: DEFAULT_VOICE_MODEL });
  assert.deepEqual(calls.map(c => c.model), [DEFAULT_VOICE_MODEL, "gemini-3.8-flash"]);
}
{
  const { fn } = make([DEFAULT_VOICE_MODEL, "gemini-3.8-flash"]);
  await assert.rejects(fn({ audioBase64: "AAAA", mimeType: "audio/webm", model: DEFAULT_VOICE_MODEL }), /unknown_model/);
}
console.log("Compass voice transcription: 6 checks passed");
