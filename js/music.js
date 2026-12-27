// Original music, never quite the same twice: slow chords, and a small bell that wanders over them.
// Notes are MIDI numbers.
const hz = n => 440 * 2 ** ((n - 69) / 12);

export const SCORES = {
  // The title, the letters
  evening: {
    beat: 0.62, chords: [[50, 57, 62, 65], [46, 53, 58, 62], [41, 57, 60, 65], [48, 55, 60, 64]],
    scale: [74, 77, 79, 81, 84, 86], rest: 0.52,
  },
  // At the bench
  work: {
    beat: 0.5, chords: [[43, 55, 59, 62], [40, 55, 59, 64], [48, 55, 60, 64], [43, 54, 59, 62], [45, 55, 60, 64], [47, 54, 59, 62], [48, 55, 60, 67], [50, 54, 57, 62]],
    scale: [71, 74, 76, 79, 81, 83, 86], rest: 0.6,
  },
};
const STEPS = 8;

export class Music {
  constructor(ctx, out) {
    Object.assign(this, { ctx, mood: null, step: 0, next: 0, at: 2 });
    // One echo makes a small room out of plain tones
    this.out = ctx.createGain();
    const echo = ctx.createDelay(1), back = ctx.createGain(), soft = ctx.createBiquadFilter();
    echo.delayTime.value = 0.37; back.gain.value = 0.36; soft.type = 'lowpass'; soft.frequency.value = 1800;
    this.out.connect(out);
    this.out.connect(echo).connect(soft).connect(back).connect(echo);
    back.connect(out);
  }

  // Keeps a little ahead of the clock; silent only skips the notes
  run(mood, silent) {
    const now = this.ctx.currentTime;
    if (mood !== this.mood) { this.mood = mood; this.step = 0; this.next = now + 0.3; }
    if (this.next < now) this.next = now + 0.05; // tab was asleep
    const score = SCORES[mood];
    while (this.next < now + 0.15) {
      if (!silent) this.play(score, Math.floor(this.step / STEPS) % score.chords.length, this.step % STEPS, this.next);
      this.step++;
      this.next += score.beat;
    }
  }

  play({ chords, scale, beat, rest }, bar, s, t) {
    const chord = chords[bar], late = () => t + Math.random() * 0.02;
    if (s === 0) {
      this.tone('sine', chord[0], t, beat * 7, 0.15, 0.03);
      for (const n of chord.slice(1)) this.tone('triangle', n, t, beat * 9, 0.018, beat * 2);
    }
    if (s === 2 || s === 4 || s === 5) this.bell(chord[1 + (s + bar) % 3] + 12, late(), 0.035);
    if (Math.random() < (s % 2 ? rest + 0.25 : rest)) return;
    // Mostly steps, seldom a leap
    this.at = Math.max(0, Math.min(scale.length - 1, this.at + [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)]));
    this.bell(scale[this.at], late(), 0.06);
  }

  tone(type, n, t, len, vol, attack) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.value = hz(n);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(this.out);
    o.start(t); o.stop(t + len + 0.05);
  }
  bell(n, t, vol) {
    this.tone('sine', n, t, 1.9, vol, 0.006);
    this.tone('sine', n + 12, t, 0.9, vol * 0.3, 0.004);
    this.tone('sine', n + 28, t, 0.25, vol * 0.13, 0.003);
  }
}
