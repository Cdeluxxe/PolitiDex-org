#!/usr/bin/env node
// Joined deletes, and OR-ed measure-lookup deletes, remove exactly the named (measure, issue) pairs. Any joined
// delete the reader does not fully understand stays unresolved.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { measureAddresses } from './vr-measure-addresses.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const FILES = [
  '20270101001080_exec_action_issue_mappings_no_weight.sql',
  '20270101001082_exec_wave25_unmap_routine_admin_orders.sql',
];
const removed = [
  ['Executive Order 14371', 'econ_workers'],
  ['Executive Order 14441', 'civil_service_control'],
  ['Executive Order 14444', 'econ_workers'],
];
const actual = measureAddresses(ROOT);
assert.deepEqual(actual.stats.unresolvedCorrections, []);
const all = (x) => [...x.published, ...x.refused];
assert.ok(all(actual).some((r) => r.number === removed[0][0]), 'EO 14371 is projected');
for (const [n, k] of removed) for (const r of all(actual)) {
  if (r.number === n) assert.ok(!r.issues.has(k), n + ' still maps ' + k);
}

const tmp = mkdtempSync(join(tmpdir(), 'pdx-joined-delete-'));
try {
  const dir = join(tmp, 'netlify', 'database', 'migrations');
  mkdirSync(dir, { recursive: true });
  const measures = [
    ['executive_order', 119, 'executive', 'Executive Order 14371'],
    ['executive_order', 119, 'executive', 'Executive Order 14441'],
    ['executive_order', 119, 'executive', 'Executive Order 14444'],
    ['executive_order', 119, 'executive', 'Executive Order 99999'],
    ['bill', 118, 'house', 'Executive Order 14371'],
    ['bill', 117, 'executive', 'Executive Order 14441'],
  ];
  const keys = ['econ_workers', 'civil_service_control', 'cut_spending'];
  const lines = [];
  measures.forEach(([type, congress, chamber, n], i) => {
    lines.push("INSERT INTO vr_measures (measure_type, congress, chamber, number, title) VALUES ('" +
      type + "', " + congress + ", '" + chamber + "', '" + n + "', 'Test " + i + "');");
    lines.push("SELECT id INTO mid" + i + " FROM vr_measures WHERE number = '" + n + "' AND congress = " + congress + ";");
    lines.push("INSERT INTO vr_measure_issues (measure_id, issue_key) VALUES " +
      keys.map((k) => "(mid" + i + ", '" + k + "')").join(", ") + ";");
  });
  const seed = lines.join(String.fromCharCode(10));
  writeFileSync(join(dir, '0001_seed.sql'), seed);
  const snapshot = () => Object.fromEntries(all(measureAddresses(tmp)).map((r) => [r.sitting + '|' + r.number, [...r.issues].sort()]));
  const before = snapshot();
  for (const v of Object.values(before)) assert.deepEqual(v, [...keys].sort());
  assert.equal(Object.keys(before).length, measures.length);

  for (const f of FILES) {
    const sql = readFileSync(join(ROOT, 'netlify', 'database', 'migrations', f), 'utf8');
    writeFileSync(join(dir, '0002_delete.sql'), sql);
    assert.deepEqual(measureAddresses(tmp).stats.unresolvedCorrections, [], f);
    const want = structuredClone(before);
    for (const [n, k] of removed) {
      if (f === FILES[1] && n === removed[0][0]) continue;
      want['119|' + n] = want['119|' + n].filter((x) => x !== k);
    }
    assert.deepEqual(snapshot(), want, f);

    // An extra condition we do not model must refuse the whole statement.
    const badLast = sql.lastIndexOf(");");
    for (const bad of [
      sql.slice(0, badLast + 1) + " AND mi.source_url = 'https://example.gov'" + sql.slice(badLast + 1),
      sql.replace("mi.measure_id = m.id", "mi.measure_id = m.other_id"),
      sql.replace(" OR (", " AND ("),
    ]) {
      assert.notEqual(bad, sql);
      writeFileSync(join(dir, '0002_delete.sql'), bad);
      assert.equal(measureAddresses(tmp).stats.unresolvedCorrections.length, 1, bad);
      assert.deepEqual(snapshot(), before);
    }
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
// The EO audit cleanup (20270101001090) writes the same kind of delete as OR-ed
// groups of a measure lookup and its issue key, with one group naming several
// keys through issue_key IN (…). Exactly those pairs go, and a group the reader
// does not fully understand leaves the statement unresolved.
{
  const tmp2 = mkdtempSync(join(tmpdir(), 'pdx-or-delete-'));
  try {
    const dir = join(tmp2, 'netlify', 'database', 'migrations');
    mkdirSync(dir, { recursive: true });
    const measures = [
      ['executive_order', 119, 'executive', 'Executive Order 14253'],
      ['executive_order', 119, 'executive', 'Executive Order 14213'],
      ['executive_order', 119, 'executive', 'Executive Order 14395'],
      ['executive_order', 119, 'executive', 'Executive Order 14408'],
      ['executive_order', 119, 'executive', 'Executive Order 99999'],
    ];
    const keys = ['trans_athletes', 'national_debt', 'medicaid', 'snap_benefits', 'child_care', 'lands_keep_public', 'gov_waste'];
    const lines = [];
    measures.forEach(([type, congress, chamber, n], i) => {
      lines.push("INSERT INTO vr_measures (measure_type, congress, chamber, number, title) VALUES ('" +
        type + "', " + congress + ", '" + chamber + "', '" + n + "', 'Test " + i + "');");
      lines.push("SELECT id INTO mid" + i + " FROM vr_measures WHERE number = '" + n + "' AND congress = " + congress + " AND chamber = '" + chamber + "';");
      lines.push("INSERT INTO vr_measure_issues (measure_id, issue_key) VALUES " +
        keys.map((k) => "(mid" + i + ", '" + k + "')").join(", ") + ";");
    });
    writeFileSync(join(dir, '0001_seed.sql'), lines.join('\n'));
    const snap = () => Object.fromEntries(all(measureAddresses(tmp2)).map((r) => [r.chamber + '|' + r.sitting + '|' + r.number, [...r.issues].sort()]));
    const before = snap();
    for (const v of Object.values(before)) assert.deepEqual(v, [...keys].sort());
    assert.equal(Object.keys(before).length, measures.length);

    const sql = readFileSync(join(ROOT, 'netlify', 'database', 'migrations', '20270101001090_eo_audit_cleanup_mismatches.sql'), 'utf8');
    writeFileSync(join(dir, '0002_delete.sql'), sql);
    assert.deepEqual(measureAddresses(tmp2).stats.unresolvedCorrections, []);
    const want = structuredClone(before);
    const drop = (id, ks) => { want[id] = want[id].filter((x) => !ks.includes(x)); };
    drop('executive|119|Executive Order 14253', ['trans_athletes']);
    drop('executive|119|Executive Order 14213', ['national_debt']);
    drop('executive|119|Executive Order 14395', ['medicaid', 'snap_benefits', 'child_care']);
    drop('executive|119|Executive Order 14408', ['lands_keep_public']);
    assert.deepEqual(snap(), want);

    for (const bad of [
      sql.replace("AND issue_key = 'national_debt'", "AND issue_key = 'national_debt' AND source_url = 'x'"),
      sql.replace("issue_key IN ('medicaid', 'snap_benefits', 'child_care')", "issue_key <> 'gov_waste'"),
      sql.replace("chamber = 'executive' AND number = 'Executive Order 14408'", "chamber = 'executive' OR number = 'Executive Order 14408'"),
    ]) {
      assert.notEqual(bad, sql);
      writeFileSync(join(dir, '0002_delete.sql'), bad);
      assert.equal(measureAddresses(tmp2).stats.unresolvedCorrections.length, 1, bad);
      assert.deepEqual(snap(), before);
    }
  } finally {
    rmSync(tmp2, { recursive: true, force: true });
  }
}
console.log('✓ joined mapping deletes: only the named pairs are removed');
