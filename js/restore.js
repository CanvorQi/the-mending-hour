// The rules of the bench: what a tool does to a surface, which part comes off when, and how it is saved.
import { Builder, noise } from './mesh.js';

export const PAINTS = [
  null, // bare: takes paint off again
  { name: 'Signal red', rgb: [0.74, 0.17, 0.13] }, { name: 'Marigold', rgb: [0.93, 0.63, 0.16] },
  { name: 'Cream', rgb: [0.95, 0.89, 0.74] }, { name: 'Bottle green', rgb: [0.12, 0.36, 0.25] },
  { name: 'Sea glass', rgb: [0.46, 0.72, 0.65] }, { name: 'Harbour blue', rgb: [0.14, 0.32, 0.55] },
  { name: 'Plum', rgb: [0.42, 0.2, 0.34] }, { name: 'Soot', rgb: [0.12, 0.12, 0.14] },
];
export const SIZES = [0.1, 0.17, 0.27];
const ENOUGH = 0.88; // the last crumbs fall off by themselves
const READY = 150;   // a layer this far gone lets the next tool through

export class Part {
  constructor(def, trace) {
    const b = new Builder();
    def.build(b);
    const m = this.mesh = b.finish(), N = m.W * m.H;
    this.def = def; this.id = def.id;
    this.base = new Uint8Array(N * 4);  // colour, metalness
    this.grime = new Uint8Array(N * 4); // rust, trace, noise
    this.state = new Uint8Array(N * 4); // brushed, sanded, trace worn off, paint
    this.dirty = true;
    this.area = 0; this.rustArea = 0; this.traceArea = 0;
    for (let n = 0; n < N; n++) {
      if (!m.known[n]) continue;
      const p = [m.pos[n * 3], m.pos[n * 3 + 1], m.pos[n * 3 + 2]], i = n * 4, w = m.weight[n];
      const col = def.decor?.(p) || [...def.color, def.metal];
      for (let k = 0; k < 4; k++) this.base[i + k] = Math.min(255, col[k] * 255);
      const mark = trace ? traceAt(trace, p, [m.nrm[n * 3], m.nrm[n * 3 + 1], m.nrm[n * 3 + 2]]) : -1;
      const patch = noise(p[0] * 3.1 + 7, p[1] * 3.1, p[2] * 3.1) * 0.7 + noise(p[0] * 11, p[1] * 11 + 3, p[2] * 11) * 0.3;
      const rusty = def.rust > 0 && (mark >= 0 || patch < 0.25 + def.rust * 0.5);
      this.grime[i] = rusty ? 255 : 0;
      this.grime[i + 1] = mark > 0 ? 255 : 0;
      this.grime[i + 2] = 255 * (noise(p[0] * 17, p[1] * 17, p[2] * 17) * 0.55 + noise(p[0] * 47, p[1] * 47, p[2] * 47) * 0.45);
      this.grime[i + 3] = 255;
      this.area += w;
      if (rusty) this.rustArea += w;
      if (mark > 0) this.traceArea += w;
    }
    this.measure();
  }

  // How far along each job is, 0 to 1
  measure() {
    const { state: s, grime: g, mesh: { weight } } = this;
    let brushed = 0, sanded = 0, worn = 0, covered = 0, seen = 0;
    for (let n = 0, i = 0; n < weight.length; n++, i += 4) {
      const w = weight[n];
      if (!w) continue;
      brushed += w * s[i];
      if (g[i]) sanded += w * s[i + 1];
      if (g[i + 1]) {
        worn += w * s[i + 2];
        if (s[i + 3]) covered += w;
        seen += w * (g[i] ? Math.min(s[i], s[i + 1]) : s[i]);
      }
    }
    const part = (v, all) => (all ? v / all / 255 : 1);
    this.brushed = part(brushed, this.area);
    this.sanded = part(sanded, this.rustArea);
    this.traceSeen = this.traceArea ? part(seen, this.traceArea) : 0;
    this.traceGone = this.traceArea ? Math.max(part(worn, this.traceArea), covered / this.traceArea) : 0;
    this.progress = (this.brushed * this.area + this.sanded * this.rustArea) / (this.area + this.rustArea);
    this.clean = this.brushed > 0.999 && this.sanded > 0.999;
  }

  fill(channel, value, only = () => true) {
    for (let i = 0; i < this.state.length; i += 4) if (only(i)) this.state[i + channel] = value;
    this.dirty = true;
  }

  bare(i) { return this.state[i] > READY && (!this.grime[i] || this.state[i + 1] > READY); }

