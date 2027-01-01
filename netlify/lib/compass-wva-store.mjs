// Per-request view of Word vs Action scores. Live rows replace the committed
// fallback for every Compass reader; concurrent requests never share a view.
import { AsyncLocalStorage } from "node:async_hooks";
import BASE from "../../db/compass-wva-scores.json" with { type: "json" };

const storage = new AsyncLocalStorage();

export function runWithCompassWva(loader, fn) {
  return storage.run({ loader, rows: new Map(), pending: new Map() }, fn);
}

export async function ensureLiveCompassWva(pid) {
  const ctx = storage.getStore();
  const id = String(pid || "").trim().toLowerCase();
  if (!ctx || !id) return;
  if (ctx.rows.has(id)) return;
  if (ctx.pending.has(id)) return ctx.pending.get(id);
  const p = (async () => {
    try {
      const row = await ctx.loader(id);
      // undefined means the live read failed: keep the committed fallback.
      // An empty object means the live profile has no published score.
      if (row !== undefined) ctx.rows.set(id, row);
    } catch (err) {
      console.warn("compass live Word vs Action unavailable:", id, String(err?.message || err));
    } finally {
      ctx.pending.delete(id);
    }
  })();
  ctx.pending.set(id, p);
  return p;
}

const basePeople = BASE.people || {};
const people = new Proxy(basePeople, {
  get(target, prop, receiver) {
    const ctx = storage.getStore();
    if (ctx && typeof prop === "string" && ctx.rows.has(prop)) return ctx.rows.get(prop);
    return Reflect.get(target, prop, receiver);
  },
  has(target, prop) {
    const ctx = storage.getStore();
    if (ctx && typeof prop === "string" && ctx.rows.has(prop)) return true;
    return Reflect.has(target, prop);
  },
  ownKeys(target) {
    const ctx = storage.getStore();
    const keys = Reflect.ownKeys(target);
    if (!ctx) return keys;
    return [...new Set([...keys, ...ctx.rows.keys()])];
  },
  getOwnPropertyDescriptor(target, prop) {
    const ctx = storage.getStore();
    if (ctx && typeof prop === "string" && ctx.rows.has(prop)) {
      return { value: ctx.rows.get(prop), writable: true, enumerable: true, configurable: true };
    }
    return Reflect.getOwnPropertyDescriptor(target, prop);
  },
});

export const COMPASS_WVA_VIEW = { ...BASE, people };
