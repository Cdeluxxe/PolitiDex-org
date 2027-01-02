import type { Config } from "@netlify/functions";
import { handleClaims } from "../lib/claims.mjs";

export default async (req: Request): Promise<Response> => handleClaims(req);

export const config: Config = {
  path: ["/api/claims", "/api/claims/*", "/api/submit-claim"],
};
