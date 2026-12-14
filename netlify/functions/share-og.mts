// /share-og — same path the Edge Function used to own. It now lives here
// because painting a 1200×630 PNG takes more than the 50 ms of CPU an Edge
// Function is allowed. The SVG renderer itself is unchanged and still answers
// when fm/format is not png.
//
// This is a pure v2 Function: a default export and a config, and NO named
// `handler` export. A named `handler` makes Netlify treat the file as a legacy
// (Lambda-compatibility) function, and those carry a 4 KB limit on the site's
// environment variables that production's env vars exceed. v2 has no such limit.
import type { Config, Context } from "@netlify/functions";
import handleShareOg from "../edge-functions/share-og.ts";

export default async (req: Request, _context: Context): Promise<Response> => {
  return await handleShareOg(req);
};

export const config: Config = {
  path: "/share-og",
  method: ["GET", "HEAD"],
};
