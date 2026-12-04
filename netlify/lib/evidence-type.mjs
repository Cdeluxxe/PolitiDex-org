// ─────────────────────────────────────────────────────────────────────────────
// evidence-type.mjs — display-only label for a stance card's evidence
// ─────────────────────────────────────────────────────────────────────────────
// A small "Vote" / "Own words" / "Quoted in news" pill on the card. Derived
// from the source kind, URL and label the card already carries. If the type
// cannot be classified confidently, this returns null and the card shows no
// pill — a wrong label is worse than none.
//
// DISPLAY ONLY. This module is not imported by the scorer, the Evidence Locker
// acceptance path, or promotion. Adding or changing a label here must not
// change who gets a stance or how it is scored.

/** Reader-facing copy for each classified type. */
export const EVIDENCE_TYPE_LABELS = {
  vote: "Vote",
  own_words: "Own words",
  quoted_in_news: "Quoted in news",
};

const typeOfLabel = (l) => String(l || "").replace(/^Source:\s*/i, "").trim();

const hostPath = (url) => {
  try {
    const u = new URL(String(url || ""));
    return { host: u.hostname.toLowerCase().replace(/^www\./, ""), path: u.pathname.toLowerCase() };
  } catch {
    return { host: "", path: "" };
  }
};

const blob = ({ sourceType, sourceLabel } = {}) =>
  `${typeOfLabel(sourceLabel)} ${sourceType || ""}`.trim();

// Roll-call / vote-record sources only — not "I will vote to…" in a statement,
// and not a congress.gov bill page.
const VOTE_TYPE = /\b(?:roll[- ]?calls?|recorded votes?|vote records?|voting records?)\b|\bclerk(?: of the house)?\b/i;

function isVote(input = {}) {
  const t = blob(input);
  if (VOTE_TYPE.test(t)) return true;
  const { host, path } = hostPath(input.sourceUrl);
  if (host === "clerk.house.gov") return true;
  if (/(^|\.)congress\.gov$/.test(host) && /\/(roll-call-vote|house-vote|senate-vote|votes)\b/.test(path)) return true;
  if (/(^|\.)senate\.gov$/.test(host) && /roll_?call|\/legislative\/lis\/roll/.test(path)) return true;
  return false;
}

// The politician's own site, speech, floor remarks, hearing, or their own
// social / video channel. Driven by the Locker's source labels, which already
// distinguish these from third-party pages.
const OWN_TYPE = /\b(?:campaign page|campaign site|personal site|official (?:senate|house|government) page|(?:official|campaign) youtube channel|(?:house|senate) .+ committee video|committee video|floor (?:speech|remarks|statement|debate)|congressional record|hearing(?:s| transcript)?|(?:press|news) release|own (?:words|site|channel|social|page)|(?:official|campaign|own) (?:x |twitter |facebook |instagram )?account|x_post|social post)\b/i;

function isOwnWords(input = {}) {
  const t = blob(input);
  if (OWN_TYPE.test(t)) return true;
  return false;
}

// Third-party article quoting them. Require the source to be labelled as a
// news article — a newspaper host alone is not enough (a bio write-up or
// Wikipedia/Ballotpedia page is not this).
const NEWS_TYPE = /\bnews articles?|\bnews reports?|\bnews stor(?:y|ies)\b|\bpress coverage\b/i;

function isQuotedInNews(input = {}) {
  return NEWS_TYPE.test(blob(input));
}

/**
 * Classify one card or evidence item from the fields it already carries.
 *   { sourceLabel, sourceUrl, sourceType } → "vote" | "own_words" | "quoted_in_news" | null
 */
export function evidenceTypeOf(input = {}) {
  if (isVote(input)) return "vote";
  if (isOwnWords(input)) return "own_words";
  if (isQuotedInNews(input)) return "quoted_in_news";
  return null;
}

/** Reader-facing label, or "" when there is no type. */
export function evidenceTypeLabel(type) {
  return EVIDENCE_TYPE_LABELS[type] || "";
}
