// The Mending Hour: the bench, the hands and the story around them.
import { Renderer, basis, lookAt, mul, perspective, pose, rotate, unrotate } from './gl.js';
import { raycast } from './mesh.js';
import { makeRoom } from './room.js';
import { ITEMS } from './items.js';
import { Job, PAINTS, SIZES } from './restore.js';
import { Audio } from './audio.js';
import { Intro } from './intro.js';
import { PIXELS, loadGame, loadSettings, saveGame, saveSettings } from './store.js';

const VERSION = '0.1';
const EYE = [0, 2.35, 5.4], LOOK = [0, 1.05, 0], CAM = basis(EYE, LOOK);
const TOOLS = [
  { id: 'driver', name: 'Screwdriver', hint: 'Click a part to take it off. Click a loose part to put it back.' },
  { id: 'brush', name: 'Brush', hint: 'Rub the dirt off. Drag beside the piece to turn it.' },
  { id: 'sand', name: 'Sandpaper', hint: 'Rub away the rust. Brush the spot first.' },
  { id: 'paint', name: 'Paint', hint: 'Choose a colour, or leave it bare. Both are fine.' },
];
// Where loose parts lie on the bench
const SLOTS = [[-1.95, 0.75], [1.95, 0.75], [-2.05, -0.35], [2.05, -0.35], [-1.15, 1.1], [1.15, 1.1], [-1.3, -1.25], [1.3, -1.25], [0, 1.3], [0, -1.5]];

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * (3 - 2 * t);

const settings = loadSettings(), save = loadGame(), audio = new Audio(), canvas = $('view');
let renderer, room;
try {
  renderer = new Renderer(canvas);
  room = makeRoom(renderer);
} catch (e) {
  $('error').hidden = false;
  $('intro').hidden = true;
  throw e;
}

let job = null, scene = 'title', time = 0;
let tool = 'driver', size = 1, paint = 2, held = null; // held: id of a loose part, or null for the assembled piece
let turn = { yaw: 0.5, pitch: 0.12 }, zoom = 1, hover = null, specks = [], saveSoon = 0, hintTimer = 0;
let rub = { on: false, speed: 0 };

// ---------- Job on the bench ----------

const byId = id => ITEMS.find(i => i.id === id);
const nextItem = () => ITEMS.find(i => !save.done[i.id]);

function openJob(item, saved) {
  if (job) for (const p of job.parts) renderer.free(p.gpu);
  job = new Job(item, saved);
  const box = { min: [9, 9, 9], max: [-9, -9, -9] };
  for (const p of job.parts) {
    p.gpu = renderer.load(p);
    p.fly = 1; p.from = null; p.now = null;
    for (let i = 0; i < 3; i++) { box.min[i] = Math.min(box.min[i], p.mesh.min[i]); box.max[i] = Math.max(box.max[i], p.mesh.max[i]); }
  }
  job.center = box.min.map((v, i) => (v + box.max[i]) / 2);
  job.low = box.min[1];
  job.radius = Math.hypot(...box.max.map((v, i) => (v - box.min[i]) / 2));
  held = null; zoom = 1; hover = null; specks = [];
  turn = { yaw: 0.5, pitch: 0.12 };
}

function store() {
  saveSoon = 0;
  if (job && (scene === 'work' || scene === 'choice')) { save.current = job.item.id; save.jobs[job.item.id] = job.save(); }
  if (!saveGame(save)) hint('Your browser is not letting me save. Progress lasts until you close the page.', 6);
}

const aspect = () => canvas.width / canvas.height;
// Upright screens see more floor and ceiling, so the work never has to move back into the wall
const slope = () => 0.365 / Math.min(1, Math.max(0.45, aspect()));
function front(radius) {
  const d = radius / 0.343 * 1.12 / zoom;
  return CAM.f.map((f, i) => EYE[i] + f * d + CAM.u[i] * d * 0.035);
}

