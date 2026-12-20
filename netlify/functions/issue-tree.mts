// GET /api/issue-tree — PUBLIC, READ-ONLY.
// Serves the deep-root issue tree (canonical order + PDXIssueColors palette),
// optional bill-section hierarchy (?measureId=<int>), and two-lens rollup
// counts (?lens=per_bill|per_provision|both, optional ?issue=<key>).
// Purely read-only; never touches existing live scoring or voting-record routes.
import type { Config } from "@netlify/functions";
import { limitPublicRead } from "../lib/rate-limit.js";
import { publicCdnHeaders } from "../lib/public-cdn-cache.mjs";
import {
  loadIssueTree,
  loadBillSections,
  loadIssueRollup,
} from "../lib/issue-tree-db.mjs";

const json = (status: number, body: unknown, cache = "no-store") =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json",
      ...publicCdnHeaders({ status, body, cacheControl: cache, varyQuery: true }),
    },
  });

export default async (req: Request): Promise<Response> => {
  const limited = await limitPublicRead(req);
  if (limited) return limited;

  const url = new URL(req.url);
  const measureParam = url.searchParams.get("measureId");
  const lensParam = url.searchParams.get("lens");
  const issueParam = String(url.searchParams.get("issue") || "").trim();

  try {
    if (measureParam !== null) {
      const measureId = Number(measureParam);
      if (!Number.isInteger(measureId) || measureId <= 0) {
        return json(400, { error: "measureId must be a positive integer" });
      }
      const sections = await loadBillSections(measureId);
      return json(200, { measureId, sections }, "public, max-age=300");
    }

    if (lensParam !== null || issueParam) {
      const rollup = await loadIssueRollup({
        lens: lensParam || "both",
        issueKey: issueParam || undefined,
      });
      return json(200, rollup, "public, max-age=300");
    }

    const tree = await loadIssueTree();
    return json(200, tree, "public, max-age=600");
  } catch (e) {
    console.error("issue-tree read error:", e);
    return json(500, { error: "issue tree unavailable" });
  }
};

export const config: Config = {
  path: "/api/issue-tree",
  method: ["GET"],
};
