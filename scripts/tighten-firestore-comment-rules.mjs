#!/usr/bin/env node
// Rewrite an exported copy of the live Firebase Firestore rules so browsers can
// still read comments_v2 and change vote counts, but cannot create, edit or
// delete comment text. This script only writes a local file; it does not publish.
//
//   node scripts/tighten-firestore-comment-rules.mjs current.rules updated.rules
//
// Firestore combines rules with OR, so a broader rule that grants writes would
// override this restriction. The script refuses to produce output in that case.
import fs from 'node:fs';
import path from 'node:path';

const UPDATE_RULE = [
  "allow update: if request.resource.data.diff(resource.data).affectedKeys().hasOnly(['likes', 'dislikes'])",
  "  && request.resource.data.get('likes', 0) is int",
  "  && request.resource.data.get('dislikes', 0) is int",
  "  && request.resource.data.get('likes', 0) >= 0",
  "  && request.resource.data.get('dislikes', 0) >= 0",
  "  && (request.resource.data.get('likes', 0) - resource.data.get('likes', 0)) in [-1, 0, 1]",
  "  && (request.resource.data.get('dislikes', 0) - resource.data.get('dislikes', 0)) in [-1, 0, 1];",
];

const WRITE_METHODS = new Set(['write', 'create', 'update', 'delete']);
const READ_METHODS = new Set(['read', 'get', 'list']);

// Replace comments with spaces while keeping offsets and newlines.
function blankComments(src) {
  let out = '';
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (c === '"' || c === "'") {
      const q = c;
      out += c;
      while (++i < src.length) {
        out += src[i];
        if (src[i] === '\\' && i + 1 < src.length) { out += src[++i]; continue; }
        if (src[i] === q) break;
      }
    } else if (c === '/' && src[i + 1] === '/') {
      while (i < src.length && src[i] !== '\n') { out += ' '; i++; }
      if (i < src.length) out += '\n';
    } else if (c === '/' && src[i + 1] === '*') {
      while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) { out += src[i] === '\n' ? '\n' : ' '; i++; }
      if (i < src.length) { out += '  '; i++; }
    } else out += c;
  }
  return out;
}

function matchBlocks(clean) {
  const blocks = [];
  const start = /\bmatch\s+/g;
  let m;
  while ((m = start.exec(clean))) {
    let i = start.lastIndex;
    let pathEnd = i;
    for (; i < clean.length; i++) {
      if (clean[i] === '{') {
        const prev = clean[i - 1];
        // A wildcard is preceded by '/'; the block body follows whitespace.
        if (!/\s/.test(prev)) {
          const close = clean.indexOf('}', i);
          if (close < 0) throw new Error('Unclosed wildcard in match path.');
          i = close;
          pathEnd = i + 1;
          continue;
        }
        break;
      }
      if (!/\s/.test(clean[i])) pathEnd = i + 1;
    }
    if (clean[i] !== '{') throw new Error('Could not parse a match block.');
    let depth = 1, j = i + 1;
    for (; j < clean.length && depth; j++) {
      if (clean[j] === '{') depth++;
      else if (clean[j] === '}') depth--;
    }
    if (depth) throw new Error('Unclosed match block.');
    blocks.push({ path: clean.slice(start.lastIndex, pathEnd).trim(), start: m.index, open: i, close: j - 1 });
  }
  return blocks;
}

function fullPath(block, blocks) {
  return blocks
    .filter(b => b.open < block.open && b.close > block.close)
    .sort((a, b) => a.open - b.open)
    .map(b => b.path)
    .concat(block.path)
    .join('')
    .replace(/\/+/g, '/');
}

function permissions(clean, start, end) {
  const out = [];
  const re = /\ballow\s+([a-z, \t]+)\s*(?::\s*if\s+([\s\S]*?))?\s*;/g;
  const part = clean.slice(start, end);
  let m;
  while ((m = re.exec(part))) {
    out.push({
      methods: m[1].split(',').map(s => s.trim()).filter(Boolean),
      condition: m[2] == null ? null : m[2].trim(),
      start: start + m.index,
      end: start + m.index + m[0].length,
    });
  }
  return out;
}

