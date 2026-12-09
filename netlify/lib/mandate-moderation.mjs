// mandate-moderation.mjs — the "tell Colt, and let him hide it" half of the
// Mandate board. New ideas still go live the moment they are submitted; this
// module only (1) emails the curator about each one and (2) signs/verifies the
// one-tap hide link in that email.
//
// NO NEW INFRASTRUCTURE. It reuses what is already in the repo:
//   · Resend + the From address the digest already uses
//       RESEND_API_KEY, DIGEST_FROM_EMAIL           (already required by the digest)
//   · The curator address already in admin-auth.mjs (ADMIN_EMAILS[0]).
//       MANDATE_NOTIFY_EMAIL                         optional override for who is mailed
//   · The existing pdx_proposals.status column ("active" | "removed"). No migration.
//       MANDATE_HIDE_SECRET                          optional HMAC secret for hide links;
//                                                    falls back to DIGEST_UNSUB_SECRET, then
//                                                    RESEND_API_KEY (same precedent as the
//                                                    digest's unsubscribe token).
//
// SAFE BY DEFAULT: with no email key / From address configured, notify returns
// { sent: false, reason } and nothing else happens. Any failure (network, a
// Resend 4xx, a timeout) is caught and returned, never thrown, so a submission
// can never fail because an email did.
import crypto from "node:crypto";
import { ADMIN_EMAILS } from "./admin-auth.mjs";

const SITE_URL = "https://politidex.fyi";
const SEND_TIMEOUT_MS = 4000;

export function hideSecret(env = process.env) {
  return env.MANDATE_HIDE_SECRET || env.DIGEST_UNSUB_SECRET || env.RESEND_API_KEY || "";
}

// A stateless HMAC over the proposal id. The same token lets the curator hide
// OR restore that one proposal; it cannot touch any other row.
export function makeHideToken(id, env = process.env) {
  const secret = hideSecret(env);
  if (!secret) return "";
  return crypto.createHmac("sha256", secret).update(`mandate-moderate:${Number(id)}`).digest("base64url").slice(0, 32);
}

export function verifyHideToken(id, token, env = process.env) {
  const expected = makeHideToken(id, env);
  const given = String(token || "");
  if (!expected || !given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  try { return crypto.timingSafeEqual(a, b); } catch { return false; }
}

export function hideUrl(id, env = process.env, origin = SITE_URL) {
  const t = makeHideToken(id, env);
  return t ? `${origin}/api/mandate-proposals/${Number(id)}/hide?t=${encodeURIComponent(t)}` : "";
}

export function notifyAddress(env = process.env) {
  return String(env.MANDATE_NOTIFY_EMAIL || ADMIN_EMAILS[0] || "").trim();
}

export function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Subject + bodies for one new proposal. Everything user-typed is escaped in the
// HTML body and placed on its own line in the text body.
export function composeNotice(p, env = process.env) {
  const id = Number(p.id);
  const board = `${SITE_URL}/mandate#pp-card-${id}`;
  const hide = hideUrl(id, env);
  const title = String(p.title || "").replace(/\s+/g, " ").slice(0, 140);
  const links = [].concat(p.linkedPoliticianIds || [], p.linkedRaceIds || []).filter(Boolean);
  const text = [
    `New Mandate idea #${id} is live.`,
    "",
    `Title: ${title}`,
    `Category: ${p.category || "(none)"}`,
    `From: ${p.submitterName || "Anonymous"}`,
    links.length ? `Linked to: ${links.join(", ")}` : "",
    "",
    p.description || "",
    "",
    `View it: ${board}`,
    hide ? `Hide it (asks you to confirm first): ${hide}` : "Hide link unavailable: no signing secret is set.",
  ].filter((l, i, a) => l !== "" || a[i - 1] !== "").join("\n");
  const html =
    `<p><strong>New Mandate idea #${id} is live.</strong></p>` +
    `<p><strong>${esc(title)}</strong><br>Category: ${esc(p.category || "(none)")}<br>From: ${esc(p.submitterName || "Anonymous")}` +
    (links.length ? `<br>Linked to: ${esc(links.join(", "))}` : "") + `</p>` +
    `<p style="white-space:pre-wrap">${esc(p.description || "")}</p>` +
    `<p><a href="${esc(board)}">View it on the board</a>` +
    (hide ? ` &nbsp;·&nbsp; <a href="${esc(hide)}">Hide it</a> (you will be asked to confirm)` : "") + `</p>`;
  return { subject: `New Mandate idea #${id}: ${title}`.slice(0, 200), text, html };
}

// Never throws. `fetchImpl` is injectable for tests.
export async function notifyNewProposal(p, { env = process.env, fetchImpl = fetch } = {}) {
  try {
    const key = env.RESEND_API_KEY;
    const from = env.DIGEST_FROM_EMAIL;
    const to = notifyAddress(env);
    if (!key || !from || !to) return { sent: false, reason: "email not configured" };
    const msg = composeNotice(p, env);
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), SEND_TIMEOUT_MS);
    try {
      const res = await fetchImpl("https://api.resend.com/emails", {
        method: "POST",
        headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
        body: JSON.stringify({ from, to, subject: msg.subject, text: msg.text, html: msg.html }),
        signal: ctl.signal,
      });
      if (!res.ok) return { sent: false, reason: `provider status ${res.status}` };
      return { sent: true };
    } finally {
      clearTimeout(timer);
    }
  } catch (e) {
    return { sent: false, reason: e && e.name === "AbortError" ? "timeout" : "send error" };
  }
}

// The two small HTML pages behind the hide link. GET shows a confirm button
// (so an email scanner that opens the link cannot hide anything); POST acts.
export function moderationPage({ id, title, status, token, done }) {
  const hidden = status === "removed";
  const action = hidden ? "show" : "hide";
  const verb = hidden ? "Show it again" : "Hide it";
  const state = hidden ? "hidden from the board and from profiles" : "live on the board";
  const msg = done
    ? (hidden ? "Done. This idea is now hidden." : "Done. This idea is live again.")
    : `This idea is currently ${state}.`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">` +
    `<meta name="robots" content="noindex,nofollow"><title>Mandate idea #${Number(id)}</title></head>` +
    `<body style="font-family:system-ui,sans-serif;max-width:32rem;margin:2rem auto;padding:0 1rem;line-height:1.5">` +
    `<h1 style="font-size:1.2rem">Mandate idea #${Number(id)}</h1><p><strong>${esc(title)}</strong></p><p>${esc(msg)}</p>` +
    `<form method="post" action="/api/mandate-proposals/${Number(id)}/hide">` +
    `<input type="hidden" name="t" value="${esc(token)}"><input type="hidden" name="action" value="${action}">` +
    `<button type="submit" style="font-size:1rem;padding:.7rem 1.2rem">${verb}</button></form></body></html>`;
}