// Where a part belongs right now
function target(p) {
  const c = p.mesh.center;
  if (job.attached.has(p.id)) {
    const free = held === null, yaw = free ? turn.yaw : 0.5, pitch = free ? turn.pitch : 0;
    const at = free ? front(job.radius) : [0, job.center[1] - job.low + 0.02, -0.75];
    const off = rotate(c.map((v, i) => v - job.center[i]), yaw, pitch);
    return { p: at.map((v, i) => v + off[i]), yaw, pitch };
  }
  if (held === p.id) return { p: front(Math.max(0.3, p.mesh.radius)), ...turn };
  const loose = job.parts.filter(q => q.id !== job.root), [side, z] = SLOTS[loose.indexOf(p) % SLOTS.length];
  const x = Math.sign(side) * Math.min(Math.abs(side), Math.max(0.9, 2.6 - p.mesh.radius)); // long parts stay in view
  return { p: [x, c[1] - p.mesh.min[1] + 0.02, z], yaw: 0.35, pitch: 0 };
}

function place(p, dt) {
  const t = target(p);
  if (!p.now || p.fly >= 1) p.now = t;
  else {
    p.fly = Math.min(1, p.fly + dt * 2.2);
    const k = ease(p.fly), lift = Math.sin(k * Math.PI) * 0.35, a = p.from;
    const spin = Math.atan2(Math.sin(t.yaw - a.yaw), Math.cos(t.yaw - a.yaw));
    p.now = { p: a.p.map((v, i) => lerp(v, t.p[i], k) + (i === 1 ? lift : 0)), yaw: a.yaw + spin * k, pitch: lerp(a.pitch, t.pitch, k) };
  }
  p.model = pose(p.now.p, p.now.yaw, p.now.pitch, p.mesh.center);
}
const launch = parts => { for (const p of parts) { p.from = p.now; p.fly = 0; } };

function hold(id) {
  if (held === id) return;
  launch(job.parts.filter(p => p.id === id || p.id === held || job.attached.has(p.id)));
  held = id;
  zoom = 1;
  const [yaw, pitch] = (id && job.byId[id].def.view) || [0.5, 0.12];
  turn = { yaw, pitch };
  audio.tap();
  refresh();
}

function takeOff(p) {
  if (p.id === job.root) return say(`Everything else is fastened to the ${p.def.name.toLowerCase()}. It stays.`);
  const over = job.holdsDown(p.id);
  if (over) { audio.stuck(); return say(`The ${over.def.name.toLowerCase()} has to come off first.`); }
  launch([p]);
  job.detach(p.id);
  audio.loosen();
  refresh();
  saveSoon = 1;
}

function putBack(p) {
  const under = job.missingUnder(p.id);
  if (under) { audio.stuck(); return say(`The ${under.def.name.toLowerCase()} goes on before this.`); }
  launch(held === p.id ? job.parts.filter(q => q === p || job.attached.has(q.id)) : [p]);
  job.attach(p.id);
  if (held === p.id) { held = null; turn = { yaw: 0.5, pitch: 0.12 }; zoom = 1; }
  audio.fasten();
  if (job.ready) { audio.finish(); say('Good as it will ever be. Paint it if you like, or give it back.', 7); }
  refresh();
  saveSoon = 1;
}

// ---------- Pointing and rubbing ----------

function ray(x, y) {
  const h = slope(), nx = (x / innerWidth * 2 - 1) * h * innerWidth / innerHeight, ny = (1 - y / innerHeight * 2) * h;
  const d = CAM.f.map((f, i) => f + CAM.r[i] * nx + CAM.u[i] * ny), l = Math.hypot(...d);
  return d.map(v => v / l);
}

function pick(x, y, only = () => true) {
  const d = ray(x, y);
  let best = null;
  for (const p of job.parts) {
    if (!only(p) || !p.now) continue;
    const { yaw, pitch } = p.now, o = unrotate(EYE.map((v, i) => v - p.now.p[i]), yaw, pitch).map((v, i) => v + p.mesh.center[i]);
    const hit = raycast(p.mesh, o, unrotate(d, yaw, pitch));
    if (hit && (!best || hit.t < best.t)) best = { ...hit, part: p, world: EYE.map((v, i) => v + d[i] * hit.t) };
  }
  return best;
}
const inHand = p => (held === null ? job.attached.has(p.id) : p.id === held);

