// video-identity.mjs — who is speaking in a third-party YouTube video.
// Any uploader is allowed (podcasts, shows, interviews). The video is evidence
// only when its title names the politician and the video itself identifies
// them as the person speaking. Only their confidently attributed turns count.

export const fold = (s) => String(s || "")
  .normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
  .replace(/[’‘]/g, "'")
  .replace(/'s\b/g, "")
  .replace(/[^a-z0-9]+/g, " ").trim();

const SUFFIX = /^(?:jr|sr|ii|iii|iv|md|phd|esq)$/;
const OFFICE = "(?:rep|representative|sen|senator|congressman|congresswoman|congressperson|gov|governor|president|mayor|secretary|sec|judge|justice|attorney general|dr|doctor|delegate|commissioner|assemblyman|assemblywoman|chairman|chairwoman|chair|mr|mrs|ms)";

function nameVariants(name) {
  const raw = String(name || "");
  const nick = /["“(]([^"”)]+)["”)]/.exec(raw)?.[1] || "";
  const base = fold(raw.replace(/["“(][^"”)]+["”)]/g, " ")).split(" ").filter(Boolean);
  while (base.length > 1 && SUFFIX.test(base[base.length - 1])) base.pop();
  if (base.length < 2) return null;
  const firsts = [base[0], ...fold(nick).split(" ").filter(Boolean)];
  const last = base[base.length - 1];
  const middle = [...base.slice(1, -1), "[a-z]"];
  const surnames = [last];
  if (base.length > 2 && /^(?:van|von|de|del|der|la|le|di|da|st)$/.test(base[base.length - 2])) surnames.unshift(base.slice(-2).join(" "));
  return { firsts, last, middle, surnames };
}

/** First and last name, with the politician's middle name / initials allowed between them. */
export function fullNameIn(text, name) {
  const n = nameVariants(name);
  if (!n) return false;
  const t = " " + fold(text) + " ";
  return n.firsts.some((f) => new RegExp(" " + f + " (?:(?:" + n.middle.join("|") + ") )*" + n.last + " ").test(t));
}

/** Full name, or an office title followed by the surname ("Rep Massie"). */
export function namesPolitician(text, name) {
  if (fullNameIn(text, name)) return true;
  const n = nameVariants(name);
  if (!n) return false;
  const t = " " + fold(text) + " ";
  return n.surnames.some((s) => new RegExp(" " + OFFICE + " " + s + " ").test(t));
}

/** Does a spoken introduction or address refer to this politician? */
export function refersToPolitician(text, name) {
  const n = nameVariants(name);
  if (!n) return false;
  const t = " " + fold(text) + " ";
  return [...n.surnames, ...n.firsts].some((p) => p.length >= 2 && t.includes(" " + p + " "));
}

export function isThirdPartyVideo(src) {
  return src?.authenticity?.tier === "third_party" || /^third-party video \(/i.test(String(src?.source_type || ""));
}

export function isYouTubeLink(link) {
  try {
    const u = new URL(String(link || ""));
    return /^https?:$/.test(u.protocol) && /(?:^|\.)(?:youtube\.com|youtu\.be)$/.test(u.hostname.toLowerCase());
  } catch { return false; }
}

export const identityReviewKey = (videoId) => "review/" + videoId + ".json";

/** Check Gemini's identity evidence against the transcript it returned. */
export function confirmVideoIdentity({ identity, title = "", name = "", politician_id = "", segments = [] } = {}) {
  const fail = (reason) => ({ confirmed: false, politician_id, name, reason });
  if (!name) return fail("the politician's name is unknown");
  if (!namesPolitician(title, name)) return fail("the video title does not name " + name);
  if (!identity || identity.confirmed !== true) {
    const why = String(identity?.reason || "").replace(/\s+/g, " ").trim().slice(0, 300);
    return fail("the video does not confirm that " + name + " is speaking" + (why ? ": " + why : ""));
  }
  if (!fullNameIn(identity.identified_as, name)) return fail("the identified speaker is not " + name);
  const evidence = String(identity.evidence || "").replace(/\s+/g, " ").trim().slice(0, 600);
  const kind = identity.evidence_type;
  if (!evidence || (kind !== "spoken" && kind !== "on_screen")) return fail("no spoken or on-screen identification of " + name);
  if (kind === "spoken") {
    const all = " " + fold((segments || []).map((s) => s?.text || "").join(" ")) + " ";
    const needle = fold(evidence);
    if (!needle || !all.includes(" " + needle + " ")) return fail("the identification of " + name + " is not in the transcript");
    if (!refersToPolitician(evidence, name)) return fail("the identification in the transcript does not name " + name);
  } else if (!namesPolitician(evidence, name)) {
    return fail("the on-screen identification does not name " + name);
  }
  if (!(segments || []).some((s) => s?.own === true && !s.low && !s.unflagged && s.text)) {
    return fail("no words are confidently attributed to " + name);
  }
  return { confirmed: true, politician_id, name, metadata: "title", evidence_type: kind, evidence };
}

/** Is this stored confirmation valid for this politician? */
export function identityConfirmed(identity, pid) {
  return !!identity && identity.confirmed === true && (!pid || identity.politician_id === pid);
}

/** Hold a video for admin review. Nothing held here is published. */
export async function holdVideoForReview(store, { videoId, src = {}, title = "", channel = "", reason = "", at = new Date().toISOString() }, log = console.log) {
  const review = {
    video_id: videoId,
    status: "needs_review",
    politician_id: src.politician_id || null,
    url: "https://www.youtube.com/watch?v=" + videoId,
    title, channel, reason,
    source_type: src.source_type || null,
    ...(src.topic ? { topic: src.topic } : {}),
    held_at: at,
  };
  log(`video-identity: REVIEW ${src.politician_id || ""} ${review.url} — held for admin review, not published: ${reason}`);
  if (store) await store.setJSON(identityReviewKey(videoId), review);
  return review;
}
