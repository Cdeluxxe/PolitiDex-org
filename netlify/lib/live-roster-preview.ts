// Identity only, from the same daily roster snapshot the browser loads.
type LivePerson = { n: string; o?: string; s?: string };
type LiveRoster = { people: Record<string, LivePerson>; slugs: Record<string, string> };

let cache: { origin: string; at: number; ttl: number; data: LiveRoster | null } | null = null;
let pending: { origin: string; promise: Promise<LiveRoster | null> } | null = null;

const tidy = (v: unknown, max: number): string =>
  typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "";
const slug = (v: string): string =>
  v.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");

export async function liveRoster(origin: string): Promise<LiveRoster | null> {
  const now = Date.now();
  if (cache && cache.origin === origin && now - cache.at < cache.ttl) return cache.data;
  if (pending && pending.origin === origin) return pending.promise;
  const promise = (async () => {
    let data: LiveRoster | null = null;
    try {
      const res = await fetch(origin + "/api/roster-index", {
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(2500),
      });
      if (res.ok) {
        const body: any = await res.json();
        if (body && body.docs && typeof body.docs === "object" && !Array.isArray(body.docs)) {
          const people: Record<string, LivePerson> = Object.create(null);
          const slugs: Record<string, string> = Object.create(null);
          for (const [id, d] of Object.entries<any>(body.docs)) {
            if (!d || typeof d !== "object" || !/^[A-Za-z0-9_]+$/.test(id)) continue;
            const n = tidy(d.name || d.fullName || d.displayName, 80);
            if (!n) continue;
            const p: LivePerson = { n };
            const o = tidy(d.office, 100).replace(/^[^\p{L}\p{N}]+/u, "");
            const s = tidy(d.state, 100);
            if (o) p.o = o;
            if (s) p.s = s;
            people[id] = p;
            const k = slug(n);
            slugs[k] = slugs[k] && slugs[k] !== id ? "" : id;
          }
          data = { people, slugs };
        }
      }
    } catch { data = null; }
    cache = { origin, at: Date.now(), ttl: data ? 5 * 60_000 : 15_000, data };
    return data;
  })().finally(() => { pending = null; });
  pending = { origin, promise };
  return promise;
}

export async function livePerson(origin: string, id: string): Promise<{ id: string; rec: LivePerson } | null> {
  const data = await liveRoster(origin);
  if (!data) return null;
  for (const k of [id, id.toLowerCase()]) {
    if (Object.prototype.hasOwnProperty.call(data.people, k)) return { id: k, rec: data.people[k] };
  }
  const byName = data.slugs[slug(id)];
  if (byName) return { id: byName, rec: data.people[byName] };
  return null;
}
