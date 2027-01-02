// Keeps the admin dashboard counts ready even when nobody has opened /admin recently.
import type { Config } from "@netlify/functions";
import { openDashboardCache, requestDashboardRefresh } from "../lib/admin-dashboard-cache.mjs";

export default async (): Promise<void> => {
  const req = new Request(process.env.URL || "https://politidex.fyi");
  const store = openDashboardCache();
  await Promise.all(["summary", "votes"].map((group) => requestDashboardRefresh(req, "production", group, store)));
};

export const config: Config = {
  schedule: "3-59/10 * * * *",
};
