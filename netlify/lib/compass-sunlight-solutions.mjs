// ─────────────────────────────────────────────────────────────────────────────
// Compass — Sunlight Governance solution grounding (Colt, Dec 20 2026)
// ─────────────────────────────────────────────────────────────────────────────
// Compass chat is served by netlify/functions/stance-guide-agent.mts (the live
// Compass brain behind POST /api/stance-guide-agent). This pure module grounds
// that brain in Sunlight Governance as PolitiDex's concrete, real-world
// solution framework, and answers clear solution questions deterministically
// (no model call, no budget spend) with clickable links to the real, live
// Sunlight Governance pages. Every route below is a page that exists in the
// repo; scripts/test-compass-sunlight-governance.mjs checks each one.
//
// Compass is a companion guide, never described as an artificial intelligence in these answers.
// Neutral framing: Sunlight Governance is offered as one worked-out approach,
// never as a verdict on any company, official or party.

export const SUNLIGHT_ROUTES = Object.freeze({
  hub: "/sunlight",
  pharma: "/sunlight-pharma",
  healthcare: "/sunlight-healthcare",
  banking: "/sunlight-banking",
  concrete: "/sunlight-concrete",
  rmp: "/sunlight/rocky-mountain-power",
});

export const SUNLIGHT_PILLARS = Object.freeze([
  "Radical transparency — everything out on the table: costs, pricing, margins and decisions.",
  "Cost-anchored fair pricing — prices stay tied to real costs, so people are never overcharged for essential services.",
  "Broad wealth-sharing — the gains are shared across everyone an organization touches, not piled up only at the top.",
  "Impact-scaled idea rewards — anyone can share an idea that helps the organization, and is rewarded by how much it helps.",
]);

export const SUNLIGHT_EFFORT_PRINCIPLE =
  "Effort & Team Incentive Principle — rewards also recognize genuine effort, showing up and helping the team, not raw output alone.";

const L = SUNLIGHT_ROUTES;
const HUB = `[Sunlight Governance](${L.hub})`;

