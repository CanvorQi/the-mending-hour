// WebGL2 renderer for one bench under one lamp: low resolution, 15-bit colour with ordered
// dithering, a shadow from the lamp, and surfaces that show their dirt, rust and paint per texel.
import { STRIDE } from './mesh.js';
import { PAINTS } from './restore.js';

export const LAMP = [-2.2, 4, 4.6];
const SHADOW = 1024;

const VS = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNrm;
layout(location=2) in vec2 aUv;
uniform mat4 uView, uModel, uSun;
out vec2 vUv; out vec3 vPos, vNrm; out vec4 vSun;
void main() {
  vec4 w = uModel * vec4(aPos, 1.0);
  gl_Position = uView * w;
  vUv = aUv; vPos = w.xyz; vNrm = mat3(uModel) * aNrm;
  vSun = uSun * vec4(w.xyz, 1.0);
}`;

const COMMON = `
float bayer(vec2 c) {
  ivec2 p = ivec2(c) & 3;
  int m[16] = int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);
  return (float(m[p.y * 4 + p.x]) + 0.5) / 16.0;
}
uniform float uClean;
vec3 crunch(vec3 c) { c = clamp(c, 0.0, 1.0); return uClean > 0.5 ? c : floor(c * 31.0 + bayer(gl_FragCoord.xy)) / 31.0; }`;

const FS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DShadow;
uniform sampler2D uBase, uGrime, uState;
uniform sampler2DShadow uShadow;
uniform vec3 uEye, uLamp, uDirt, uTrace, uGlow, uPaints[${PAINTS.length}];
uniform vec2 uRes;
uniform float uAlpha, uTime;
uniform int uKind; // 0 surface, 1 glowing, 2 the window
in vec2 vUv; in vec3 vPos, vNrm; in vec4 vSun;
out vec4 o;
${COMMON}
float rnd(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

vec3 night() {
  vec2 p = floor(vPos.xy * 40.0) / 40.0, q = p;
  // Water on the glass bends what is behind it
  float col = floor(p.x * 26.0), run = fract(p.y * 0.35 + uTime * (0.05 + 0.12 * rnd(vec2(col, 3.0))) + rnd(vec2(col, 1.0)));
  float drop = step(0.93, run) * step(0.6, rnd(vec2(col, 7.0)));
  q.x += drop * 0.12;
  vec3 c = mix(vec3(0.10, 0.17, 0.25), vec3(0.03, 0.06, 0.12), clamp((q.y - 1.3) * 0.7, 0.0, 1.0));
  float hill = 1.45 + 0.12 * sin(q.x * 2.1) + 0.05 * sin(q.x * 7.0);
  if (q.y < hill) {
    c = vec3(0.025, 0.045, 0.07);
    vec2 cell = floor(q * vec2(9.0, 11.0));
    if (rnd(cell) > 0.86 && q.y > 1.12) c = vec3(0.75, 0.48, 0.2) * (0.6 + 0.4 * sin(uTime * 0.4 + rnd(cell) * 40.0));
  }
  // The harbour light goes round
  float a = uTime * 0.5, beam = pow(max(0.0, cos(a)), 24.0);
  vec2 d = q - vec2(0.75, 1.72);
  c += vec3(0.9, 0.8, 0.55) * (beam * 0.7 * exp(-dot(d, d) * 9.0) + pow(max(0.0, cos(a)), 6.0) * 0.1 * exp(-abs(d.y - d.x * 0.05) * 8.0));
  float fall = rnd(vec2(floor(p.x * 40.0 + p.y * 3.0), floor(p.y * 5.0 + uTime * 13.0)));
  return c + step(0.965, fall) * 0.07 + drop * 0.12;
}

void main() {
  if (uKind == 2) { o = vec4(crunch(night()), 1.0); return; }
  vec4 base = texture(uBase, vUv), g = texture(uGrime, vUv), s = texture(uState, vUv);
  vec3 n = normalize(vNrm), v = normalize(uEye - vPos);
  if (dot(n, v) < 0.0) n = -n;
  float metal = base.a, gloss = mix(0.25, 0.85, metal);
  vec3 c = base.rgb * (0.93 + 0.12 * g.b);

  float mark = g.g * (1.0 - s.b);
  c = mix(c, uTrace, mark * 0.92);
  metal *= 1.0 - mark;
  int paint = int(s.a * 255.0 + 0.5);
  if (paint > 0) { c = uPaints[paint] * (0.95 + 0.08 * g.b); metal = 0.0; gloss = 0.6; }

  // A layer goes in crumbs: each texel lets go at its own moment
  float edge = 0.12 + g.b * 0.8;
  float rust = g.r * (1.0 - smoothstep(edge - 0.1, edge + 0.1, s.g)) * step(s.g, 0.995);
  c = mix(c, mix(vec3(0.33, 0.13, 0.05), vec3(0.68, 0.33, 0.12), g.b * 1.3 - 0.15), rust * 0.94);
  float dirt = (1.0 - smoothstep(edge - 0.1, edge + 0.1, s.r)) * step(s.r, 0.995);
  c = mix(c, uDirt * (0.7 + 0.6 * g.b), dirt * (rust > 0.5 ? 0.6 : 0.84));
  float cover = max(rust, dirt);
  metal *= 1.0 - cover;
  gloss *= 1.0 - cover * 0.9;

  vec3 L = uLamp - vPos;
  float dist = length(L);
  L /= dist;
  float nl = max(dot(n, L), 0.0), sh = 1.0;
  vec3 q = vSun.xyz / vSun.w * 0.5 + 0.5;
  if (all(greaterThan(q, vec3(0.0))) && all(lessThan(q, vec3(1.0)))) {
    q.z -= 0.0012 + 0.002 * (1.0 - nl);
    sh = 0.0;
    for (int i = 0; i < 4; i++) sh += texture(uShadow, vec3(q.xy + vec2(i & 1, i >> 1) * ${(1.4 / SHADOW).toFixed(6)} - ${(0.7 / SHADOW).toFixed(6)}, q.z)) * 0.25;
  }
  vec3 warm = vec3(1.0, 0.78, 0.5) * 44.0 / (3.0 + dist * dist);
  vec3 cool = vec3(0.16, 0.24, 0.36) * (0.45 + 0.55 * max(dot(n, normalize(vec3(0.3, 0.5, -0.6))), 0.0));
  vec3 amb = mix(vec3(0.17, 0.12, 0.1), vec3(0.2, 0.2, 0.24), n.y * 0.5 + 0.5) + cool * 0.6;
  vec3 light = c * (amb + warm * nl * sh) * mix(1.0, 0.72, metal);

  vec3 h = normalize(L + v), r = reflect(-v, n);
  float spec = pow(max(dot(n, h), 0.0), mix(6.0, 70.0, gloss)) * gloss * gloss;
  vec3 tone = mix(vec3(0.35), base.rgb * 1.5, metal);
  light += warm * spec * sh * tone;
  // Polished metal mirrors a made-up room: warm above on the lamp side, dark wood below
  float up = r.y * 0.5 + 0.5, side = clamp(0.5 - r.x * 0.5, 0.0, 1.0);
  vec3 room = mix(vec3(0.1, 0.06, 0.04), mix(vec3(0.16, 0.22, 0.32), vec3(0.95, 0.68, 0.4), side), smoothstep(0.3, 0.95, up));
  light += room * base.rgb * metal * 0.75;
  float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0);
  light += cool * rim * 0.5 * (1.0 - cover);

  if (uAlpha < 1.0) {
    float a = max(uAlpha + rim * 0.5 + spec * 1.5 * sh, cover * (0.55 + 0.45 * g.b));
    if (paint > 0) a = max(a, 0.6);
    if (a < bayer(gl_FragCoord.xy)) discard;
  }
  if (uKind == 1) light = base.rgb * 1.5;
  light += uGlow;
  light = light / (1.0 + max(light - 0.75, 0.0) * 0.8);
  vec2 e = gl_FragCoord.xy / uRes - 0.5;
  o = vec4(crunch(light * (1.0 - dot(e, e) * 0.7)), 1.0);
}`;

