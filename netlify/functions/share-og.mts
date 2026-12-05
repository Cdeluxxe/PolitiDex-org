// /share-og — same path the Edge Function used to own. It now lives here
// because painting a 1200×630 PNG takes more than the 50 ms of CPU an Edge
// Function is allowed. The SVG renderer itself is unchanged and still answers
// when fm/format is not png.
//
// Both a v2 default export and a v1 `handler` are provided. The first deploy
// of this function failed with "D.handler is not a function" from Netlify's
// bootstrap, which calls `handler` rather than the default export.
import type { Config, Context, Handler } from "@netlify/functions";
import handleShareOg from "../edge-functions/share-og.ts";

export default async (req: Request, _context: Context): Promise<Response> => {
  return await handleShareOg(req);
};

export const handler: Handler = async (event) => {
  let url: URL;
  try {
    url = new URL(String(event.rawUrl || ""));
  } catch {
    const q = event.rawQuery
      || new URLSearchParams(event.queryStringParameters as Record<string, string> || {}).toString();
    url = new URL("https://politidex.fyi" + (event.path || "/share-og") + (q ? "?" + q : ""));
  }
  const res = await handleShareOg(new Request(url.toString(), { method: event.httpMethod || "GET" }));
  const buf = Buffer.from(await res.arrayBuffer());
  const headers: Record<string, string> = {};
  res.headers.forEach((value, key) => { headers[key] = value; });
  return {
    statusCode: res.status,
    headers,
    isBase64Encoded: true,
    body: buf.toString("base64"),
  };
};

export const config: Config = {
  path: "/share-og",
  method: ["GET", "HEAD"],
};