  // Works on every texel within r of the point that faces the same way.
  // Returns what happened: worked (anything changed), blocked (another layer is in the way), done: 'brush' | 'sand' | 'trace'
  stamp(tool, point, normal, r, { power = 60, paint = 0, keep = true } = {}) {
    const { state: s, grime: g, mesh: { pos, nrm, known } } = this, r2 = r * r, was = this.traceGone;
    let worked = 0, blocked = 0;
    for (let n = 0, i = 0; n < known.length; n++, i += 4) {
      if (!known[n]) continue;
      const dx = pos[n * 3] - point[0], dy = pos[n * 3 + 1] - point[1], dz = pos[n * 3 + 2] - point[2], d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > r2 || nrm[n * 3] * normal[0] + nrm[n * 3 + 1] * normal[1] + nrm[n * 3 + 2] * normal[2] < 0.1) continue;
      const add = c => { const v = Math.min(255, s[i + c] + power * (1.3 - d2 / r2)); if (v !== s[i + c]) { s[i + c] = v; worked++; } };
      if (tool === 'brush') { if (s[i] < 255) add(0); }
      else if (tool === 'sand') {
        if (s[i] <= READY) { if (g[i]) blocked++; continue; }
        if (g[i] && s[i + 1] < 255) add(1);
        else if (g[i + 1] && !keep && s[i + 2] < 255) add(2);
        else if (s[i + 3] && !(g[i + 1] && keep)) { s[i + 3] = 0; worked++; }
      } else if (tool === 'paint') {
        if (!this.bare(i)) { blocked++; continue; }
        if (g[i + 1] && keep && paint) continue;
        if (s[i + 3] !== paint) { s[i + 3] = paint; worked++; }
      }
    }
    if (!worked) return { worked, blocked };
    this.dirty = true;
    this.measure();
    let done = null;
    if (this.brushed >= ENOUGH && this.brushed < 0.999) { this.fill(0, 255); done = 'brush'; }
    if (this.sanded >= ENOUGH && this.sanded < 0.999) { this.fill(1, 255); done = 'sand'; }
    if (tool === 'sand' && was < 0.75 && this.traceGone >= 0.75) { this.fill(2, 255, i => g[i + 1]); done = 'trace'; }
    if (done) this.measure();
    return { worked, blocked, done };
  }

  // One coat over everything that is ready for it
  coat(paint, keep) {
    this.fill(3, paint, i => this.bare(i) && !(keep && paint && this.grime[i + 1]));
    this.measure();
  }
}

// -1 outside the picture, 0 on empty ground, 1 on a line
function traceAt({ at, u, v, cell, art }, p, n) {
  const rel = p.map((k, i) => k - at[i]), on = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const face = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; // u to the right, v down: this points into the surface
  if (on(n, face) > -0.35 || Math.abs(on(rel, face)) > 0.3) return -1;
  const x = on(rel, u) / cell + art[0].length / 2, y = on(rel, v) / cell + art.length / 2;
  if (x < -1.5 || y < -1.5 || x > art[0].length + 1.5 || y > art.length + 1.5) return -1;
  return art[Math.floor(y)]?.[Math.floor(x)] === '#' ? 1 : 0;
}

export class Job {
  constructor(item, saved) {
    this.item = item;
    this.parts = item.parts.map(d => new Part(d, item.trace.part === d.id ? item.trace : null));
    this.byId = Object.fromEntries(this.parts.map(p => [p.id, p]));
    this.attached = new Set(this.parts.map(p => p.id));
    this.root = this.parts[0].id;
    this.choice = null; // null until the trace is found, then 'keep' or 'erase'
    if (saved) this.load(saved);
  }

  get keep() { return this.choice !== 'erase'; }
  get found() { return this.byId[this.item.trace.part].traceSeen > 0.7; }
  get outcome() { return this.byId[this.item.trace.part].traceGone > 0.5 ? 'gone' : 'kept'; }
  get progress() { return this.parts.reduce((s, p) => s + p.progress, 0) / this.parts.length; }
  get whole() { return this.attached.size === this.parts.length; }
  get ready() { return this.whole && this.parts.every(p => p.clean); }

  // The part that has to move first, or null when the way is free
  holdsDown(id) { return this.parts.find(p => this.attached.has(p.id) && p.def.on?.includes(id)) || null; }
  missingUnder(id) { return this.parts.find(p => !this.attached.has(p.id) && this.byId[id].def.on?.includes(p.id)) || null; }

  detach(id) {
    if (id === this.root || !this.attached.has(id) || this.holdsDown(id)) return false;
    return this.attached.delete(id);
  }

  attach(id) {
    if (this.attached.has(id) || this.missingUnder(id)) return false;
    this.attached.add(id);
    return true;
  }

  save() {
    return { off: this.parts.filter(p => !this.attached.has(p.id)).map(p => p.id), choice: this.choice, parts: Object.fromEntries(this.parts.map(p => [p.id, pack(p.state)])) };
  }

  load(saved) {
    for (const p of this.parts) {
      const state = saved.parts?.[p.id] && unpack(saved.parts[p.id], p.state.length);
      if (state) { p.state.set(state); p.dirty = true; p.measure(); }
    }
    // Only accept an order the player could have reached
    for (let i = 0; i < this.parts.length; i++) for (const id of saved.off || []) if (this.byId[id]) this.detach(id);
    this.choice = ['keep', 'erase'].includes(saved.choice) ? saved.choice : null;
  }
}

// Sixteen steps per channel, run-length encoded one channel at a time
export function pack(state) {
  const out = [];
  for (let c = 0; c < 4; c++) {
    let run = 0, last = -1;
    for (let i = c; i < state.length; i += 4) {
      const v = c === 3 ? state[i] : state[i] >> 4;
      if (v === last && run < 255) { run++; continue; }
      if (run) out.push(last, run);
      last = v; run = 1;
    }
    out.push(last, run);
  }
  let s = '';
  for (const b of out) s += String.fromCharCode(b);
  return btoa(s);
}

export function unpack(text, length) {
  try {
    const s = atob(text), flat = new Uint8Array(length), quarter = length / 4;
    let k = 0;
    for (let i = 0; i < s.length; i += 2) {
      const v = s.charCodeAt(i);
      for (let run = s.charCodeAt(i + 1); run > 0; run--, k++) {
        if (k >= length) return null;
        const c = Math.floor(k / quarter);
        flat[(k % quarter) * 4 + c] = c === 3 ? (v < PAINTS.length ? v : 0) : Math.min(15, v) * 17;
      }
    }
    return k === length ? flat : null;
  } catch { return null; }
}
