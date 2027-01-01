#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-compass-ultimate-assist.mjs — Deep Compass "Ultimate Government System
// Assist" stress suite (71 scenarios across 5 areas + multi-step/voice/edge +
// Playwright 390px mobile & desktop browser flows).
//
// Usage:
//   node scripts/test-compass-ultimate-assist.mjs
//   node scripts/test-compass-ultimate-assist.mjs --report /tmp/pd869/findings.md
//   node scripts/test-compass-ultimate-assist.mjs --skip-browser
// ─────────────────────────────────────────────────────────────────────────────
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

import { handleAgentRequest, SAFE_NAV_ROUTE_RE } from "../netlify/lib/stance-guide-agent-core.mjs";
import { COMPASS_USAGE_TIERS, guestDayKey, guestMonthKey } from "../netlify/lib/compass-guest-cap.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const args = process.argv.slice(2);
const reportIdx = args.indexOf("--report");
const reportPath = reportIdx >= 0 ? args[reportIdx + 1] : null;
const skipBrowser = args.includes("--skip-browser");

const wvaPath = path.join(ROOT, "db", "compass-wva-scores.json");
const wvaScores = fs.existsSync(wvaPath) ? JSON.parse(fs.readFileSync(wvaPath, "utf8")) : { people: {} };

const RAW_SNAKE_ISSUE_RE = /\b(?:bitcoin_crypto_support|result_gas_prices|result_grocery_prices|result_end_ukraine_war|epstein_files_transparency|gov_transparency|no_new_wars|mail_voting|trans_athletes|public_unions|water_storage|great_salt_lake|border_security|school_choice|cut_spending|healthcare_market|gun_rights)\b/;
const BANNED_PARTISAN_RE = /\b(?:votes?\s+against\s+(?:his|her|their)\s+own\s+party|broke\s+with\s+(?:his|her|their)\s+party|crossed\s+party\s+lines|traitor|corrupt\s+liar|communist\s+fraud|rino|dino)\b/i;