function useTool(x, y, dt) {
  const hit = pick(x, y, inHand);
  if (!hit) return false;
  const { part } = hit, was = job.found;
  const r = part.stamp(tool, hit.point, hit.normal, SIZES[size], { power: 850 * dt, paint, keep: job.keep });
  if (r.worked) {
    saveSoon = 1;
    if (tool !== 'paint') puff(hit.world, tool === 'sand' ? [0.6, 0.3, 0.12] : part.def.dirt || [0.42, 0.35, 0.27], 2);
  } else if (r.blocked) say(tool === 'sand' ? 'Brush this spot first.' : 'Paint will not stick to dirt or rust.');
  if (r.done === 'trace') { say('Gone. Only smooth metal now.', 5); audio.shine(); }
  else if (r.done && part.clean) { say(`${part.def.name}: clean.`, 3); audio.shine(); sparkle(part); }
  if (!was && job.found && !job.choice) discover();
  refreshBars();
  return true;
}

function puff(at, color, n) {
  for (let i = 0; i < n && specks.length < 160; i++) {
    const k = 0.7 + Math.random() * 0.6;
    specks.push({ p: at.map(v => v + (Math.random() - 0.5) * 0.12), v: [(Math.random() - 0.5) * 0.7, 0.2 + Math.random() * 0.5, 0.2 + Math.random() * 0.4], c: color.map(c => c * k), life: 1, fall: 2.2, s: 0.02 });
  }
}
function sparkle(p) {
  for (let i = 0; i < 26; i++) {
    const d = [0, 0, 0].map(() => Math.random() * 2 - 1), l = Math.hypot(...d) || 1;
    specks.push({ p: p.now.p.map((v, k) => v + d[k] / l * p.mesh.radius * 0.8), v: d.map(v => v / l * 0.35), c: [1, 0.85, 0.5], life: 1, fall: -0.1, s: 0.018 });
  }
}

const pointers = new Map();
let drag = null, pinch = 0;

canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointerdown', e => {
  audio.unlock();
  if (scene !== 'work') return;
  try { canvas.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
  pointers.set(e.pointerId, [e.clientX, e.clientY]);
  if (pointers.size === 2) { drag = { mode: 'turn', moved: 99 }; pinch = 0; rub.on = false; return; }
  const hit = e.button === 0 && tool !== 'driver' && pick(e.clientX, e.clientY, inHand);
  drag = { mode: hit ? 'rub' : 'turn', moved: 0, x: e.clientX, y: e.clientY, button: e.button };
  if (hit) rub = { on: true, speed: 0, x: e.clientX, y: e.clientY, fresh: true };
});
canvas.addEventListener('pointermove', e => {
  moveRing(e);
  if (scene !== 'work') return;
  const last = pointers.get(e.pointerId);
  if (!last) { if (e.pointerType === 'mouse') hover = pick(e.clientX, e.clientY)?.part || null; return; }
  const dx = e.clientX - last[0], dy = e.clientY - last[1];
  pointers.set(e.pointerId, [e.clientX, e.clientY]);
  if (!drag) return;
  drag.moved += Math.abs(dx) + Math.abs(dy);
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (pinch) setZoom(zoom * d / pinch);
    pinch = d;
    turnBy(dx * 0.005, dy * 0.005);
  } else if (drag.mode === 'turn') { if (drag.moved > 6) turnBy(dx * 0.01, dy * 0.01); }
  else { rub.speed = Math.min(1, rub.speed + Math.hypot(dx, dy) / 60); rub.x = e.clientX; rub.y = e.clientY; }
});
function release(e) {
  if (!pointers.delete(e.pointerId)) return;
  rub.on = false;
  const click = drag && e.type === 'pointerup' && !pointers.size && drag.moved <= 6 && drag.button === 0 && drag.mode === 'turn';
  if (!pointers.size) drag = null;
  if (click) press(e.clientX, e.clientY);
}
for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, release);
canvas.addEventListener('pointerleave', () => { $('ring').hidden = true; hover = null; });
canvas.addEventListener('wheel', e => { e.preventDefault(); if (scene === 'work') setZoom(zoom * Math.exp(-e.deltaY * 0.001)); }, { passive: false });

const setZoom = z => { zoom = Math.max(0.7, Math.min(2.4, z)); };
function turnBy(yaw, pitch) {
  turn.yaw += yaw;
  turn.pitch = Math.max(-1.55, Math.min(1.55, turn.pitch + pitch));
}

