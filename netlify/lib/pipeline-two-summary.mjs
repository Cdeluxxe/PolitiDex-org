import { titleMatchesCanonicalPolarity } from "./pipeline-two-polarity.mjs";

// Turns a Pipeline Two card into a plain-English sentence. The drip's short
// title usually arrives in title case, so it is rewritten rather than pasted
// after "supports".

const VERBS = Object.fromEntries(`
build=building,builds
pass=passing,passes
protect=protecting,protects
deliver=delivering,delivers
make=making,makes
fund=funding,funds
do=doing,does
mitigate=mitigating,mitigates
get=getting,gets
rebuild=rebuilding,rebuilds
focus=focusing,focuses
update=updating,updates
close=closing,closes
stop=stopping,stops
extend=extending,extends
fix=fixing,fixes
limit=limiting,limits
prioritize=prioritizing,prioritizes
invest=investing,invests
keep=keeping,keeps
strengthen=strengthening,strengthens
defend=defending,defends
reject=rejecting,rejects
counter=countering,counters
help=helping,helps
prohibit=prohibiting,prohibits
ban=banning,bans
remove=removing,removes
restore=restoring,restores
end=ending,ends
streamline=streamlining,streamlines
move=moving,moves
stand=standing,stands
withhold=withholding,withholds
cut=cutting,cuts
scrutinize=scrutinizing,scrutinizes
give=giving,gives
take=taking,takes
finalize=finalizing,finalizes
fight=fighting,fights
reduce=reducing,reduces
increase=increasing,increases
expand=expanding,expands
improve=improving,improves
require=requiring,requires
ensure=ensuring,ensures
prevent=preventing,prevents
allow=allowing,allows
create=creating,creates
provide=providing,provides
preserve=preserving,preserves
eliminate=eliminating,eliminates
repeal=repealing,repeals
reform=reforming,reforms
lower=lowering,lowers
raise=raising,raises
cap=capping,caps
limit=limiting,limits
secure=securing,secures
enforce=enforcing,enforces
regulate=regulating,regulates
hold=holding,holds
publish=publishing,publishes
release=releasing,releases
return=returning,returns
restore=restoring,restores
save=saving,saves
spend=spending,spends
resume=resuming,resumes
restart=restarting,restarts
cancel=canceling,cancels
block=blocking,blocks
restrict=restricting,restricts
replace=replacing,replaces
restore=restoring,restores
speed=speeding,speeds
simplify=simplifying,simplifies
audit=auditing,audits
investigate=investigating,investigates
promote=promoting,promotes
encourage=encouraging,encourages
guarantee=guaranteeing,guarantees
pay=paying,pays
hire=hiring,hires
fire=firing,fires
deport=deporting,deports
send=sending,sends
bring=bringing,brings
bring=bringing,brings
set=setting,sets
put=putting,puts
let=letting,lets
leave=leaving,leaves
use=using,uses
verify=verifying,verifies
open=opening,opens
maintain=maintaining,maintains
continue=continuing,continues
establish=establishing,establishes
adopt=adopting,adopts
approve=approving,approves
deny=denying,denies
delay=delaying,delays
reverse=reversing,reverses
overturn=overturning,overturns
uphold=upholding,upholds
safeguard=safeguarding,safeguards
address=addressing,addresses
address=addressing,addresses
phase=phasing,phases
shift=shifting,shifts
tie=tying,ties
balance=balancing,balances
balance=balancing,balances
freeze=freezing,freezes
suspend=suspending,suspends
terminate=terminating,terminates
toughen=toughening,toughens
tighten=tightening,tightens
ease=easing,eases
exempt=exempting,exempts
tax=taxing,taxes
train=training,trains
treat=treating,treats
offer=offering,offers
reward=rewarding,rewards
penalize=penalizing,penalizes
punish=punishing,punishes
prosecute=prosecuting,prosecutes
prohibit=prohibiting,prohibits
modernize=modernizing,modernizes
accelerate=accelerating,accelerates
boost=boosting,boosts
achieve=achieving,achieves
achieve=achieving,achieves
authorize=authorizing,authorizes
appropriate=appropriating,appropriates
ensure=ensuring,ensures
guarantee=guaranteeing,guarantees
clarify=clarifying,clarifies
codify=codifying,codifies
compel=compelling,compels
force=forcing,forces
halt=halting,halts
pause=pausing,pauses
refuse=refusing,refuses
resist=resisting,resists
avoid=avoiding,avoids
combat=combating,combats
fight=fighting,fights
strengthen=strengthening,strengthens
diversify=diversifying,diversifies
recycle=recycling,recycles
store=storing,stores
clean=cleaning,cleans
repair=repairing,repairs
renovate=renovating,renovates
educate=educating,educates
teach=teaching,teaches
label=labeling,labels
disclose=disclosing,discloses
expose=exposing,exposes
report=reporting,reports
review=reviewing,reviews
reconsider=reconsidering,reconsiders
reserve=reserving,reserves
retain=retaining,retains
revive=reviving,revives
renew=renewing,renews
reinstate=reinstating,reinstates
revoke=revoking,revokes
withdraw=withdrawing,withdraws
join=joining,joins
honor=honoring,honors
respect=respecting,respects
unite=uniting,unites
work=working,works
cooperate=cooperating,cooperates
negotiate=negotiating,negotiates
settle=settling,settles
solve=solving,solves
resolve=resolving,resolves
speed=speeding,speeds
prepare=preparing,prepares
respond=responding,responds
assist=assisting,assists
aid=aiding,aids
subsidize=subsidizing,subsidizes
reimburse=reimbursing,reimburses
cover=covering,covers
include=including,includes
exclude=excluding,excludes
separate=separating,separates
consolidate=consolidating,consolidates
reduce=reducing,reduces
slash=slashing,slashes
shrink=shrinking,shrinks
grow=growing,grows
produce=producing,produces
drill=drilling,drills
deploy=deploying,deploys
develop=developing,develops
enable=enabling,enables
empower=empowering,empowers
equip=equipping,equips
arm=arming,arms
secure=securing,secures
close=closing,closes
shut=shutting,shuts
complete=completing,completes
finish=finishing,finishes
implement=implementing,implements
issue=issuing,issues
introduce=introducing,introduces
enact=enacting,enacts
amend=amending,amends
change=changing,changes
choose=choosing,chooses
decide=deciding,decides
check=checking,checks
monitor=monitoring,monitors
track=tracking,tracks
identify=identifying,identifies
level=leveling,levels
fire=firing,fires
stop=stopping,stops
`.trim().split(String.fromCharCode(10)).filter(Boolean).map((entry) => {
  const [base, forms] = entry.trim().split("=");
  const [ing, third] = forms.split(",");
  return [base, { base, ing, third }];
}));

