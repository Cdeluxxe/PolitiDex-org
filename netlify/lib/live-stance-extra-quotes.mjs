// ─────────────────────────────────────────────────────────────────────────────
// live-stance-extra-quotes.mjs — extra verbatim quotes for live-pipeline stance cards
// ─────────────────────────────────────────────────────────────────────────────
// Some stated positions exist only as live-pipeline cards (promoted Evidence
// Locker rows served by GET /api/stated-positions). They have no curated card in
// politician-stances.js, so a sweep's extra verbatim quote for that (person,
// issue) had nowhere to be appended — curated extra quotes ride on the curated
// card's own "sources" list.
//
// This sidecar registers those extra quotes. GET /api/stated-positions runs
// applyLiveStanceExtraQuotes() on the served body, which, for each pipeline card
// whose (pid, issueKey) has registered quotes:
//   • appends "On <show>, <Month D, YYYY>, he/she said, “<quote>”" to the card's
//     text (the line every stance surface prints), exactly as curated extra
//     quotes were appended in the AOC / Sanders YouTube sweeps, and
//   • appends a { type, label, date, link, excerpt } entry to the card's
//     "sources" list (read by the share image's further-evidence lines and the
//     compact Word vs Action source list), with the clickable ?t= timestamp link.
//
// It NEVER changes the card's primary source (source.label / source.url), its
// direction (pos / issueStance), topic, issueKey, provenance or pipeline meta,
// and never adds or removes a card or key. A quote whose own direction disagrees
// with the live card's direction is not appended. Applying twice is a no-op.
// Zero migrations: pure data + a pure function.
// ─────────────────────────────────────────────────────────────────────────────

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTHS_SHORT = ["Jan.", "Feb.", "Mar.", "Apr.", "May", "Jun.", "Jul.", "Aug.", "Sep.", "Oct.", "Nov.", "Dec."];

function ymd(date) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date || ""));
  if (!m) return null;
  const mi = Number(m[2]) - 1;
  if (mi < 0 || mi > 11) return null;
  return { y: m[1], mi, d: Number(m[3]) };
}
export function longDate(date) { const x = ymd(date); return x ? `${MONTHS[x.mi]} ${x.d}, ${x.y}` : ""; }
export function shortDate(date) { const x = ymd(date); return x ? `${MONTHS_SHORT[x.mi]} ${x.d}, ${x.y}` : ""; }

export function fmtTs(sec) {
  sec = Math.max(0, Math.floor(Number(sec) || 0));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  const mm = h ? String(m).padStart(2, "0") : String(m);
  return `${h ? h + ":" : ""}${mm}:${String(s).padStart(2, "0")}`;
}

