// The things people bring in: how they are built, what hides under the dirt, and who they belong to.
// on: the parts a piece is fastened to. It goes on after them and comes off before them.
import { noise } from './mesh.js';

const BRASS = [0.86, 0.62, 0.27], IRON = [0.42, 0.45, 0.48], STEEL = [0.72, 0.74, 0.76], TIN = [0.66, 0.68, 0.68], WOOD = [0.55, 0.33, 0.18];
const grain = ([x, y, z]) => 0.85 + 0.25 * noise(x * 4, y * 40, z * 40);
const tint = (c, k) => c.map(v => v * k);
const circle = (r, n, cx = 0, cz = 0) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; });

// ---------- Harbour lamp ----------

const lamp = {
  id: 'lamp', name: 'Harbour lamp', owner: 'Nessa Quill', job: 'keeps the ferry',
  letter: [
    'This hung at the ferry steps for as long as I can remember. My father lit it every evening, and after him nobody did.',
    'I found it under the nets. It does not have to be bright. I would only like to see it lit once more.',
  ],
  trace: {
    part: 'base', name: 'Tally marks',
    found: 'Under the rust, somebody has scratched rows of little lines into the tank. Four strokes and a slash, over and over. They were counting something.',
    at: [0, 0.42, 0.56], u: [1, 0, 0], v: [0, -1, 0], cell: 0.0417, color: [0.16, 0.11, 0.08],
    art: [
      '#.#.#.##..#.#.#.##',
      '#.#.###...#.#.###.',
      '#.###.#...#.###.#.',
      '###.#.#...###.#.#.',
      '..................',
      '#.#.#.##..#.#.#...',
      '#.#.###...#.#.#...',
      '#.###.#...#.#.#...',
      '###.#.#...#.#.#...',
    ],
  },
  kept: [
    'Nessa runs a thumb along the scratches and stops talking for a while.',
    '"There was a winter the boat did not come back when it should have. He told me he was never worried. He counted every single night, look."',
    'The lamp goes back to the ferry steps, marks turned to the sea.',
  ],
  gone: [
    'Nessa turns the lamp around in her hands. It shines like it was bought this morning.',
    '"I had forgotten it was ever this pretty. He would have pretended not to notice, and then polished it every Sunday."',
    'That night there is a light at the ferry steps again.',
  ],
  gift: 'A brass key to the ferry hut, "for when it rains"',
  parts: [
    {
      id: 'base', name: 'Oil tank', color: IRON, metal: 0.8, rust: 0.62,
      build: b => b.lathe([[0, 0], [0.62, 0], [0.62, 0.07], [0.5, 0.14], [0.47, 0.2], [0.54, 0.28], [0.56, 0.42], [0.54, 0.55], [0.44, 0.66], [0.22, 0.72], [0, 0.72]], 32),
    },
    {
      id: 'burner', name: 'Burner', on: ['base'], out: [0, 1, 0], color: BRASS, metal: 1, rust: 0.2,
      build(b) {
        b.lathe([[0, 0.7], [0.24, 0.7], [0.24, 0.82], [0.5, 0.86], [0.5, 0.92], [0.3, 0.92], [0.18, 1], [0.07, 1.05], [0, 1.05]]);
        b.tube([[0.23, 0.77, 0], [0.62, 0.77, 0]], 0.028);
        b.along([0.6, 0.77, 0], [1, 0, 0], () => b.lathe([[0, 0], [0.09, 0], [0.09, 0.06], [0, 0.06]], 12));
      },
    },
    {
      id: 'glass', name: 'Chimney glass', on: ['burner'], out: [0, 1, 0], color: [0.8, 0.9, 0.9], metal: 0, rust: 0, alpha: 0.26, dirt: [0.09, 0.08, 0.08],
      build: b => b.lathe([[0.28, 0.93], [0.36, 1.05], [0.4, 1.2], [0.37, 1.4], [0.27, 1.62], [0.23, 1.76]]),
    },
    {
      id: 'cage', name: 'Wire guard', on: ['burner', 'glass'], out: [0, 1, 0], color: IRON, metal: 0.8, rust: 0.55,
      build(b) {
        for (let i = 0; i < 4; i++) {
          const a = i / 4 * Math.PI * 2 + 0.6;
          b.tube([0, 0.25, 0.5, 0.75, 1].map(t => { const r = 0.47 + 0.05 * Math.sin(t * Math.PI); return [Math.cos(a) * r, 0.93 + t * 0.82, Math.sin(a) * r]; }), 0.026, 6);
        }
        b.ring(0.94, 0.47, 0.032);
        b.ring(1.34, 0.53, 0.024);
        b.ring(1.74, 0.47, 0.032);
      },
    },
    {
      id: 'cap', name: 'Hood', on: ['cage'], out: [0, 1, 0], color: IRON, metal: 0.8, rust: 0.5,
      build: b => b.lathe([[0.17, 1.78], [0.57, 1.76], [0.61, 1.8], [0.46, 1.9], [0.3, 1.97], [0.2, 2.02], [0.2, 2.18], [0.3, 2.22], [0.2, 2.3], [0, 2.35]], 32),
    },
    {
      id: 'handle', name: 'Handle', on: ['cap'], out: [0, 1, 0], color: STEEL, metal: 0.9, rust: 0.35,
      decor: p => (p[1] > 2.5 ? [...tint(WOOD, grain(p)), 0] : null),
      build(b) {
        const n = 24;
        b.tube(Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * i / n; return [Math.cos(a) * 0.63, 1.83 + Math.sin(a) * 0.8, 0]; }), t => (Math.abs(t - 0.5) < 0.17 ? 0.06 : 0.03));
      },
    },
  ],
};

