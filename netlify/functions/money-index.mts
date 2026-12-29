// GET /api/money-index?tab=funding|wealth|lobbying
// Public index for /money. Reads committed db/money-index.json on the server,
// overlays current-cycle OpenFEC engine totals when those are newer, and reads
// LDA lobbying records from the database and bill-lobbying blobs.
// The browser never requests /db/.
import type { Config } from "@netlify/functions";
import indexFile from "../../db/money-index.json" with { type: "json" };
import shareIndex from "../../db/share-index.json" with { type: "json" };
import { db } from "../../db/index.js";
import { pdxFecMoney, pdxLdaLobbying } from "../../db/schema.js";
import { isRecord, servedFec } from "../lib/fec-engine-core.mjs";
import { servedLobbying } from "../lib/lda-core.mjs";
import { getStore } from "@netlify/blobs";
import { STORE_NAME, INDEX_KEY, recordKey, isBillLobbyingRecord } from "../lib/lda-bill-core.mjs";
import { limitPublicRead } from "../lib/rate-limit.js";
import { publicCdnHeaders } from "../lib/public-cdn-cache.mjs";

const json = (status: number, body: unknown, cache = "public, max-age=300") =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...publicCdnHeaders({ status, body, cacheControl: cache, varyQuery: true }) },
  });

type Row = Record<string, any>;

async function overlayLiveFec(rows: Row[]): Promise<{ rows: Row[]; live: number }> {
  let live = 0;
  try {
    const stored = await db.select({ pid: pdxFecMoney.pid, record: pdxFecMoney.record }).from(pdxFecMoney);
    const byPid = new Map<string, any>();
    for (const r of stored) {
      const rec = servedFec(r.record);
      if (rec && isRecord(rec)) byPid.set(r.pid, rec);
    }
    const out = rows.map((row) => {
      const rec = byPid.get(row.pid);
      if (!rec || !rec.totals || typeof rec.totals.raised !== "number" || !(rec.totals.raised > 0)) return row;
      const liveCycle = Number(rec.cycle || 0);
      const haveCycle = Number(row.raisedCycle || 0);
      if (row.raisedSource === "hand-reviewed" && row.raised > rec.totals.raised * 2) return row;
      if (haveCycle && liveCycle && liveCycle < haveCycle) return row;
      live++;
      const from = rec.totals.from || {};
      const pac = typeof from.pacs === "number" ? from.pacs : row.pac;
      const sameCycle = String(rec.cycle || "") === String(row.raisedCycle || "");
      const small = sameCycle ? row.smallDollar : null;
      const raised = rec.totals.raised;
      return {
        ...row,
        raised,
        raisedCycle: rec.cycle == null ? row.raisedCycle : String(rec.cycle),
        raisedSource: "fec-engine",
        cashOnHand: typeof rec.totals.cashOnHand === "number" ? rec.totals.cashOnHand : row.cashOnHand,
        pac,
        smallDollar: small,
        pacShare: raised > 0 && pac != null ? pac / raised : null,
        smallShare: raised > 0 && small != null ? small / raised : null,
        coverageEnd: rec.coverageEnd || row.coverageEnd,
        source: (rec.sources && (rec.sources.candidate || rec.sources.receipts)) || row.source,
      };
    });
    return { rows: out, live };
  } catch (e: any) {
    console.log("money-index: fec engine unavailable (" + (e?.message || e) + ")");
    return { rows, live: 0 };
  }
}

async function lobbyingPeople(): Promise<{ people: Row[]; checked: number; withReports: number; asOfMin: string | null; asOfMax: string | null; error: string | null }> {
  try {
    const stored = await db.select({ pid: pdxLdaLobbying.pid, record: pdxLdaLobbying.record, asOf: pdxLdaLobbying.asOf }).from(pdxLdaLobbying);
    const share = (indexFile as any);
    const people: Row[] = [];
    let checked = 0;
    let asOfMin: string | null = null;
    let asOfMax: string | null = null;
    const meta = new Map<string, Row>();
    for (const row of [...(share.funding || []), ...(share.wealth || [])]) if (!meta.has(row.pid)) meta.set(row.pid, row);
    const roster = ((shareIndex as any).people || {}) as Record<string, any>;
    const partyWord = (p: string) => p === "D" ? "Democrat" : p === "R" ? "Republican" : p === "I" ? "Independent" : (p || "");
    for (const r of stored) {
      const rec = servedLobbying(r.record);
      if (!rec) continue;
      checked++;
      const asOf = rec.asOf || (r.asOf ? new Date(r.asOf).toISOString() : null);
      if (asOf) {
        if (!asOfMin || asOf < asOfMin) asOfMin = asOf;
        if (!asOfMax || asOf > asOfMax) asOfMax = asOf;
      }
      if (!(rec.reports > 0)) continue;
      const m = meta.get(r.pid) || {};
      const sp = roster[r.pid] || {};
      people.push({
        pid: r.pid,
        name: m.name || sp.n || r.pid,
        office: m.office || sp.o || "",
        level: m.level || "other",
        state: m.state || sp.s || "",
        party: m.party || partyWord(sp.p || ""),
        reports: rec.reports,
        cycle: rec.cycle || "",
        clients: (rec.clients || []).slice(0, 5),
        issues: (rec.issues || []).slice(0, 5),
        amounts: !!rec.amounts,
        asOf,
        search: rec.search || "",
        latest: rec.latest || null,
      });
    }
    people.sort((a, b) => b.reports - a.reports || String(a.name).localeCompare(String(b.name)));
    return { people, checked, withReports: people.length, asOfMin, asOfMax, error: null };
  } catch (e: any) {
    console.log("money-index: lobbying unavailable (" + (e?.message || e) + ")");
    return { people: [], checked: 0, withReports: 0, asOfMin: null, asOfMax: null, error: "Lobbying records could not be read." };
  }
}

