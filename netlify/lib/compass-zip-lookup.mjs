// Compass ZIP → reps lookup (server side).
// ZIP → city/state via zippopotam.us, ZIP centroid → congressional district via
// the Census TIGERweb 119th Congressional Districts layer, then state + district
// → sitting U.S. Senators and House member from db/federal-reps-by-district.json
// (built from the repo's own federal member map and roster district data).
// Every network step has a short timeout and fails soft: a partial answer
// (state only, or nothing) is returned rather than throwing.

import federal from "../../db/federal-reps-by-district.json" with { type: "json" };

const zipCache = new Map();

async function getJson(url, timeoutMs, fetchImpl) {
  const ctrl = typeof AbortController === "function" ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
  try {
    const res = await fetchImpl(url, { signal: ctrl ? ctrl.signal : undefined, headers: { accept: "application/json" } });
    if (!res || !res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export function repsForSeat(stateAbbr, district, members = federal.members) {
  const st = String(stateAbbr || "").toUpperCase();
  const out = [];
  for (const m of members) {
    if (m.state !== st) continue;
    if (m.role === "senator") out.push({ id: m.id, name: m.name, seat: "U.S. Senator", party: m.party, state: st });
  }
  if (district !== null && district !== undefined) {
    const d = Number(district);
    for (const m of members) {
      if (m.state === st && m.role === "representative" && Number(m.district) === d) {
        const label = d === 0 ? st + "-AL" : st + "-" + String(d).padStart(2, "0");
        out.push({ id: m.id, name: m.name, seat: "U.S. Representative (" + label + ")", party: m.party, state: st, district: d });
      }
    }
  }
  return out;
}

export async function lookupZipReps(zip, opts = {}) {
  const z = String(zip || "").trim();
  if (!/^\d{5}$/.test(z)) return null;
  if (zipCache.has(z)) return zipCache.get(z);
  const fetchImpl = opts.fetch || (typeof fetch === "function" ? fetch : null);
  if (!fetchImpl) return null;
  const timeoutMs = opts.timeoutMs || 2500;

  const place = await getJson("https://api.zippopotam.us/us/" + z, timeoutMs, fetchImpl);
  const p = place && Array.isArray(place.places) ? place.places[0] : null;
  if (!p) return null;
  const stateAbbr = String(p["state abbreviation"] || "").toUpperCase();
  const lat = Number(p.latitude);
  const lng = Number(p.longitude);
  const loc = {
    zip: z,
    city: p["place name"] || "",
    state: p.state || "",
    stateAbbr,
    congressionalDistrict: null,
    reps: [],
  };

  let district = null;
  if (Number.isFinite(lat) && Number.isFinite(lng)) {
    const geom = encodeURIComponent(lng + "," + lat);
    const url =
      "https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/Legislative/MapServer/8/query" +
      "?geometry=" + geom +
      "&geometryType=esriGeometryPoint&inSR=4326&spatialRel=esriSpatialRelIntersects" +
      "&outFields=CD119,STATE&returnGeometry=false&f=json";
    const t = await getJson(url, timeoutMs, fetchImpl);
    const a = t && Array.isArray(t.features) && t.features[0] ? t.features[0].attributes : null;
    if (a && a.CD119 != null && /^\d+$/.test(String(a.CD119))) {
      district = parseInt(String(a.CD119), 10);
      if (district === 98 || district === 99) district = 0; // at-large encodings
    }
  }
  if (district !== null) {
    loc.congressionalDistrict = district === 0 ? stateAbbr + "-AL" : stateAbbr + "-" + String(district).padStart(2, "0");
  }
  loc.reps = repsForSeat(stateAbbr, district);
  zipCache.set(z, loc);
  return loc;
}
