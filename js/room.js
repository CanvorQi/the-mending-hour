// The workshop: bench, wall, window, lamp, and a shelf that slowly fills with keepsakes.
import { Builder, noise } from './mesh.js';

const planks = (color, width, along, across) => p => {
  const row = p[across] / width, n = Math.floor(row), edge = Math.abs(row - n - 0.5) > 0.47;
  const k = (edge ? 0.45 : 1) * (0.72 + 0.2 * noise(p[along] * 1.3 + n * 9, p[across] * 24, n) + 0.22 * noise(n * 5.7, 0.5, 3.3));
  return [...color.map(c => c * k), 0];
};
const plain = (color, metal = 0) => () => [...color, metal];

const SHELF = 2.42;

const PIECES = [
  { density: 26, decor: planks([0.5, 0.31, 0.19], 0.62, 0, 2), build: b => b.box(-4.6, -0.2, -2.3, 4.6, 0, 4) },
  { density: 20, decor: planks([0.3, 0.27, 0.26], 0.7, 1, 0), build(b) { b.box(-5.6, -1.5, -2.7, -1.2, 5, -2.55); b.box(1.6, -1.5, -2.7, 5.6, 5, -2.55); b.box(-1.2, -1.5, -2.7, 1.6, 0.9, -2.55); b.box(-1.2, 3, -2.7, 1.6, 5, -2.55); } },
  {
    density: 24, decor: planks([0.42, 0.28, 0.18], 0.3, 0, 1),
    build(b) {
      b.box(-1.32, 0.78, -2.6, 1.72, 0.92, -2.3);
      b.box(-1.3, 2.98, -2.6, 1.7, 3.1, -2.45);
      b.box(-1.3, 0.92, -2.6, -1.18, 2.98, -2.45);
      b.box(1.58, 0.92, -2.6, 1.7, 2.98, -2.45);
      b.box(0.16, 0.92, -2.58, 0.24, 2.98, -2.48);
      b.box(-1.18, 1.98, -2.58, 1.58, 2.05, -2.48);
      b.box(1.95, SHELF - 0.08, -2.56, 4.1, SHELF, -2.05);
      b.box(2.15, SHELF - 0.35, -2.56, 2.23, SHELF - 0.08, -2.2);
      b.box(3.8, SHELF - 0.35, -2.56, 3.88, SHELF - 0.08, -2.2);
    },
  },
  { density: 4, kind: 2, decor: plain([0, 0, 0]), build: b => b.box(-1.2, 0.9, -2.68, 1.6, 3, -2.66) },
  // Felt mat the work lies on
  { density: 30, decor: p => { const e = Math.abs(p[0]) > 1.62 || Math.abs(p[2] - 0.15) > 1.05, k = 0.8 + 0.3 * noise(p[0] * 30, 1, p[2] * 30); return [...(e ? [0.62, 0.5, 0.3] : [0.16, 0.3, 0.27]).map(c => c * k), 0]; }, build: b => b.box(-1.7, 0, -0.98, 1.7, 0.02, 1.28) },
  // Lamp on its arm
  {
    density: 30, noShadow: true, decor: plain([0.14, 0.3, 0.27], 0.35),
    build(b) {
      b.lathe([[0, 0], [0.34, 0], [0.34, 0.05], [0.08, 0.1], [0, 0.1]].map(([r, y]) => [r, y]), 20);
      b.tube([[0, 0.08, 0], [-0.35, 1.3, 0]], 0.035);
      b.tube([[-0.35, 1.3, 0], [0.42, 2.45, 0.35]], 0.035);
      b.along([0.42, 2.5, 0.35], [-0.35, 1, -0.2], () => b.lathe([[0.36, -0.28], [0.3, -0.1], [0.12, 0.06], [0.1, 0.18], [0, 0.18]], 22));
    },
    model: [-2.5, 0, -0.9],
  },
  { density: 20, kind: 1, noShadow: true, decor: plain([0.95, 0.72, 0.42]), build: b => b.at([0.5, 2.28, 0.4], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], () => b.lathe([[0, -0.1], [0.08, -0.06], [0.1, 0], [0.06, 0.09], [0, 0.12]], 10)), model: [-2.5, 0, -0.9] },
  // Jar of brushes, two tins
  { density: 30, decor: p => (p[1] > 0.88 ? [0.75, 0.62, 0.42, 0] : p[1] > 0.5 ? [0.6, 0.36, 0.2, 0] : [0.34, 0.45, 0.47, 0.2]), build(b) { b.lathe([[0, 0], [0.19, 0], [0.21, 0.05], [0.21, 0.5], [0.17, 0.5], [0.17, 0.1], [0, 0.1]], 16); for (const [x, z, h] of [[0.12, 0.02, 1], [-0.1, 0.08, 1.1], [0, -0.12, 0.95]]) b.tube([[x * 0.4, 0.1, z * 0.4], [x * 1.7, h, z * 1.7]], t => (t > 0.8 ? 0.055 : 0.022), 6); }, model: [2.95, 0, -1.55] },
  { density: 30, decor: p => (p[1] > 0.08 && p[1] < 0.26 ? [0.8, 0.72, 0.55, 0] : [0.55, 0.2, 0.15, 0.4]), build: b => b.lathe([[0, 0], [0.24, 0], [0.24, 0.34], [0.26, 0.34], [0.26, 0.4], [0, 0.4]], 18), model: [2.35, 0, -1.8] },
  { density: 30, decor: p => (p[1] > 0.06 && p[1] < 0.2 ? [0.8, 0.72, 0.55, 0] : [0.16, 0.3, 0.45, 0.4]), build: b => b.lathe([[0, 0], [0.19, 0], [0.19, 0.27], [0.21, 0.27], [0.21, 0.32], [0, 0.32]], 18), model: [3.5, 0, -1.2] },
];