const SHADOW_VS = `#version 300 es
layout(location=0) in vec3 aPos;
uniform mat4 uSun, uModel;
void main() { gl_Position = uSun * uModel * vec4(aPos, 1.0); }`;
const SHADOW_FS = `#version 300 es
precision mediump float;
void main() {}`;

const DUST_VS = `#version 300 es
layout(location=0) in vec4 aPos; // size in w
layout(location=1) in vec4 aCol;
uniform mat4 uView; uniform vec2 uRes;
out vec4 vCol;
void main() { gl_Position = uView * vec4(aPos.xyz, 1.0); gl_PointSize = max(1.0, aPos.w * uRes.y / gl_Position.w); vCol = aCol; }`;
const DUST_FS = `#version 300 es
precision highp float; precision highp int;
in vec4 vCol; out vec4 o;
${COMMON}
void main() { if (vCol.a < bayer(gl_FragCoord.xy)) discard; o = vec4(crunch(vCol.rgb), 1.0); }`;

function program(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {};
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
    const name = gl.getActiveUniform(p, i).name.replace('[0]', '');
    u[name] = gl.getUniformLocation(p, name);
  }
  return { p, u };
}

export class Renderer {
  constructor(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 is not available');
    this.gl = gl;
    this.canvas = canvas;
    this.main = program(gl, VS, FS);
    this.shadow = program(gl, SHADOW_VS, SHADOW_FS);
    this.dust = program(gl, DUST_VS, DUST_FS);
    this.clean = false;
    this.sun = mul(perspective(1.3, 1, 1.2, 12), lookAt(LAMP, [0, 0.5, 0]));

    this.map = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.map);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.map, 0);
    gl.drawBuffers([gl.NONE]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    this.specks = gl.createVertexArray();
    this.speckData = gl.createBuffer();
    gl.bindVertexArray(this.specks);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.speckData);
    for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); }
  }

  texture(w, h, data) {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  }

  // Sends a part to the graphics card
  load(part) {
    const gl = this.gl, { verts, count, W, H } = part.mesh, vao = gl.createVertexArray(), vbo = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
    let off = 0;
    [3, 3, 2].forEach((n, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, STRIDE * 4, off);
      off += n * 4;
    });
    part.dirty = false;
    return { vao, vbo, count, W, H, base: this.texture(W, H, part.base), grime: this.texture(W, H, part.grime), state: this.texture(W, H, part.state) };
  }

  update(gpu, state) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, gpu.state);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gpu.W, gpu.H, gl.RGBA, gl.UNSIGNED_BYTE, state);
  }

  free(gpu) {
    this.gl.deleteVertexArray(gpu.vao);
    this.gl.deleteBuffer(gpu.vbo);
    for (const t of [gpu.base, gpu.grime, gpu.state]) this.gl.deleteTexture(t);
  }

  // things: [{ gpu, model, kind, alpha, dirt, trace, glow, noShadow }]
  frame(things, view, eye, time, specks = []) {
    const gl = this.gl, { width, height } = this.canvas;
    gl.enable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.viewport(0, 0, SHADOW, SHADOW);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.shadow.p);
    gl.uniformMatrix4fv(this.shadow.u.uSun, false, this.sun);
    for (const t of things) {
      if (t.noShadow || t.alpha < 1) continue;
      gl.uniformMatrix4fv(this.shadow.u.uModel, false, t.model);
      gl.bindVertexArray(t.gpu.vao);
      gl.drawArrays(gl.TRIANGLES, 0, t.gpu.count);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    gl.clearColor(0.03, 0.03, 0.05, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.main.p);
    const u = this.main.u;
    gl.uniformMatrix4fv(u.uView, false, view);
    gl.uniformMatrix4fv(u.uSun, false, this.sun);
    gl.uniform3fv(u.uEye, eye);
    gl.uniform3fv(u.uLamp, LAMP);
    gl.uniform3fv(u.uPaints, PAINTS.flatMap(p => p?.rgb || [0, 0, 0]));
    gl.uniform2f(u.uRes, width, height);
    gl.uniform1f(u.uTime, time);
    gl.uniform1f(u.uClean, this.clean ? 1 : 0);
    ['uBase', 'uGrime', 'uState', 'uShadow'].forEach((n, i) => gl.uniform1i(u[n], i));
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, this.map);
    for (const t of things) {
      gl.uniformMatrix4fv(u.uModel, false, t.model);
      gl.uniform1i(u.uKind, t.kind || 0);
      gl.uniform1f(u.uAlpha, t.alpha ?? 1);
      gl.uniform3fv(u.uDirt, t.dirt || [0.24, 0.2, 0.15]);
      gl.uniform3fv(u.uTrace, t.trace || [0, 0, 0]);
      gl.uniform3fv(u.uGlow, t.glow || [0, 0, 0]);
      [t.gpu.base, t.gpu.grime, t.gpu.state].forEach((x, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); });
      gl.bindVertexArray(t.gpu.vao);
      gl.drawArrays(gl.TRIANGLES, 0, t.gpu.count);
    }
    if (!specks.length) return;
    gl.useProgram(this.dust.p);
    gl.uniformMatrix4fv(this.dust.u.uView, false, view);
    gl.uniform2f(this.dust.u.uRes, width, height);
    gl.uniform1f(this.dust.u.uClean, this.clean ? 1 : 0);
    gl.bindVertexArray(this.specks);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.speckData);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(specks), gl.DYNAMIC_DRAW);
    gl.drawArrays(gl.POINTS, 0, specks.length / 8);
  }
}

