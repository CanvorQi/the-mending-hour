// Studio ident: a paint roller of a brush sweeps the screen cream, the Bihune emblem settles in,
// the letters land one by one, then the lights go down.
const CREAM = '#fef7ef', NAVY = '#2b3a4a';
const EMBLEM = 104; // rows of the image above the lettering
const LETTERS = [[0, 21], [25, 30], [35, 56], [61, 81], [86, 107], [112, 130]];
const WIPE = [0.2, 1.1], LAND = 1.25, FIRST = 1.7, STEP = 0.11, GAMES = 2.5, FADE = [3.6, 4.3];

const image = new Image();
image.src = new URL('../img/bihune.png', import.meta.url).href;

export class Intro {
  constructor(canvas, audio) { Object.assign(this, { canvas, audio, c: canvas.getContext('2d'), t: 0, cues: new Set() }); }

  cue(at, fn) {
    if (this.t < at || this.cues.has(at)) return;
    this.cues.add(at);
    fn();
  }

  // Returns true when finished
  draw(dt) {
    this.t += dt;
    const { t, c, canvas, audio } = this, H = canvas.height = 240, W = canvas.width = Math.max(150, Math.round(240 * innerWidth / innerHeight));
    this.cue(WIPE[0], () => audio.burst(0, 0.8, 0.3, 'bandpass', 1700));
    this.cue(LAND, () => audio.tap());
    LETTERS.forEach((_, i) => this.cue(FIRST + i * STEP, () => audio.notes([[330, 392, 440, 494, 587, 659][i]], 0, 0.08, 0.4)));
    this.cue(GAMES, () => audio.notes([330, 494, 659], 0.02, 0.07, 1.2));
    c.fillStyle = '#000'; c.fillRect(0, 0, W, H);

    // Three strokes, one under the other, each with bristle marks at its end
    const wipe = Math.max(0, Math.min(1, (t - WIPE[0]) / (WIPE[1] - WIPE[0]))) * 3;
    c.fillStyle = CREAM;
    for (let y = 0; y < H; y += 3) {
      const row = Math.floor(y / H * 3), k = Math.max(0, Math.min(1, wipe - row)), len = Math.round(k * (W + 40)) - (k ? (y * 7919 >> 3) % 23 : 0);
      if (len > 0) c.fillRect(row % 2 ? W - len : 0, y, len, 3);
    }

    const x0 = Math.round((W - image.width) / 2), y0 = Math.round((H - image.height - 18) / 2);
    c.imageSmoothingEnabled = false;
    if (image.complete && image.naturalWidth) {
      if (t > LAND - 0.2) {
        const k = Math.max(0, (LAND - t) / 0.2);
        c.globalAlpha = 1 - k;
        c.drawImage(image, 0, 0, image.width, EMBLEM, x0, Math.round(y0 - 4 - k * 14), image.width, EMBLEM);
        c.globalAlpha = 1;
      }
      LETTERS.forEach(([a, b], i) => {
        const age = t - FIRST - i * STEP;
        if (age > 0) c.drawImage(image, a, EMBLEM, b - a, image.height - EMBLEM, x0 + a, y0 + EMBLEM + 2 - Math.round(Math.max(0, 1 - age / 0.14) * 8), b - a, image.height - EMBLEM);
      });
    }
    if (t > GAMES) {
      c.fillStyle = NAVY; c.font = 'bold 9px monospace'; c.textAlign = 'center';
      c.fillText('G A M E S', W / 2, y0 + image.height + 14);
    }
    const fade = Math.max(0, Math.min(1, (t - FADE[0]) / (FADE[1] - FADE[0])));
    c.fillStyle = `rgba(0,0,0,${Math.round(fade * 8) / 8})`;
    c.fillRect(0, 0, W, H);
    return t > FADE[1] + 0.1;
  }
}
