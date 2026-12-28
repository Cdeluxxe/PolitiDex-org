// primary-source-gate.mjs — primary-source-v1
// Stance evidence must be a primary source traceable to the politician:
// their own videos, official campaign / government sites, their own social
// posts, and official legislative or executive records. News and media
// articles, "in the news" reposts, letters to the editor, Wikipedia,
// Ballotpedia, voter guides and other reference pages are never stance
// sources, even when they quote the politician, and even as archived copies.

export const PRIMARY_SOURCE_VERSION = "primary-source-v1";

const NEWS_HOSTS = new Set("sltrib.com ksl.com deseret.com deseretnews.com standard.net heraldextra.com hjnews.com lehifreepress.com kuer.org stgeorgeutah.com cachevalleydaily.com utahnewsdispatch.com kpcw.org fox13now.com upr.org thehill.com pbs.org montanafreepress.org vpm.org etvnews.com nebraskaexaminer.com breitbart.com kutv.com cbsnews.com iowapublicradio.org kslnewsradio.com basinnow.com texastribune.org abc4.com northdakotamonitor.com sjrnews.com nhpr.org idahocapitalsun.com cnbc.com nbcnews.com foxnews.com parkrecord.com moabtimes.com southdakotasearchlight.com iowacapitaldispatch.com cnn.com ksltv.com mtpr.org nbcmontana.com wlox.com johnsoncountypost.com suntimes.com sanpetemessenger.com yahoo.com tooeleonline.com grist.org insiderutah.com keloland.com mainepublic.org thegazette.com thenevadaindependent.com nevadacurrent.com arkansasadvocate.com mississippifreepress.org nondoc.com kaxe.org arlnow.com shorthillssentinel.com mississippitoday.org cityandstateny.com rhodeislandcurrent.com eenews.net bridgemi.com newsweek.com time.com politico.com dailymontanan.com eastidahonews.com wusf.org bozemandailychronicle.com cowboystatedaily.com alaskabeacon.com bostonglobe.com floridapolitics.com wttw.com jewishinsider.com michiganadvance.com foreignpolicy.com theintercept.com indianacapitalchronicle.com opb.org vermontpublic.org calmatters.org chalkbeat.org spotlightpa.org politifact.com rollcall.com reuters.com apnews.com axios.com notus.org theepochtimes.com washingtonexaminer.com governing.com abqjournal.com usnews.com penncapital-star.com utahpolicy.com abcnews.go.com floridaphoenix.com cardinalnews.org coloradonewsline.com missouriindependent.com postandcourier.com washingtonpost.com seattletimes.com vtdigger.org pressherald.com bangordailynews.com civilbeat.org staradvertiser.com nytimes.com wsj.com usatoday.com nypost.com latimes.com bloomberg.com businessinsider.com huffpost.com huffingtonpost.com thedailybeast.com vox.com slate.com salon.com theatlantic.com newyorker.com npr.org bbc.com bbc.co.uk theguardian.com washingtontimes.com newsmax.com dailywire.com realclearpolitics.com propublica.org nationalreview.com motherjones.com msnbc.com msn.com forbes.com chicagotribune.com startribune.com inquirer.com post-gazette.com baltimoresun.com miamiherald.com denverpost.com dallasnews.com houstonchronicle.com sfchronicle.com sfgate.com gephardtdaily.com".split(/\s+/).filter(Boolean));

const REFERENCE_HOST = /(?:^|\.)(?:wikipedia\.org|wikimedia\.org|wikiwand\.com|ballotpedia\.org|votesmart\.org|opensecrets\.org|followthemoney\.org|influencewatch\.org|politicalgraveyard\.com|ontheissues\.org|govtrack\.us|vote411\.org|ivoterguide\.com|freedomvoterguide\.com|ballotready\.org|britannica\.com|cookpolitical\.com)$/;

const VIDEO_OR_SOCIAL = /(?:^|\.)(?:youtube\.com|youtu\.be|c-span\.org|cspan\.org|x\.com|twitter\.com|facebook\.com|instagram\.com|truthsocial\.com|bsky\.app|rumble\.com|vimeo\.com)$/;

const NEWS_LABEL = /(?:^|[.-])(?:news|tribune|gazette|herald|examiner|dispatch|chronicle)(?:[.-]|$)/i;

const IN_THE_NEWS_PATH = /(?:^|\/)(?:in[-_]?the[-_]?news|inthenews)(?:\/|$)/i;
const LETTER_PATH = /\/letters?-to-(?:the-)?editor(?:\/|$|[.?])/i;
const LETTER_TEXT = /\bletters?\s+to\s+the\s+editor\b/i;
const NEWS_TYPE = /\b(?:news\s+(?:article|report|story|coverage)|newspaper|quoted\s+in\s+news|in\s+the\s+news)\b/i;
const OWN_LABEL = /\b(?:campaign|official|personal|government)\b/i;

const OWN_KINDS = new Set(["member_site", "campaign_site", "legislature_member_page", "office_site", "record", "video", "agency_head", "discovery_match", "official_bio_site", "unverified_name"]);

function parseUrl(link) {
  try { return new URL(String(link)); } catch { return null; }
}

