// GET /api/widget-feed — Public, read-only JSON feed for iOS (WidgetKit) and
// Android (AppWidgetProvider) home-screen widgets.
// Serves a daily featured politician from db/most-talked-about.json + formal
// record highlights from db/share-index.json, plus the latest ledger updates
// from db/roster-changes.json and db/congress-changes.json.
import type { Config } from "@netlify/functions";
import mostTalkedAbout from "../../db/most-talked-about.json" with { type: "json" };
import shareIndex from "../../db/share-index.json" with { type: "json" };
import rosterChanges from "../../db/roster-changes.json" with { type: "json" };
import congressChanges from "../../db/congress-changes.json" with { type: "json" };

const SITE = "https://politidex.fyi";

type SharePerson = { n?: string; o?: string; s?: string; p?: string };
type ShareRecordLine = { p?: string; i?: string; c?: string };

export function buildWidgetPayload(now = new Date()) {
  const people = ((shareIndex as { people?: Record<string, SharePerson> }).people) || {};
  const records = ((shareIndex as { personRecord?: Record<string, ShareRecordLine[]> }).personRecord) || {};
  const ranking = Array.isArray((mostTalkedAbout as { ranking?: unknown[] }).ranking)
    ? (mostTalkedAbout as { ranking: Array<{ pid?: string; name?: string; office?: string; party?: string; state?: string }> }).ranking
    : [];

  // Pick a daily featured politician from the top 10 most-talked-about profiles
  // who have formal record lines in share-index.json.
  const candidates = ranking.slice(0, 15).filter((r) => r && r.pid && people[r.pid]);
  const withRecords = candidates.filter((r) => r.pid && Array.isArray(records[r.pid]) && records[r.pid].length > 0);
  const pool = withRecords.length ? withRecords : candidates;
  const dayIndex = Math.floor(now.getTime() / 86400000);
  const picked = pool.length ? pool[dayIndex % pool.length] : null;

  const pid = picked?.pid || "mike_lee";
  const meta = people[pid] || {};
  const recLines = (records[pid] || []).slice(0, 2).map((line) => ({
    pattern: line.p || "",
    issue: line.i || "",
    counts: line.c || "",
  }));

  const featured = {
    pid,
    name: meta.n || picked?.name || "PolitiDex Ledger",
    office: meta.o || picked?.office || "",
    party: meta.p || picked?.party || "",
    state: meta.s || picked?.state || "",
    url: `${SITE}/p/${encodeURIComponent(pid)}`,
    headline: recLines[0]
      ? `${recLines[0].pattern} on ${recLines[0].issue}${recLines[0].counts ? " (" + recLines[0].counts + ")" : ""}`
      : "Primary-source Word vs Action ledger",
    highlights: recLines,
  };

  const updates: Array<{ date: string; kind: string; title: string; subtitle: string; url: string }> = [];

  const comm = Array.isArray((congressChanges as { committees?: unknown[] }).committees)
    ? (congressChanges as { committees: Array<{ date?: string; pid?: string; name?: string; committee?: string; change?: string }> }).committees
    : [];
  for (const c of comm.slice(0, 2)) {
    if (!c?.name) continue;
    updates.push({
      date: c.date || "",
      kind: "committee",
      title: `${c.name} ${c.change || "updated"} committee`,
      subtitle: c.committee || "",
      url: c.pid ? `${SITE}/p/${encodeURIComponent(c.pid)}` : `${SITE}/changes`,
    });
  }

  const seats = Array.isArray((rosterChanges as { changes?: unknown[] }).changes)
    ? (rosterChanges as { changes: Array<{ date?: string; pid?: string; name?: string; office?: string; stateName?: string; change?: string }> }).changes
    : [];
  for (const s of seats.slice(0, 2)) {
    if (!s?.name) continue;
    updates.push({
      date: s.date || "",
      kind: "roster",
      title: `${s.name} (${s.stateName || "Roster"})`,
      subtitle: `${s.office || "Seat"} · ${s.change || "updated"}`,
      url: s.pid ? `${SITE}/p/${encodeURIComponent(s.pid)}` : `${SITE}/changes`,
    });
  }

  return {
    brand: "PolitiDex",
    tagline: "Bound by Truth",
    updatedAt: now.toISOString(),
    nextRefreshSeconds: 3600,
    featured,
    ledgerUpdates: updates.slice(0, 3),
    deepLinks: {
      home: `${SITE}/`,
      compass: `${SITE}/compass`,
      changes: `${SITE}/changes`,
      tracker: `${SITE}/tracker`,
    },
  };
}

export async function handle(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, OPTIONS",
      },
    });
  }
  if (req.method !== "GET") {
    return new Response(JSON.stringify({ error: "method_not_allowed" }), { status: 405 });
  }
  const payload = buildWidgetPayload(new Date());
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=300, stale-while-revalidate=600",
      "Access-Control-Allow-Origin": "*",
    },
  });
}

export default handle;

export const config: Config = {
  path: "/api/widget-feed",
};
