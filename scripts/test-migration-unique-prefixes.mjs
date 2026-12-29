// Fails when two database migrations share a numeric prefix.
// Netlify's build validates netlify/database/migrations and rejects a duplicate
// migration number ("Duplicate migration number ..."), which fails the deploy.
// This check mirrors that rule: the leading digits of each migration name,
// compared after dropping leading zeros, must be unique across .sql files and
// migration directories.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dir = path.join(root, "netlify/database/migrations");
const DIR_PATTERN = /^\d+_[a-z0-9_-]+$/;
const FILE_PATTERN = /^\d+_[a-z0-9_-]+\.sql$/;

const byNumber = new Map();
for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
  const name = ent.name;
  const isMigration = ent.isDirectory() ? DIR_PATTERN.test(name) : ent.isFile() && FILE_PATTERN.test(name);
  if (!isMigration) continue;
  const key = /^(\d+)_/.exec(name)[1].replace(/^0+/, "") || "0";
  if (!byNumber.has(key)) byNumber.set(key, []);
  byNumber.get(key).push(name);
}

const dups = [...byNumber.entries()].filter(([, names]) => names.length > 1);
if (dups.length) {
  for (const [num, names] of dups) {
    console.error("Duplicate migration number " + num + ": " + names.sort().join(", "));
  }
  process.exit(1);
}
console.log("ok: " + byNumber.size + " migrations, every numeric prefix unique");
