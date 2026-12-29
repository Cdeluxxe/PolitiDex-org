// Fails when two database migrations share a numeric prefix.
// Netlify's build validates netlify/database/migrations and rejects a duplicate
// migration number ("Duplicate migration number ..."), which fails the deploy.
// This check mirrors that rule: the leading digits of each migration name,
// compared after dropping leading zeros, must be unique across .sql files and
// migration directories.
import fs from "node:fs";
import { execFileSync } from "node:child_process";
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

// A branch can be cut before a higher-numbered migration lands on main.
// New migrations must sort after every migration currently on main.
function git(args) {
  return execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
}
const baseRef = process.env.MIGRATION_BASE_REF || "origin/main";
let baseEntries = null;
try {
  baseEntries = git(["ls-tree", "-z", baseRef, "--", "netlify/database/migrations/"]);
} catch {
  if (process.env.CI) {
    console.error("Cannot read " + baseRef + " to check migration order. Fetch the latest main branch and rerun.");
    process.exit(1);
  }
  console.warn("warning: cannot read " + baseRef + "; migration order was not checked");
}
if (baseEntries !== null) {
  const base = new Set();
  let highest = 0n;
  for (const entry of baseEntries.split("\0")) {
    if (!entry) continue;
    const tab = entry.indexOf("\t");
    const meta = entry.slice(0, tab).split(" ");
    const name = path.basename(entry.slice(tab + 1));
    const valid = meta[1] === "tree" ? DIR_PATTERN.test(name) : meta[1] === "blob" && FILE_PATTERN.test(name);
    if (!valid) continue;
    base.add(name);
    const n = BigInt(/^(\d+)_/.exec(name)[1]);
    if (n > highest) highest = n;
  }
  let failed = false;
  let added = 0;
  for (const [num, names] of byNumber) {
    for (const name of names) {
      if (base.has(name)) continue;
      added++;
      if (BigInt(num) <= highest) {
        console.error("Out-of-order migration " + name + ": new migrations must be numbered above " + highest + ", the highest migration on " + baseRef + ".");
        failed = true;
      }
    }
  }
  if (failed) process.exit(1);
  console.log("ok: " + added + " new migration(s), all ordered after " + baseRef);
}
