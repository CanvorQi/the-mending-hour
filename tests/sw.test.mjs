import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);

test('service worker precaches every game file, and only files that exist', () => {
  const list = [...readFileSync(new URL('sw.js', root), 'utf8').match(/FILES = \[([\s\S]*?)\]/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
  for (const f of list) assert.ok(existsSync(new URL(f, root)), `${f} is listed but missing`);
  for (const f of readdirSync(new URL('js/', root))) assert.ok(list.includes('js/' + f), `js/${f} is not precached`);
});
