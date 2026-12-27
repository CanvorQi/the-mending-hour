// Everything is synthesised: rain, tools and small mechanical noises. The music is in music.js.
import { Music } from './music.js';

const TOOLS = { brush: ['bandpass', 2300, 0.7, 0.3], sand: ['bandpass', 4300, 1.2, 0.34], paint: ['lowpass', 900, 0.6, 0.4] };

export class Audio {
  constructor() { this.ctx = null; this.levels = [0.6, 0.8, 0.6]; this.last = 0; }

  // Browsers only allow sound after a user gesture
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = this.ctx = new AC();
    this.out = this.gain(0.7);
    this.out.connect(c.createDynamicsCompressor()).connect(c.destination);
    [this.music, this.master, this.rain] = [0, 0, 0].map(v => { const g = this.gain(v); g.connect(this.out); return g; });
    const buf = this.noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.loop('lowpass', 650, 0.4, this.rain).gain.value = 0.22;
    this.loop('bandpass', 5200, 0.5, this.rain).gain.value = 0.035;
    this.tools = Object.fromEntries(Object.entries(TOOLS).map(([k, [type, f, q]]) => [k, this.loop(type, f, q, this.master)]));
    this.band = new Music(c, this.music);
    this.setVolumes(...this.levels);
  }

  gain(v) { const g = this.ctx.createGain(); g.gain.value = v; return g; }
  filter(type, f, q = 1) { const n = this.ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; }
  loop(type, f, q, out) {
    const s = this.ctx.createBufferSource(), g = this.gain(0);
    s.buffer = this.noiseBuf; s.loop = true;
    s.connect(this.filter(type, f, q)).connect(g).connect(out);
    s.start(0, Math.random());
    return g;
  }

  setVolumes(music, effects, rain) {
    this.levels = [music, effects, rain];
    if (!this.ctx) return;
    this.music.gain.value = music;
    this.master.gain.value = effects;
    this.rain.gain.value = rain;
  }

  // Every frame: which tool is touching the work and how fast it moves (0..1)
  update(tool, speed, mood) {
    const c = this.ctx;
    if (!c) return;
    for (const k in this.tools) this.tools[k].gain.setTargetAtTime(k === tool ? TOOLS[k][3] * Math.min(1, 0.15 + speed) : 0, c.currentTime, 0.035);
    if (mood) this.band.run(mood, !this.levels[0]);
    // A drop on the sill now and then
    if (this.levels[2] && c.currentTime - this.last > 0.25 && Math.random() < 0.03) {
      this.last = c.currentTime;
      this.burst(0, 0.03, 0.12, 'bandpass', 1500 + Math.random() * 2500, this.rain);
    }
  }

  burst(wait, len, vol, type, f, out = this.master) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + wait, s = this.ctx.createBufferSource(), g = this.gain(0);
    s.buffer = this.noiseBuf;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    s.connect(this.filter(type, f, 2)).connect(g).connect(out);
    s.start(t, Math.random(), len);
  }

  notes(freqs, step = 0.09, vol = 0.1, len = 0.6) {
    if (!this.ctx) return;
    freqs.forEach((f, i) => {
      const o = this.ctx.createOscillator(), g = this.gain(0), t = this.ctx.currentTime + i * step;
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + len);
      o.connect(g).connect(this.master);
      o.start(t); o.stop(t + len);
    });
  }

  loosen() { for (let i = 0; i < 5; i++) this.burst(i * 0.055, 0.03, 0.4, 'bandpass', 2600 + i * 130); this.burst(0.3, 0.1, 0.3, 'bandpass', 700); }
  fasten() { this.burst(0, 0.09, 0.5, 'bandpass', 600); for (let i = 0; i < 4; i++) this.burst(0.12 + i * 0.06, 0.03, 0.4, 'bandpass', 2900 - i * 130); }
  tap() { this.burst(0, 0.05, 0.25, 'bandpass', 900); }
  stuck() { this.burst(0, 0.08, 0.4, 'lowpass', 320); }
  paper() { this.burst(0, 0.16, 0.16, 'highpass', 3200); this.burst(0.1, 0.12, 0.1, 'highpass', 4200); }
  shine() { this.notes([784, 988, 1175, 1568], 0.07, 0.07, 0.9); }
  secret() { this.notes([440, 554, 659, 831, 659], 0.17, 0.08, 1.4); }
  finish() { this.notes([392, 494, 587, 784, 988, 1175], 0.13, 0.08, 1.8); }
}