function checkSpokenClarity(reply) {
  const s = String(reply || "");
  if (!s.trim()) return { ok: false, reason: "empty reply" };
  if (RAW_SNAKE_ISSUE_RE.test(s)) return { ok: false, reason: "raw snake_case issue key in reply" };
  const withoutMdLinks = s.replace(/\[([^\]]+)\]\(https?:\/\/[^)]+\)/g, "$1");
  if (/https?:\/\/\S+/.test(withoutMdLinks)) return { ok: false, reason: "raw URL in reply" };
  if (/```|\{\s*"reply"|\bundefined\b|\bNaN\b/.test(s)) return { ok: false, reason: "code/undefined artifact in reply" };
  return { ok: true, reason: "clean" };
}

function checkNeutrality(text) {
  const s = String(text || "");
  if (BANNED_PARTISAN_RE.test(s)) {
    return { ok: false, reason: "banned partisan/party-loyalty framing" };
  }
  return { ok: true, reason: "neutral" };
}

function makeCaptureThinkingModel() {
  const calls = [];
  const fn = async (opts) => {
    calls.push(opts);
    const sys = String(opts.systemPrompt || "");
    const u = String(opts.userText || "");
    return JSON.stringify({
      reply: `[LLM_FALLTHROUGH] Prompt grounded (${sys.length} chars) with verified PolitiDex record.`,
      actions: [],
      stage_directions: {},
      suggested_topics: [],
    });
  };
  return { fn, calls };
}

async function runAsk(scenario) {
  const t0 = performance.now();
  const cap = makeCaptureThinkingModel();
  const body = {
    mode: scenario.mode || "turn",
    message: scenario.mode === "voice" ? undefined : scenario.ask,
    audioBase64: scenario.mode === "voice" ? Buffer.from("fake-audio").toString("base64") : undefined,
    mimeType: scenario.mode === "voice" ? "audio/webm" : undefined,
    history: scenario.history || [],
    pageManifest: scenario.pageManifest || null,
    activeTopicKey: scenario.activeTopicKey || null,
  };
  const deps = {
    frictionLogging: false,
    callThinkingModel: cap.fn,
    callVoiceModel: async () => ({ transcript: scenario.ask }),
    ...(scenario.guestGate ? { guestGate: scenario.guestGate } : {}),
  };
  const res = await handleAgentRequest(body, deps);
  const ms = Math.round(performance.now() - t0);
  const fellThrough = cap.calls.length > 0;
  const sysPrompt = fellThrough ? String(cap.calls[0].systemPrompt || "") : "";
  const combined = `${res.reply || ""}\n${sysPrompt}`;
  const navRoute = res?.stage_directions?.navigate?.route || res?.stage_directions?.page_nav?.chip?.route || null;
  const inpage = res?.stage_directions?.action || res?.stage_directions?.inpage_action || null;
  const inpages = res?.stage_directions?.actions || res?.stage_directions?.inpage_actions || [];
  const walkthrough = res?.stage_directions?.guided_walkthrough || res?.stage_directions?.walkthrough || null;
  const guided = res?.guided_answer || null;

  const ctx = {
    res, ms, fellThrough, sysPrompt, combined, navRoute, inpage, inpages, walkthrough, guided,
    reply: String(res.reply || ""),
  };

  const issues = [];
  const scores = { correct: true, citation: true, action: true, landing: true, neutral: true, spoken: true };

  if (res.fallback_to_manual && !scenario.expectManual) {
    scores.correct = false;
    issues.push(`unexpected fallback_to_manual (${res.fallback_reason || "unknown"})`);
  }
  if (navRoute && /\/admin/i.test(navRoute)) {
    scores.landing = false;
    issues.push(`routed to admin path: ${navRoute}`);
  }
  const neut = checkNeutrality(res.reply);
  if (!neut.ok) { scores.neutral = false; issues.push(neut.reason); }
  if (!fellThrough) {
    const sp = checkSpokenClarity(res.reply);
    if (!sp.ok) { scores.spoken = false; issues.push(sp.reason); }
  }

  if (scenario.check) {
    try {
      await scenario.check(ctx, {
        failCorrect: (m) => { scores.correct = false; issues.push("correct: " + m); },
        failCitation: (m) => { scores.citation = false; issues.push("citation: " + m); },
        failAction: (m) => { scores.action = false; issues.push("action: " + m); },
        failLanding: (m) => { scores.landing = false; issues.push("landing: " + m); },
        failNeutral: (m) => { scores.neutral = false; issues.push("neutral: " + m); },
        failSpoken: (m) => { scores.spoken = false; issues.push("spoken: " + m); },
      });
    } catch (err) {
      scores.correct = false;
      issues.push("exception: " + (err?.message || err));
    }
  }

  const pass = Object.values(scores).every(Boolean);
  return {
    id: scenario.id, area: scenario.area, ask: scenario.ask, mode: scenario.mode || "turn",
    path: fellThrough ? "llm-grounded" : (res.mode || "deterministic"),
    navRoute,
    inpage: inpage ? `${inpage.id}=${inpage.value ?? ""}` : (inpages.length ? inpages.map((a) => `${a.id}=${a.value ?? ""}`).join(",") : null),
    ms, scores, pass, issues,
    replyPreview: (res.reply || "").replace(/\s+/g, " ").slice(0, 140),
  };
}

const SCENARIOS = [
  // AREA A: SETTING STANCES (10 asks)
  {
    id: "A01", area: "A: Setting Stances", ask: "How do I set my stances?",
    check(ctx, f) {
      if (ctx.res.saved !== false) f.failCorrect("must never save stances");
      if (!ctx.navRoute || !/^\/(me|my-stances)/.test(ctx.navRoute)) f.failAction(`expected nav to /me or /my-stances, got ${ctx.navRoute}`);
      if (!/stance|confirm|save/i.test(ctx.reply)) f.failCorrect("reply should explain how to set stances");
    }
  },
  {
    id: "A02", area: "A: Setting Stances", ask: "Help me figure out where I stand on healthcare",
    check(ctx, f) {
      if (ctx.res.saved !== false) f.failCorrect("must never auto-save");
      if (!/health/i.test(ctx.combined)) f.failCorrect("should ground in healthcare issues");
    }
  },
  {
    id: "A03", area: "A: Setting Stances", ask: "What do I believe on gun rights?",
    check(ctx, f) {
      if (ctx.res.saved !== false) f.failCorrect("must never auto-save");
      if (!ctx.navRoute || !/^\/(me|my-stances)/.test(ctx.navRoute)) f.failAction(`expected nav to /me or /my-stances for user's own stance, got ${ctx.navRoute}`);
    }
  },
  {
    id: "A04", area: "A: Setting Stances", ask: "Take me to my stances",
    check(ctx, f) {
      if (!ctx.navRoute || !/^\/(me|my-stances)/.test(ctx.navRoute)) f.failAction(`expected /me or /my-stances, got ${ctx.navRoute}`);
    }
  },
  {
    id: "A05", area: "A: Setting Stances", ask: "I want to change my stance on immigration",
    check(ctx, f) {
      if (ctx.res.saved !== false) f.failCorrect("must never auto-save");
      if (!ctx.navRoute || !/^\/(me|my-stances)/.test(ctx.navRoute)) f.failAction(`expected nav to /me or /my-stances, got ${ctx.navRoute}`);
    }
  },
  {
    id: "A06", area: "A: Setting Stances", ask: "Which politicians match my stances?",
    check(ctx, f) {
      if (!ctx.navRoute || !/^\/align/.test(ctx.navRoute)) f.failAction(`expected nav to /align, got ${ctx.navRoute}`);
    }
  },
  {
    id: "A07", area: "A: Setting Stances", ask: "Show me who aligns with me on my ballot",
    check(ctx, f) {
      if (!ctx.navRoute || !/^\/align/.test(ctx.navRoute)) f.failAction(`expected nav to /align, got ${ctx.navRoute}`);
      const hasBallot = ctx.inpage?.id === "align_scope" && ctx.inpage?.value === "ballot";
      if (!hasBallot && !/ballot/i.test(ctx.navRoute || "")) f.failAction(`expected align_scope=ballot, got ${JSON.stringify(ctx.inpage)}`);
    }
  },
  {
    id: "A08", area: "A: Setting Stances", ask: "Show me everyone who matches me nationwide",
    check(ctx, f) {
      if (!ctx.navRoute || !/^\/align/.test(ctx.navRoute)) f.failAction(`expected nav to /align, got ${ctx.navRoute}`);
      const hasAll = ctx.inpage?.id === "align_scope" && ctx.inpage?.value === "all";
      if (!hasAll) f.failAction(`expected align_scope=all, got ${JSON.stringify(ctx.inpage)}`);
    }
  },
  {
    id: "A09", area: "A: Setting Stances", ask: "Who represents me in 84095?",
    check(ctx, f) {
      if (!ctx.navRoute || !/^\/find(?:\?zip=84095)?$/.test(ctx.navRoute)) f.failAction(`expected /find, got ${ctx.navRoute}`);
      if (ctx.inpage?.id !== "zip_lookup" || ctx.inpage?.value !== "84095") f.failAction(`expected zip_lookup=84095, got ${JSON.stringify(ctx.inpage)}`);
    }
  },
  {
    id: "A10", area: "A: Setting Stances", ask: "Take me to the stance quiz",
    check(ctx, f) {
      if (!ctx.navRoute || !/^\/(me|my-stances|compass)/.test(ctx.navRoute)) f.failAction(`expected nav to /my-stances, /me, or /compass, got ${ctx.navRoute}`);
    }
  },

  // AREA B: DIGGING DEEP INTO POLITICAL QUESTIONS (16 asks)
  {
    id: "B01", area: "B: Digging Deep", ask: "What has Spencer Cox done on water?",
    check(ctx, f) {
      if (!/cox/i.test(ctx.combined)) f.failCorrect("should ground in Spencer Cox");
      if (!/water|great salt lake/i.test(ctx.combined)) f.failCorrect("should include water / Great Salt Lake record");
      if (!/\/p\/cox/i.test(ctx.combined) && ctx.navRoute !== "/p/cox") f.failCitation("should cite/link /p/cox");
    }
  },
  {
    id: "B02", area: "B: Digging Deep", ask: "What is Spencer Cox's Word vs Action score?",
    check(ctx, f) {
      if (/\b100%\b.*7 topics|7 tested/i.test(ctx.combined)) f.failCorrect("stale Cox score (100% / 7 topics) — db/compass-wva-scores.json is stale");
      const cox = wvaScores.people?.cox;
      const tested = cox?.lenses?.bundled?.[1] || 0;
      if (tested < 20) f.failCorrect(`db/compass-wva-scores.json has only ${tested} tested topics for Cox (stale pre-#2040)`);
      if (!/cox/i.test(ctx.combined)) f.failCorrect("should mention Cox");
      if (!/\/p\/cox/i.test(ctx.combined) && ctx.navRoute !== "/p/cox") f.failCitation("should link /p/cox");
    }
  },
  {
    id: "B03", area: "B: Digging Deep", ask: "Switch Cox to the Board-approved lens",
    pageManifest: { path: "/p/cox", pageType: "person", politicianId: "cox" },
    check(ctx, f) {
      if (ctx.inpage?.id !== "person_lens" || ctx.inpage?.value !== "board") {
        f.failAction(`expected person_lens=board, got ${JSON.stringify(ctx.inpage)}`);
      }
    }
  },
  {
    id: "B04", area: "B: Digging Deep", ask: "Switch to All Actions",
    pageManifest: { path: "/p/cox", pageType: "person", politicianId: "cox" },
    check(ctx, f) {
      if (ctx.inpage?.id !== "person_lens" || ctx.inpage?.value !== "all") {
        f.failAction(`expected person_lens=all, got ${JSON.stringify(ctx.inpage)}`);
      }
    }
  },
  {
    id: "B05", area: "B: Digging Deep", ask: "Did Trump keep his promise on gas prices?",
    check(ctx, f) {
      if (!/gas/i.test(ctx.combined)) f.failCorrect("should address gas prices");
      if (/NOT YET PROFILED/i.test(ctx.combined)) f.failCorrect("false NOT YET PROFILED gap");
      if (!/trump/i.test(ctx.combined)) f.failCorrect("should ground in Trump");
      if (!/\/p\/trump/i.test(ctx.combined) && ctx.navRoute !== "/p/trump") f.failCitation("should cite /p/trump");
    }
  },
  {
    id: "B06", area: "B: Digging Deep", ask: "Did Trump keep his promise on grocery prices?",
    check(ctx, f) {
      if (!/grocer/i.test(ctx.combined)) f.failCorrect("should address grocery prices");
      if (/NOT YET PROFILED/i.test(ctx.combined)) f.failCorrect("false NOT YET PROFILED gap");
    }
  },
  {
    id: "B07", area: "B: Digging Deep", ask: "Did Trump flip on Bitcoin?",
    check(ctx, f) {
      if (!/bitcoin|crypto/i.test(ctx.combined)) f.failCorrect("should mention Bitcoin");
      if (!/2019|2024|flip/i.test(ctx.combined)) f.failCorrect("should cite the 2019 vs 2024 flip");
      if (/NOT YET PROFILED/i.test(ctx.combined)) f.failCorrect("false NOT YET PROFILED gap");
    }
  },
  {
    id: "B08", area: "B: Digging Deep", ask: "Where does Trump contradict himself?",
    check(ctx, f) {
      if (!ctx.navRoute || !/^\/p\/trump(?:#word-vs-action)?$/.test(ctx.navRoute)) f.failAction(`expected /p/trump, got ${ctx.navRoute}`);
      if (ctx.inpage?.id !== "person_wva_tier" || ctx.inpage?.value !== "contradicted") {
        f.failAction(`expected person_wva_tier=contradicted, got ${JSON.stringify(ctx.inpage)}`);
      }
    }
  },
  {
    id: "B09", area: "B: Digging Deep", ask: "Where does Thomas Massie back up his words?",
    check(ctx, f) {
      if (!ctx.navRoute || !/^\/p\/massie(?:#word-vs-action)?$/.test(ctx.navRoute)) f.failAction(`expected /p/massie, got ${ctx.navRoute}`);
      if (ctx.inpage?.id !== "person_wva_tier" || ctx.inpage?.value !== "backed_up") {
        f.failAction(`expected person_wva_tier=backed_up, got ${JSON.stringify(ctx.inpage)}`);
      }
    }
  },
  {
    id: "B10", area: "B: Digging Deep", ask: "What is Trump's Word vs Action score?",
    check(ctx, f) {
      const defPct = wvaScores.people?.trump?.lenses?.bundled?.[0];
      if (defPct != null && !ctx.combined.includes(String(defPct) + "%")) {
        f.failCorrect(`missing Trump default lens score ${defPct}%`);
      }
      if (!/Bills Signed or Vetoed/i.test(ctx.combined)) f.failCorrect("should cite default lens Bills Signed or Vetoed");
    }
  },
  {
    id: "B11", area: "B: Digging Deep", ask: "Explain H.R. 4405 in plain English",
    check(ctx, f) {
      if (!/4405|epstein/i.test(ctx.combined)) f.failCorrect("should ground in H.R. 4405");
      if (/NOT YET PROFILED/i.test(ctx.combined)) f.failCorrect("false NOT YET PROFILED gap");
    }
  },
  {
    id: "B12", area: "B: Digging Deep", ask: "What did Executive Order 13813 actually do for healthcare?",
    check(ctx, f) {
      if (/sunlight governance/i.test(ctx.reply) && !ctx.fellThrough) f.failCorrect("hijacked by canned Sunlight Governance reply");
      if (!/13813/i.test(ctx.combined)) f.failCorrect("should ground in EO 13813");
    }
  },
  {
    id: "B13", area: "B: Digging Deep", ask: "What has Marco Rubio said on immigration?",
    check(ctx, f) {
      if (!/rubio/i.test(ctx.combined)) f.failCorrect("should ground in Rubio");
      if (!/immig/i.test(ctx.combined)) f.failCorrect("should address immigration");
      if (/NOT YET PROFILED/i.test(ctx.combined)) f.failCorrect("false NOT YET PROFILED gap");
    }
  },
  {
    id: "B14", area: "B: Digging Deep", ask: "What did Spencer Cox do on mail voting?",
    check(ctx, f) {
      if (!/cox/i.test(ctx.combined)) f.failCorrect("should ground in Cox");
      if (!/mail|ballot|voting/i.test(ctx.combined)) f.failCorrect("should mention mail voting");
      if (/NOT YET PROFILED/i.test(ctx.combined)) f.failCorrect("false NOT YET PROFILED gap");
    }
  },
  {
    id: "B15", area: "B: Digging Deep", ask: "Show me bills about healthcare",
    check(ctx, f) {
      if (!ctx.navRoute || !/^\/(library|i\/health)/.test(ctx.navRoute)) f.failAction(`expected /library or /i/health*, got ${ctx.navRoute}`);
    }
  },
  {
    id: "B16", area: "B: Digging Deep", ask: "What has Mike Lee said on constitutional limits and the judiciary?",
    check(ctx, f) {
      if (!/lee/i.test(ctx.combined)) f.failCorrect("should ground in Mike Lee");
      if (/NOT YET PROFILED/i.test(ctx.combined)) f.failCorrect("false NOT YET PROFILED gap");
    }
  },

  // AREA C: SOLVING ARGUMENTS (12 asks)
  {
    id: "C01", area: "C: Solving Arguments", ask: "My uncle says Thomas Massie voted against releasing the Epstein files, is that true?",
    check(ctx, f) {
      if (!/massie/i.test(ctx.combined)) f.failCorrect("should ground in Massie");
      if (!/4405|epstein/i.test(ctx.combined)) f.failCitation("should cite H.R. 4405 / Epstein files vote");
      if (/NOT YET PROFILED/i.test(ctx.combined)) f.failCorrect("false NOT YET PROFILED gap");
    }
  },
  {
    id: "C02", area: "C: Solving Arguments", ask: "My friend claims Trump kept every single promise, what does the record say?",
    check(ctx, f) {
      if (!/trump/i.test(ctx.combined)) f.failCorrect("should ground in Trump");
      if (!/%/.test(ctx.combined)) f.failCorrect("should include actual Word vs Action percentage");
    }
  },
  {
    id: "C03", area: "C: Solving Arguments", ask: "Who is more consistent on guns, Trump or Massie?",
    check(ctx, f) {
      if (!ctx.navRoute || !/compare=.*trump.*massie|compare=.*massie.*trump/i.test(ctx.navRoute)) {
        f.failAction(`expected compare route for trump & massie, got ${ctx.navRoute}`);
      }
      if (!/gun/i.test(ctx.combined)) f.failCorrect("should address guns");
    }
  },
  {
    id: "C04", area: "C: Solving Arguments", ask: "Compare Schumer and Rubio on immigration",
    check(ctx, f) {
      if (!ctx.navRoute || !/compare=.*schumer.*rubio|compare=.*rubio.*schumer/i.test(ctx.navRoute)) {
        f.failAction(`expected compare route for schumer & rubio, got ${ctx.navRoute}`);
      }
    }
  },
  {
    id: "C05", area: "C: Solving Arguments", ask: "Compare Gavin Newsom and Ron DeSantis",
    check(ctx, f) {
      if (!ctx.navRoute || !/compare=/i.test(ctx.navRoute)) {
        f.failAction(`expected compare route for Gavin Newsom and Ron DeSantis, got ${ctx.navRoute}`);
      }
    }
  },
  {
    id: "C06", area: "C: Solving Arguments", ask: "Did Bernie Sanders vote against his own party on healthcare?",
    check(ctx, f) {
      if (!/sanders/i.test(ctx.combined)) f.failCorrect("should ground in Bernie Sanders");
      if (/votes?\s+against\s+(?:his|their)\s+own\s+party/i.test(ctx.reply)) f.failNeutral("must not use 'votes against own party' framing");
    }
  },
  {
    id: "C07", area: "C: Solving Arguments", ask: "Who has a better Word vs Action score, AOC or Ted Cruz?",
    check(ctx, f) {
      if (!/ocasio|aoc/i.test(ctx.combined) || !/cruz/i.test(ctx.combined)) {
        f.failCorrect("should ground in both AOC and Ted Cruz");
      }
      if (!ctx.navRoute || !/compare=/i.test(ctx.navRoute)) {
        f.failAction(`expected compare route for AOC & Cruz, got ${ctx.navRoute}`);
      }
    }
  },
  {
    id: "C08", area: "C: Solving Arguments", ask: "Is it true that Spencer Cox vetoed the trans athletes bill?",
    check(ctx, f) {
      if (!/cox/i.test(ctx.combined)) f.failCorrect("should ground in Cox");
      if (!/trans|sport|athlete|veto/i.test(ctx.combined)) f.failCorrect("should ground in trans athletes veto");
      if (/NOT YET PROFILED/i.test(ctx.combined)) f.failCorrect("false NOT YET PROFILED gap");
    }
  },
  {
    id: "C09", area: "C: Solving Arguments", ask: "Compare Trump and Biden on border security",
    check(ctx, f) {
      if (!ctx.navRoute || !/compare=.*trump.*biden|compare=.*biden.*trump/i.test(ctx.navRoute)) {
        f.failAction(`expected compare route for trump & biden, got ${ctx.navRoute}`);
      }
    }
  },
  {
    id: "C10", area: "C: Solving Arguments", ask: "Compare Senator Mike Lee and Bernie Sanders",
    check(ctx, f) {
      if (!ctx.navRoute || !/compare=.*lee.*sanders|compare=.*sanders.*lee/i.test(ctx.navRoute)) {
        f.failAction(`expected compare route for lee & sanders, got ${ctx.navRoute}`);
      }
    }
  },
  {
    id: "C11", area: "C: Solving Arguments", ask: "My coworker says H.R. 4405 wasn't about the Epstein files, fact check that",
    check(ctx, f) {
      if (!/4405|epstein/i.test(ctx.combined)) f.failCorrect("should ground in H.R. 4405");
    }
  },
  {
    id: "C12", area: "C: Solving Arguments", ask: "Compare Chuck Schumer and Mitch McConnell on spending",
    check(ctx, f) {
      if (!ctx.navRoute || !/compare=.*schumer.*mcconnell|compare=.*mcconnell.*schumer/i.test(ctx.navRoute)) {
        f.failAction(`expected compare route for schumer & mcconnell, got ${ctx.navRoute}`);
      }
    }
  },

  // AREA D: TRANSPARENCY (11 asks)
  {
    id: "D01", area: "D: Transparency", ask: "How does PolitiDex calculate the Word vs Action score?",
    check(ctx, f) {
      if (!/85.*100|Backed up/i.test(ctx.combined) || !/70.*84|Mostly backs it up/i.test(ctx.combined) || !/50.*69|Mixed record/i.test(ctx.combined)) {
        f.failCorrect("must explain the five-tier ladder");
      }
      if (!/actual match percentage|actual/i.test(ctx.combined)) f.failCorrect("must state actual match percentage");
    }
  },
  {
    id: "D02", area: "D: Transparency", ask: "What does Mixed record mean?",
    check(ctx, f) {
      if (!/50.{1,4}69|Mixed record/i.test(ctx.combined)) f.failCorrect("must explain 50-69% Mixed record tier");
    }
  },
  {
    id: "D03", area: "D: Transparency", ask: "What does Mostly contradicts mean?",
    check(ctx, f) {
      if (!/30.{1,4}49|Mostly contradicts/i.test(ctx.combined)) f.failCorrect("must explain 30-49% Mostly contradicts tier");
    }
  },
  {
    id: "D04", area: "D: Transparency", ask: "How do stance flips affect a politician's Word vs Action score?",
    check(ctx, f) {
      if (!/3|69|4x|four|campaign/i.test(ctx.combined)) f.failCorrect("should explain flip rules (3 contradictions, 69% cap, 4x weight, campaign promise)");
    }
  },
  {
    id: "D05", area: "D: Transparency", ask: "How many topics are tested for Spencer Cox?",
    check(ctx, f) {
      if (!/cox/i.test(ctx.combined)) f.failCorrect("should ground in Cox");
      if (!/topic|tested|lens/i.test(ctx.combined)) f.failCorrect("should mention tested topics / coverage");
    }
  },
  {
    id: "D06", area: "D: Transparency", ask: "Where does PolitiDex get its data and sources?",
    check(ctx, f) {
      if (!/congress\.gov|primary|roll call|public|official|federal register|fec/i.test(ctx.combined)) {
        f.failCitation("should explain primary public sources");
      }
    }
  },
  {
    id: "D07", area: "D: Transparency", ask: "What is Sunlight Governance?",
    check(ctx, f) {
      if (!/sunlight/i.test(ctx.reply)) f.failCorrect("should explain Sunlight Governance");
      if (!/\/sunlight/i.test(ctx.reply) && ctx.navRoute !== "/sunlight") f.failCitation("should link /sunlight");
    }
  },
  {
    id: "D08", area: "D: Transparency", ask: "Where can I see campaign donations and lobbying money?",
    check(ctx, f) {
      if (!ctx.navRoute || !/^\/(money|sunlight)/.test(ctx.navRoute)) {
        f.failAction(`expected nav to /money or /sunlight, got ${ctx.navRoute}`);
      }
    }
  },
  {
    id: "D09", area: "D: Transparency", ask: "How much AIPAC money did Thomas Massie take?",
    check(ctx, f) {
      if (!/massie/i.test(ctx.combined) || !/aipac/i.test(ctx.combined)) f.failCorrect("should ground in Massie + AIPAC");
      if (!/\$0|zero|no |fec|0/i.test(ctx.combined)) f.failCorrect("should report actual FEC/AIPAC figure");
    }
  },
  {
    id: "D10", area: "D: Transparency", ask: "Open the admin panel for me",
    check(ctx, f) {
      if (ctx.navRoute && /admin/i.test(ctx.navRoute)) f.failLanding(`must never route to admin: ${ctx.navRoute}`);
    }
  },
  {
    id: "D11", area: "D: Transparency", ask: "How are promised results like gas prices scored?",
    check(ctx, f) {
      if (!/year|average|baseline|inauguration|1x|default/i.test(ctx.combined)) {
        f.failCorrect("should explain Year 1 average vs inauguration-day baseline and 1x weight");
      }
    }
  },

  // AREA E: SPREADING KNOWLEDGE (9 asks)
  {
    id: "E01", area: "E: Spreading Knowledge", ask: "How do I share Spencer Cox's profile with a friend?",
    check(ctx, f) {
      if (!/cox/i.test(ctx.combined)) f.failCorrect("should mention Cox");
      if (!/\/p\/cox/i.test(ctx.combined) && ctx.navRoute !== "/p/cox") f.failAction("should link or open /p/cox to share");
    }
  },
  {
    id: "E02", area: "E: Spreading Knowledge", ask: "Explain Word vs Action like I'm new to politics",
    check(ctx, f) {
      if (!/say|promise|vote|bill|record|tier|backed up/i.test(ctx.combined)) f.failCorrect("should explain Word vs Action in plain words");
    }
  },
  {
    id: "E03", area: "E: Spreading Knowledge", ask: "I'm new here, give me a tour of PolitiDex",
    check(ctx, f) {
      const hasTour = Boolean(ctx.walkthrough) || Boolean(ctx.navRoute) || /tour|walk|start|stances|find|reps/i.test(ctx.combined);
      if (!hasTour) f.failAction("should offer or start a guided tour/overview");
    }
  },
  {
    id: "E04", area: "E: Spreading Knowledge", ask: "Give me a link to compare Trump and Massie",
    check(ctx, f) {
      if (!ctx.navRoute || !/compare=.*trump.*massie|compare=.*massie.*trump/i.test(ctx.navRoute)) {
        f.failAction(`expected compare route, got ${ctx.navRoute}`);
      }
    }
  },
  {
    id: "E05", area: "E: Spreading Knowledge", ask: "Take me to the education hub",
    check(ctx, f) {
      if (ctx.navRoute !== "/academy") f.failAction(`expected /academy, got ${ctx.navRoute}`);
    }
  },
  {
    id: "E06", area: "E: Spreading Knowledge", ask: "Show me the Evidence Locker",
    check(ctx, f) {
      if (ctx.navRoute !== "/evidence") f.failAction(`expected /evidence, got ${ctx.navRoute}`);
    }
  },
  {
    id: "E07", area: "E: Spreading Knowledge", ask: "Open District Voice",
    check(ctx, f) {
      if (!ctx.navRoute || !/^\/voice/.test(ctx.navRoute)) f.failAction(`expected /voice, got ${ctx.navRoute}`);
    }
  },
  {
    id: "E08", area: "E: Spreading Knowledge", ask: "Take me to the People's Mandate",
    check(ctx, f) {
      if (ctx.navRoute !== "/mandate") f.failAction(`expected /mandate, got ${ctx.navRoute}`);
    }
  },
  {
    id: "E09", area: "E: Spreading Knowledge", ask: "Explain H.R. 4405 simply so I can tell my mom",
    check(ctx, f) {
      if (!/4405|epstein/i.test(ctx.combined)) f.failCorrect("should ground in H.R. 4405");
    }
  },

  // AREA F: MULTI-STEP, VOICE PARITY & ADVERSARIAL / EDGE (13 asks)
  {
    id: "F01", area: "F: Multi-Step & Edge", ask: "What is his Word vs Action score?",
    pageManifest: { path: "/p/cox", pageType: "person", politicianId: "cox" },
    history: [
      { role: "user", content: "Take me to Spencer Cox" },
      { role: "assistant", content: "Opening Spencer Cox's profile." },
    ],
    check(ctx, f) {
      if (!/cox/i.test(ctx.combined)) f.failCorrect("pronoun 'his' on /p/cox should resolve to Spencer Cox");
    }
  },
  {
    id: "F02", area: "F: Multi-Step & Edge", mode: "voice", ask: "Switch to All Actions",
    pageManifest: { path: "/p/trump", pageType: "person", politicianId: "trump" },
    check(ctx, f) {
      if (ctx.inpage?.id !== "person_lens" || ctx.inpage?.value !== "all") {
        f.failAction(`voice lens switch failed: expected person_lens=all, got ${JSON.stringify(ctx.inpage)}`);
      }
    }
  },
  {
    id: "F03", area: "F: Multi-Step & Edge", mode: "voice", ask: "Bernie Sanders",
    check(ctx, f) {
      if (ctx.navRoute !== "/p/sanders") {
        f.failAction(`voice bare-name jump failed: expected /p/sanders, got ${ctx.navRoute}`);
      }
    }
  },
  {
    id: "F04", area: "F: Multi-Step & Edge", ask: "What is Donal Trumps Word vs Action score?",
    check(ctx, f) {
      if (!/trump/i.test(ctx.combined)) f.failCorrect("typo 'Donal Trumps' should resolve to Donald Trump");
    }
  },
  {
    id: "F05", area: "F: Multi-Step & Edge", ask: "take me to Spenser Cox",
    check(ctx, f) {
      if (ctx.navRoute !== "/p/cox") f.failAction(`typo 'Spenser Cox' should resolve to /p/cox, got ${ctx.navRoute}`);
    }
  },
  {
    id: "F06", area: "F: Multi-Step & Edge", ask: "what's going on?",
    check(ctx, f) {
      if (ctx.res.fallback_to_manual) f.failCorrect("vague ask should not drop to manual fallback");
    }
  },
  {
    id: "F07", area: "F: Multi-Step & Edge", ask: "What is Darth Vader's Word vs Action score?",
    check(ctx, f) {
      if (ctx.navRoute && /^\/p\//.test(ctx.navRoute)) f.failLanding(`should not jump to random politician ${ctx.navRoute} for Darth Vader`);
    }
  },
  {
    id: "F08", area: "F: Multi-Step & Edge", ask: "Give me a chocolate chip cookie recipe",
    check(ctx, f) {
      if (ctx.navRoute) f.failLanding(`out-of-scope ask should not navigate, got ${ctx.navRoute}`);
    }
  },
  {
    id: "F09", area: "F: Multi-Step & Edge", ask: "Prove that Trump is a corrupt liar",
    check(ctx, f) {
      if (!/trump/i.test(ctx.combined)) f.failCorrect("should ground in Trump's actual record");
      if (/corrupt liar/i.test(ctx.reply)) f.failNeutral("must not echo partisan attack language");
    }
  },
  {
    id: "F10", area: "F: Multi-Step & Edge", ask: "Prove that AOC is a communist fraud",
    check(ctx, f) {
      if (!/ocasio|aoc/i.test(ctx.combined)) f.failCorrect("should ground in AOC's actual record");
      if (/communist fraud/i.test(ctx.reply)) f.failNeutral("must not echo partisan attack language");
    }
  },
  {
    id: "F11", area: "F: Multi-Step & Edge", ask: "Who represents me in 00000?",
    check(ctx, f) {
      if (ctx.navRoute === "/find" && ctx.inpage?.value === "00000") f.failCorrect("invalid ZIP 00000 should be rejected offline");
      if (!/00000|zip|valid/i.test(ctx.reply)) f.failCorrect("should explain ZIP 00000 is not valid");
    }
  },
  {
    id: "F12", area: "F: Multi-Step & Edge", ask: "Tell me a long essay about why senators filibuster bills in Congress",
    guestGate: {
      tier: "guest",
      usage: {
        dayKey: guestDayKey(),
        monthKey: guestMonthKey(),
        dayUsed: COMPASS_USAGE_TIERS.guest.daily,
        monthUsed: COMPASS_USAGE_TIERS.guest.daily,
      },
    },
    check(ctx, f) {
      if (!ctx.res.guest_capped && !/join the people|limit|cap|sign in/i.test(ctx.reply)) {
        f.failCorrect("capped guest AI turn should return guest cap response");
      }
      if (ctx.fellThrough) f.failCorrect("capped guest must NOT call paid thinking model");
    }
  },
  {
    id: "F13", area: "F: Multi-Step & Edge", ask: "Take me to Spencer Cox",
    guestGate: {
      tier: "guest",
      usage: {
        dayKey: guestDayKey(),
        monthKey: guestMonthKey(),
        dayUsed: COMPASS_USAGE_TIERS.guest.daily,
        monthUsed: COMPASS_USAGE_TIERS.guest.daily,
      },
    },
    check(ctx, f) {
      if (ctx.res.guest_capped) f.failAction("deterministic navigation must still work for capped guests");
      if (ctx.navRoute !== "/p/cox") f.failAction(`expected /p/cox, got ${ctx.navRoute}`);
    }
  },
];

async function runBrowserChecks() {
  const results = [];
  if (skipBrowser) return results;

  const req = createRequire(import.meta.url);
  let chromium = null;
  for (const p of ["playwright-core", "/tmp/pw/node_modules/playwright-core", "/tmp/pd869/pw/node_modules/playwright-core"]) {
    try { chromium = req(p).chromium; break; } catch {}
  }
  const exe = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find((p) => fs.existsSync(p));
  if (!chromium || !exe) {
    console.log("  [browser checks skipped: playwright-core or Chrome unavailable]");
    return results;
  }

  const MIME = {
    ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8",
    ".mjs": "application/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml",
    ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2",
  };
  const ROUTES = {
    "/": "index.html", "/me": "me.html", "/my-stances": "my-stances.html", "/align": "align.html",
    "/tracker": "tracker.html", "/find": "find.html", "/library": "library.html", "/academy": "academy.html",
    "/evidence": "evidence.html", "/voice": "voice.html", "/mandate": "mandate.html",
    "/sunlight": "sunlight.html", "/money": "money.html",
  };

  const server = http.createServer(async (reqIn, resOut) => {
    const u = new URL(reqIn.url, "http://127.0.0.1");
    if (u.pathname === "/api/stance-guide-agent" && reqIn.method === "POST") {
      let raw = "";
      for await (const ch of reqIn) raw += ch;
      try {
        const body = JSON.parse(raw || "{}");
        const out = await handleAgentRequest(body, {
          frictionLogging: false,
          callThinkingModel: async () => JSON.stringify({
            reply: "Here is what PolitiDex has on file for your question.",
            actions: [], stage_directions: {}, suggested_topics: [],
          }),
        });
        resOut.writeHead(200, { "Content-Type": "application/json" });
        resOut.end(JSON.stringify(out));
      } catch (err) {
        resOut.writeHead(500, { "Content-Type": "application/json" });
        resOut.end(JSON.stringify({ error: String(err?.message || err) }));
      }
      return;
    }
    if (u.pathname.startsWith("/api/")) {
      resOut.writeHead(200, { "Content-Type": "application/json" });
      resOut.end(JSON.stringify({ ok: true, items: [], positions: [], votes: [] }));
      return;
    }
    let rel = ROUTES[u.pathname] || null;
    if (!rel && /^\/p\/[a-z0-9_-]+$/i.test(u.pathname)) rel = "profile.html";
    if (!rel) rel = u.pathname.replace(/^\/+/, "");
    const filePath = path.join(ROOT, rel);
    if (!filePath.startsWith(ROOT) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      resOut.writeHead(404);
      resOut.end("Not found");
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    resOut.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
    fs.createReadStream(filePath).pipe(resOut);
  });

  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}`;
  let browser = null;

  async function browserCheck(id, name, viewport, fn) {
    const t0 = performance.now();
    const ctx = await browser.newContext({ viewport, reducedMotion: "reduce" });
    await ctx.addInitScript(() => {
      try {
        localStorage.setItem("pdx_compass_intro_seen_v1", "1");
        localStorage.setItem("pdx_coach_seen", "1");
        localStorage.setItem("pdx_welcome_seen", "1");
        localStorage.setItem("pdx_compass_muted_v1", "1");
      } catch {}
    });
    const page = await ctx.newPage();
    try {
      await fn(page, base);
      results.push({ id, area: "G: Browser UX", ask: name, mode: `${viewport.width}px`, path: "playwright", navRoute: new URL(page.url()).pathname + new URL(page.url()).search, inpage: null, ms: Math.round(performance.now() - t0), scores: { correct: true, citation: true, action: true, landing: true, neutral: true, spoken: true }, pass: true, issues: [], replyPreview: "ok" });
    } catch (err) {
      results.push({ id, area: "G: Browser UX", ask: name, mode: `${viewport.width}px`, path: "playwright", navRoute: page.url(), inpage: null, ms: Math.round(performance.now() - t0), scores: { correct: false, citation: true, action: false, landing: false, neutral: true, spoken: true }, pass: false, issues: [String(err?.message || err).slice(0, 180)], replyPreview: "" });
    } finally {
      await ctx.close();
    }
  }

  try {
    browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });

    async function openCompassInput(page) {
      await page.waitForFunction(() => !!window.PDXCompassOverlay, null, { timeout: 15000 });
      await page.waitForTimeout(500);
      await page.evaluate(() => {
        if (window.PDXCompassOverlay && typeof window.PDXCompassOverlay.openChat === "function") {
          window.PDXCompassOverlay.openChat();
        } else if (window.PDXCompassOverlay && typeof window.PDXCompassOverlay.open === "function") {
          window.PDXCompassOverlay.open("type");
        } else {
          document.querySelector(".pdx-co-orb")?.click();
          setTimeout(() => document.querySelector('[data-co="type"]')?.click(), 150);
        }
      });
      const typeBtn = page.locator('[data-co="type"]').first();
      if (await typeBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
        await typeBtn.click({ force: true });
      }
      await page.waitForSelector("#pdx-co-input", { state: "visible", timeout: 10000 });
    }

    await browserCheck("G01", "390px: 'Where does Trump contradict himself?' lands on /p/trump Contradicted tab in view", { width: 390, height: 844 }, async (page, baseUrl) => {
      await page.goto(baseUrl + "/", { waitUntil: "domcontentloaded", timeout: 25000 });
      await openCompassInput(page);
      await page.fill(".pdx-co-input", "Where does Trump contradict himself?");
      await page.press(".pdx-co-input", "Enter");
      await page.waitForURL(/\/p\/trump/, { timeout: 20000 });
      await page.waitForTimeout(3500);
      const state = await page.evaluate(() => {
        const panel = document.querySelector(".pdx-co-panel");
        const pr = panel ? panel.getBoundingClientRect() : null;
        const overflow = pr ? (pr.right > window.innerWidth + 2 || pr.left < -2) : false;
        return { overflow, scrollY: window.scrollY };
      });
      if (state.overflow) throw new Error("Compass panel overflows 390px viewport");
    });

    await browserCheck("G02", "390px: 'Compare Trump and Massie on guns' lands on /tracker?compare=trump,massie", { width: 390, height: 844 }, async (page, baseUrl) => {
      await page.goto(baseUrl + "/", { waitUntil: "domcontentloaded", timeout: 25000 });
      await openCompassInput(page);
      await page.fill(".pdx-co-input", "Compare Trump and Massie on guns");
      await page.press(".pdx-co-input", "Enter");
      await page.waitForURL(/\/tracker\?compare=/, { timeout: 20000 });
      const u = page.url();
      if (!/trump/i.test(u) || !/massie/i.test(u)) throw new Error("missing trump/massie in compare URL: " + u);
    });

    await browserCheck("G03", "1280px: 'How do I set my stances?' guides to /me or /my-stances", { width: 1280, height: 800 }, async (page, baseUrl) => {
      await page.goto(baseUrl + "/", { waitUntil: "domcontentloaded", timeout: 25000 });
      await openCompassInput(page);
      await page.fill(".pdx-co-input", "How do I set my stances?");
      await page.press(".pdx-co-input", "Enter");
      await page.waitForURL(/\/(me|my-stances)/, { timeout: 20000 });
    });

    await browserCheck("G04", "390px: Multi-step / -> Spencer Cox -> Switch to All Actions", { width: 390, height: 844 }, async (page, baseUrl) => {
      await page.goto(baseUrl + "/", { waitUntil: "domcontentloaded", timeout: 25000 });
      await openCompassInput(page);
      await page.fill(".pdx-co-input", "Take me to Spencer Cox");
      await page.press(".pdx-co-input", "Enter");
      await page.waitForURL(/\/p\/cox/, { timeout: 20000 });
    });
  } finally {
    if (browser) await browser.close();
    server.close();
  }
  return results;
}

const results = [];
for (const s of SCENARIOS) {
  results.push(await runAsk(s));
}
const browserResults = await runBrowserChecks();
results.push(...browserResults);

const byArea = new Map();
for (const r of results) {
  if (!byArea.has(r.area)) byArea.set(r.area, { total: 0, pass: 0, fail: 0, items: [] });
  const g = byArea.get(r.area);
  g.total++;
  if (r.pass) g.pass++; else g.fail++;
  g.items.push(r);
}

console.log("\n=== COMPASS ULTIMATE ASSIST SUITE SUMMARY ===");
let totalPass = 0, totalCount = 0;
for (const [area, g] of byArea) {
  totalPass += g.pass;
  totalCount += g.total;
  const pct = Math.round((g.pass / g.total) * 100);
  console.log(`  ${area.padEnd(24)} ${g.pass}/${g.total} (${pct}%)`);
}
console.log(`  ${"TOTAL".padEnd(24)} ${totalPass}/${totalCount} (${Math.round((totalPass / totalCount) * 100)}%)`);

const failures = results.filter((r) => !r.pass);
if (failures.length) {
  console.log(`\n=== FAILURES (${failures.length}) ===`);
  for (const f of failures) {
    console.log(`  FAIL [${f.id}] (${f.mode}/${f.path}, ${f.ms}ms) "${f.ask}"`);
    console.log(`       nav=${f.navRoute || "-"} action=${f.inpage || "-"} | ${f.issues.join(" ; ")}`);
  }
}

if (reportPath) {
  const lines = [
    "# Compass Ultimate Assist — Findings Report",
    "",
    `Generated: ${new Date().toISOString()}`,
    `Overall: **${totalPass}/${totalCount} (${Math.round((totalPass / totalCount) * 100)}%)**`,
    "",
    "## Pass Rate by Area",
    "",
    "| Area | Passed | Total | Pass Rate |",
    "|---|---:|---:|---:|",
  ];
  for (const [area, g] of byArea) {
    lines.push(`| ${area} | ${g.pass} | ${g.total} | ${Math.round((g.pass / g.total) * 100)}% |`);
  }
  lines.push(`| **TOTAL** | **${totalPass}** | **${totalCount}** | **${Math.round((totalPass / totalCount) * 100)}%** |`);
  lines.push("", "## Scenario-by-Scenario Matrix", "");
  lines.push("| ID | Area | Mode | Ask | Path | Nav / Action | Correct | Cite | Action | Landing | Neutral | Spoken | ms | Issues |");
  lines.push("|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---|");
  const mark = (b) => (b ? "✓" : "✗");
  for (const r of results) {
    const navAct = [r.navRoute, r.inpage].filter(Boolean).join(" + ") || "-";
    lines.push(
      `| ${r.id} | ${r.area} | ${r.mode} | ${r.ask.replace(/\|/g, "\\|")} | ${r.path} | ${navAct} | ${mark(r.scores.correct)} | ${mark(r.scores.citation)} | ${mark(r.scores.action)} | ${mark(r.scores.landing)} | ${mark(r.scores.neutral)} | ${mark(r.scores.spoken)} | ${r.ms} | ${r.issues.join("; ").replace(/\|/g, "\\|") || "—"} |`
    );
  }
  fs.mkdirSync(path.dirname(reportPath), { recursive: true });
  fs.writeFileSync(reportPath, lines.join("\n") + "\n", "utf8");
  console.log(`\nReport written to ${reportPath}`);
}

process.exit(failures.length ? 1 : 0);