const GERUNDS = new Map(Object.values(VERBS).map((v) => [v.ing, v]));
for (const [ing, base] of Object.entries({ stopping: "stop", shutting: "shut", setting: "set", putting: "put", letting: "let", cutting: "cut", getting: "get", phasing: "phase" })) {
  if (VERBS[base]) GERUNDS.set(ing, VERBS[base]);
}
// These words often begin a noun phrase, so only treat them as verbs in clear cases.
const NOUN_LIKE = new Set(["balance", "tax", "aid", "work", "review", "report", "fund", "speed", "fire", "force", "issue", "pay", "cover", "open", "secure", "clean", "separate", "reform", "pause", "label", "check", "store", "arm"]);

const properWords = `America American Americans America's China Chinese Chinese-made Communist Congress Congress's Congressional Senate Senate's Senators
House President President's   Constitution 
Utah Maryland Washington Texas California Florida Oklahoma  Jersey York Pennsylvania Arizona Nevada Ohio Michigan
Georgia Virginia Carolina Colorado Illinois Indiana Massachusetts Minnesota Oregon Tennessee Kentucky Alabama Alaska
Arkansas Connecticut Delaware Hawaii Idaho Iowa Kansas Louisiana  Mississippi Missouri Montana Nebraska Hampshire
Mexico Dakota Rhode  Vermont Wisconsin Wyoming Puerto Rico
Israel Israeli Israelis Iran Iranian Gaza Ukraine Ukrainian Russia Russian Taiwan Japan Japanese Korea Korean
India Indian Cuba Canadian Canada Europe European Africa African Mexico Mexican Venezuela
Christmas Bible Biblical Christian Christians Jewish Muslims Muslim God Black Latino Hispanic
January February March April  June July August September October November December
Monday Tuesday Wednesday Thursday Friday Saturday Sunday
Medicaid Medicare Medicaid's Obamacare  
Coast Guard  Guard Army Navy Marines 
Trump Trump's Biden Biden's Obama
NRC
`.trim().split(/\s+/).filter((w) => !w.endsWith("?"));
const PROPER_SET = new Set(properWords);

