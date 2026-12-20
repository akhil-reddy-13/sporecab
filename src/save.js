const KEY = 'sporecab-save-v1';
const DEFAULT = { unlocked: 1, stars: {}, best: {}, wallet: 0, upg: { engine: 0, tank: 0, hull: 0, life: 0 }, paint: 0, music: true, sfx: true, name: '' };

export function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (s) return { ...DEFAULT, ...s, upg: { ...DEFAULT.upg, ...(s.upg || {}) } };
  } catch {}
  return structuredClone(DEFAULT);
}
export function save(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {}
}

export const UPGRADES = [
  { key: 'engine', name: 'Spore Engine', desc: 'Stronger thrust in every direction', max: 3, cost: [60, 150, 300] },
  { key: 'tank', name: 'Big Tank', desc: '+25 fuel capacity per level', max: 3, cost: [50, 120, 240] },
  { key: 'hull', name: 'Bouncy Hull', desc: 'Survive harder landings & bumps', max: 3, cost: [80, 180, 340] },
  { key: 'life', name: 'Spare Pod', desc: '+1 life every level', max: 1, cost: [400] },
];
// paints unlocked by total stars
export const PAINT_STARS = [0, 0, 0, 0, 10, 20, 32, 45];
