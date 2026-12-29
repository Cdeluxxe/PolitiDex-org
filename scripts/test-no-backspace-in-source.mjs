// Guards against regex word boundaries (\b) being saved as literal backspace (0x08)
// or other raw backspace characters in shipped JS. Commit 4a2f9a88d did this and
// internal mapping notes leaked into the Formal Record.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
const files = execSync("git ls-files '*.js' '*.mjs'", { encoding: 'utf8' }).split('\n').filter(Boolean);
const bad = [];
for (const f of files) {
  let s; try { s = fs.readFileSync(f, 'utf8'); } catch { continue; }
  // backspace is never intentional in source; it is a mangled \\b
  const m = s.match(/\x08/);
  if (m) bad.push(`${f} (0x${m[0].charCodeAt(0).toString(16).padStart(2,'0')})`);
}
if (bad.length) { console.error('✗ raw backspace characters in source:\n  ' + bad.join('\n  ')); process.exit(1); }
console.log(`✓ no raw backspace characters in ${files.length} JS files`);
