// ─────────────────────────────────────────────────────────────────────────────
// compass-direct-answers.mjs — answer person / stance questions in chat
// ─────────────────────────────────────────────────────────────────────────────
// Colt, Dec 31 2026: visitors said Compass deflects them to searching PolitiDex
// instead of answering. Person + topic questions ("Where does Trump stand on
// tariffs?") used to be turned into an "Opening …" page jump before the answer
// path ran. Those questions now reach this module, which states the documented
// stance and the Word vs Action score from the site's own data, and only then
// offers the profile link as a reference. No model call, so it also answers
// when the AI allowance is used up.
// ─────────────────────────────────────────────────────────────────────────────
import { resolveCompassSiteKnowledge, detectSiteKnowledgeQuery, lookupPoliticianStanceCards } from "./compass-site-knowledge.mjs";
import { isCompassStanceQuestion, compassPersonTopicRoute, resolveCompassPerson } from "./compass-entity-resolver.mjs";
import { buildPersonStanceGuidedPlan, buildJudicialGuidedPlan } from "./compass-guided-answers.mjs";
import SOURCE_LABELS from "./compass-source-labels.json" with { type: "json" };
import { buildCompassAipacAnswerTurn } from "./compass-aipac-answers.mjs";
import { buildCompassMoneyVotesAnswerTurn } from "./compass-money-votes.mjs";

// Questions about a person's stance or record, including ones with no topic.
const STANCE_ASK_RE =
  /\b(?:stand|stands|stood|stance|stances|position|positions|views?|think|thinks|believe|believes|record|keep(?:s)? (?:his|her|their) word|word vs\.? action|score)\b/i;

