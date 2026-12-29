// Some canonical issues use "support" for ending or limiting a policy.
// A drip can instead store the speaker's attitude toward the policy itself.
// Flag clear contradictions for review; never flip a direction automatically.
const SP = "[ ]+";
const negative = "(?:opposes?|opposed|opposing|against|rejects?|rejected|rejecting|criticizes?|criticized|criticizing|condemns?|condemned|ending|ends?|end|abolishing|abolishes?|abolish|eliminating|eliminates?|eliminate|closing|close|banning|ban|terminating|terminate)";
const positive = "(?:supports?|supported|supporting|favou?rs?|defends?|defended|backs?|backing|wants? to keep|wants? to expand)";
const det = "(?:(?:the|these|those|this|that|all|trump(?:'s)?|his|their|our|more|new|broad|continued) )*" ;

const RULES = new Map([
  ["tariffs_prices", { support: "shield families and businesses from tariff costs", subject: "tariffs?" }],
  ["private_prisons", { support: "end private prison and detention contracts", subject: "(?:private|for[- ]profit|privately[- ]run)(?: immigration)? (?:prisons?|detention(?: (?:centers?|facilities))?|jails?)" }],
  ["sanctuary_cities", { support: "end sanctuary policies", subject: "sanctuary (?:cities|city|states?|jurisdictions?|policies|policy)" }],
  ["end_dei", { support: "end diversity, equity and inclusion mandates", subject: "dei(?: (?:programs?|mandates?|policies))?" }],
  ["end_fed", { support: "abolish the Federal Reserve", subject: "(?:federal reserve|fed)" }],
]);

const norm = (s) => String(s ?? "").toLowerCase().replace(/[’‘]/g, "'").replaceAll("_", " ").trim().replace(/\s+/g, " ");

function implied(key, text, rule, name = "") {
  const signals = new Set();
  const who = name ? norm(name) : "";
  let t = norm(text);
  if (who && t.startsWith(who + " ")) t = t.slice(who.length + 1);
  for (let sentence of t.split(/[.!?;]+(?: |$)|, but | but /)) {
    sentence = sentence.trim();
    if (!sentence) continue;
    sentence = sentence.replace(/^(?:and |owners tell us |families tell us |people tell us )/, "");
    const prefix = "^(?:(?:i|we|congress|the government)(?: (?:also|strongly|firmly))? )?(?:(?:am|are|must|should|need to|want to|have to) )?";
    const subject = "(?:" + rule.subject + ")(?![a-z0-9])";
    const against = new RegExp(prefix + "(?:" + negative.replaceAll(" ", SP) + ") " + det + subject);
    const favor = new RegExp(prefix + "(?:" + positive + ") " + det + subject);
    const m = against.exec(sentence);
    if (m) {
      // "opposes private prisons" supports ending them. Leave a trailing
      // removal phrase such as "opposes tariffs being removed" for other checks.
      const rest = sentence.slice(m[0].length);
      if (!/^ (?:being |to be )?(?:ended|removed|closed|abolished|eliminated|repealed|cut|reduced|rolled back)|^ (?:relief|exemptions?|reforms?|rollbacks?|closures?|bans?|restrictions?|cuts?|reductions?)/.test(rest))
        signals.add("support");
    }
    const p = favor.exec(sentence);
    if (p) {
      const rest = sentence.slice(p[0].length);
      if (!/^ (?:relief|exemptions?|reforms?|restrictions?|limits?|cuts?|reductions?|bans?)/.test(rest))
        signals.add("oppose");
    }

    if (key === "tariffs_prices") {
      if (/tarif/.test(sentence) &&
          /(?:^|[ ,])(?:[a-z]+ )*tariffs? (?:(?:are|is|have|has|had|also) )?(?:squeez|hurt|harm|forc|burden|rais|increas|driv|cost)[a-z]*/.test(sentence) &&
          /(?:squeez|hurt|harm|burden|forc.*(?:loans?|borrow|hiring|lay off|close)|(?:prices|costs).*(?:up|higher)|(?:rais|increas|driv)[a-z]* (?:up )?(?:the )?(?:prices|costs))/.test(sentence) &&
          !/(?:not|never|no longer|deny|denies|claim|disagree|worth it)/.test(sentence)) {
        signals.add("support");
      }
      if (/tariffs? (?:squeezing|hurting|harming|burdening) (?:small businesses|families|consumers|households)/.test(sentence))
        signals.add("support");
      if (/^(?:(?:i|we) )?(?:want|wants|need|needs|must|should|support|supports)? ?(?:to )?(?:protect|shield|protecting|shielding) (?:families|consumers|households|americans|small businesses|businesses|people) from (?:[a-z]+ )*tariffs?/.test(sentence))
        signals.add("support");
    }
    if (key === "private_prisons") {
      const beds = new RegExp(subject);
      if (beds.test(sentence) &&
          /(?:died|deaths|abus[a-z]*|inhumane|cruel|neglect[a-z]*|not (?:to )?enforce[a-z]* any of the basic)/.test(sentence) &&
          !/(?:deny|denies|false|not true|no evidence)/.test(sentence))
        signals.add("support");
    }
  }
  return signals;
}

/** A review reason when a card's direction contradicts its issue's canonical meaning, or null. */
export function canonicalPolarityMismatch({ issueKey, stance, title, summary, quote, name } = {}) {
  const rule = RULES.get(String(issueKey || ""));
  if (!rule || !["support", "oppose"].includes(stance)) return null;
  const signals = new Set([
    ...implied(issueKey, title, rule),
    ...implied(issueKey, summary, rule, name),
    ...implied(issueKey, quote, rule),
  ]);
  if (signals.size !== 1 || signals.has(stance)) return null;
  const expected = [...signals][0];
  return "possible reversed direction on " + issueKey + ": support means " + rule.support +
    "; the card says " + stance + ", but its wording points to " + expected;
}

/** True when an explicit title verb opposes the policy that the canonical issue itself opposes. */
export function titleMatchesCanonicalPolarity({ issueKey, stance, title } = {}) {
  const rule = RULES.get(String(issueKey || ""));
  if (!rule || !["support", "oppose"].includes(stance)) return false;
  const signals = implied(issueKey, title, rule);
  return signals.size === 1 && signals.has(stance);
}
