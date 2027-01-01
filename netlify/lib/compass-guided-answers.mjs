// ─────────────────────────────────────────────────────────────────────────────
// compass-guided-answers.mjs — guided navigation + synced pointing plans
// ─────────────────────────────────────────────────────────────────────────────
// When Compass answers a question about something that lives on a PolitiDex
// page (a politician's stance or score, AIPAC/PAC money, a judicial retention
// file, a bill or vote, an issue file, or the Evidence Locker), this module
// builds a verified stage_directions.guided_answer plan so the client:
//   1. Navigates to the right page (never using ?topic= so the profile's 14s
//      topic-jump re-scroller cannot fight Compass).
//   2. Points the existing Compass cursor at each relevant element in sync
//      with the answer, waiting for late-loading sections (like FEC money).
//   3. Falls back plainly to the closest real section if a target is missing.
//   4. Ends with a natural follow-up question and keeps pointing on follow-ups.
// ─────────────────────────────────────────────────────────────────────────────
import { defaultCompassEntityIndex, verifyCompassDetailRoute } from "./compass-entity-resolver.mjs";
import { resolveCompassSiteRoute, compassSiteMapLabel } from "./compass-site-map.mjs";

const ALLOWED_KINDS = new Set([
  "aipac_person",
  "person_stance",
  "person_judicial",
  "bill",
  "issue",
  "evidence",
  "profile",
  "page",
]);

const ALLOWED_SECTIONS = new Set([
  "word-vs-action",
  "executive-actions",
  "voting-record",
  "stances",
  "stance-topic",
  "bills",
  "money",
  "evidence",
  "overview",
]);