function press(x, y) {
  const p = pick(x, y)?.part;
  if (!p) return;
  const off = !job.attached.has(p.id);
  if (tool === 'driver') { if (off) putBack(p); else if (held === null) takeOff(p); else hold(null); }
  else if (!inHand(p)) hold(off ? p.id : null);
}

function moveRing(e) {
  const ring = $('ring'), show = scene === 'work' && tool !== 'driver' && e.pointerType !== 'touch';
  ring.hidden = !show;
  if (!show) return;
  const r = held ? Math.max(0.3, job.byId[held].mesh.radius) : job.radius, d = Math.hypot(...front(r).map((v, i) => v - EYE[i])) - r * 0.4;
  const px = SIZES[size] / d / slope() * innerHeight;
  Object.assign(ring.style, { left: e.clientX + 'px', top: e.clientY + 'px', width: px + 'px', height: px + 'px' });
}

// ---------- Panels ----------

function hint(text, seconds = 0) { $('hint').textContent = text; hintTimer = seconds; }
const say = (text, seconds = 3.5) => hint(text, seconds);
const toolHint = () => hint(TOOLS.find(t => t.id === tool).hint);

function setTool(id) {
  tool = id;
  $('ring').hidden = true;
  toolHint();
  refresh();
}

function refresh() {
  if (!job) return;
  $('item').textContent = job.item.name;
  $('tools').replaceChildren(...TOOLS.map((t, i) => {
    const b = el('button', { className: t.id === tool ? 'on' : '', onclick: () => setTool(t.id) }, t.name, el('small', {}, `Key ${i + 1}`));
    b.setAttribute('aria-pressed', t.id === tool);
    return b;
  }));
  $('sizes').hidden = tool === 'driver';
  $('sizes').replaceChildren(...SIZES.map((_, i) => {
    const b = el('button', { className: i === size ? 'on' : '', ariaLabel: ['Small', 'Medium', 'Large'][i], onclick: () => { size = i; refresh(); } }, el('i'));
    b.firstChild.style.cssText = `width:${8 + i * 7}px;height:${8 + i * 7}px`;
    return b;
  }));
  $('paints').hidden = tool !== 'paint';
  $('paints').replaceChildren(...PAINTS.map((p, i) => {
    const b = el('button', { className: (i === paint ? 'on ' : '') + (p ? '' : 'wide'), title: p?.name || 'Bare', ariaLabel: p?.name || 'Bare', onclick: () => { paint = i; refresh(); } }, p ? '' : 'Bare');
    if (p) b.style.background = `rgb(${p.rgb.map(v => Math.round(v * 255))})`;
    return b;
  }), el('button', { className: 'wide', onclick: coatAll }, held ? 'Coat this part' : 'Coat everything'));
  $('parts').replaceChildren(...job.parts.map(p => el('button', { onclick: () => hold(job.attached.has(p.id) ? null : p.id) }, p.def.name)));
  const act = $('action'), loose = held && !job.attached.has(held);
  act.hidden = !loose && !job.ready;
  act.className = 'main';
  act.textContent = loose ? 'Fasten it back on' : `Give it back to ${job.item.owner.split(' ')[0]}`;
  act.onclick = loose ? () => putBack(job.byId[held]) : giveBack;
  refreshBars();
}

function refreshBars() {
  $('progress').style.width = job.progress * 100 + '%';
  [...$('parts').children].forEach((b, i) => {
    const p = job.parts[i], off = !job.attached.has(p.id);
    b.className = [off && 'off', p.clean && 'clean', held === p.id && 'on'].filter(Boolean).join(' ');
    b.style.setProperty('--done', p.progress * 100 + '%');
    b.ariaLabel = `${p.def.name}, ${off ? 'loose' : 'fastened'}, ${Math.round(p.progress * 100)} percent clean`;
  });
  const m = $('mark');
  m.hidden = !job.choice || job.outcome === 'gone';
  m.textContent = job.keep ? 'Mark: keeping it' : 'Mark: letting it go';
  if ($('action').hidden && job.ready) refresh();
}

function coatAll() {
  for (const p of job.parts.filter(inHand)) p.coat(paint, job.keep);
  audio.burst(0, 0.4, 0.3, 'lowpass', 900);
  refreshBars();
  saveSoon = 1;
}