// ---------- Alarm clock ----------

const CY = 1.08, FRONT = [[1, 0, 0], [0, 0, 1], [0, 1, 0]];
const facing = (b, fn) => b.at([0, CY, 0], FRONT, fn); // local y points at the viewer
const gear = (r, teeth, cx, cy) => Array.from({ length: teeth * 4 }, (_, i) => { const a = i / (teeth * 4) * Math.PI * 2, k = i % 4 < 2 ? r : r * 0.84; return [cx + Math.cos(a) * k, cy + Math.sin(a) * k]; });
const hand = (len, w, turn) => [[-w, -0.08], [w, -0.08], [w * 1.2, len * 0.75], [0, len], [-w * 1.2, len * 0.75]].map(([x, y]) => [x * Math.cos(turn) + y * Math.sin(turn), y * Math.cos(turn) - x * Math.sin(turn)]);

const clock = {
  id: 'clock', name: 'Alarm clock', owner: 'Tobias Renn', job: 'bakes the bread',
  letter: [
    'It rang at three every morning for thirty years, and I hated it for all of them.',
    'Then it stopped, and now I wake at three by myself and lie there. Could you see to it? I think I sleep better when I have something to be angry at.',
  ],
  trace: {
    part: 'back', name: 'A drawing of the sun',
    found: 'Inside the back cover, where only a clockmaker would look, is a small drawing in crayon: a round sun with a very wide smile.',
    at: [0, CY, -0.33], u: [1, 0, 0], v: [0, -1, 0], cell: 0.052, color: [0.95, 0.42, 0.12],
    art: [
      '........#........',
      '..#.....#.....#..',
      '...#.........#...',
      '.....#######.....',
      '....#.......#....',
      '...#..#...#..#...',
      '...#..#...#..#...',
      '##.#.........#.##',
      '...#.#.....#.#...',
      '...#..#####..#...',
      '....#.......#....',
      '.....#######.....',
      '...#.........#...',
      '..#.....#.....#..',
      '........#........',
    ],
  },
  kept: [
    'Tobias opens the back to check your work, the way bakers check everything, and goes quite still.',
    '"Lotte. She was five. She said the clock was grumpy because it had to get up in the dark, so she put a sun in it."',
    'He closes the cover very gently. "Thirty years it was in there. I never looked."',
  ],
  gone: [
    'Tobias winds it, listens, and holds it at arm\'s length as if it might bite.',
    '"Clean as a plate. Even on the inside! Horrible thing. Thank you."',
    'At three in the morning, faintly, from the far end of the harbour, a bell begins to ring.',
  ],
  gift: 'A bread roll, still warm, and one more every morning',
  parts: [
    {
      id: 'body', name: 'Case', color: TIN, metal: 0.7, rust: 0.5, view: [0.5, 0.2],
      build: b => facing(b, () => b.lathe([[0.75, -0.32], [0.81, -0.32], [0.84, -0.28], [0.84, 0.28], [0.81, 0.32], [0.75, 0.32], [0.75, -0.32]], 36)),
    },
    {
      id: 'works', name: 'Movement', on: ['body'], out: [0, 0, -1], color: BRASS, metal: 1, rust: 0.3, view: [Math.PI, 0],
      build: b => facing(b, () => {
        b.lathe([[0, 0], [0.7, 0], [0.7, 0.05], [0, 0.05]]);
        b.prism(gear(0.32, 14, -0.24, 0.16), -0.1, -0.03, [-0.24, 0.16]);
        b.prism(gear(0.22, 10, 0.27, 0.24), -0.14, -0.07, [0.27, 0.24]);
        b.prism(gear(0.26, 12, 0.14, -0.28), -0.1, -0.03, [0.14, -0.28]);
        for (const [x, y] of [[-0.24, 0.16], [0.27, 0.24], [0.14, -0.28]]) b.prism(circle(0.045, 8, x, y), -0.24, 0, [x, y]);
      }),
    },
    {
      id: 'face', name: 'Dial', on: ['body'], out: [0, 0, 1], color: [0.93, 0.88, 0.74], metal: 0, rust: 0,
      decor([x, y, z]) {
        if (z < 0.13) return null;
        const dy = y - CY, r = Math.hypot(x, dy), a = Math.atan2(x, dy) / (Math.PI * 2) * 12, off = Math.abs(a - Math.round(a)) * r * 0.52, big = Math.round(a) % 3 === 0;
        if (r > 0.655 && r < 0.68) return [0.17, 0.14, 0.13, 0];
        if (r > (big ? 0.45 : 0.53) && r < 0.63 && off < (big ? 0.028 : 0.014)) return [0.17, 0.14, 0.13, 0];
        if (r > 0.2 && r < 0.22) return [0.72, 0.3, 0.2, 0];
        return null;
      },
      build: b => facing(b, () => b.lathe([[0, 0.1], [0.73, 0.1], [0.73, 0.14], [0, 0.14]], 36)),
    },
    {
      id: 'hands', name: 'Hands', on: ['face'], out: [0, 0, 1], color: [0.2, 0.24, 0.32], metal: 0.6, rust: 0.4,
      build: b => facing(b, () => {
        b.prism(hand(0.36, 0.04, 1.571), 0.15, 0.17);
        b.prism(hand(0.56, 0.03, 0), 0.18, 0.2);
        b.lathe([[0.06, 0.145], [0.06, 0.22], [0, 0.22]], 10);
      }),
    },
    {
      id: 'glass', name: 'Glass', on: ['hands'], out: [0, 0, 1], color: [0.8, 0.9, 0.9], metal: 0, rust: 0, alpha: 0.16, dirt: [0.24, 0.2, 0.15],
      build: b => facing(b, () => b.lathe([[0.74, 0.27], [0.4, 0.3], [0, 0.31]], 36)),
    },
    {
      id: 'bezel', name: 'Front ring', on: ['glass'], out: [0, 0, 1], color: BRASS, metal: 1, rust: 0.25,
      build: b => facing(b, () => b.lathe([[0.72, 0.33], [0.86, 0.33], [0.86, 0.38], [0.8, 0.42], [0.72, 0.36], [0.72, 0.33]], 36)),
    },
    {
      id: 'back', name: 'Back cover', on: ['works'], out: [0, 0, -1], color: TIN, metal: 0.55, rust: 0.4, view: [Math.PI, 0],
      build: b => facing(b, () => {
        b.lathe([[0, -0.4], [0.72, -0.4], [0.79, -0.37], [0.79, -0.33], [0, -0.33]], 36);
        b.prism(circle(0.07, 10, 0.3, 0.1), -0.48, -0.4, [0.3, 0.1]);
        b.prism(circle(0.07, 10, -0.3, 0.1), -0.48, -0.4, [-0.3, 0.1]);
      }),
    },
    {
      id: 'feet', name: 'Feet', on: ['body'], out: [0, -1, 0], color: BRASS, metal: 1, rust: 0.3,
      build(b) {
        for (const s of [-1, 1]) {
          b.tube([[s * 0.44, 0.38, 0], [s * 0.6, 0.12, 0]], 0.04);
          b.along([s * 0.66, 0.02, 0], [-s * 0.5, 1, 0], () => b.lathe([[0, 0], [0.07, 0.02], [0.1, 0.08], [0.07, 0.14], [0.03, 0.16]], 12));
        }
      },
    },
    {
      id: 'bells', name: 'Bells', on: ['body'], out: [0, 1, 0], color: BRASS, metal: 1, rust: 0.35,
      build(b) {
        for (const s of [-1, 1]) {
          const dir = [s * 0.55, 1, 0];
          b.tube([[s * 0.44, 1.79, 0], [s * 0.53, 1.95, 0]], 0.035);
          b.along([s * 0.52, 1.93, 0], dir, () => b.lathe([[0.34, 0], [0.33, 0.1], [0.27, 0.2], [0.16, 0.28], [0.05, 0.31], [0.05, 0.37], [0, 0.37]], 24));
        }
      },
    },
    {
      id: 'hammer', name: 'Hammer', on: ['bells'], out: [0, 1, 0], color: STEEL, metal: 0.9, rust: 0.45,
      build(b) {
        b.tube([[0, 1.92, 0], [0, 2.2, 0]], 0.028);
        b.along([-0.13, 2.22, 0], [1, 0, 0], () => b.lathe([[0, 0], [0.06, 0], [0.06, 0.26], [0, 0.26]], 12));
      },
    },
  ],
};