const PROPER_PHRASES = [
  "Chinese Communist Party", "Communist Party", "Coast Guard", "Supreme Court", "Social Security",
  "Big Tech", "Congress", "House Republicans", "Democratic Party", "Republican Party",
  "New Jersey", "New York", "New Mexico", "New Hampshire", "North Carolina", "South Carolina",
  "West Virginia", "North Dakota", "South Dakota", "Rhode Island", "Washington, D.C.",
  "Emoluments Clause", "Foreign Emoluments Clause", "Foreign Emoluments", "14th Amendment",
  "First Amendment", "Second Amendment", "Fourth Amendment", "Fifth Amendment",
  "Election Day", "Affordable Care Act", "Register of Copyrights", "Nuclear Regulatory Commission",
  "Department of Defense", "Department of Education", "Department of Government Efficiency",
  "FBI", "Air Force", "Middle East", "Gulf of Mexico", "Persian Gulf", "United States", "United Nations",
  "European Union", "Republicans", "Democrats", "Republican", "Democratic",
  "Medicare", "Medicaid", "Medicaid", "Title IX", "Title 42", "45", "America First",
  "Main Street", "Wall Street", "Yucca Mountain", "Gulf", "Arctic", "Pacific",
];

function escapeRe(s) { return s.replace(/[.*+?^$(){}$|[\]\\]/g, "\\$&"); }

