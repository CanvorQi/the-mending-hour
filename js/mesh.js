// Geometry built in code. Every surface gets its own patch ("chart") of one texture at a fixed
// number of texels per unit, and every texel knows where it sits in 3D. Tools work on those
// positions, so a brush stroke crosses seams and corners as if the texture were not there.

export const STRIDE = 8; // pos3 normal3 uv2

export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

const CREASE = Math.cos(0.6);

export class Builder {
  constructor(density = 48) { this.density = density; this.charts = []; this.frame = null; }

  // Everything drawn inside fn uses local axes x, y, z placed at origin o
  at(o, [x, y, z], fn) {
    const old = this.frame;
    this.frame = { o, x, y, z };
    fn();
    this.frame = old;
  }

  // Shapes built standing up along y, turned to point along another direction
  along(o, dir, fn) {
    const y = norm(dir), x = norm(cross(Math.abs(y[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0], y));
    this.at(o, [x, y, cross(x, y)], fn);
  }

  place(v, move) {
    const f = this.frame;
    if (!f) return v;
    return [0, 1, 2].map(i => f.x[i] * v[0] + f.y[i] * v[1] + f.z[i] * v[2] + (move ? f.o[i] : 0));
  }

  chart(w, h) {
    const c = { w, h, v: [] };
    this.charts.push(c);
    return c;
  }

  tri(c, ...corners) {
    for (const [p, n, uv] of corners) c.v.push({ p: this.place(p, true), n: norm(this.place(n, false)), uv });
  }

  // A grid of points from fn(u, v) -> [position, normal]
  surface(nu, nv, w, h, fn) {
    const c = this.chart(w, h);
    const at = (i, j) => { const u = i / nu, v = j / nv, [p, n] = fn(u, v); return [p, n, [u * w, v * h]]; };
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const a = at(i, j), b = at(i + 1, j), d = at(i, j + 1), e = at(i + 1, j + 1);
      this.tri(c, a, b, e);
      this.tri(c, a, e, d);
    }
  }

  // Spins a profile of [radius, height] points round the y axis. Drawn from the bottom outwards
  // and up, the surface faces out. Sharp corners split it into separate charts.
  lathe(profile, seg = 28) {
    const dirs = profile.slice(1).map((q, i) => { const r = q[0] - profile[i][0], y = q[1] - profile[i][1], l = Math.hypot(r, y); return [r / l, y / l]; });
    let start = 0;
    for (let i = 1; i <= dirs.length; i++) {
      const smooth = i < dirs.length && dirs[i - 1][0] * dirs[i][0] + dirs[i - 1][1] * dirs[i][1] > CREASE;
      if (smooth) continue;
      this.spin(profile.slice(start, i + 1), dirs.slice(start, i), seg);
      start = i;
    }
  }

