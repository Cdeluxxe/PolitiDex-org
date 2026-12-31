#!/usr/bin/env node
// Copies the reviewed source of truth, db/bill-fine-print.json, to the public
// file the browser loader reads. db/ is not published. 
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = fs.readFileSync(path.join(root, 'db/bill-fine-print.json'), 'utf8');
JSON.parse(data);
fs.writeFileSync(path.join(root, 'bill-fine-print.json'), data);
console.log('bill-fine-print.json written');
