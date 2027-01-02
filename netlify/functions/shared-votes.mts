import type { Config } from "@netlify/functions";
import { handleSharedVotes } from "../lib/shared-votes.mjs";

export default async (req: Request): Promise<Response> => handleSharedVotes(req);

export const config: Config = {
  path: ["/api/shared-votes"],
};