// Plain lookups with no question word ("Trump issues", "Ted Cruz stances") are
// still requests to hear the record, not to be sent to a page.
const PLAIN_RECORD_RE = /^[\p{L}.'’ -]{2,60}?(?:'s|’s)?\s+(?:issues?|stances|positions|views|record)$/iu;
export function isCompassPlainRecordLookup(text) {
  const t = String(text || "").trim().replace(/[?.!\s]+$/, "");
  if (/^(?:(?:hey |ok |okay |hi )?compass[, ]+)?(?:(?:please|can you|could you|would you|will you|i want to|i wanna|lets|let's)\s+)*(?:please\s+)?(?:show|open|pull up|take me|bring me|go to|navigate|jump to|see|view|find|head to|send me|get me)\b/i.test(t)) return false;
  return PLAIN_RECORD_RE.test(t);
}

function clip(text, max = 320) {
  const s = String(text || "").replace(/\s+/g, " ").trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("; "));
  return (end > max * 0.5 ? cut.slice(0, end + 1) : cut.replace(/\s+\S*$/, "") + "…").trim();
}

function possessive(name) {
  return /s$/i.test(name) ? name + "'" : name + "'s";
}

function pct(n) {
  return typeof n === "number" && Number.isFinite(n) ? Math.round(n) + "%" : null;
}

function overallSentence(k) {
  const w = k.wvaSummary;
  if (w && w.hasVerdict && pct(w.overallScore)) {
    return "Overall, on the site's record, " + possessive(k.politician.name) + " Word vs Action score is " + pct(w.overallScore) +
      " (" + w.verdictLabel + ") on " + w.defaultLensLabel + ", across " + w.testedCount + " tested issue" + (w.testedCount === 1 ? "" : "s") + ".";
  }
  return "";
}

function scoreSentences(k, relatedScored) {
  const out = [];
  if (k.topicWva && pct(k.topicWva.score)) {
    out.push("Word vs Action on " + k.topicWva.issueLabel + ": " + pct(k.topicWva.score) + " (" + k.topicWva.verdictLabel + "), the topic's actual match.");
  } else if (relatedScored && relatedScored.length) {
    out.push("Word vs Action on the related " + (relatedScored.length === 1 ? "topic" : "topics") + ", actual match: " +
      relatedScored.map((t) => t.issueLabel + " " + pct(t.score) + " (" + t.verdictLabel + ")").join("; ") + ".");
  } else if (k.topic) {
    out.push("Word vs Action on " + k.topic.issueLabel + ": not yet tested.");
  }
  const o = overallSentence(k);
  if (o) out.push(o);
  return out;
}

// Lead with the card's own plain-language summary of what the person said or
// did. Never pair support/oppose with a label: "Opposes Tariffs & Trade
// Authority" reads as opposing tariffs, which is not what the card says.
// db/share-stances.json caps source labels at 40 characters for share cards.
// Name the whole source in chat, from the generated full-label map.
function fullSourceLabel(pid, c) {
  const label = String(c.sourceLabel || "");
  if (!label.endsWith("…") || !pid || !c.issueKey) return label;
  const full = SOURCE_LABELS.labels[pid + "|" + c.issueKey];
  return full || label;
}

function cardSentence(name, c, pid) {
  const body = clip(c.text);
  let s = body || (c.headline ? c.headline + "." : "");
  if (c.quote && !s.includes(c.quote)) s += " In " + possessive(name) + " own words: \"" + clip(c.quote, 200) + "\"";
  if (c.sourceLabel) s += " (Source: " + fullSourceLabel(pid, c) + ")";
  return s;
}

function askedStems(phrase) {
  return String(phrase || "").toLowerCase().split(/\s+/).filter((w) => w.length >= 4).map((w) => w.replace(/s$/, ""));
}

async function siblingCards(pid, lead, askedPhrase, opts) {
  const asked = askedStems(askedPhrase);
  if (!asked.length) return [];
  try {
    const all = await lookupPoliticianStanceCards(pid, { loadLiveStances: opts.loadLiveStances });
    return all.filter((c) => c.issueKey !== lead.issueKey && asked.some((w) => (c.issueKey + " " + (c.headline || "") + " " + (c.issueLabel || "")).toLowerCase().includes(w)));
  } catch { return []; }
}

// Labels that frame a topic from the other side or from a side effect. A card
// filed under "Congress Controls Tariffs" is about who holds the tariff power,
// so leading with it answers a different question than "where do you stand on
// tariffs?".
const SIDE_FRAMED_LABEL_RE = /^(?:congress|shield)\b/i;

function rankSibling(c, asked) {
  const label = String(c.issueLabel || "").toLowerCase();
  let n = 0;
  if (asked.some((w) => label.startsWith(w) || label.startsWith("use " + w))) n += 2;
  if (SIDE_FRAMED_LABEL_RE.test(label)) n -= 2;
  if (/\bchina\b/.test(label) && !asked.includes("china")) n -= 1;
  if (/\bprices?\b/.test(label) && !asked.some((w) => /price|cost/.test(w))) n -= 1;
  return n;
}

// When the matched leaf's label is framed from the other side and the person
// has sibling cards about the asked word itself, lead with the sibling that is
// most directly about that word.
function pickLeadCard(lead, siblings, askedPhrase) {
  const asked = askedStems(askedPhrase);
  if (!asked.length || !siblings.length) return lead;
  if (!SIDE_FRAMED_LABEL_RE.test(String(lead.issueLabel || ""))) return lead;
  const better = siblings.filter((c) => asked.some((w) => String(c.issueLabel || "").toLowerCase().includes(w)) && !SIDE_FRAMED_LABEL_RE.test(String(c.issueLabel || "")));
  if (!better.length) return lead;
  return better.slice().sort((a, b) => rankSibling(b, asked) - rankSibling(a, asked))[0];
}

// Name a card by its own headline when the issue label frames the topic from
// the other side, so the list never reads as the opposite of the card.
function cardTitle(c) {
  const label = String(c.issueLabel || "");
  const headline = String(c.headline || "");
  if (headline && SIDE_FRAMED_LABEL_RE.test(label)) return headline;
  return topicLabel(c);
}

function topicLabel(c) {
  return c.headline || c.issueLabel || c.issueKey;
}

function baseTurn(reply, extra = {}) {
  return {
    mode: "frontier",
    interrupted: false,
    fallback_to_manual: false,
    reply,
    active_topic_key: null,
    proposed_stance: null,
    suggested_topics: [],
    actions: [],
    stage_directions: null,
    saved: false,
    direct_answer: true,
    ...extra,
  };
}

/**
 * Build a direct chat answer for a person/stance question.
 * Returns null when the message is a navigation command or not a stance question,
 * so every other turn keeps its existing path.
 */
export async function buildCompassDirectAnswerTurn(text, opts = {}) {
  const raw = String(text || "").trim();
  if (!raw || raw.length > 300) return null;
  try {
    const aipac = buildCompassAipacAnswerTurn(raw);
    if (aipac) return aipac;
    const mvv = buildCompassMoneyVotesAnswerTurn(raw);
    if (mvv) return mvv;
  } catch {}
  // Judicial profile questions (judges intentionally have no Word vs Action scores).
  try {
    const jQuery = raw
      .replace(/^\s*(?:tell me about|who is|what about|what is|how is|explain|show me|check)\s+/i, "")
      .replace(/\b(?:word vs\.? action|score|scores|retention|evaluation|jpec|record|stances?|positions?|profile|page)\b/gi, " ")
      .replace(/[?'".,!]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const jr = jQuery ? resolveCompassPerson(jQuery) : null;
    if (jr && jr.status === "one" && jr.person && jr.person.branch === "judicial") {
      const j = jr.person;
      const plan = buildJudicialGuidedPlan({ person: j });
      const bits = [
        j.name + " serves as " + (j.role || "Judge") + " on the " + (j.courtLabel || "Utah court") + (j.district ? " (District " + j.district + ")" : "") + ".",
      ];
      if (j.appointedBy) bits.push("Appointed by " + j.appointedBy + (j.appointedWhen ? " (" + j.appointedWhen + ")" : "") + ".");
      bits.push("Judicial profiles on PolitiDex intentionally show no Word vs Action scores or party labels — they track retention status, official JPEC evaluations, and seat history.");
      bits.push("Full file: [" + j.name + "](" + j.route + ").");
      if (plan && plan.followup) bits.push(plan.followup);
      return baseTurn(bits.join(" "), {
        direct_answer_kind: "person_judicial",
        stage_directions: plan ? { navigate: { route: plan.route, label: plan.label }, guided_answer: plan } : null,
      });
    }
  } catch {}
  const plainLookup = isCompassPlainRecordLookup(raw);
  if (!isCompassStanceQuestion(raw) && !plainLookup) return null;
  if (/\b(compare|versus|vs\.?)\b/i.test(raw)) return null;
  if (/\balign/i.test(raw)) return null; // alignment questions keep their filtered page
  if (!STANCE_ASK_RE.test(raw) && !plainLookup) return null;
  let q = null;
  try { q = detectSiteKnowledgeQuery(raw); } catch { q = null; }
  if (!q || q.personStatus !== "found" || !q.person) return null;
  if (q.intent === "flip_lookup") return null;
  // A topic was named but is not a tracked issue: leave it to the grounded AI path.
  if (q.topicPhrase && !q.topicKey) return null; // flip answers already come from the grounded path
  let k = null;
  try {
    k = await resolveCompassSiteKnowledge(raw, {
      loadLiveStances: opts.loadLiveStances,
      loadLiveVotingRecord: opts.loadLiveVotingRecord,
    });
  } catch { k = null; }
  if (!k || !k.matched || !k.politician) return null;

  const p = k.politician;
  const parts = [];
  const relatedCardsForScore = [];
  let route = p.route;
  let leadKeyForRoute = null;
  if (k.topic) {
    const topicRoute = compassPersonTopicRoute(p.id, k.topic.issueKey);
    if (topicRoute) route = topicRoute;
    const askedPhrase = String(q.topicPhrase || "").trim();
    let lead = null;
    if (k.stanceHit) {
      const siblings = await siblingCards(p.id, k.stanceHit, askedPhrase, opts);
      lead = pickLeadCard(k.stanceHit, siblings, askedPhrase);
      leadKeyForRoute = lead.issueKey;
      parts.push(p.name + " on " + (askedPhrase || k.topic.issueLabel) + ": " + cardSentence(p.name, lead, p.id));
      relatedCardsForScore.push(lead);
      // A broad word ("tariffs") can land on one narrow leaf. Add this person's
      // other cards whose label shares the asked word.
      const sib = siblings.filter((c) => c.issueKey !== lead.issueKey);
      if (lead.issueKey !== k.stanceHit.issueKey) sib.unshift(k.stanceHit);
      if (sib.length) {
        parts.push("Related cards on " + possessive(p.name) + " record:");
        for (const c of sib.slice(0, 3)) { parts.push("• " + cardTitle(c) + ": " + cardSentence(p.name, c, p.id)); relatedCardsForScore.push(c); }
      }
    } else if (Array.isArray(k.relatedCards) && k.relatedCards.length) {
      parts.push("PolitiDex has no card filed under exactly " + k.topic.issueLabel + " for " + p.name + ", but these related cards on " + (k.topic.branchLabel || "the same branch") + " are on file:");
      for (const c of k.relatedCards.slice(0, 3)) { parts.push("• " + cardTitle(c) + ": " + cardSentence(p.name, c, p.id)); relatedCardsForScore.push(c); }
    } else {
      parts.push("PolitiDex doesn't have a documented stance card for " + p.name + " on " + k.topic.issueLabel + " yet.");
    }
  } else {
    let cards = [];
    try { cards = await lookupPoliticianStanceCards(p.id, { loadLiveStances: opts.loadLiveStances }); } catch { cards = []; }
    if (cards.length) {
      parts.push(p.name + " has " + cards.length + " documented stance card" + (cards.length === 1 ? "" : "s") + " on PolitiDex. A few of them:");
      for (const c of cards.slice(0, 3)) parts.push("• " + cardTitle(c) + ": " + cardSentence(p.name, c, p.id));
      route = p.route + "#stances";
    } else {
      parts.push("PolitiDex doesn't have documented stance cards for " + p.name + " yet.");
    }
  }
  const topicsScored = (k.wvaSummary && Array.isArray(k.wvaSummary.topics)) ? k.wvaSummary.topics : [];
  const relatedScored = k.topicWva ? [] : relatedCardsForScore
    .map((c) => topicsScored.find((t) => t.issueKey === c.issueKey))
    .filter((t) => t && pct(t.score));
  parts.push(...scoreSentences(k, relatedScored));
  const flips = k.wvaSummary && Array.isArray(k.wvaSummary.flips) ? k.wvaSummary.flips : [];
  if (k.topic && flips.length) {
    const f = flips.find((x) => x.issueKey === k.topic.issueKey);
    if (f) parts.push("Stance flip on file: " + f.label + (f.basis ? ". " + f.basis + "." : "."));
  }
  const askedForLink = String(q.topicPhrase || "").trim();
  let linkLabel = k.topic ? p.name + " on " + (k.topic.issueLabel || "this topic") : possessive(p.name) + " profile";
  if (k.topic && askedForLink) {
    // Use the words the visitor asked with, not a leaf label that may frame the
    // topic from the other side.
    linkLabel = p.name + " on " + askedForLink;
    if (leadKeyForRoute && leadKeyForRoute !== k.topic.issueKey) {
      const leadRoute = compassPersonTopicRoute(p.id, leadKeyForRoute);
      if (leadRoute) route = leadRoute;
    }
  }
  parts.push("Full record: [" + linkLabel + "](" + route + ").");
  const guidedPlan = buildPersonStanceGuidedPlan({
    person: { pid: p.id, name: p.name, route: p.route },
    topic: k.topic ? { issueKey: leadKeyForRoute || k.topic.issueKey, issueLabel: askedForLink || k.topic.issueLabel } : null,
    hasWva: Boolean(k.topicWva || (k.wvaSummary && k.wvaSummary.hasVerdict) || relatedScored.length),
  });
  if (guidedPlan && guidedPlan.followup) parts.push(guidedPlan.followup);
  return baseTurn(parts.join(parts.some((x) => x.startsWith("•") || x.endsWith(":")) ? "\n" : " "), {
    stage_directions: guidedPlan ? {
      navigate: { route: guidedPlan.route, label: guidedPlan.label },
      guided_answer: guidedPlan,
    } : null,
    active_topic_key: k.topic ? k.topic.issueKey : null,
    direct_answer_kind: "person_stance",
    site_knowledge: {
      intent: k.intent,
      politician: { id: p.id, name: p.name, route: p.route },
      topic: k.topic ? { issueKey: k.topic.issueKey, issueLabel: k.topic.issueLabel } : null,
      stance_found: Boolean(k.stanceHit),
      gap_kind: k.gap ? k.gap.kind : null,
      disclosure: k.disclosure || null,
    },
    // Internal: the agent records this anonymized demand gap, then strips it.
    ...(k.gap ? { demand_gap: k.gap } : {}),
  });
}
