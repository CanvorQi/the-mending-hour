// Preferences and progress, kept in the browser.
const SETTINGS = 'mendinghour.settings', SAVE = 'mendinghour.save';
const DEFAULTS = { music: 6, effects: 8, rain: 6, pixels: 1 };
export const PIXELS = [{ name: 'Chunky', rows: 270 }, { name: 'Classic', rows: 400 }, { name: 'Clean', rows: 1080, clean: true }];

const read = key => { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; } };
const write = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); return true; } catch { return false; } };

export function loadSettings() {
  const saved = read(SETTINGS), s = { ...DEFAULTS };
  for (const k in s) if (Number.isInteger(saved[k])) s[k] = Math.max(0, Math.min(k === 'pixels' ? PIXELS.length - 1 : 10, saved[k]));
  return s;
}
export const saveSettings = s => write(SETTINGS, s);

// { done: { itemId: 'kept' | 'gone' }, current: itemId, jobs: { itemId: Job.save() } }
export function loadGame() {
  const g = read(SAVE), object = v => (v && typeof v === 'object' ? v : {});
  return { done: object(g.done), jobs: object(g.jobs), current: typeof g.current === 'string' ? g.current : null };
}
export const saveGame = g => write(SAVE, g);
