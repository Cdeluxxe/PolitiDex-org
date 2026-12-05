// /share-og — same path the Edge Function used to own. It now lives here
// because painting a 1200×630 PNG takes more than the 50 ms of CPU an Edge
// Function is allowed. The SVG renderer itself is unchanged and still answers
// when fm/format is not png.
import type { Config, Context } from "@netlify/functions";
import * as shareOgMod from "../edge-functions/share-og.ts";

function renderFn(): (req: Request) => Promise<Response> {
  const mod: any = shareOgMod;
  const fn = (typeof mod.default === "function") ? mod.default
    : (mod.default && typeof mod.default.default === "function") ? mod.default.default
    : (typeof mod === "function") ? mod
    : null;
  if (!fn) throw new Error("share-og renderer did not export a function");
  return fn;
}

export default async (req: Request, _context: Context): Promise<Response> => {
  return await renderFn()(req);
};

export const config: Config = {
  path: "/share-og",
  method: ["GET", "HEAD"],
};