/** Unwrap archive wrappers (Wayback, archive.today) to the original address. */
export function unwrappedSourceUrl(link) {
  let cur = String(link || "").trim();
  for (let i = 0; i < 3; i++) {
    const u = parseUrl(cur);
    if (!u) return cur;
    const host = u.hostname.toLowerCase().replace(/\.$/, "");
    if (host === "web.archive.org" || host === "archive.org" || host.endsWith(".archive.org")) {
      const m = /\/web\/\d{4,14}(?:[a-z]{2}_)?\/(https?:\/\/.+)$/i.exec(u.pathname + u.search);
      if (!m) return cur;
      cur = m[1];
      continue;
    }
    if (/^(?:archive\.(?:ph|is|today|li|vn|fo|md))$/.test(host)) {
      const m = /\/(https?:\/\/.+)$/i.exec(u.pathname);
      if (!m) return cur;
      cur = m[1];
      continue;
    }
    return cur;
  }
  return cur;
}

function isGovHost(host) {
  return /(?:^|\.)gov$/.test(host) || /\.gov\./.test(host) || /(?:^|\.)mil$/.test(host);
}

export function isNewsOrMediaHost(host) {
  const h = String(host || "").toLowerCase().replace(/^www\d?\./, "");
  if (!h || isGovHost(h) || VIDEO_OR_SOCIAL.test(h)) return false;
  if (NEWS_HOSTS.has(h)) return true;
  const parts = h.split(".");
  for (let i = 1; i < parts.length - 1; i++) {
    if (NEWS_HOSTS.has(parts.slice(i).join("."))) return true;
  }
  // A "news." subdomain of the politician's own site (news.repstephanie.com) is
  // not a news outlet: judge the site by its own domain.
  const labels = h.split(".");
  if (labels.length > 2 && /^(?:news|media|press)$/.test(labels[0])) return NEWS_LABEL.test(labels.slice(1).join("."));
  return NEWS_LABEL.test(h);
}

export function isReferenceHost(host) {
  return REFERENCE_HOST.test(String(host || "").toLowerCase());
}

function bareHomepage(u) {
  const p = u.pathname || "/";
  if (!(p === "/" || p === "" || /^\/(?:index\.\w+|default\.aspx?|home)\/?$/i.test(p))) return false;
  if (u.search && !/^\?(?:utm_|fbclid)/i.test(u.search)) return false;
  return true;
}

function genericIndex(u) {
  const p = (u.pathname || "/").toLowerCase();
  // House / Senate releases addressed as /press-releases?ID=<guid> are one
  // specific release, not the listing.
  if (/[?&](?:id|documentid|releaseid|articleid)=[^&]+/i.test(u.search || "")) return false;
  if (/documentquery\.aspx$/i.test(p) && !/[?&]documentid=/i.test(u.search || "")) return true;
  if (/\/(?:press-releases?|news-releases?|news|media|newsroom|statements|press|releases|media-center|news-and-media)\/?$/i.test(p)) return true;
  if (/\/(?:newsroom|news|media)\/(?:press-releases?|news-releases?|releases?|press)\/?$/i.test(p)) return true;
  return false;
}

/**
 * Why this stance source is not a primary source, or "".
 * ownKind is the ownership kind when already known, so a politician's own
 * campaign or official homepage is kept (those pages are their own words).
 */
export function primarySourceRejection(args = {}, { ownKind = "" } = {}) {
  const link = String(args.link || args.sourceUrl || "").trim();
  const label = [args.sourceType, args.attribution, args.sourceLabel, args.title].filter(Boolean).join(" ");
  if (!link) return "missing source URL";
  const original = unwrappedSourceUrl(link);
  const u = parseUrl(original);
  if (!u || !/^https?:$/i.test(u.protocol)) return "missing source URL";
  const host = u.hostname.toLowerCase().replace(/^www\d?\./, "");
  let path = u.pathname || "";
  try { path = decodeURIComponent(path); } catch { /* keep raw */ }
  path = path.toLowerCase();

  // Videos of the politician speaking, and their own social posts, stay allowed.
  if (VIDEO_OR_SOCIAL.test(host)) return "";

  if (isReferenceHost(host)) return host + " is a reference, voter-guide or encyclopedia page, not a primary source";
  if (isNewsOrMediaHost(host)) {
    if (OWN_LABEL.test(label)) return "the source label (\"" + label.trim() + "\") does not match the news domain " + host;
    return host + " is a news or media site, not a primary source";
  }
  if (NEWS_TYPE.test(label) && !isGovHost(host)) return "the source is labeled as news or media (\"" + label.trim() + "\")";

  if (IN_THE_NEWS_PATH.test(path) || /\bin[- ]the[- ]news\b/i.test(label)) {
    return "an \"in the news\" repost is a news article, not a primary source";
  }
  if (LETTER_TEXT.test(label) || LETTER_PATH.test(path)) {
    return "a letter to the editor is not a primary source";
  }

  if (genericIndex(u)) return "a generic newsroom or press-release index is not a specific primary-source page";

  if (bareHomepage(u)) {
    // A politician's own campaign, personal or official homepage is their own
    // words (many campaign sites are a single page). Only a bare homepage that
    // is not theirs is rejected as a non-specific citation.
    const own = OWN_KINDS.has(ownKind) || isGovHost(host) || OWN_LABEL.test(label);
    if (!own) return "a bare homepage is not a specific primary-source page";
  }
  return "";
}