/** Sentence case, keeping acronyms, named laws and proper nouns. */
export function plainCase(text, quote = "") {
  let s = String(text ?? "").replace(/\s+/g, " ").trim()
    .replace(/\s*[\u2012-\u2015]\s*/g, ", ")
    .replace(/\s+-{1,2}\s+/g, ", ")
    .replace(/\s+&\s+/g, " and ")
    .replace(/[,;:.]+$/, "");
  if (!s) return "";

  // Named bills keep their title: "the NO FAKES Act", "Nuclear Fuel Act".
  const preserved = [];
  const keep = (value) => { preserved.push(value); return "\uE000" + String.fromCharCode(0xE100 + preserved.length - 1) + "\uE001"; };

  // A bill name runs through capitalized words up to Act / Acts / Amendment.
  s = s.replace(/(?:^|(?<=\s))((?:(?:[A-Z][A-Za-z0-9.'’-]*|of|and|&)\s+){0,7}?[A-Z][A-Za-z0-9.'’-]*\s+(?:Act|Acts|Amendment))(?=$|[\s,.;:)])/g, (m) => {
    let words = m.split(" ");
    const lead = [];
    while (words.length > 2 && (VERBS[words[0].toLowerCase()] || GERUNDS.has(words[0].toLowerCase()) ||
      /^(supports?|opposes?|backs?|cosponsors?|sponsors?|against|favou?rs?|urgent|need|to|the|a|an|and|under|via|of|through|for|in|on|pleased|glad|about|by|with|without)$/i.test(words[0])) &&
      !(/^[A-Z]{2,}/.test(words[0]) && words.length <= 3)) {
      lead.push(words.shift());
    }
    // Cut at a preposition left inside the captured span.
    return [...lead, keep(words.join(" "))].join(" ");
  });

  const phrases = [...PROPER_PHRASES].sort((a, b) => b.length - a.length);
  const properRe = new RegExp("(?<![A-Za-z0-9])(?:" + phrases.map(escapeRe).join("|") + ")(?![A-Za-z0-9])", "gi");
  const pieces = s.split(/(\uE000.\uE001)/);
  s = pieces.map((part) => {
    if (part.startsWith("\uE000")) return part;
    let out = part.replace(properRe, (m) => keep(phrases.find((p) => p.toLowerCase() === m.toLowerCase()) || m));
    return out.split(/(\uE000.\uE001)/).map((p) => {
      if (p.startsWith("\uE000")) return p;
      return p.replace(/(?:[A-Z]\.){2,}|[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*\.?/g, (token) => {
        const fix = (w) => {
          const clean = w.replace(/\.$/, "");
          if (/^[A-Z]{2,}(?:['’]?s)?$/.test(clean)) return w; // AI, FEMA, TSA
          if (/^(?:[A-Z]\.){2,}$/.test(w)) return w; // U.S.
          if (/[a-z][A-Z]/.test(clean) || /[A-Z].*\d|\d.*[A-Z]/.test(clean)) return w;
          if (PROPER_SET.has(clean)) return w;
          return w.toLowerCase();
        };
        if (/^[A-Z]-Verify$/i.test(token)) return "E-Verify";
        return token.split("-").map(fix).join("-");
      });
    }).join("");
  }).join("");

  return s.replace(/\uE000(.)\uE001/g, (_, c) => preserved[c.charCodeAt(0) - 0xE100]);
}

function withArticle(p) {
  if (!p) return p;
  if (/(?:Act|Acts)$/.test(p) && !/^(the|a|an)\b/i.test(p) && !/\b(and|of|for|under|via|through)\b/i.test(p.replace(/\b[A-Z][\w]*\s+(?:of|and)\s+[A-Z]/g, ""))) {
    // Only a standalone bill name gets an article.
    const words = p.split(/\s+/);
    if (words.every((w, i) => i === 0 || /^[A-Z0-9]/.test(w) || /^(of|and|the)$/.test(w)) && /^[A-Z0-9]/.test(words[0])) return "the " + p;
  }
  return p;
}

/** Convert coordinated base verbs: "cut bureaucracy and fight fraud". */
function coordinate(rest, toGerund = false) {
  return rest.replace(/\b(and|or|then)\s+([a-z]+)\b/g, (all, conj, v) => {
    if (!toGerund) return all;
    const f = VERBS[v];
    return f ? conj + " " + f.ing : all;
  });
}

const EXPLICIT = /^(supports?|opposes?|against|backs?|defends?|favou?rs?|rejects?|calls? for|wants?|urges?|pushes for|advocates?|criticizes?|condemns?|praises?|champions?|cosponsors?|sponsors?|demands?)\s+/i;
const OPPOSING = /^(opposes?|against|rejects?|criticizes?|condemns?)$/i;
const SUPPORTING = /^(supports?|backs?|defends?|favou?rs?|praises?|champions?|cosponsors?|sponsors?)$/i;

function clauseLike(p) {
  return /\b(is|are|was|were|isn't|aren't|should|must|can|cannot|can't|will|would|needs?|helped|helps|harmed|harms|takes|still needs|moved|moves|supports)\b/i.test(p);
}

/**
 * Build the sentence. Returns { summary, directionMismatch }.
 * An optional card.summary lets the drip supply a plain sentence about the
 * concrete outcome; it must start with the politician's name.
 */
export function plainSummary(card, { name = null, issueLabel = null } = {}) {
  const who = String(name || card?.politician || "").replace(/\s*"[^"]*"\s*|\s*“[^”]*”\s*/g, " ").replace(/\s+/g, " ").trim();
  const stance = String(card?.polarity || card?.stance || "").toLowerCase();
  let raw = String(card?.title ?? "").replace(/\s+/g, " ").trim();
  if (!raw && issueLabel) raw = String(issueLabel).replace(/^[^\p{L}\p{N}]+/u, "").trim();
  let phrase = plainCase(raw);
  const reasons = [];
  if (!who) reasons.push("no politician name for the summary");
  if (!phrase) reasons.push("no title or issue label to state the outcome");
  if (!["support", "oppose", "mixed"].includes(stance)) reasons.push("no direction for the summary");

  // Leading reporting verbs describe how the politician spoke, not a stance.
  // "Says X" states the claim X; criticism verbs keep their own wording.
  let reported = "";
  const rep = /^(says|said|argues|argued|warns|warned|claims|claimed|notes|states|stated)\s+(?:that\s+)?/i.exec(phrase);
  const crit = /^(criticizes|criticises|criticized|criticised|slams|slammed|blasts|blasted)\s+/i.exec(phrase);
  if (rep) {
    reported = "says";
    phrase = phrase.slice(rep[0].length).trim();
  } else if (crit) {
    const cw = crit[1].toLowerCase();
    reported = cw.startsWith("critici") ? "criticize" : cw.startsWith("slam") ? "slam" : "blast";
    phrase = phrase.slice(crit[0].length).trim();
  }

  let lead = "";
  const m = reported ? null : EXPLICIT.exec(phrase);
  if (m) {
    lead = m[1].toLowerCase();
    // "Help ..." etc. are not stance prefixes. "Support for ..." is a noun phrase.
    if (/^(support|back)\s+for\s/i.test(phrase)) lead = "";
    else phrase = phrase.slice(m[0].length).trim();
  }
  if (lead) {
    // Preserve the previous mismatch gate for explicitly contradictory titles.
    const oldLead = /^(supports?|opposes?|backs|defends|favou?rs|rejects|criticizes|condemns|praises|champions|cosponsors|sponsors)\b/i.test(lead);
    const dir = OPPOSING.test(lead) ? "oppose" : SUPPORTING.test(lead) ? "support" : null;
    if (oldLead && dir && (stance === "support" || stance === "oppose") && dir !== stance &&
        !titleMatchesCanonicalPolarity({ issueKey: card?.issueKey, stance, title: raw }))
      reasons.push("the title's direction disagrees with the card's direction");
  }

  let summary = "";
  const supplied = typeof card?.summary === "string" ? card.summary.replace(/\s+/g, " ").trim() : "";
  if (supplied && who) {
    if (supplied.startsWith(who + " ")) summary = /[.!?]$/.test(supplied) ? supplied : supplied + ".";
    else reasons.push("the supplied summary must start with the politician's name");
  }

  // Some issue directions are the reverse of the subject named in the title.
  // Describe the concrete outcome rather than saying the politician supports
  // the problem or opposes the remedy.
  if (!summary && who && phrase && !lead) {
    const key = String(card?.issueKey || "");
    let special = "";
    if (key === "antitrust_big_tech" && stance === "support" && /\b(market power|dominance|monopol\w*|power over)\b/i.test(phrase))
      special = who + " wants to limit " + phrase;
    else if (key === "senate_filibuster" && stance === "oppose" && /\bsimple majority\b/i.test(phrase))
      special = who + " wants the Senate to be able to pass " + (/spending/i.test(phrase) ? "spending bills" : "legislation") + " by a simple majority";
    else if (key === "senate_filibuster" && stance === "oppose" && /^(remove|eliminat\w*|end|reform)\b/i.test(phrase))
      special = who + " wants to " + phrase;
    else if (key === "senate_filibuster" && stance === "oppose" && /\bexpedited\b/i.test(phrase))
      special = who + " supports " + phrase;
    else if (key === "tariffs_prices" && stance === "support" && /^tariffs? (?:squeezing|hurting|harming|burdening) /i.test(phrase))
      special = who + " opposes " + phrase;
    else if (key === "private_prisons" && stance === "support" && /^(?:private|for-profit|privately[- ]run) (?:immigration )?(?:prisons?|detention(?: (?:centers?|facilities))?|jails?)$/i.test(phrase))
      special = who + " wants to end federal contracts with " + phrase;
    else if (/^open to\s+/i.test(phrase))
      special = who + (stance === "oppose" ? " is not " : " is ") + phrase;
    else if (/^power of the purse$/i.test(phrase) || /^protect Congress's power of the purse$/i.test(phrase))
      special = who + (stance === "oppose" ? " says the President should have more control over federal spending" : stance === "mixed" ? " has mixed views on who should control federal spending" : " says Congress, not the President, should control federal spending");
    if (special) summary = special + ".";
  }

  if (!summary && reported && who && phrase) {
    if (reported === "says") summary = who + " says " + withClauseArticle(phrase);
    else summary = who + " " + reported + "s " + phrase;
    summary = summary.replace(/\s+/g, " ").trim().replace(/[.]+$/, "") + ".";
  }

  if (!summary && who && phrase && ["support", "oppose", "mixed"].includes(stance)) {
    const words = phrase.split(/\s+/);
    const first = words[0].toLowerCase();
    const rest = words.slice(1).join(" ");
    const gerund = GERUNDS.get(first) || null;
    let base = VERBS[first] || null;
    if (base && NOUN_LIKE.has(first)) {
      // "Secure elections" can be a noun phrase; "Fund aging ..." is a verb.
      // Keep common compound nouns as nouns when the next word is another noun.
      const next = (words[1] || "").toLowerCase();
      if (["open", "secure", "clean", "separate", "balance", "tax", "work", "aid", "speed"].includes(first) &&
          !["up", "out", "off", "the", "a", "an", "our", "more", "all"].includes(next)) base = null;
      if (["reform", "fund", "pay", "fire", "force", "review", "report", "check", "cover"].includes(first) &&
          /^(and|of|for|in|on|to|cuts|reform|policy|policies|rights)$/.test(next)) base = null;
    }
    if (!rest) { base = null; }

    const negative = /^(don't|do not|never)$/i.test(words.slice(0, first === "do" ? 2 : 1).join(" ")) || /^don't$/i.test(first) || /^don’t$/i.test(first);
    const titleDirection = lead ? (OPPOSING.test(lead) ? "oppose" : SUPPORTING.test(lead) ? "support" : null) : null;
    // A title that names its own action describes what the politician said.
    // Use that wording, and leave any disagreement with the card for review.
    const direction = titleDirection || stance;
    const verb = direction === "oppose" ? "opposes" : "supports";

    if (lead && /^(defends?)$/.test(lead)) summary = who + " defends " + withArticle(phrase);
    else if (lead && /^rejects?$/.test(lead)) summary = who + " rejects " + withArticle(phrase);
    else if (lead && /^praises?$/.test(lead)) summary = who + " praises " + withArticle(phrase);
    else if (lead && /^(cosponsors?|sponsors?)$/.test(lead)) summary = who + (lead.startsWith("co") ? " cosponsors " : " sponsors ") + withArticle(phrase);
    else if (negative && direction === "support") {
      const action = phrase.replace(/^(don't|don’t|do not|never)\s+/i, "");
      summary = who + " does not want to " + action;
    }
    else if (/^(pleased|glad|happy|relieved|concerned|worried|proud)\b/i.test(phrase)) {
      const adj = first;
      let tail = rest.replace(/^(that|about|to)\s+/i, first === "concerned" || first === "worried" ? "$&" : "");
      tail = tail.replace(/^that\s+/i, "");
      if (first === "concerned" || first === "worried") summary = who + " is " + phrase;
      else if (first === "proud") summary = who + " is proud " + rest;
      else summary = who + " is glad that " + withArticle(tail.replace(/^that\s+/i, ""));
      if (adj === "pleased") summary = summary.replace(who + " is glad that", who + " is pleased that");
    }
    else if (/^(urgent need|need)\s+to\s+/i.test(phrase)) {
      summary = who + (direction === "oppose" ? " does not want to " : " wants to ") + phrase.replace(/^(urgent need|need)\s+to\s+/i, "");
    }
    else if ((base || gerund) && rest) {
      const v = base || gerund;
      const obj = withArticle(rest);
      if (direction === "mixed") {
        summary = who + " has mixed views on " + v.ing + " " + coordinate(obj, true);
      } else if (direction === "oppose") {
        summary = who + " opposes " + v.ing + " " + coordinate(obj, true);
        if (!lead) reasons.push("the card is opposed but its title names an action; check which outcome the politician wants");
      } else {
        const following = first === v.ing
          ? rest.replace(/\b(and|or)\s+([a-z]+ing)\b/g, (all, c, w) => GERUNDS.has(w) ? c + " " + GERUNDS.get(w).base : all)
          : rest;
        summary = who + " wants to " + v.base + " " + withArticle(following);
      }
    }
    else if (clauseLike(phrase) && !lead) {
      let p = phrase;
      p = withClauseArticle(p);
      if (direction === "oppose") {
        summary = who + " disagrees that " + p;
        reasons.push("the card is opposed but its title states a claim; check which outcome the politician wants");
      } else if (direction === "mixed") summary = who + " is divided on this claim: " + p;
      else summary = who + " says " + p;
    }
    else if (direction === "mixed") {
      summary = who + " has mixed views on " + withArticle(phrase);
    }
    else {
      summary = who + " " + verb + " " + withArticle(phrase);
    }
    summary = summary.replace(/\b(via|using|through|under|supports|opposes) ((?:[A-Z0-9][\w.'’-]*\s+){1,7}(?:Act|Acts))\b/g, "$1 the $2")
      .replace(/\b(is pleased that|is glad that) ((?:[A-Z0-9][\w.'’-]*\s+){1,7}(?:Act|Acts))\b/g, "$1 the $2")
      .replace(/\s+/g, " ").trim().replace(/[.]+$/, "") + ".";
  }
  return { summary, reasons };
}

function withClauseArticle(p) {
  const m = /^((?:[A-Z0-9][\w.'’-]*\s+){1,7}(?:Act|Acts))\s+(.+)$/.exec(p);
  return m ? "the " + p : p;
}