// ---------- Column-major 4x4 matrices ----------

export function mul(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  }
  return o;
}

export function perspective(fov, aspect, near, far) {
  const f = 1 / Math.tan(fov / 2), k = 1 / (near - far);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * k, -1, 0, 0, 2 * far * near * k, 0]);
}

// Right, up and forward of a camera at e looking at t
export function basis(e, t) {
  const f = t.map((v, i) => v - e[i]), l = Math.hypot(...f);
  f.forEach((v, i) => { f[i] = v / l; });
  const k = Math.hypot(f[0], f[2]), r = [-f[2] / k, 0, f[0] / k];
  return { r, u: [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]], f };
}

export function lookAt(e, t) {
  const { r, u, f } = basis(e, t), d = v => -(v[0] * e[0] + v[1] * e[1] + v[2] * e[2]);
  return new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, d(r), d(u), -d(f), 1]);
}

// Turns about the upright axis, then tips towards the viewer
export function rotate([x, y, z], yaw, pitch) {
  const c = Math.cos(yaw), s = Math.sin(yaw), C = Math.cos(pitch), S = Math.sin(pitch), X = c * x + s * z, Z = c * z - s * x;
  return [X, C * y - S * Z, S * y + C * Z];
}
export function unrotate([x, y, z], yaw, pitch) {
  const c = Math.cos(yaw), s = Math.sin(yaw), C = Math.cos(pitch), S = Math.sin(pitch), Y = C * y + S * z, Z = C * z - S * y;
  return [c * x - s * Z, Y, s * x + c * Z];
}

// Puts the point c of a model at position p, turned
export function pose(p, yaw, pitch, c) {
  const x = rotate([1, 0, 0], yaw, pitch), y = rotate([0, 1, 0], yaw, pitch), z = rotate([0, 0, 1], yaw, pitch), o = rotate(c, yaw, pitch);
  return new Float32Array([...x, 0, ...y, 0, ...z, 0, p[0] - o[0], p[1] - o[1], p[2] - o[2], 1]);
}