async function lobbyingBills(): Promise<{ bills: Row[]; indexed: number; withReports: number; asOfMin: string | null; asOfMax: string | null; error: string | null }> {
  try {
    const store = getStore(STORE_NAME);
    const index: any = (await store.get(INDEX_KEY, { type: "json" })) || { bills: {} };
    const entries = Object.entries(index.bills || {}) as [string, any][];
    const bills: Row[] = [];
    let asOfMin: string | null = null;
    let asOfMax: string | null = null;
    const wanted = entries.filter(([, st]) => st && Number(st.reports) > 0);
    const chunk = 20;
    for (let i = 0; i < wanted.length; i += chunk) {
      const slice = wanted.slice(i, i + chunk);
      const got = await Promise.all(slice.map(async ([key, st]) => {
        const m = /^us\/(\d{1,3})\/(.+)$/.exec(key);
        if (!m) return null;
        let number = m[2];
        try { number = decodeURIComponent(m[2]); } catch {}
        let rec: any = null;
        try { rec = await store.get(recordKey(m[1], number), { type: "json" }); } catch { rec = null; }
        const ok = rec && isBillLobbyingRecord(rec);
        const asOf = (ok && rec.asOf) || st.asOf || null;
        if (asOf) {
          if (!asOfMin || asOf < asOfMin) asOfMin = asOf;
          if (!asOfMax || asOf > asOfMax) asOfMax = asOf;
        }
        return {
          billId: m[1] + "|" + number,
          congress: m[1],
          number,
          href: "/b/" + encodeURIComponent(m[1]) + "/" + encodeURIComponent(number),
          reports: ok ? rec.reports : Number(st.reports) || 0,
          clients: ok ? rec.clients : null,
          partial: ok ? !!rec.partial : !!st.partial,
          asOf,
          quarters: ok ? rec.quarters || [] : [],
          topClients: ok ? (rec.rows || []).slice(0, 3).map((r: any) => r.client).filter(Boolean) : [],
        };
      }));
      for (const b of got) if (b && b.reports > 0) bills.push(b);
    }
    bills.sort((a, b) => b.reports - a.reports || (b.clients || 0) - (a.clients || 0) || String(a.number).localeCompare(String(b.number)));
    return { bills, indexed: entries.length, withReports: bills.length, asOfMin, asOfMax, error: null };
  } catch (e: any) {
    console.log("money-index: bill lobbying unavailable (" + (e?.message || e) + ")");
    return { bills: [], indexed: 0, withReports: 0, asOfMin: null, asOfMax: null, error: "Bill lobbying records could not be read." };
  }
}

export default async (req: Request): Promise<Response> => {
  const limited = await limitPublicRead(req);
  if (limited) return limited;
  const url = new URL(req.url);
  const tab = String(url.searchParams.get("tab") || "funding");
  const base = indexFile as any;
  if (tab === "wealth") {
    return json(200, { tab, rows: base.wealth || [], count: (base.wealth || []).length });
  }
  if (tab === "lobbying") {
    const [people, bills] = await Promise.all([lobbyingPeople(), lobbyingBills()]);
    return json(200, { tab, people, bills });
  }
  const over = await overlayLiveFec(base.funding || []);
  return json(200, {
    tab: "funding",
    asOf: base.fundingAsOf || null,
    rows: over.rows,
    count: over.rows.length,
    liveOverlay: over.live,
  });
};

export const config: Config = {
  path: ["/api/money-index"],
  method: ["GET"],
};