// Safe CSS selector subset for guided pointing (IDs, classes, data attributes, descendant combinators).
const SAFE_SELECTOR_RE = /^[a-zA-Z0-9_#.\-\[\]="'\s:>]+$/;
const ISSUE_KEY_RE = /^[a-z0-9_]{1,80}$/;

function cleanText(s, max = 220) {
  return String(s || "").replace(/[\r\n]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

function possessive(name) {
  const n = String(name || "").trim();
  if (!n) return "their";
  return /s$/i.test(n) ? n + "'" : n + "'s";
}

function cleanSelectors(list, maxCount = 6) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const item of list) {
    const sel = String(item || "").trim();
    if (!sel || sel.length > 120 || !SAFE_SELECTOR_RE.test(sel)) continue;
    if (!out.includes(sel)) out.push(sel);
    if (out.length >= maxCount) break;
  }
  return out;
}

/**
 * Strip ?topic=... (and #stances) from profile routes for guided navigation,
 * because person.html's topic jump re-scrolls for up to 14 seconds and would
 * fight Compass's pointer.
 */
export function stripTopicQueryForGuidedRoute(route) {
  const r = String(route || "").trim();
  const m = /^(\/p\/[a-z0-9_]+)(?:\?[^#]*)?(?:#.*)?$/i.exec(r);
  return m ? m[1] : r;
}

export function validateGuidedAnswer(raw, verifyPath = null) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const rawRoute = stripTopicQueryForGuidedRoute(raw.route || "");
  if (!rawRoute || !rawRoute.startsWith("/") || rawRoute.startsWith("//")) return null;
  const verifiedRoute = typeof verifyPath === "function" ? verifyPath(rawRoute) : rawRoute;
  if (!verifiedRoute) return null;

  const kind = ALLOWED_KINDS.has(String(raw.kind || "")) ? String(raw.kind) : "page";
  const label = cleanText(raw.label || "", 80);
  const followup = cleanText(raw.followup || "", 180);

  if (!Array.isArray(raw.steps) || !raw.steps.length) return null;
  const steps = [];
  for (let i = 0; i < raw.steps.length && steps.length < 4; i++) {
    const s = raw.steps[i];
    if (!s || typeof s !== "object" || Array.isArray(s)) continue;
    const selectors = cleanSelectors(s.selectors, 6);
    const fallbackSelectors = cleanSelectors(s.fallbackSelectors, 5);
    const section = ALLOWED_SECTIONS.has(String(s.section || "")) ? String(s.section) : "";
    const topic = ISSUE_KEY_RE.test(String(s.topic || "")) ? String(s.topic) : "";
    if (!selectors.length && !section && !topic) continue;
    const waitMsRaw = Number(s.waitMs);
    const waitMs = Number.isFinite(waitMsRaw) ? Math.max(0, Math.min(15000, Math.round(waitMsRaw))) : 6000;
    steps.push({
      id: cleanText(s.id || ("step_" + (steps.length + 1)), 40) || ("step_" + (steps.length + 1)),
      label: cleanText(s.label || "Record section", 80) || "Record section",
      selectors,
      fallbackSelectors,
      ...(section ? { section } : {}),
      ...(topic ? { topic } : {}),
      ...(s.topicPhrase ? { topicPhrase: cleanText(s.topicPhrase, 80) } : {}),
      waitMs,
      caption: cleanText(s.caption || "", 240),
      missingNote: cleanText(s.missingNote || "", 220),
    });
  }
  if (!steps.length) return null;

  return {
    route: verifiedRoute,
    label: label || verifiedRoute,
    kind,
    steps,
    ...(followup ? { followup } : {}),
  };
}

export function buildAipacGuidedPlan({ person, hasFilings, directCount = 0, udpCount = 0 }) {
  if (!person || !person.pid) return null;
  const route = "/p/" + person.pid;
  const name = person.name || person.pid;
  const steps = hasFilings
    ? [
        {
          id: "aipac_filings",
          label: "AIPAC & UDP FEC filings",
          selectors: ["section.pdx-afec"],
          fallbackSelectors: ["#pdx-money-glance", "#pdxsec-funding", "#modal-body", "main"],
          section: "money",
          waitMs: 12000,
          caption: directCount && udpCount
            ? "Here are the FEC filings on " + possessive(name) + " page showing both direct PAC contributions and UDP outside spending."
            : directCount
              ? "Here are the FEC filings on " + possessive(name) + " page showing direct AIPAC PAC / NORPAC contributions."
              : "Here are the FEC filings on " + possessive(name) + " page showing United Democracy Project outside spending.",
          missingNote: "The AIPAC filings block isn't shown here yet — pointing to the Money & Funding section instead.",
        },
      ]
    : [
        {
          id: "money_section",
          label: "Money & Funding",
          selectors: ["#pdx-money-glance", "#pdxsec-funding"],
          fallbackSelectors: ["#modal-body", "main"],
          section: "money",
          waitMs: 9000,
          caption: "No AIPAC PAC, NORPAC, or UDP filings are on record for " + name + " — showing the Money & Funding section here.",
          missingNote: "No campaign finance section is on file here — pointing to " + possessive(name) + " profile overview instead.",
        },
      ];
  return {
    route,
    label: name,
    kind: "aipac_person",
    steps,
    followup: "Want to see how " + possessive(name) + " stances or voting record line up with these filings?",
  };
}

export function buildJudicialGuidedPlan({ person }) {
  if (!person || !person.pid) return null;
  const route = "/p/" + person.pid;
  const name = person.name || person.pid;
  return {
    route,
    label: name,
    kind: "person_judicial",
    steps: [
      {
        id: "judicial_retention",
        label: "Retention status",
        selectors: ["#pdxjf-retention", ".jf-head"],
        fallbackSelectors: [".jf-head", "#modal-body", "main"],
        waitMs: 7000,
        caption: "Here is " + possessive(name) + " judicial retention file. Judge profiles intentionally show no Word vs Action scores.",
        missingNote: "No retention ballot block is listed here — pointing to the judge's court letterhead instead.",
      },
      {
        id: "judicial_eval",
        label: "Evaluation & appointment",
        selectors: ["#pdxjf-jpec", "#pdxjf-seat", "#pdxjf-history"],
        fallbackSelectors: ["#pdxjf-seat", ".jf-head", "#modal-body", "main"],
        waitMs: 5000,
        caption: "Here is the official JPEC evaluation and how this seat was filled.",
        missingNote: "No JPEC evaluation is on file for this seat — pointing to how the seat was filled instead.",
      },
    ],
    followup: "Want to look at how this seat was filled or their prior retention history?",
  };
}

export function buildPersonStanceGuidedPlan({ person, topic = null, hasWva = false, stanceCaption = "", scoreCaption = "" }) {
  if (!person || !person.pid) return null;
  if (person.branch === "judicial") return buildJudicialGuidedPlan({ person });
  const route = "/p/" + person.pid;
  const name = person.name || person.pid;
  const steps = [];

  if (topic && topic.issueKey) {
    const tLabel = topic.issueLabel || topic.issueKey.replace(/_/g, " ");
    steps.push({
      id: "stance_topic",
      label: tLabel + " stance",
      selectors: ['[data-pdxtree-issue="' + topic.issueKey + '"]', "#pdxsec-stancetree", "#pdxsec-stances"],
      fallbackSelectors: ["#pdxsec-stancetree", "#pdxsec-stances", "#modal-body", "main"],
      section: "stance-topic",
      topic: topic.issueKey,
      topicPhrase: tLabel,
      waitMs: 9000,
      caption: cleanText(stanceCaption || ("Here is " + possessive(name) + " documented stance on " + tLabel + "."), 240),
      missingNote: "That topic card isn't listed separately here — pointing to " + possessive(name) + " Stances section instead.",
    });
    if (hasWva || scoreCaption) {
      steps.push({
        id: "word_vs_action",
        label: "Word vs Action score",
        selectors: ["#pdxsec-wordaction", "[data-pdxwa]"],
        fallbackSelectors: ["#pdxsec-stancetree", "#modal-body", "main"],
        section: "word-vs-action",
        waitMs: 6000,
        caption: cleanText(scoreCaption || ("Here is " + possessive(name) + " Word vs Action score comparing words to the official record."), 240),
        missingNote: "No Word vs Action score is on file yet — pointing to the Stances section instead.",
      });
    }
  } else {
    steps.push({
      id: "word_vs_action",
      label: "Word vs Action score",
      selectors: ["#pdxsec-wordaction", "[data-pdxwa]"],
      fallbackSelectors: ["#pdxsec-stancetree", "#pdxsec-stances", "#modal-body", "main"],
      section: "word-vs-action",
      waitMs: 7000,
      caption: cleanText(scoreCaption || ("Here is " + possessive(name) + " Word vs Action record."), 240),
      missingNote: "No Word vs Action score is on file yet — pointing to " + possessive(name) + " Stances section instead.",
    });
    steps.push({
      id: "stances",
      label: "Documented stances",
      selectors: ["#pdxsec-stancetree", "#pdxsec-stances"],
      fallbackSelectors: ["#modal-body", "main"],
      section: "stances",
      waitMs: 5000,
      caption: cleanText(stanceCaption || ("Here are " + possessive(name) + " documented positions by issue."), 240),
      missingNote: "Pointing to " + possessive(name) + " main profile record.",
    });
  }

  return {
    route,
    label: name,
    kind: "person_stance",
    steps,
    followup: topic
      ? "Want to check " + possessive(name) + " voting record, campaign funding, or another issue?"
      : "Want to drill into a specific issue, their voting record, or campaign funding?",
  };
}

export function buildBillGuidedPlan({ route, label = "Bill File", caption = "" }) {
  if (!route) return null;
  return {
    route,
    label: cleanText(label, 80) || "Bill File",
    kind: "bill",
    steps: [
      {
        id: "bill_overview",
        label: "Bill overview",
        selectors: ["#pdx-bill-doc .pdx-bill-head", "#pdx-bill-doc"],
        fallbackSelectors: ["#pdx-bill-doc", "main"],
        waitMs: 7000,
        caption: cleanText(caption || ("Here is the official bill file for " + label + "."), 240),
        missingNote: "Pointing to the main bill document.",
      },
      {
        id: "bill_votes",
        label: "Votes & status",
        selectors: ["#pdx-bill-doc li.pdx-bill-rolls-r", ".pdx-bill-rolls li.pdx-bill-rolls-r", "#pdx-bill-doc [data-pdx-bill-norec]", "#pdx-bill-doc ol.pdx-bill-hx-main", "#pdx-bill-doc .pdx-bill-history", "#pdx-bill-doc .pdx-bill-status"],
        fallbackSelectors: ["#pdx-bill-doc .pdx-bill-history", "#pdx-bill-doc .pdx-bill-status", "#pdx-bill-doc .pdx-bill-glance", "#pdx-bill-doc .pdx-bill-head"],
        waitMs: 7000,
        caption: "Here is the vote and status breakdown on the bill page.",
        missingNote: "No roll-call vote table is on file for this bill yet — pointing to the bill summary instead.",
      },
    ],
    followup: "Want to check how a specific politician voted on this bill or see what issues it touches?",
  };
}

export function buildIssueGuidedPlan({ route, label = "Issue File", caption = "" }) {
  if (!route) return null;
  const cleanLabel = cleanText(label, 80) || "this issue";
  return {
    route,
    label: cleanLabel,
    kind: "issue",
    steps: [
      {
        id: "issue_overview",
        label: cleanLabel,
        selectors: ["#pdx-issue-file-head", "#pdx-issue-file-chrome", "#pdx-issue-file"],
        fallbackSelectors: ["#pdx-issue-file", "main"],
        waitMs: 7000,
        caption: cleanText(caption || ("Here is the PolitiDex issue file for " + cleanLabel + "."), 240),
        missingNote: "Pointing to the issue file overview.",
      },
      {
        id: "issue_ledger",
        label: "Bills & stances on file",
        selectors: ["#pdx-issue-file-ledger", "#pdx-issue-file section"],
        fallbackSelectors: ["#pdx-issue-file-chrome", "#pdx-issue-file", "main"],
        waitMs: 7000,
        caption: "Here are the bills and politician stances tied to " + cleanLabel + ".",
        missingNote: "No ledger items are expanded yet — pointing to the issue header instead.",
      },
    ],
    followup: "Want to see where a specific politician stands on " + cleanLabel + "?",
  };
}

export function buildEvidenceGuidedPlan({ caption = "" } = {}) {
  return {
    route: "/evidence",
    label: "Evidence Locker",
    kind: "evidence",
    steps: [
      {
        id: "evidence_locker",
        label: "Evidence Locker",
        selectors: ["#evidence-locker", "#el-view-all"],
        fallbackSelectors: ["main"],
        waitMs: 7000,
        caption: cleanText(caption || "Here is the Evidence Locker, where primary-source receipts live.", 240),
        missingNote: "Pointing to the Evidence Locker workspace.",
      },
      {
        id: "evidence_filters",
        label: "Filter by politician or issue",
        selectors: ["#el-tab-pol", "#el-tab-issue", "#el-qc-row", "#evidence-locker"],
        fallbackSelectors: ["#evidence-locker", "main"],
        waitMs: 5000,
        caption: "Use these tabs to filter receipts by politician or by issue.",
        missingNote: "Pointing to the main Evidence Locker section.",
      },
    ],
    followup: "Want to look up receipts for a specific politician or issue?",
  };
}

// Other PolitiDex pages (Follow the Money, courts, library, tracker, roll-call
// votes, committees, district boards, Sunlight ledgers, ...). Compass still flies
// to the page and points at its main heading or content when it answers.
const PAGE_POINT_SELECTORS = {
  "/money": ["#pdx-money-head", "main h1", "h1"],
};

export function buildPageGuidedPlan({ route, label = "" } = {}) {
  if (!route || typeof route !== "string" || !route.startsWith("/")) return null;
  const path = route.split(/[?#]/)[0] || "/";
  const cleanLabel = cleanText(label, 80) || compassSiteMapLabel(route) || "this page";
  let selectors = PAGE_POINT_SELECTORS[path] || ["main h1", "[role=main] h1", "h1", "main h2", "main", "[role=main]"];
  if (/^\/(vote|committee|district)\//i.test(path)) selectors = ["main h1", "h1", "main table", "main"];
  return {
    route,
    label: cleanLabel,
    kind: "page",
    steps: [{
      id: "page_main",
      label: cleanLabel,
      selectors,
      fallbackSelectors: ["main", "[role=main]", "body"],
      waitMs: 6000,
      caption: "Here is " + cleanLabel + " on PolitiDex.",
      missingNote: "Pointing to the main content on this page.",
    }],
    followup: "Want me to point out anything else on this page?",
  };
}

function buildSectionFollowupPlan(route, person, text) {
  const t = String(text || "").toLowerCase();
  const name = (person && person.name) || "this profile";
  if (person && person.branch === "judicial") {
    if (/jpec|evaluat|score|grade|rating/.test(t)) {
      return {
        route,
        label: name,
        kind: "person_judicial",
        steps: [{
          id: "judicial_jpec",
          label: "JPEC evaluation",
          selectors: ["#pdxjf-jpec", "#pdxjf-retention", ".jf-head"],
          fallbackSelectors: ["#pdxjf-seat", ".jf-head", "#modal-body", "main"],
          waitMs: 6000,
          caption: "Here is the official JPEC evaluation on " + possessive(name) + " file. Judges are not given Word vs Action scores.",
          missingNote: "No JPEC evaluation is on file for this seat — pointing to the appointment record instead.",
        }],
        followup: "Want to check how this seat was filled or their prior retention history?",
      };
    }
    if (/appoint|seat|governor|confirm/.test(t)) {
      return {
        route,
        label: name,
        kind: "person_judicial",
        steps: [{
          id: "judicial_seat",
          label: "How this seat was filled",
          selectors: ["#pdxjf-seat", ".jf-head"],
          fallbackSelectors: [".jf-head", "#modal-body", "main"],
          waitMs: 6000,
          caption: "Here is how " + possessive(name) + " seat was filled.",
          missingNote: "Pointing to the court letterhead instead.",
        }],
        followup: "Want to see their retention status or prior retention history?",
      };
    }
    return buildJudicialGuidedPlan({ person });
  }
  if (/aipac|norpac|udp|donor|money|fund|pac|lobby|contribut/.test(t)) {
    return {
      route,
      label: name,
      kind: "profile",
      steps: [{
        id: "money_followup",
        label: "Money & Funding",
        selectors: /aipac|norpac|udp/.test(t)
          ? ["section.pdx-afec", "#pdx-money-glance", "#pdxsec-funding"]
          : ["#pdx-money-glance", "#pdxsec-funding"],
        fallbackSelectors: ["#pdx-money-glance", "#pdxsec-funding", "#modal-body", "main"],
        section: "money",
        waitMs: 12000,
        caption: "Here is the Money & Funding section on " + possessive(name) + " page.",
        missingNote: "No matching funding block is on file here — pointing to " + possessive(name) + " profile overview instead.",
      }],
      followup: "Want to compare this against their voting record or stances?",
    };
  }
  if (/vot(?:e|es|ing)|roll call|bill/.test(t)) {
    return {
      route,
      label: name,
      kind: "profile",
      steps: [{
        id: "voting_followup",
        label: "Voting Record",
        selectors: ["#pdxsec-voting", "#pdxsec-state-votes", "#pdxsec-official-record", "#pdxsec-exec-record"],
        fallbackSelectors: ["#pdxsec-wordaction", "#modal-body", "main"],
        section: "voting-record",
        waitMs: 7000,
        caption: "Here is " + possessive(name) + " official voting and legislative record.",
        missingNote: "No roll-call voting section is on file here — pointing to the Word vs Action record instead.",
      }],
      followup: "Want to inspect a specific bill or check their campaign funding?",
    };
  }
  if (/executive order|exec(?:utive)? action/.test(t)) {
    return {
      route,
      label: name,
      kind: "profile",
      steps: [{
        id: "exec_followup",
        label: "Executive Actions",
        selectors: ["#pdxsec-exec-record", "#pdxsec-official-record"],
        fallbackSelectors: ["#pdxsec-wordaction", "#modal-body", "main"],
        section: "executive-actions",
        waitMs: 7000,
        caption: "Here are " + possessive(name) + " executive actions on file.",
        missingNote: "No executive actions section is on file for this office — pointing to the Word vs Action record instead.",
      }],
      followup: "Want to see how those actions compare to their stated stances?",
    };
  }
  if (/word vs|wva|score|keep.*word|contradict|flip/.test(t)) {
    return {
      route,
      label: name,
      kind: "profile",
      steps: [{
        id: "wva_followup",
        label: "Word vs Action",
        selectors: ["#pdxsec-wordaction", "[data-pdxwa]"],
        fallbackSelectors: ["#pdxsec-stancetree", "#modal-body", "main"],
        section: "word-vs-action",
        waitMs: 7000,
        caption: "Here is " + possessive(name) + " Word vs Action score.",
        missingNote: "No Word vs Action score is on file yet — pointing to the Stances section instead.",
      }],
      followup: "Want to check a specific topic or see their voting record?",
    };
  }
  if (/stance|position|issue|topic/.test(t)) {
    return {
      route,
      label: name,
      kind: "profile",
      steps: [{
        id: "stances_followup",
        label: "Stances",
        selectors: ["#pdxsec-stancetree", "#pdxsec-stances"],
        fallbackSelectors: ["#modal-body", "main"],
        section: "stances",
        waitMs: 7000,
        caption: "Here are " + possessive(name) + " documented stances by topic.",
        missingNote: "Pointing to " + possessive(name) + " profile overview.",
      }],
      followup: "Which topic would you like to open next?",
    };
  }
  if (/evidence|receipt/.test(t)) {
    return {
      route,
      label: name,
      kind: "profile",
      steps: [{
        id: "evidence_followup",
        label: "Evidence & receipts",
        selectors: ["#pdxsec-evidence", "#pdxsec-stancetree"],
        fallbackSelectors: ["#pdxsec-stancetree", "#modal-body", "main"],
        section: "evidence",
        waitMs: 7000,
        caption: "Here are the primary-source receipts on " + possessive(name) + " page.",
        missingNote: "No separate Evidence section is listed here — pointing to the Stances section instead.",
      }],
      followup: "Want to open the full Evidence Locker or check another section?",
    };
  }
  return null;
}

function extractFirstPolitiDexLink(reply) {
  const s = String(reply || "");
  const m = /\[([^\]]{1,120})\]\((\/(?:p|b|i|evidence)(?:\/[^)\s]*)?)\)/i.exec(s);
  if (!m) return null;
  return { label: m[1].trim(), route: m[2].trim() };
}

function appendFollowupIfMissing(reply, followup) {
  const r = String(reply || "").trim();
  const f = String(followup || "").trim();
  if (!r || !f) return r;
  if (/\?\s*$/.test(r)) return r;
  return r + "\n\n" + f;
}

/**
 * Attach a verified stage_directions.guided_answer plan (and navigate route)
 * to any turn whose answer lives on a PolitiDex page:
 *   · profiles (executive, legislative, judicial)
 *   · bill pages (/b/...)
 *   · issue pages (/i/...)
 *   · Evidence Locker (/evidence)
 * Never touches interrupts, manual fallbacks, guest caps, walkthroughs, or
 * explicit cursor_action turns.
 */
export function attachCompassGuidedAnswer(result, ctx = {}) {
  if (!result || typeof result !== "object") return result;
  if (result.interrupted || result.fallback_to_manual || result.mode === "manual") return result;
  if (result.guest_capped || result.account_capped) return result;
  // Tier-tab turns (items 4 + 8) drive the Word vs Action tab action themselves.
  if (result.wva_tier) return result;
  if (result.stage_directions && (result.stage_directions.guided_answer || result.stage_directions.start_walkthrough || result.stage_directions.cursor_action)) {
    return result;
  }

  const index = ctx.entityIndex || defaultCompassEntityIndex();
  const verify = (p) => {
    const site = resolveCompassSiteRoute(p);
    if (!site) return null;
    return verifyCompassDetailRoute(site, index) || null;
  };

  const text = String(ctx.text || "").trim();
  const currentPath = String((ctx.pageManifest && ctx.pageManifest.path) || "").trim();
  const existingNav = result.stage_directions && result.stage_directions.navigate && result.stage_directions.navigate.route
    ? String(result.stage_directions.navigate.route)
    : "";
  const linkInReply = extractFirstPolitiDexLink(result.reply);

  let targetRoute = existingNav || (linkInReply && linkInReply.route) || "";
  let targetLabel = (result.stage_directions && result.stage_directions.navigate && result.stage_directions.navigate.label)
    || (linkInReply && linkInReply.label) || "";

  // Check if the question explicitly asks about the Evidence Locker.
  if (!targetRoute && /\bevidence\s+locker\b/i.test(text + " " + String(result.reply || ""))) {
    targetRoute = "/evidence";
    targetLabel = "Evidence Locker";
  }

  let plan = null;

  // Same-page follow-up when already on a profile page (e.g. "What about his voting record?").
  if (!targetRoute && /^\/p\/([a-z0-9_]+)/i.test(currentPath)) {
    const pid = currentPath.match(/^\/p\/([a-z0-9_]+)/i)[1].toLowerCase();
    const person = index.bySlug.get(pid) || null;
    if (person) {
      plan = buildSectionFollowupPlan("/p/" + person.pid, person, text);
      if (plan) {
        targetRoute = plan.route;
        targetLabel = person.name;
      }
    }
  }

  if (!plan && targetRoute) {
    const cleanRoute = stripTopicQueryForGuidedRoute(targetRoute);
    const verified = verify(cleanRoute);
    if (!verified) return result;

    if (/^\/p\/([a-z0-9_]+)$/i.test(verified)) {
      const pid = verified.slice(3).toLowerCase();
      const person = index.bySlug.get(pid) || null;
      if (person) {
        plan = buildSectionFollowupPlan(verified, person, text)
          || buildPersonStanceGuidedPlan({
            person,
            topic: result.site_knowledge && result.site_knowledge.topic ? result.site_knowledge.topic : null,
            hasWva: /Word vs Action/i.test(String(result.reply || "")),
          });
        targetLabel = person.name;
      }
    } else if (/^\/b\//i.test(verified)) {
      plan = buildBillGuidedPlan({ route: verified, label: targetLabel || compassSiteMapLabel(verified) || "Bill File" });
    } else if (/^\/i\//i.test(verified)) {
      plan = buildIssueGuidedPlan({ route: verified, label: targetLabel || compassSiteMapLabel(verified) || "Issue File" });
    } else if (verified === "/evidence") {
      plan = buildEvidenceGuidedPlan();
    } else if (verified !== "/" && !/^\/(compass|me|my-stances)\b/i.test(verified)) {
      // Any other verified PolitiDex page: point at its main heading or content.
      plan = buildPageGuidedPlan({ route: verified, label: targetLabel });
    }
  }

  if (!plan) return result;
  const validated = validateGuidedAnswer(plan, verify);
  if (!validated) return result;

  const isBareOpenJump = Boolean(result.entity_jump || result.page_nav) && !result.direct_answer && /^\s*(?:Opening|Taking you to|Heading to|Jumping to)\b/i.test(String(result.reply || ""));
  if (isBareOpenJump) return result;

  const nextStage = { ...(result.stage_directions || {}) };
  if (!nextStage.navigate) {
    nextStage.navigate = { route: validated.route, label: validated.label };
  }
  nextStage.guided_answer = validated;

  return {
    ...result,
    reply: appendFollowupIfMissing(result.reply, validated.followup),
    stage_directions: nextStage,
  };
}


// Match the whole request to one issue. Requiring an informational request
// (or an explicit "issue"/"topic") keeps ordinary conversation out of navigation.
async function resolveOfflineIssue(raw) {
  let t = String(raw || "").toLowerCase().replace(/[’']/g, "'").trim();
  t = t.replace(/[?!.,]+/g, " ").replace(/\s+/g, " ").trim();
  if (!t) return null;
  if (/\b(my|me myself|i|i'm|we|our|you think|do you|senator|sen|representative|congressman|congresswoman|governor|president|politician|candidate)\b/.test(t)) return null;
  t = t.replace(/^(?:(?:hey|hi|ok|okay|so|compass|please)\s+)+/, "");
  t = t.replace(/\s+(?:please|for me|thanks|thank you)$/, "");
  t = t.replace(/\s+(?:on|in|at|from)\s+(?:the\s+)?(?:politi\s?dex|this site|the site)(?:\s+website)?$/, "");
  t = t.replace(/\s+(?:please|for me)$/, "");
  const lead = /^(?:(?:can|could|would|will)\s+you\s+)?(?:explain(?:\s+to\s+me)?|tell\s+me\s+(?:more\s+)?about|describe|summari[sz]e|give\s+me\s+(?:an?\s+)?(?:overview|summary)\s+(?:of|on)|show\s+me|take\s+me\s+to|open|what\s+is|what's|whats|what\s+are|what's\s+the\s+deal\s+with|i\s+want\s+to\s+(?:learn|know)\s+about)\s+/;
  const hadLead = lead.test(t);
  let phrase = t.replace(lead, "");
  const explicitLead = /^(?:the\s+)?(?:issue|topic)(?:\s+(?:page|file))?\s+(?:of|on|about)\s+/;
  const explicitSuffix = /\s+(?:issue|topic)(?:\s+(?:page|file))?$/;
  const explicit = explicitLead.test(phrase) || explicitSuffix.test(phrase);
  phrase = phrase.replace(explicitLead, "").replace(/^(?:the|a|an)\s+/, "").replace(explicitSuffix, "").trim();
  if (!hadLead && !explicit) return null;
  if (!phrase || phrase.split(" ").length > 8) return null;

  const er = await import("./compass-entity-resolver.mjs");
  let key = null;
  try {
    const r = er.resolveCompassTopic(phrase);
    if (r && r.status === "one" && r.key) key = r.key;
  } catch {}
  // Preserve explicit issue phrasing for guide-only labels, but only when the
  // phrase itself names the issue.
  if (!key && explicit) {
    try {
      const { matchIssueGuideKeys } = await import("./compass-issue-guide.mjs");
      const keys = matchIssueGuideKeys(phrase, 1) || [];
      if (keys.length) key = keys[0];
    } catch {}
  }
  if (!key) return null;
  try {
    const share = (await import("../../db/share-index.json", { with: { type: "json" } })).default;
    if (share && share.issues && Object.keys(share.issues).length && !Object.prototype.hasOwnProperty.call(share.issues, key)) return null;
  } catch {}
  return key;
}

// Deterministic bill and issue answers, used only when the AI side could not
// answer (manual fallback) or the visitor's free taste is used up, so Compass
// still takes people to the bill or issue page and points while it explains.
export async function buildOfflineBillOrIssueTurn(text) {
  const raw = String(text || "").trim();
  if (!raw || raw.length > 240) return null;
  if (/\b(compare|versus|vs\.?)\b/i.test(raw)) return null;
  if (/\b(?:H\.?\s*R\.?|S\.?)\s*\d+\b/i.test(raw)) {
    const { lookupBillRecord } = await import("./compass-site-knowledge-p2.mjs");
    let br = null;
    try { br = await lookupBillRecord(raw); } catch { br = null; }
    const bill = br && br.found && br.bill;
    if (bill && /^\/b\//.test(String(bill.route || ""))) {
      let line = "";
      try {
        const docs = (await import("../../db/bill-docs.json", { with: { type: "json" } })).default;
        const key = String(bill.congress) + "|" + String(bill.billNumber);
        const doc = docs && docs.docs && docs.docs[key];
        const hit = doc && Array.isArray(doc.m) ? doc.m.find((m) => m && typeof m.l === "string" && m.l.trim()) : null;
        if (hit) line = hit.l.trim();
      } catch {}
      const outcome = bill.outcome ? " Outcome on file: " + String(bill.outcome).trim() + "." : "";
      const reply = bill.billNumber + " is the " + bill.title + "." + (line ? " " + line : "") + outcome +
        " Here is its bill file: [" + bill.billNumber + "](" + bill.route + ").";
      return {
        mode: "frontier",
        interrupted: false,
        fallback_to_manual: false,
        reply,
        active_topic_key: null,
        proposed_stance: null,
        suggested_topics: [],
        actions: [],
        stage_directions: { navigate: { route: bill.route, label: bill.billNumber + " bill file" } },
        saved: false,
        direct_answer: true,
        offline_guided: "bill",
      };
    }
  }
  const offlineIssueKey = await resolveOfflineIssue(raw);
  if (offlineIssueKey) {
    const key = offlineIssueKey;
    const { compassIssueFileLabel } = await import("./compass-page-nav.mjs");
    {
      const route = "/i/" + key;
      const label = compassIssueFileLabel(key);
      return {
        mode: "frontier",
        interrupted: false,
        fallback_to_manual: false,
        reply: "Here is the " + label + " issue file on PolitiDex, with the bills and votes on this topic: [" + label + "](" + route + ").",
        active_topic_key: key,
        proposed_stance: null,
        suggested_topics: [],
        actions: [],
        stage_directions: { navigate: { route, label } },
        saved: false,
        direct_answer: true,
        offline_guided: "issue",
      };
    }
  }
  return null;
}
