import test from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS } from '../js/items.js';
import { Job, pack, unpack } from '../js/restore.js';
import { touches } from './helpers.mjs';

test('a part under another cannot be taken, and a part cannot go back onto nothing', () => {
  const job = new Job(ITEMS[0]);
  assert.equal(job.holdsDown('glass').id, 'cage');
  assert.equal(job.detach('glass'), false);
  for (const id of ['handle', 'cap', 'cage', 'glass']) assert.ok(job.detach(id));
  assert.equal(job.missingUnder('cap').id, 'cage');
  assert.equal(job.attach('cap'), false);
  assert.equal(job.detach(job.root), false);
});

test('sanding needs a brushed surface, painting a clean one', () => {
  const p = new Job(ITEMS[0]).byId.base, h = [...touches(p, 4, 8)][0];
  assert.equal(p.stamp('paint', h.point, h.normal, 0.2, { paint: 1 }).worked, 0);
  p.fill(1, 0);
  const r = p.stamp('sand', h.point, h.normal, 0.3, { power: 255 });
  assert.equal(r.worked, 0);
  p.fill(0, 255); p.fill(1, 255); p.measure();
  assert.ok(p.stamp('paint', h.point, h.normal, 0.2, { paint: 1 }).worked > 0);
});

test('a kept trace survives sanding and paint; one let go can be sanded away', () => {
  const job = new Job(ITEMS[0]), p = job.byId.base, spot = [job.item.trace.at, [0, 0, 1], 0.5];
  p.fill(0, 255); p.fill(1, 255); p.measure();
  for (let i = 0; i < 5; i++) p.stamp('sand', ...spot, { power: 255, keep: true });
  p.coat(2, true);
  assert.equal(job.outcome, 'kept');
  assert.ok(p.state.some((v, i) => i % 4 === 3 && v === 2), 'the coat went on around it');
  p.stamp('sand', ...spot, { power: 255, keep: false });
  assert.equal(job.outcome, 'gone');
});

test('saves survive a round trip and nonsense is ignored', () => {
  const job = new Job(ITEMS[2]);
  job.detach('funnel'); job.choice = 'erase';
  const p = job.byId.hull, h = [...touches(p, 4, 8)][0];
  p.stamp('brush', h.point, h.normal, 0.3, { power: 255 });
  const text = JSON.stringify(job.save()), back = new Job(ITEMS[2], JSON.parse(text));
  assert.ok(text.length < 200_000, `save is ${text.length} bytes`);
  assert.equal(back.attached.has('funnel'), false);
  assert.equal(back.choice, 'erase');
  assert.ok(Math.abs(back.byId.hull.brushed - p.brushed) < 0.05);
  assert.equal(unpack('not base64!', 16), null);
  assert.equal(unpack(pack(new Uint8Array(16)), 32), null);
  assert.equal(new Job(ITEMS[2], { off: ['deck', 'nope'], parts: { hull: 'x' }, choice: 'maybe' }).whole, true);
});

test('a part that is nearly done finishes on the next touch, wherever the last crumbs are', () => {
  const p = new Job(ITEMS[0]).byId.cap, hits = [...touches(p, 4, 8)];
  p.fill(0, 255, i => i % 40);
  p.measure();
  assert.ok(p.brushed > 0.88 && !p.clean);
  for (const h of hits) p.stamp('brush', h.point, h.normal, 0.1, { power: 255 });
  assert.ok(p.brushed > 0.999);
});
