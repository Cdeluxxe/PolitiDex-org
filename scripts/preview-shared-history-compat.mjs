// PR #2042's existing preview database already applied the shared-history
// migration under its original name. Production has not applied it, and must
// receive it as 20270101001164, after every migration already on main.
// Restore the original, byte-identical file only in this preview's build, and
// only when that preview database has already applied the original migration.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const OLD_NAME = "20270101001138_create_pdx_shared_history";
export const NEW_NAME = "20270101001164_create_pdx_shared_history";
const PREVIEW_BRANCH = "fix/compass-stress-test-dec29";

async function readApplied(name) {
  const { getDatabase } = await import("@netlify/database");
  const db = getDatabase();
  try {
    const exists = await db.pool.query("SELECT to_regclass('netlify.migrations') AS tracking");
    if (!exists.rows[0]?.tracking) return false;
    const result = await db.pool.query("SELECT 1 FROM netlify.migrations WHERE name = $1", [name]);
    return result.rows.length > 0;
  } finally {
    await db.pool.end();
  }
}

export async function preparePreviewMigrations({ root = DEFAULT_ROOT, env = process.env, query = readApplied, log = console.log } = {}) {
  // Netlify sets BRANCH to the Git reference it checks out, which can be
  // pull/2042/head for a deploy preview. HEAD contains the source branch name.
  const isTargetPreview = env.HEAD === PREVIEW_BRANCH ||
    (!env.HEAD && (env.BRANCH === PREVIEW_BRANCH || env.BRANCH === "pull/2042/head"));
  if (env.CONTEXT !== "deploy-preview" || !isTargetPreview) return "unchanged";

  const source = path.join(root, "netlify/database/preview-compat", OLD_NAME + ".sql");
  const target = path.join(root, "netlify/database/migrations", OLD_NAME + ".sql");

  let applied;
  try {
    applied = await query(OLD_NAME);
  } catch (e) {
    // Do not print connection details.
    const code = e && (e.code || e.name) ? String(e.code || e.name) : "unknown error";
    throw new Error("Could not read the preview database migration history (" + code + ").");
  }

  if (!applied) {
    log("Preview database has not applied " + OLD_NAME + "; using " + NEW_NAME + " only.");
    return "unchanged";
  }
  fs.copyFileSync(source, target);
  log("Preserved " + OLD_NAME + " for this preview because its database already applied it.");
  return "restored";
}

if (process.argv[1] && fs.realpathSync(path.resolve(process.argv[1])) === fileURLToPath(import.meta.url)) {
  preparePreviewMigrations().catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
}