const KEEPSAKES = {
  lamp: {
    density: 60, decor: plain([0.9, 0.66, 0.28], 1), model: [2.55, SHELF, -2.25],
    build(b) { b.at([0, 0.44, 0], [[1, 0, 0], [0, 0, 1], [0, 1, 0]], () => b.ring(0, 0.11, 0.03, 16)); b.tube([[0, 0.34, 0], [0, 0.02, 0]], 0.028); b.box(0.02, 0.03, -0.015, 0.13, 0.08, 0.015); b.box(0.02, 0.12, -0.015, 0.1, 0.16, 0.015); },
  },
  clock: {
    density: 60, decor: p => { const k = noise(p[0] * 14, p[1] * 14, p[2] * 14); return [0.75 + k * 0.15, 0.45 + k * 0.2, 0.18 + k * 0.12, 0]; }, model: [3.05, SHELF, -2.25],
    build: b => b.lathe([[0, 0], [0.15, 0], [0.2, 0.06], [0.18, 0.14], [0.1, 0.2], [0, 0.21]], 18),
  },
  boat: {
    density: 60, decor: p => [0.45 + 0.2 * noise(p[0] * 30, p[1] * 8, 1), 0.32, 0.2, 0], model: [3.55, SHELF, -2.3],
    build: b => b.at([0, 0.05, 0], [[1, 0.25, 0], [0, 0, 1], [-0.25, 1, 0]], () => { b.prism([[0, -0.05], [0.02, 0.1], [0.07, 0.24], [0.02, 0.44], [-0.05, 0.3], [-0.05, 0.12]], -0.008, 0.008, [0, 0.2]); }),
  },
};

function build(def) {
  const b = new Builder(def.density);
  def.build(b);
  const mesh = b.finish(), N = mesh.W * mesh.H, base = new Uint8Array(N * 4), grime = new Uint8Array(N * 4);
  for (let n = 0; n < N; n++) {
    if (!mesh.known[n]) continue;
    const c = def.decor([mesh.pos[n * 3], mesh.pos[n * 3 + 1], mesh.pos[n * 3 + 2]]);
    for (let k = 0; k < 4; k++) base[n * 4 + k] = Math.max(0, Math.min(255, c[k] * 255));
    grime[n * 4 + 2] = 128;
  }
  // Fully brushed and sanded: the room itself is never dirty
  const state = new Uint8Array(N * 4).map((_, i) => (i % 4 < 2 ? 255 : 0));
  return { mesh, base, grime, state };
}

export function makeRoom(renderer) {
  const make = d => {
    const [x, y, z] = d.model || [0, 0, 0];
    return { gpu: renderer.load(build(d)), kind: d.kind, noShadow: d.noShadow, model: new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]) };
  };
  return { things: PIECES.map(make), keepsakes: Object.fromEntries(Object.entries(KEEPSAKES).map(([id, d]) => [id, make(d)])) };
}
