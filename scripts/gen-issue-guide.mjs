import fs from 'node:fs';
const win = {};
const doc = { readyState:'complete', addEventListener(){}, querySelector(){return null}, querySelectorAll(){return []} };
new Function('window','document', fs.readFileSync('issue-scope.js','utf8'))(win, doc);
const P = win.PDXIssueScope;
const w2={}; new Function('window', fs.readFileSync('issue-subtopic-tree-data.js','utf8'))(w2);
const rows = w2.PDX_ISSUE_SUBTOPIC_DATA.rows;
const label = {}; rows.forEach(r => label[r[0]] = r[4]);
const out = {};
for (const r of rows) {
  const k = r[0];
  const s = P.SCOPE[k] || {};
  const e = { label: r[4], parent: r[1] || '', depth: r[2], core: label[r[5]] || r[5] };
  if (s.inn) e.inn = s.inn;
  else if (P.DEFS[k]) e.def = P.DEFS[k];
  if (s.out) e.out = s.out;
  if (s.pole) e.pole = s.pole;
  if (/_balance$/.test(k) && k !== 'gov_balance') e.nopole = 'balance';
  out[k] = e;
}
fs.writeFileSync('db/issue-guide.json', JSON.stringify({ _generatedBy: 'scripts/gen-issue-guide.mjs (from issue-scope.js + issue-subtopic-tree-data.js)', issues: out }));
console.log(Object.keys(out).length, fs.statSync('db/issue-guide.json').size);
