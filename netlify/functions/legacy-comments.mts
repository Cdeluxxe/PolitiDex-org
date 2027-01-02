import type { Config } from "@netlify/functions";
import { handleLegacyComments } from "../lib/legacy-comments.mjs";

export default async (req: Request): Promise<Response> => handleLegacyComments(req);

export const config: Config = {
  path: ["/api/legacy-comments", "/api/legacy-comments/*"],
};