  spin(pts, dirs, seg) {
    const flat = dirs.every(d => Math.abs(d[1]) < 1e-3), R = Math.max(...pts.map(p => p[0]));
    const lens = [0];
    pts.slice(1).forEach((p, i) => lens.push(lens[i] + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1])));
    const normals = pts.map((_, i) => {
      const a = dirs[Math.max(0, i - 1)], b = dirs[Math.min(dirs.length - 1, i)];
      return [a[1] + b[1], -a[0] - b[0]];
    });
    const w = flat ? R * 2 : R * Math.PI * 2, c = this.chart(w, flat ? R * 2 : lens.at(-1));
    const at = (i, j) => {
      const a = i / seg * Math.PI * 2, [r, y] = pts[j], [nr, ny] = normals[j], x = Math.cos(a), z = Math.sin(a);
      return [[r * x, y, r * z], [nr * x, ny, nr * z], flat ? [r * x + R, r * z + R] : [i / seg * w, lens[j]]];
    };
    for (let i = 0; i < seg; i++) for (let j = 0; j < dirs.length; j++) {
      const a = at(i, j), b = at(i + 1, j), d = at(i, j + 1), e = at(i + 1, j + 1);
      if (pts[j][0] > 0) this.tri(c, a, b, e);
      if (pts[j + 1][0] > 0) this.tri(c, a, e, d);
    }
  }

  // Sweeps a circle along a path; radius is a number or a function of 0..1
  tube(path, radius, seg = 8, closed = false) {
    const n = path.length, rad = typeof radius === 'function' ? radius : () => radius, last = closed ? n : n - 1;
    const pt = i => path[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
    let len = 0, R = 0;
    for (let i = 0; i < last; i++) len += Math.hypot(...sub(pt(i + 1), pt(i)));
    for (let i = 0; i <= last; i++) R = Math.max(R, rad(i / last));
    // One reference direction for the whole path: good enough for flat curves
    const span = path.map(p => sub(p, path[0])).sort((a, b) => dot(b, b) - dot(a, a))[0];
    let ref = [0, 0, 0];
    for (const p of path) { const k = cross(span, sub(p, path[0])); if (dot(k, k) > dot(ref, ref)) ref = k; }
    if (dot(ref, ref) < 1e-8) ref = cross(span, Math.abs(norm(span)[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]);
    ref = norm(ref);
    this.surface(last, seg, len, R * Math.PI * 2, (u, v) => {
      const i = Math.round(u * last), t = norm(sub(pt(i + 1), pt(i - 1))), s = cross(t, ref), a = v * Math.PI * 2, r = rad(u), p = pt(i);
      const o = [0, 1, 2].map(k => ref[k] * Math.cos(a) + s[k] * Math.sin(a));
      return [[0, 1, 2].map(k => p[k] + o[k] * r), o];
    });
  }

  ring(y, R, r, seg = 28) {
    this.tube(Array.from({ length: seg }, (_, i) => { const a = i / seg * Math.PI * 2; return [Math.cos(a) * R, y, Math.sin(a) * R]; }), r, 7, true);
  }

  // Convex or star-shaped outline of [x, z] points round c, from height y0 to y1
  prism(pts, y0, y1, c = [0, 0]) {
    const xs = pts.map(p => p[0]), zs = pts.map(p => p[1]), x0 = Math.min(...xs), z0 = Math.min(...zs);
    const w = Math.max(...xs) - x0, h = Math.max(...zs) - z0;
    for (const [y, ny] of [[y1, 1], [y0, -1]]) {
      const cap = this.chart(w, h), v = p => [[p[0], y, p[1]], [0, ny, 0], [p[0] - x0, p[1] - z0]];
      pts.forEach((p, i) => this.tri(cap, v(c), v(p), v(pts[(i + 1) % pts.length])));
    }
    const len = pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + Math.hypot(q[0] - p[0], q[1] - p[1]); }, 0);
    const side = this.chart(len, y1 - y0);
    let u = 0;
    pts.forEach((p, i) => {
      const q = pts[(i + 1) % pts.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      let n = [q[1] - p[1], 0, p[0] - q[0]];
      if (n[0] * ((p[0] + q[0]) / 2 - c[0]) + n[2] * ((p[1] + q[1]) / 2 - c[1]) < 0) n = [-n[0], 0, -n[2]];
      const a = [[p[0], y0, p[1]], n, [u, 0]], b = [[q[0], y0, q[1]], n, [u + l, 0]];
      const d = [[p[0], y1, p[1]], n, [u, y1 - y0]], e = [[q[0], y1, q[1]], n, [u + l, y1 - y0]];
      this.tri(side, a, b, e);
      this.tri(side, a, e, d);
      u += l;
    });
  }

  box(x0, y0, z0, x1, y1, z1) { this.prism([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, [(x0 + x1) / 2, (z0 + z1) / 2]); }

  // Packs the charts in rows and works out where every texel lies
  finish() {
    const D = this.density, size = c => [Math.max(1, Math.ceil(c.w * D - 1e-6)) + 2, Math.max(1, Math.ceil(c.h * D - 1e-6)) + 2];
    const order = this.charts.map(c => ({ c, s: size(c) })).sort((a, b) => b.s[1] - a.s[1]);
    const area = order.reduce((n, { s }) => n + s[0] * s[1], 0), W = Math.max(Math.ceil(Math.sqrt(area) * 1.1), ...order.map(o => o.s[0]));
    let x = 0, y = 0, row = 0;
    for (const o of order) {
      if (x + o.s[0] > W) { x = 0; y += row; row = 0; }
      o.c.x = x; o.c.y = y;
      x += o.s[0]; row = Math.max(row, o.s[1]);
    }
    const H = y + row, N = W * H, count = this.charts.reduce((n, c) => n + c.v.length, 0);
    const verts = new Float32Array(count * STRIDE), pos = new Float32Array(N * 3), nrm = new Float32Array(N * 3), weight = new Float32Array(N), known = new Uint8Array(N);
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    let k = 0;
    for (const c of this.charts) {
      const [cw, ch] = size(c), px = v => [c.x + 1 + v.uv[0] / (c.w || 1) * (cw - 2), c.y + 1 + v.uv[1] / (c.h || 1) * (ch - 2)];
      for (let i = 0; i < c.v.length; i += 3) {
        const t = c.v.slice(i, i + 3), q = t.map(px);
        t.forEach((v, j) => {
          verts.set([...v.p, ...v.n, q[j][0] / W, q[j][1] / H], k);
          k += STRIDE;
          for (let a = 0; a < 3; a++) { min[a] = Math.min(min[a], v.p[a]); max[a] = Math.max(max[a], v.p[a]); }
        });
        const [A, B, C] = q, det = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]);
        if (Math.abs(det) < 1e-9) continue;
        const real = Math.hypot(...cross(sub(t[1].p, t[0].p), sub(t[2].p, t[0].p))) / Math.abs(det);
        const lo = a => Math.floor(Math.min(A[a], B[a], C[a])), hi = a => Math.ceil(Math.max(A[a], B[a], C[a]));
        for (let ty = lo(1); ty < hi(1); ty++) for (let tx = lo(0); tx < hi(0); tx++) {
          const dx = tx + 0.5 - A[0], dy = ty + 0.5 - A[1];
          const b = (dx * (C[1] - A[1]) - (C[0] - A[0]) * dy) / det, g = ((B[0] - A[0]) * dy - dx * (B[1] - A[1])) / det, a = 1 - b - g;
          if (a < -1e-4 || b < -1e-4 || g < -1e-4) continue;
          const n = ty * W + tx;
          for (let m = 0; m < 3; m++) {
            pos[n * 3 + m] = t[0].p[m] * a + t[1].p[m] * b + t[2].p[m] * g;
            nrm[n * 3 + m] = t[0].n[m] * a + t[1].n[m] * b + t[2].n[m] * g;
          }
          weight[n] = real; known[n] = 1;
        }
      }
    }
    // Edge pixels may sample a texel whose centre lies just outside: let those copy a neighbour
    for (let pass = 1; pass <= 2; pass++) {
      for (let n = 0; n < N; n++) {
        if (known[n]) continue;
        const tx = n % W;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
          const m = n + dx + dy * W;
          if (tx + dx < 0 || tx + dx >= W || m < 0 || m >= N || !known[m] || known[m] > pass) continue;
          for (let a = 0; a < 3; a++) { pos[n * 3 + a] = pos[m * 3 + a]; nrm[n * 3 + a] = nrm[m * 3 + a]; }
          known[n] = pass + 1;
          break;
        }
      }
    }
    const center = min.map((v, i) => (v + max[i]) / 2);
    let radius = 0;
    for (let i = 0; i < verts.length; i += STRIDE) radius = Math.max(radius, Math.hypot(verts[i] - center[0], verts[i + 1] - center[1], verts[i + 2] - center[2]));
    return { verts, count, W, H, pos, nrm, weight, known, min, max, center, radius };
  }
}