function sheet(node, kind = '') {
  const s = $('sheet');
  s.className = kind;
  s.replaceChildren(node);
  s.hidden = false;
  node.querySelector('button')?.focus({ preventScroll: true });
}
const closeSheet = () => { $('sheet').hidden = true; };
const button = (text, onclick, className = '') => el('button', { onclick, className }, text);
const card = (...kids) => el('div', { className: 'card' }, ...kids);
const paras = list => list.map(t => el('p', {}, t));

function title() {
  scene = 'title';
  $('work').hidden = true;
  $('ring').hidden = true;
  const next = nextItem(), current = byId(save.current) && !save.done[save.current] ? byId(save.current) : null;
  const finished = ITEMS.filter(i => save.done[i.id]);
  const start = current || next;
  if (!job && start) openJob(start, save.jobs[start.id]);
  else if (!job) openJob(ITEMS[0], save.jobs[ITEMS[0].id]);
  sheet(el('div', { className: 'plain' },
    el('h1', {}, 'The Mending Hour'),
    el('p', {}, 'After dark, people leave broken things at your door.'),
    el('div', { className: 'buttons' }, ...[
      current && button('Back to the bench', () => { begin(current); }, 'main'),
      !current && next && button(finished.length ? 'Open the door' : 'Light the lamp', () => letter(next), 'main'),
      finished.length && button('Mend something again', shelf),
      button('Settings', () => options(title)),
    ].filter(Boolean)),
    el('small', {}, `Version ${VERSION} by Bihune Games`)), 'title');
}

function shelf() {
  sheet(card(el('h1', {}, 'Mend something again'), ...paras(['The first repair stays as it was, and so does the keepsake on your shelf.']),
    el('div', { className: 'buttons' }, ...ITEMS.filter(i => save.done[i.id]).map(i => button(i.name, () => { delete save.jobs[i.id]; letter(i); })), button('Back', title))));
}

function letter(item) {
  audio.paper();
  openJob(item, save.jobs[item.id]);
  scene = 'letter';
  $('work').hidden = true;
  sheet(card(el('h1', {}, item.name), ...paras(item.letter), el('p', { className: 'from' }, `${item.owner}, who ${item.job}`),
    el('div', { className: 'buttons' }, button('Take it to the bench', () => begin(item), 'main'))));
}

function begin(item) {
  if (job?.item !== item) openJob(item, save.jobs[item.id]);
  closeSheet();
  scene = 'work';
  $('work').hidden = false;
  setTool('driver');
  if (job.progress < 0.01 && job.whole) hint('Turn it around and have a look. Drag to turn, scroll or pinch to come closer.');
  store();
  if (job.found && !job.choice) discover(); // closed the game before answering
}

function discover() {
  const { trace } = job.item;
  scene = 'choice';
  rub.on = false;
  audio.secret();
  store();
  const choose = c => { job.choice = c; resume(); say(c === 'keep' ? 'You will work around it.' : 'Sandpaper or paint will take it off, whenever you are ready.', 6); refresh(); saveSoon = 1; };
  sheet(card(el('h1', {}, trace.name), ...paras([trace.found, 'It is not in the letter. You could leave it, or make the surface whole again.']),
    el('div', { className: 'buttons' }, button('Leave it there', () => choose('keep')), button('Let it go', () => choose('erase')))));
}
$('mark').onclick = () => {
  job.choice = job.keep ? 'erase' : 'keep';
  say(job.keep ? 'You will work around the mark.' : 'Sandpaper or paint will now take the mark off.');
  refresh(); saveSoon = 1;
};

function resume() { closeSheet(); scene = 'work'; $('work').hidden = false; }
function pauseMenu() {
  if (scene !== 'work') return;
  store();
  scene = 'pause';
  rub.on = false;
  sheet(card(el('h1', {}, 'A short break'), ...paras(['Nothing here is in a hurry. Your work is saved.']),
    el('div', { className: 'buttons' }, button('Back to work', resume, 'main'), button('Read the letter', () => {
      sheet(card(el('h1', {}, job.item.name), ...paras(job.item.letter), el('p', { className: 'from' }, `${job.item.owner}, who ${job.item.job}`), el('div', { className: 'buttons' }, button('Back to work', resume, 'main'))));
    }), button('Settings', () => options(() => { scene = 'work'; pauseMenu(); })), button('Leave for tonight', title))));
}
$('pause').onclick = pauseMenu;

