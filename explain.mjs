// SPDX-License-Identifier: Apache-2.0
import { readFileSync } from 'node:fs';
import { solve } from './countback.js';
try {
  const snapshot = JSON.parse(readFileSync(process.argv[2] ?? new URL('report.json', import.meta.url), 'utf8'));
  console.log(JSON.stringify(solve(snapshot), null, 2));
} catch (error) {
  console.error('Input error:', error.message);
  process.exitCode = 1;
}