// Registered extra quotes, keyed by politician id → issue key → [quote].
export const LIVE_STANCE_EXTRA_QUOTES = {
  aoc: {
    privacy_rights: [{
      direction: "support",
      quote: "They're building a surveillance state, scanning our faces.",
      video_id: "nbzYO_e9xnw", t: 2588, date: "2026-05-09",
      show: "UChicago Institute of Politics", kind: "interview",
      episode_title: "AOC in Conversation with David Axelrod",
      speaker: "Alexandria Ocasio-Cortez", pronoun: "she",
    }],
    pro_choice: [{
      direction: "support",
      quote: "as women bleed out in parking lots in states that have banned abortion.",
      video_id: "nbzYO_e9xnw", t: 4441, date: "2026-05-09",
      show: "UChicago Institute of Politics", kind: "interview",
      episode_title: "AOC in Conversation with David Axelrod",
      speaker: "Alexandria Ocasio-Cortez", pronoun: "she",
    }],
    gov_transparency: [{
      direction: "support",
      quote: "Corrupt contracts and corrupt contractors. I sat on the oversight committee",
      video_id: "PGXcJChlcxM", t: 4081, date: "2026-03-09",
      show: "Town Hall (Glens Falls, NY)", kind: "town hall",
      episode_title: "Town Hall Meeting in Glens Falls with AOC & Pat Ryan",
      speaker: "Alexandria Ocasio-Cortez", pronoun: "she",
    }],
    congress_oversight: [{
      direction: "support",
      quote: "they are not above investigations they are human and they are just as susceptible to corruption as any other government entity and we have a responsibility to conduct the strongest oversight for them",
      video_id: "y0JLzuJl7Ps", t: 2930, date: "2023-07-06",
      show: "Pod Save America", kind: "interview",
      episode_title: "Exclusive: AOC Talks Honestly About Joe Biden, The Supreme Court, and the 2024 Presidential Election",
      speaker: "Alexandria Ocasio-Cortez", pronoun: "she",
    }],
  },
  sanders: {
    veterans: [{
      direction: "support",
      quote: "What the musts of the world want to do is privatize social security, privatize the VA, the postal service, you name it, because there's money that can be made. So keep an eye on that one. Our job is to strengthen the VA, not to privatize it.",
      video_id: "PFoGSwkra24", t: 2886, date: "2025-08-09",
      show: "Fighting Oligarchy: Town Hall Conversation with Bernie Sanders", kind: "town hall",
      episode_title: "Fighting Oligarchy: Town Hall Conversation with Bernie Sanders",
      speaker: "Bernie Sanders", pronoun: "he",
    }],
    public_schools: [{
      direction: "support",
      quote: "I want the best and the brightest to become teachers in America. And they deserve to be paid decently.",
      video_id: "PFoGSwkra24", t: 2180, date: "2025-08-09",
      show: "Fighting Oligarchy: Town Hall Conversation with Bernie Sanders", kind: "town hall",
      episode_title: "Fighting Oligarchy: Town Hall Conversation with Bernie Sanders",
      speaker: "Bernie Sanders", pronoun: "he",
    }],
  },
  thune: {
    border_security: [{
      direction: "support",
      quote: "They don't want to fund Border Patrol which is you know tasked with securing and making sure that the border secure",
      video_id: "AlmxF1gKEZU", t: 645, date: "2026-03-17",
      show: "Special Report with Bret Baier (Fox News)", kind: "interview",
      episode_title: "Thune Joins Bret Baier on Fox News",
      speaker: "John Thune", pronoun: "he",
    }],
  },
  schumer: {
    child_care: [{
      direction: "support",
      quote: "Congress can't sit by as 90% of Americans tell us that our childcare system is in a state of crisis.",
      video_id: "Wlxk8OREvj0", t: 707, date: "2026-12-07",
      show: "C-SPAN", kind: "speech",
      episode_title: "Sen. Schumer Outlined the Democratic Majorities Agenda for the 120th Congress",
      speaker: "Chuck Schumer", pronoun: "he",
    }],
    tariffs_prices: [{
      direction: "support",
      quote: "We'll give them the chance to do the right thing and end these reckless tariffs and put money back in your pocket.",
      video_id: "Wlxk8OREvj0", t: 279, date: "2026-12-07",
      show: "C-SPAN", kind: "speech",
      episode_title: "Sen. Schumer Outlined the Democratic Majorities Agenda for the 120th Congress",
      speaker: "Chuck Schumer", pronoun: "he",
    }],
    voting_access: [{
      direction: "support",
      quote: "it's number one it's the most important to stand up to voter suppression to end the influence of big money and dark money in politics",
      video_id: "Q3Ux24iNvAY", t: 1714, date: "2021-06-17",
      show: "Working Families Party Virtual Town Hall", kind: "town hall",
      episode_title: "Virtual town hall featuring Senator Schumer",
      speaker: "Chuck Schumer", pronoun: "he",
    }],
  },
  jeffries: {
    stock_trading_ban: [{
      direction: "support",
      quote: "we should pass legislation to prohibit members of Congress from trading stock.",
      video_id: "BG3XZuIjTpY", t: 1708, date: "2026-12-03",
      show: "MS NOW Clock It", kind: "interview",
      episode_title: "MS NOW Clock It: Hakeem Jeffries: 'Incremental Change Is Not Sufficient'",
      speaker: "Hakeem Jeffries", pronoun: "he",
    }],
    campaign_finance: [{
      direction: "support",
      quote: "This is why I believe we need to move a constitutional amendment to end Citizens United.",
      video_id: "BG3XZuIjTpY", t: 2346, date: "2026-12-03",
      show: "MS NOW Clock It", kind: "interview",
      episode_title: "MS NOW Clock It: Hakeem Jeffries: 'Incremental Change Is Not Sufficient'",
      speaker: "Hakeem Jeffries", pronoun: "he",
    }],
    tariffs_prices: [{
      direction: "support",
      quote: "And we also need to reverse the Trump tariffs because those tariffs have increased costs on everyday Americans by thousands of dollars per year",
      video_id: "BG3XZuIjTpY", t: 2257, date: "2026-12-03",
      show: "MS NOW Clock It", kind: "interview",
      episode_title: "MS NOW Clock It: Hakeem Jeffries: 'Incremental Change Is Not Sufficient'",
      speaker: "Hakeem Jeffries", pronoun: "he",
    }],
    snap_benefits: [{
      direction: "support",
      quote: "We also need to restore the snap cuts",
      video_id: "BG3XZuIjTpY", t: 2234, date: "2026-12-03",
      show: "MS NOW Clock It", kind: "interview",
      episode_title: "MS NOW Clock It: Hakeem Jeffries: 'Incremental Change Is Not Sufficient'",
      speaker: "Hakeem Jeffries", pronoun: "he",
    }],
    aca_subsidies: [{
      direction: "support",
      quote: "We need to extend the Affordable Care Act tax credits",
      video_id: "BG3XZuIjTpY", t: 2187, date: "2026-12-03",
      show: "MS NOW Clock It", kind: "interview",
      episode_title: "MS NOW Clock It: Hakeem Jeffries: 'Incremental Change Is Not Sufficient'",
      speaker: "Hakeem Jeffries", pronoun: "he",
    }],
    medicare: [{
      direction: "oppose",
      quote: "talking about lowering the age of Medicare eligibility and expanding coverage to include vision, hearing, and dental",
      video_id: "BG3XZuIjTpY", t: 2322, date: "2026-12-03",
      show: "MS NOW Clock It", kind: "interview",
      episode_title: "MS NOW Clock It: Hakeem Jeffries: 'Incremental Change Is Not Sufficient'",
      speaker: "Hakeem Jeffries", pronoun: "he",
    }],
  },
  rand_paul: {
    audit_spending: [{
      direction: "support",
      quote: "I'm big on auditing the fed you got to also audit the [Applause] Pentagon",
      video_id: "15vw_2DNPJU", t: 1419, date: "2016-01-06",
      show: "Town Hall Meeting in Exeter, NH", kind: "town hall",
      episode_title: "Rand Paul full speech and Q&A at Town Hall Meeting in Exeter, NH",
      speaker: "Rand Paul", pronoun: "he",
    }],
  },
  gavin_newsom: {
    gun_safety: [{
      direction: "support",
      quote: "I'm not anti-gun at all. I'm for just some gun safety common sense",
      video_id: "5BBq3Q_fHSU", t: 282, date: "2025-07-14",
      show: "Shawn Ryan Show", kind: "interview",
      episode_title: "Gavin Newsom - Governor of California | SRS #218",
      speaker: "Gavin Newsom", pronoun: "he",
    }],
    tough_on_crime: [{
      direction: "support",
      quote: "They're right about organized retail theft. They're right about these punks coming in and smashing and grabbing. Every single one of those sons of [ __ ] should be arrested.",
      video_id: "5BBq3Q_fHSU", t: 12870, date: "2025-07-14",
      show: "Shawn Ryan Show", kind: "interview",
      episode_title: "Gavin Newsom - Governor of California | SRS #218",
      speaker: "Gavin Newsom", pronoun: "he",
    }],
    public_schools: [{
      direction: "support",
      quote: "we created a brand new grade prek for all we're doing after school and summer school for all",
      video_id: "p-HRaKmK7Bk", t: 2371, date: "2023-11-30",
      show: "DeSantis vs. Newsom debate on Fox News (Hannity)", kind: "debate",
      episode_title: "DeSantis Newsom Full Debate Fox News 11/30/23",
      speaker: "Gavin Newsom", pronoun: "he",
    }],
  },
  fetterman: {
    snap_benefits: [{
      direction: "support",
      quote: "do you really want to play chicken with SNAP benefits for 42 million Americans? I refuse I refuse to do that.",
      video_id: "60rPRdsbr0M", t: 632, date: "2025-11-11",
      show: "The Free Press interview", kind: "interview",
      episode_title: "John Fetterman Speaks: Defying His Party on Israel, Zohran, Shutdown & More",
      speaker: "John Fetterman", pronoun: "he",
    }],
    rural_ag: [{
      direction: "support",
      quote: "I strongly disagree on going after a lot of the migrants that are important part of our economy in agriculture or in uh entertainment.",
      video_id: "60rPRdsbr0M", t: 2196, date: "2025-11-11",
      show: "The Free Press interview", kind: "interview",
      episode_title: "John Fetterman Speaks: Defying His Party on Israel, Zohran, Shutdown & More",
      speaker: "John Fetterman", pronoun: "he",
    }],
  },
  ron_desantis: {
    school_choice: [{
      direction: "support",
      quote: "the best thing for our school districts has been our choice initiative.",
      video_id: "7MButaTTZfo", t: 567, date: "2026-12-19",
      show: "Firing Line with Margaret Hoover (PBS)", kind: "interview",
      episode_title: "PBS Firing Line with Margaret Hoover: Ron DeSantis | Full Episode 12.18.26",
      speaker: "Ron DeSantis", pronoun: "he",
    }],
  },
  hawley: {
    rural_ag: [{
      direction: "support",
      quote: "AG coops were kind of a lifeblood of my family and of our family farms and so you know I just can't say enough good things about the role that local coops had to play",
      video_id: "fXg8UfyjBCs", t: 2023, date: "2020-04-18",
      show: "Greater Kansas City Chamber of Commerce: VIRTUAL Town Hall with Senator Josh Hawley", kind: "town hall",
      episode_title: "Greater Kansas City Chamber of Commerce: VIRTUAL Town Hall with Senator Josh Hawley",
      speaker: "Josh Hawley", pronoun: "he",
    }],
  },
};