// ---------- Tin boat ----------

const beam = u => 0.46 * (1 - u ** 3.2) * (0.72 + 0.28 * Math.min(1, u * 3.5)), sheer = u => 0.66 + 0.2 * u * u;
const hull = (u, v) => {
  const a = v * Math.PI, c = Math.cos(a), s = Math.sin(a), depth = 0.56 * (1 - 0.3 * u ** 4);
  return [(u - 0.5) * 2.6, sheer(u) - s ** 0.7 * depth, -Math.sign(c) * Math.abs(c) ** 0.6 * beam(u)];
};
const hullNormal = (u, v) => {
  const e = 0.004, clamp = t => Math.max(0.002, Math.min(0.99, t)), U = clamp(u), V = clamp(v);
  const p = hull(U, V), a = hull(U + e, V), b = hull(U, V + e), d = (x, y) => x.map((k, i) => k - y[i]), x = d(a, p), y = d(b, p);
  const n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
  return n[1] * -0.3 + n[2] * p[2] < 0 ? n.map(k => -k) : n;
};
const DECK = [0, 0.12, 0.3, 0.5, 0.65, 0.78, 0.88, 0.95];

const boat = {
  id: 'boat', name: 'Tin boat', owner: 'Ida Calloway', job: 'mends sails, mostly retired',
  letter: [
    'My sister and I fought over this boat until our mother put it on top of a cupboard, and there it stayed for sixty years.',
    'She is coming on Thursday. I thought it could be on the table when she walks in, as if it had only just been taken down.',
  ],
  trace: {
    part: 'hull', name: 'An older name',
    found: 'A name is painted on the bow, in letters made with a brush far too big for them: WREN. It was covered up in a hurry.',
    at: [0.22, 0.55, 0.42], u: [1, 0, 0], v: [0, -1, 0], cell: 0.0417, color: [0.13, 0.2, 0.42],
    art: [
      '#...#.###..####.#...#',
      '#...#.#..#.#....##..#',
      '#.#.#.###..###..#.#.#',
      '##.##.#.#..#....#..##',
      '#...#.#..#.####.#...#',
    ],
  },
  kept: [
    'Ida puts on her glasses, reads the bow, and laughs until she has to sit down.',
    '"She painted that and swore for sixty years it was not her. Wren was the ferry! The one that came home late. We watched for it every night, the two of us, from the same window."',
    'On Thursday two old women sit at a table and argue about a boat.',
  ],
  gone: [
    'Ida winds the key, and the little screw spins and spins.',
    '"No name on it. Good. Then we shall have to choose one together, and she will be wrong, as usual."',
    'On Thursday two old women sit at a table with a pot of paint between them.',
  ],
  gift: 'A small brown feather, pressed flat in an envelope',
  parts: [
    {
      id: 'hull', name: 'Hull', color: [0.72, 0.7, 0.64], metal: 0.4, rust: 0.55, view: [0.35, 0.15],
      decor: ([x, y]) => (y < 0.34 ? [0.55, 0.2, 0.15, 0.3] : null),
      build(b) {
        b.surface(26, 18, 2.7, 1.7, (u, v) => [hull(u * 0.995, v), hullNormal(u * 0.995, v)]);
        const rim = Array.from({ length: 19 }, (_, i) => hull(0, i / 18)), c = b.chart(1, 0.6), mid = [-1.3, 0.5, 0];
        const at = p => [p, [-1, 0, 0], [p[2] + 0.5, p[1] - 0.09]];
        rim.forEach((p, i) => b.tri(c, at(mid), at(p), at(rim[(i + 1) % rim.length])));
      },
    },
    {
      id: 'deck', name: 'Deck', on: ['hull'], out: [0, 1, 0], color: WOOD, metal: 0, rust: 0, view: [0.4, 0.8],
      decor: p => [...tint(WOOD, (Math.abs(p[2] * 9 - Math.round(p[2] * 9)) > 0.42 ? 0.55 : 1) * (0.85 + 0.25 * noise(p[0] * 6, p[1] * 9, p[2] * 40))), 0],
      build(b) {
        const side = DECK.map(u => [(u - 0.5) * 2.56 + 0.02, beam(u) * 0.93]);
        b.prism([...side, ...side.map(([x, z]) => [x, -z]).reverse()], 0.58, 0.63);
      },
    },
    {
      id: 'cabin', name: 'Cabin', on: ['deck'], out: [0, 1, 0], color: [0.86, 0.82, 0.72], metal: 0.2, rust: 0.4,
      decor([x, y, z]) {
        const pane = (a, w) => Math.abs(((a / w) % 1 + 1) % 1 - 0.5) < 0.28;
        return y > 0.79 && y < 0.9 && (Math.abs(z) > 0.235 ? pane(x + 0.05, 0.2) : pane(z, 0.24)) ? [0.14, 0.2, 0.28, 0.3] : null;
      },
      build(b) {
        b.box(-0.72, 0.64, -0.24, 0.08, 0.98, 0.24);
        b.box(-0.78, 0.98, -0.29, 0.16, 1.03, 0.29);
      },
    },
    {
      id: 'funnel', name: 'Funnel', on: ['cabin'], out: [0, 1, 0], color: [0.7, 0.23, 0.16], metal: 0.3, rust: 0.35,
      decor: p => (p[1] > 1.33 ? [0.12, 0.12, 0.13, 0.2] : null),
      build: b => b.at([-0.42, 0, 0], [[1, 0, 0], [-0.12, 1, 0], [0, 0, 1]], () => b.lathe([[0, 1.04], [0.15, 1.04], [0.14, 1.44], [0.17, 1.46], [0.17, 1.5], [0.11, 1.5], [0.1, 1.42], [0, 1.42]], 18)),
    },
    {
      id: 'mast', name: 'Mast and flag', on: ['deck'], out: [0, 1, 0], color: STEEL, metal: 0.6, rust: 0.35,
      decor: p => (p[0] > 0.51 && p[1] > 1.25 ? [0.85, 0.65, 0.25, 0] : null),
      build(b) {
        b.tube([[0.46, 0.63, 0], [0.46, 1.62, 0]], 0.03);
        b.along([0.46, 1.62, 0], [0, 1, 0], () => b.lathe([[0.05, 0], [0.05, 0.05], [0, 0.07]], 10));
        b.at([0.5, 1.45, 0], [[1, 0, 0], [0, 0, 1], [0, 1, 0]], () => b.prism([[0, -0.13], [0.4, -0.02], [0.4, 0.04], [0, 0.13]], -0.012, 0.012, [0.15, 0]));
      },
    },
    {
      id: 'key', name: 'Winding key', on: ['hull'], out: [0, 0, -1], color: BRASS, metal: 1, rust: 0.3, view: [Math.PI - 0.5, 0.2],
      build(b) {
        b.tube([[-0.3, 0.42, -0.38], [-0.3, 0.42, -0.66]], 0.035);
        for (const s of [-1, 1]) b.at([-0.3 + s * 0.12, 0.42, -0.68], [[1, 0, 0], [0, 0, 1], [0, 1, 0]], () => b.ring(0, 0.1, 0.035, 16));
      },
    },
    {
      id: 'screw', name: 'Propeller', on: ['hull'], out: [-1, 0, 0], color: BRASS, metal: 1, rust: 0.3, view: [1.1, 0.2],
      build(b) {
        b.along([-1.28, 0.33, 0], [-1, 0, 0], () => b.lathe([[0.045, 0], [0.05, 0.16], [0.03, 0.22], [0, 0.23]], 12));
        for (let i = 0; i < 3; i++) {
          const a = i / 3 * Math.PI * 2 + 0.5, y = [0, Math.cos(a), Math.sin(a)], s = [0, -Math.sin(a), Math.cos(a)];
          b.at([-1.41, 0.33, 0], [s.map((v, k) => v * 0.85 + (k ? 0 : 0.5)), s.map((v, k) => v * 0.5 - (k ? 0 : 0.85)), y], () => b.prism([[-0.03, 0.03], [0.03, 0.03], [0.09, 0.16], [0.05, 0.24], [-0.05, 0.24], [-0.09, 0.16]], -0.012, 0.012, [0, 0.14]));
        }
      },
    },
  ],
};

export const ITEMS = [lamp, clock, boat];
