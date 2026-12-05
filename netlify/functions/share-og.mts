// /share-og — same path the Edge Function used to own. It now lives here
// because painting a 1200×630 PNG takes more than the 50 ms of CPU an Edge
// Function is allowed. The SVG renderer itself is unchanged and still answers
// when fm/format is not png.
import type { Config } from "@netlify/functions";
import handler from "../edge-functions/share-og.ts";

export default handler;

export const config: Config = {
  path: "/share-og",
  method: ["GET", "HEAD"],
};