function options(back) {
  const row = (label, value, change) => {
    const b = el('b', {}, value());
    const step = d => button(d < 0 ? '-' : '+', () => { change(d); saveSettings(settings); applySettings(); b.textContent = value(); });
    const [less, more] = [step(-1), step(1)];
    less.ariaLabel = `${label} down`; more.ariaLabel = `${label} up`;
    return el('div', { className: 'setting' }, el('span', {}, label), el('span', {}, less, b, more));
  };
  const level = (label, key) => row(label, () => settings[key] || 'Off', d => { settings[key] = Math.max(0, Math.min(10, settings[key] + d)); });
  sheet(card(el('h1', {}, 'Settings'), level('Music', 'music'), level('Tools', 'effects'), level('Rain', 'rain'),
    row('Picture', () => PIXELS[settings.pixels].name, d => { settings.pixels = (settings.pixels + d + PIXELS.length) % PIXELS.length; }),
    el('div', { className: 'buttons' }, button('Done', back, 'main'),
      ...(document.fullscreenEnabled ? [button('Full screen', () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}))] : []))));
}

function giveBack() {
  const { item, outcome } = job, pictures = [true, false].map(portrait);
  scene = 'story';
  $('work').hidden = true;
  $('ring').hidden = true;
  audio.paper();
  const slider = el('input', { type: 'range', min: 0, max: 100, value: 50, ariaLabel: 'Compare before and after' });
  const frame = el('div', { className: 'compare' }, el('img', { src: pictures[1], alt: 'After the repair' }), el('img', { src: pictures[0], alt: 'Before the repair' }));
  slider.oninput = () => frame.style.setProperty('--cut', slider.value + '%');
  frame.onpointermove = e => { const r = frame.getBoundingClientRect(); slider.value = (e.clientX - r.left) / r.width * 100; slider.oninput(); };
  const wide = card(el('h1', {}, 'Before and after'), frame, slider, el('div', { className: 'buttons' }, button(`Give it to ${item.owner.split(' ')[0]}`, () => {
    const first = !save.done[item.id];
    save.done[item.id] ||= outcome;
    save.jobs[item.id] = job.save();
    save.current = null;
    store();
    audio.finish();
    sheet(card(...paras(outcome === 'kept' ? item.kept : item.gone), ...(first ? [el('p', { className: 'gift' }, `For your shelf: ${item.gift}.`)] : []),
      el('div', { className: 'buttons' }, button(nextItem() ? 'Close up for tonight' : 'Turn the lamp down', nextItem() || !first ? title : ending, 'main'))));
  }, 'main'), button('Keep working', resume)));
  wide.classList.add('wide');
  sheet(wide);
}

function ending() {
  sheet(card(el('h1', {}, 'The hour is up, for now'), ...paras([
    'A key, a roll and a feather on the shelf. Out past the window the ferry goes by with a new light at the bow, and in a house up the hill two people are arguing about a boat.',
    'There will be another knock. There always is.',
    'Thank you for playing version 0.1.',
  ]), el('div', { className: 'buttons' }, button('Good night', title, 'main'))));
}

// ---------- Drawing ----------

function applySettings() {
  audio.setVolumes(settings.music / 10, settings.effects / 10, settings.rain / 10);
  const { rows, clean } = PIXELS[settings.pixels], scale = Math.min(devicePixelRatio || 1, 2);
  renderer.clean = !!clean;
  canvas.height = Math.min(rows, Math.round(innerHeight * scale));
  canvas.width = Math.max(1, Math.round(canvas.height * innerWidth / innerHeight));
}
addEventListener('resize', applySettings);

const viewMatrix = () => mul(perspective(2 * Math.atan(slope()), aspect(), 0.1, 30), lookAt(EYE, LOOK));
function draw(withGlow = true) {
  const things = [...room.things, ...ITEMS.filter(i => save.done[i.id]).map(i => room.keepsakes[i.id])];
  // Glass last, so that what is behind it is already there
  for (const p of [...job.parts].sort((a, b) => (b.def.alpha || 1) - (a.def.alpha || 1))) {
    const lit = withGlow && scene === 'work' && hover === p && !drag && (tool === 'driver' || !inHand(p));
    things.push({ gpu: p.gpu, model: p.model, alpha: p.def.alpha ?? 1, dirt: p.def.dirt, trace: job.item.trace.color, glow: lit ? [0.13, 0.085, 0.03] : null });
  }
  renderer.frame(things, viewMatrix(), EYE, time, withGlow ? specks.flatMap(s => [...s.p, s.s * Math.min(1, s.life * 2), ...s.c, Math.min(1, s.life * 2)]) : []);
}