export function timestampLink(q) {
  return `https://youtu.be/${q.video_id}?t=${q.t}`;
}

// The sentence appended to the card text — same wording as the curated extra
// quotes added by the AOC / Sanders YouTube sweeps.
export function quoteSentence(q) {
  return `On ${q.show}, ${longDate(q.date)}, ${q.pronoun || "they"} said, “${q.quote}”`;
}

// The sources-list entry, same shape as curated cards' sources[] entries.
export function quoteSource(q) {
  return {
    type: `${q.kind} (YouTube, ${q.show})`,
    label: `YouTube — ${q.speaker} | ${q.show}, ${shortDate(q.date)} (at ${fmtTs(q.t)})`,
    date: q.date,
    link: timestampLink(q),
    excerpt: `"${q.quote}"`,
  };
}

function sameLink(a, b) {
  const norm = (u) => String(u || "").replace(/^https?:\/\/(www\.)?/, "").replace("youtube.com/watch?v=", "youtu.be/").replace("&t=", "?t=");
  return norm(a) === norm(b);
}

// Append registered extra quotes onto one pipeline card. Returns a new card
// object when something was appended, otherwise the card unchanged.
export function appendExtraQuotes(pid, card, registry = LIVE_STANCE_EXTRA_QUOTES) {
  if (!card || typeof card !== "object" || !card.issueKey) return card;
  const list = registry && registry[pid] && registry[pid][card.issueKey];
  if (!Array.isArray(list) || !list.length) return card;
  let text = typeof card.text === "string" ? card.text : "";
  const sources = Array.isArray(card.sources) ? card.sources.slice() : [];
  let changed = false;
  for (const q of list) {
    if (!q || !q.quote) continue;
    // Never contradict the live card: a quote filed for the other side is skipped.
    if (q.direction && card.issueStance && q.direction !== card.issueStance) continue;
    const link = timestampLink(q);
    const sentence = quoteSentence(q);
    const haveSource = sources.some((s) => s && sameLink(s.link || s.url, link));
    const haveText = text.includes(sentence) || text.includes(`“${q.quote}”`);
    if (haveSource && haveText) continue;
    if (!haveText) text = text ? `${text.replace(/\s+$/, "")} ${sentence}` : sentence;
    if (!haveSource) sources.push(quoteSource(q));
    changed = true;
  }
  if (!changed) return card;
  return { ...card, text, sources };
}

// Apply to a GET /api/stated-positions body ({ cards: { pid: [card] }, ... }).
// Returns a new body; cards, keys and counts are otherwise identical. ?view=keys
// bodies (no cards) pass through untouched.
export function applyLiveStanceExtraQuotes(body, registry = LIVE_STANCE_EXTRA_QUOTES) {
  if (!body || typeof body !== "object" || !body.cards || typeof body.cards !== "object") return body;
  let touched = false;
  const cards = {};
  for (const pid of Object.keys(body.cards)) {
    const arr = body.cards[pid];
    if (!Array.isArray(arr) || !registry[pid]) { cards[pid] = arr; continue; }
    cards[pid] = arr.map((c) => {
      const n = appendExtraQuotes(pid, c, registry);
      if (n !== c) touched = true;
      return n;
    });
  }
  return touched ? { ...body, cards } : body;
}