function norm(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

const SOLUTION_CUE =
  /\b(how (do|can|could|should|would) (we|i|you|they)|how to fix|what('s| is| are)? (the |a |some )?(solution|solutions|fix|answer)|any solutions?|solutions? (for|to)|fix (this|that|it)|solve|the fix|ideas? (for|to) fix|what can be done|what should be done)\b/;

const TOPICS = [
  { key: "pharma", re: /\b(pharma\w*|drug (prices?|pricing|costs?)|prescription (prices?|costs?)|medicine (prices?|costs?)|insulin)\b/ },
  { key: "healthcare", re: /\b(health ?care|health insurance|medical (bills?|costs?|prices?)|hospital (bills?|prices?|costs?)|hospitals?)\b/ },
  { key: "insurance", re: /\b(insurance|insurers?|premiums?)\b/ },
  { key: "housing", re: /\b(housing|rent|cost of living|afford\w*|groceries|grocery prices)\b/ },
  { key: "corporate", re: /\b(corporate greed|corporations?|monopol\w*|price gouging|wall street|banks?|banking)\b/ },
  { key: "utilities", re: /\b(utilit(y|ies)|power bill|electric(ity)? (bill|rates?)|rocky mountain power|rate case)\b/ },
  { key: "waste", re: /\b(government waste|wasteful spending|government spending|transparency|accountab\w*|contracts?)\b/ },
  { key: "publicworks", re: /\b(concrete|public works|construction bids?)\b/ },
  { key: "ideas", re: /\b(my idea|ideas? from (citizens|people|workers)|citizen(-| )submitted ideas?|reward(ing)? ideas)\b/ },
];

/**
 * Classify a visitor message. Returns { intent, topic } or null.
 *  - intent "sunlight": the visitor names Sunlight Governance.
 *  - intent "solution": a solution question ("how do we fix X", "what's the
 *    solution") or a solution-shaped question about an issue area.
 */
export function detectSunlightSolutionIntent(text) {
  const t = norm(text);
  if (!t) return null;
  const topic = (TOPICS.find((x) => x.re.test(t)) || {}).key || null;
  if (/\bsunlight( governance| ledger)?\b/.test(t)) return { intent: "sunlight", topic };
  const cue = SOLUTION_CUE.test(t);
  if (cue) return { intent: "solution", topic };
  if (topic && /\b(prices?|pricing|costs?|greed|gouging|overcharg\w*|too expensive|too high|so high|rip(ping)? off)\b/.test(t) &&
      /\?|\b(why|what|how)\b/.test(t)) {
    return { intent: "solution", topic };
  }
  return null;
}

const PILLARS_SHORT =
  "It rests on four founding ideas: radical transparency (everything out on the table — costs, pricing, margins and decisions), " +
  "cost-anchored fair pricing (never overcharging people for essential services), broad wealth-sharing (sharing the gains across everyone an organization touches), " +
  "and impact-scaled idea rewards, paired with recognizing genuine effort, showing up and helping the team, not raw output alone.";

function topicLine(topic) {
  switch (topic) {
    case "pharma":
      return `For drug prices, [Sunlight Pharma & Drug Pricing](${L.pharma}) puts Medicare negotiated prices, company payments, patents and drug company margins in one open place, with the Utah hospital side on [Sunlight Healthcare](${L.healthcare}).`;
    case "healthcare":
      return `For health care costs, [Sunlight Healthcare](${L.healthcare}) gathers Utah hospital prices, company payments and nonprofit hospital books, and [Sunlight Pharma & Drug Pricing](${L.pharma}) does the same for medicine.`;
    case "insurance":
      return `For insurance and banking, [Sunlight Banking](${L.banking}) lays out who holds deposits and public funds and what public backing stands behind them, and [Sunlight Healthcare](${L.healthcare}) opens up hospital prices behind medical bills.`;
    case "housing":
      return `For housing and cost of living, [Sunlight Concrete](${L.concrete}) follows who bids, wins and supplies public works, and [Sunlight Banking](${L.banking}) tracks public deposits and loans, including housing loans.`;
    case "corporate":
      return `For corporate accountability, [Sunlight Banking](${L.banking}) and [Sunlight Concrete](${L.concrete}) show who holds the money and who wins public contracts, and the [Rocky Mountain Power rate case](${L.rmp}) is the first working example.`;
    case "utilities":
      return `The [Rocky Mountain Power rate case](${L.rmp}) is the first working example: what was asked for, what was approved, and what stayed confidential, side by side.`;
    case "publicworks":
      return `[Sunlight Concrete](${L.concrete}) follows who bids, who wins and who supplies concrete for public works in northern Utah.`;
    case "waste":
      return `On waste and transparency, the [Rocky Mountain Power rate case](${L.rmp}) shows how putting a request and the decision side by side lets anyone see the gap, and [Sunlight Banking](${L.banking}) and [Sunlight Concrete](${L.concrete}) follow public money and public contracts.`;
    case "ideas":
      return `On ideas, Sunlight Governance rewards ideas by how much they help the organization, and recognizes real effort alongside results.`;
    default:
      return `You can see it in action on [Sunlight Pharma & Drug Pricing](${L.pharma}), [Sunlight Healthcare](${L.healthcare}), [Sunlight Banking](${L.banking}), [Sunlight Concrete](${L.concrete}) and the [Rocky Mountain Power rate case](${L.rmp}).`;
  }
}

/** Build the grounded Compass reply (Markdown links to real Sunlight pages). */
export function buildSunlightSolutionReply(text) {
  const hit = detectSunlightSolutionIntent(text);
  if (!hit) return null;
  const opener = hit.intent === "sunlight"
    ? `${HUB} is PolitiDex's open-ledger approach for systems people can't opt out of: every cost, profit, contract and decision in one public place.`
    : `One concrete approach PolitiDex lays out is ${HUB}, which opens up the full ledger of costs, profits, contracts and decisions so everyone can see the whole picture.`;
  return [opener, PILLARS_SHORT, topicLine(hit.topic), "Which part of this would you like to look at more closely?"].join(" ");
}

/** Lines appended to the Compass system prompt. */
export function sunlightSolutionPromptLines() {
  return [
    "",
    "SUNLIGHT GOVERNANCE — POLITIDEX'S SOLUTION FRAMEWORK:",
    "- Sunlight Governance is PolitiDex's concrete, real-world solution framework: a full public ledger of costs, profits, contracts and decisions for systems people cannot opt out of. Offer it as one worked-out approach, neutrally, never as a verdict on any company, official or party, and never as the visitor's own stance.",
    "- Its founding pillars:",
    ...SUNLIGHT_PILLARS.map((p, i) => `  ${i + 1}. ${p}`),
    `  Paired: ${SUNLIGHT_EFFORT_PRINCIPLE}`,
    "- When the visitor asks how to fix something, what the solution is, or asks about health care or drug pricing, insurance, housing or cost of living, corporate accountability or greed, government waste or transparency, or citizen ideas, briefly explain how Sunlight Governance addresses it and include clickable Markdown links to the hub and the most relevant ledger.",
    "- Live Sunlight Governance pages (use ONLY these exact paths, as Markdown links like [Sunlight Governance](/sunlight)):",
    `  - ${L.hub} — Sunlight Governance hub (the big picture and the founding pillars)`,
    `  - ${L.pharma} — Sunlight Pharma & Drug Pricing`,
    `  - ${L.healthcare} — Sunlight Healthcare (Utah hospital prices, company payments, nonprofit hospital books)`,
    `  - ${L.banking} — Sunlight Banking (deposits, public funds, public backing)`,
    `  - ${L.concrete} — Sunlight Concrete (public works bids and supply)`,
    `  - ${L.rmp} — Rocky Mountain Power rate case (first working example)`,
    "- Never invent other Sunlight addresses. Refer to yourself only as Compass, the visitor's companion guide.",
  ];
}

/** Deterministic, budget-free Compass turn for a clear solution question. */
export function buildSunlightSolutionTurn(text, transcript = null, budget = null) {
  const reply = buildSunlightSolutionReply(text);
  if (!reply) return null;
  return {
    mode: "frontier",
    interrupted: false,
    fallback_to_manual: false,
    reply: reply.slice(0, 1400),
    active_topic_key: null,
    proposed_stance: null,
    suggested_topics: [],
    actions: [],
    stage_directions: null,
    saved: false,
    sunlight_solution: true,
    transcript,
    budget,
  };
}