// A photograph of the piece as it is now, or as it came in
function portrait(before) {
  const old = { turn, zoom, held, w: canvas.width, h: canvas.height };
  canvas.width = 640; canvas.height = 400;
  turn = { yaw: 0.5, pitch: 0.14 }; zoom = 1; held = null;
  for (const p of job.parts) {
    p.fly = 1;
    place(p, 0);
    renderer.update(p.gpu, before ? new Uint8Array(p.state.length) : p.state);
  }
  draw(false);
  const url = canvas.toDataURL();
  canvas.width = old.w; canvas.height = old.h;
  ({ turn, zoom, held } = old);
  for (const p of job.parts) p.dirty = true;
  return url;
}

let last = 0, intro = new Intro($('intro'), audio);
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now;
  time += dt;
  if (intro) {
    if (!intro.draw(dt)) return;
    endIntro();
  }
  if (!job) return;
  if (scene === 'title' || scene === 'letter') turn.yaw += dt * 0.12;
  if (scene === 'work') {
    if (rub.on) {
      // Fill in the way since the last frame, so fast strokes leave no gaps
      const steps = rub.fresh ? 1 : Math.max(1, Math.min(6, Math.ceil(Math.hypot(rub.x - rub.px, rub.y - rub.py) / 14)));
      for (let i = 1; i <= steps && rub.on; i++) {
        const k = i / steps;
        useTool(rub.fresh ? rub.x : lerp(rub.px, rub.x, k), rub.fresh ? rub.y : lerp(rub.py, rub.y, k), Math.max(dt, 0.016) * (rub.speed > 0.05 || rub.fresh ? 1 : 0.35));
      }
      rub.px = rub.x; rub.py = rub.y; rub.fresh = false;
    }
    if (hintTimer > 0 && (hintTimer -= dt) <= 0) toolHint();
    if (saveSoon > 0 && !rub.on && (saveSoon -= dt) <= 0) store();
  }
  rub.speed *= Math.exp(-dt * 7);
  for (const s of specks) { s.life -= dt * 1.3; s.v[1] -= s.fall * dt; for (let i = 0; i < 3; i++) s.p[i] += s.v[i] * dt; }
  specks = specks.filter(s => s.life > 0);
  for (const p of job.parts) {
    place(p, dt);
    if (p.dirty) { renderer.update(p.gpu, p.state); p.dirty = false; }
  }
  draw();
  audio.update(rub.on ? tool : null, rub.speed, scene === 'work' ? 'work' : 'evening');
}

function endIntro() {
  intro = null;
  $('intro').hidden = true;
  title();
}
$('intro').addEventListener('pointerdown', () => { audio.unlock(); if (intro) endIntro(); });
addEventListener('pointerdown', () => audio.unlock(), true);
addEventListener('keydown', e => {
  audio.unlock();
  if (intro) { endIntro(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Escape') { if (scene === 'work') pauseMenu(); else if (scene === 'pause') resume(); return; }
  if (scene !== 'work') return;
  const n = Number(e.key);
  if (n >= 1 && n <= TOOLS.length) setTool(TOOLS[n - 1].id);
  else if (e.key === '[' || e.key === ']') { size = Math.max(0, Math.min(SIZES.length - 1, size + (e.key === ']' ? 1 : -1))); refresh(); }
  else if (e.key === '+' || e.key === '=') setZoom(zoom * 1.1);
  else if (e.key === '-') setZoom(zoom / 1.1);
  else {
    const d = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, -0.12], ArrowDown: [0, 0.12] }[e.key];
    if (d) { e.preventDefault(); turnBy(...d); }
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && scene === 'work') store();
  if (audio.ctx) document.hidden ? audio.ctx.suspend() : audio.ctx.resume();
});

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
if (new URLSearchParams(location.search).has('debug')) window.mending = { get job() { return job; }, get scene() { return scene; }, hold, setTool, refresh, turnBy };
applySettings();
requestAnimationFrame(frame);