export function tightenRules(src) {
  const clean = blankComments(src);
  const blocks = matchBlocks(clean);
  const base = '/databases/{database}/documents';
  const roots = blocks.filter(b => b.path === base);
  if (roots.length !== 1) throw new Error('Expected one match /databases/{database}/documents block.');
  const targets = [];

  for (const b of blocks) {
    const full = fullPath(b, blocks);
    if (!full.startsWith(base + '/')) continue;
    const rel = full.slice((base + '/').length);
    const segments = rel.split('/');
    const isTarget = segments.length === 2 && segments[0] === 'comments_v2' && /^\{[^}=]+\}$/.test(segments[1]);
    if (isTarget) { targets.push(b); continue; }

    const first = segments[0];
    const overlaps = first === 'comments_v2' || /^\{.+\}$/.test(first);
    if (!overlaps) continue;
    for (const p of permissions(clean, b.open + 1, b.close)) {
      // Only inspect permissions directly inside this block.
      const owner = blocks.filter(x => x.open < p.start && x.close > p.start).sort((x, y) => y.open - x.open)[0];
      if (owner !== b) continue;
      if (p.methods.some(x => WRITE_METHODS.has(x)) && p.condition !== 'false') {
        // A nested subcollection cannot grant access to the comments_v2 document
        // itself unless it uses a recursive wildcard.
        if (segments.length > 2 && !rel.includes('=**')) continue;
        throw new Error('A broader rule grants writes that apply to comments_v2: match ' + full + '. Narrow that rule first; Firestore combines matching rules with OR.');
      }
    }
  }

  if (targets.length > 1) throw new Error('More than one comments_v2 match block; combine them first.');
  const restriction = (ind) => [
    ind + '// New comments and chat messages are written by /api/legacy-comments after filtering.',
    ind + 'allow create, delete: if false;',
    ...UPDATE_RULE.map((l, i) => ind + (i ? '  ' : '') + l),
  ].join('\n');

  if (!targets.length) {
    throw new Error('No dedicated match /comments_v2/{id} block was found. Add one with the existing read condition before running this script, so reads are preserved.');
  }
  const t = targets[0];
  if (blocks.some(b => b !== t && b.open > t.open && b.close < t.close)) {
    throw new Error('The comments_v2 block contains nested matches; update it manually.');
  }
  let body = src.slice(t.open + 1, t.close);
  const perms = permissions(clean, t.open + 1, t.close);
  for (const p of perms.reverse()) {
    const reads = p.methods.filter(x => READ_METHODS.has(x));
    const replacement = reads.length
      ? 'allow ' + reads.join(', ') + (p.condition == null ? '' : ': if ' + p.condition) + ';'
      : '';
    body = body.slice(0, p.start - t.open - 1) + replacement + body.slice(p.end - t.open - 1);
  }
  const lineStart = src.lastIndexOf('\n', t.start) + 1;
  const baseIndent = (src.slice(lineStart, t.start).match(/^\s*/) || [''])[0];
  body = body.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trimEnd();
  body = body.replace(/\n\s*\/\/ New comments and chat messages[^\n]*/g, '');
  const result = src.slice(0, t.open + 1) + body + '\n' + restriction(baseIndent + '  ') + '\n' + baseIndent + src.slice(t.close);

  return result;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  const [, , input, output] = process.argv;
  if (!input || !output) {
    console.error('Usage: node scripts/tighten-firestore-comment-rules.mjs current.rules updated.rules');
    process.exit(2);
  }
  try {
    fs.writeFileSync(output, tightenRules(fs.readFileSync(input, 'utf8')));
    console.log('Wrote ' + output + '. Review it, then publish it in Firebase Console > Firestore Database > Rules.');
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
