import test from 'node:test';
import assert from 'node:assert/strict';
import { Job } from '../js/restore.js';
import { raycast } from '../js/mesh.js';

// Points a player can touch: rays from all round, and from closer in, at one part held in the hand
export function* touches(part, turns = 40, grid = 26) {
  const { center: c, radius: R } = part.mesh, seen = new Set();
  for (let k = 0; k < turns; k++) {
    const y = 1 - 2 * (k + 0.5) / turns, a = k * 2.39996, s = Math.sqrt(1 - y * y), f = [Math.cos(a) * s, y, Math.sin(a) * s];
    const l = Math.hypot(f[2], f[0]) || 1, u = [f[2] / l, 0, -f[0] / l], v = [f[1] * u[2] - f[2] * u[1], f[2] * u[0] - f[0] * u[2], f[0] * u[1] - f[1] * u[0]];
    for (let i = 0; i < grid; i++) for (let j = 0; j < grid; j++) {
      const p = (i / (grid - 1) * 2 - 1) * R, q = (j / (grid - 1) * 2 - 1) * R;
      const hit = raycast(part.mesh, c.map((m, n) => m + f[n] * R * 3 + u[n] * p + v[n] * q), f.map(m => -m));
      if (!hit) continue;
      // One touch per small patch and direction is as good as a hundred
      const key = [...hit.point.map(m => Math.round(m / 0.05)), ...hit.normal.map(m => Math.round(m * 1.5))].join();
      if (!seen.has(key)) { seen.add(key); yield hit; }
    }
  }
}

export function checkItem(item) {
  const job = new Job(item);
  test(`${job.item.name}: every part can be brushed and sanded clean by hand`, () => {
    for (const p of job.parts) {
      for (const tool of ['brush', 'sand']) {
        for (const h of touches(p)) p.stamp(tool, h.point, h.normal, 0.1, { power: 255 });
      }
      assert.ok(p.clean, `${p.id}: brushed ${p.brushed.toFixed(2)}, sanded ${p.sanded.toFixed(2)}`);
    }
    assert.ok(job.found, 'the trace shows once its part is clean');
    assert.ok(job.ready);
    assert.equal(job.outcome, 'kept', 'cleaning alone never destroys the trace');
  });

  test(`${job.item.name}: comes apart completely and goes back together`, () => {
    const fresh = new Job(job.item);
    let guard = 0;
    while (fresh.attached.size > 1 && guard++ < 50) for (const p of fresh.parts) fresh.detach(p.id);
    assert.deepEqual([...fresh.attached], [fresh.root]);
    assert.equal(fresh.ready, false);
    guard = 0;
    while (!fresh.whole && guard++ < 50) for (const p of fresh.parts) fresh.attach(p.id);
    assert.ok(fresh.whole);
  });

  test(`${job.item.name}: the trace is there and has a story either way`, () => {
    const { trace, kept, gone, letter } = job.item, part = job.byId[trace.part];
    assert.ok(part.traceArea > 0.02, `trace area ${part.traceArea}`);
    assert.ok(new Set(trace.art.map(r => r.length)).size === 1, 'the drawing is a rectangle');
    assert.ok(kept.length && gone.length && letter.length);
  });
}
