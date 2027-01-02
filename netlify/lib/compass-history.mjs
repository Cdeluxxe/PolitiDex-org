// Compass chat history per signed-in account (/api/compass-history).
//
//   GET    → { messages, clearedAt }            the caller's own history
//   POST   → { messages: [...] }               merge new turns, returns merged history
//   DELETE → clear the caller's history
//
// The caller is identified only by a verified Firebase ID token. Anonymous
// Firebase sessions count as signed out and are refused: guests keep Compass
// history in their browser session only. Nothing here is keyed by IP or any
// other identifier, and a request can never name another account's uid.

export const MAX_MESSAGES = 200;
export const MAX_TEXT = 4000;
export const MAX_BODY_BYTES = 512 * 1024;
export const WRITE_LIMIT = 60; // POST/DELETE requests per window per account
export const WRITE_WINDOW_MS = 60 * 1000;

const SURFACES = new Set(["overlay", "page"]);
const ROLES = new Set(["user", "compass", "system"]);

const json = (body, status = 200, extra = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store", ...extra },
  });

const cleanText = (s) =>
  String(s ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/[\t ]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, MAX_TEXT);

const cleanId = (s) => {
  const v = String(s ?? "");
  return /^[A-Za-z0-9_-]{1,64}$/.test(v) ? v : "";
};

export function sanitizeMessages(input, now = Date.now()) {
  if (!Array.isArray(input)) return [];
  const out = [];
  for (const raw of input.slice(-MAX_MESSAGES * 2)) {
    if (!raw || typeof raw !== "object") continue;
    const id = cleanId(raw.id);
    const surface = String(raw.surface ?? "");
    const role = String(raw.role ?? "");
    const text = cleanText(raw.text);
    let at = Number(raw.at);
    if (!id || !SURFACES.has(surface) || !ROLES.has(role) || !text) continue;
    if (!Number.isFinite(at) || at <= 0) at = now;
    // A clock far in the future would pin a message forever; clamp it.
    if (at > now + 5 * 60 * 1000) at = now;
    out.push({ id, surface, role, text, at: Math.round(at) });
  }
  return out;
}

// Union by id, drop anything at or before the last clear, keep the newest MAX.
export function mergeMessages(stored, incoming, clearedAt) {
  const by = new Map();
  for (const m of [...stored, ...incoming]) {
    if (clearedAt && m.at <= clearedAt) continue;
    if (!by.has(m.id)) by.set(m.id, m);
  }
  const all = [...by.values()].sort((a, b) => a.at - b.at);
  return all.slice(-MAX_MESSAGES);
}

// Fixed window counter kept on the account's own row.
export function nextWriteWindow(row, now = Date.now()) {
  const start = row && row.windowStart ? row.windowStart : 0;
  if (!start || now - start >= WRITE_WINDOW_MS) return { windowStart: now, writeCount: 1, limited: false };
  const count = (row.writeCount || 0) + 1;
  return { windowStart: start, writeCount: count, limited: count > WRITE_LIMIT, retryAfter: Math.ceil((start + WRITE_WINDOW_MS - now) / 1000) };
}

export function createCompassHistoryHandler({ verifyUser, store, now = () => Date.now() }) {
  return async function handle(req) {
    const user = await verifyUser(req).catch(() => null);
    if (!user || user.isAnonymous || !user.uid) return json({ error: "sign_in_required" }, 401);
    const uid = user.uid;
    const method = req.method.toUpperCase();
    if (!["GET", "POST", "DELETE"].includes(method)) return json({ error: "method_not_allowed" }, 405);
    try {
      if (method === "GET") {
        const cur = await store.load(uid);
        return json({ messages: cur.messages, clearedAt: cur.clearedAt });
      }
      const t = now();
      const cur = await store.load(uid);
      const win = nextWriteWindow(cur, t);
      if (win.limited) return json({ error: "rate_limited" }, 429, { "retry-after": String(win.retryAfter || 1) });

      if (method === "DELETE") {
        await store.save(uid, { messages: [], clearedAt: t, windowStart: win.windowStart, writeCount: win.writeCount });
        return json({ messages: [], clearedAt: t });
      }

      const len = Number(req.headers.get("content-length") || 0);
      if (len > MAX_BODY_BYTES) return json({ error: "too_large" }, 413);
      const text = await req.text();
      if (text.length > MAX_BODY_BYTES) return json({ error: "too_large" }, 413);
      let body = {};
      try { body = JSON.parse(text || "{}"); } catch { body = {}; }
      const incoming = sanitizeMessages(body && body.messages, t);
      const messages = mergeMessages(cur.messages, incoming, cur.clearedAt);
      await store.save(uid, { messages, clearedAt: cur.clearedAt, windowStart: win.windowStart, writeCount: win.writeCount });
      return json({ messages, clearedAt: cur.clearedAt });
    } catch (e) {
      return json({ error: "history_unavailable" }, 503);
    }
  };
}