// Nearest triangle hit by the ray, from either side
export function raycast(mesh, o, d) {
  const v = mesh.verts;
  let best = null;
  for (let i = 0; i < v.length; i += STRIDE * 3) {
    const ax = v[i], ay = v[i + 1], az = v[i + 2];
    const e1x = v[i + 8] - ax, e1y = v[i + 9] - ay, e1z = v[i + 10] - az, e2x = v[i + 16] - ax, e2y = v[i + 17] - ay, e2z = v[i + 18] - az;
    const px = d[1] * e2z - d[2] * e2y, py = d[2] * e2x - d[0] * e2z, pz = d[0] * e2y - d[1] * e2x, det = e1x * px + e1y * py + e1z * pz;
    if (Math.abs(det) < 1e-12) continue;
    const sx = o[0] - ax, sy = o[1] - ay, sz = o[2] - az, u = (sx * px + sy * py + sz * pz) / det;
    if (u < 0 || u > 1) continue;
    const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, w = (d[0] * qx + d[1] * qy + d[2] * qz) / det;
    if (w < 0 || u + w > 1) continue;
    const t = (e2x * qx + e2y * qy + e2z * qz) / det;
    if (t > 1e-4 && (!best || t < best.t)) best = { t, i, u, w };
  }
  if (!best) return null;
  const { t, i, u, w } = best, a = 1 - u - w;
  return {
    t,
    point: [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t],
    normal: norm([3, 4, 5].map(m => v[i + m] * a + v[i + 8 + m] * u + v[i + 16 + m] * w)),
  };
}

// ---------- Smooth random values in 3D ----------

const hash = (x, y, z) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const mix = (a, b, t) => a + (b - a) * t;

export function noise(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), s = t => t * t * (3 - 2 * t), u = s(x - X), v = s(y - Y), w = s(z - Z);
  const row = (j, k) => mix(hash(X, Y + j, Z + k), hash(X + 1, Y + j, Z + k), u);
  return mix(mix(row(0, 0), row(1, 0), v), mix(row(0, 1), row(1, 1), v), w);
}
