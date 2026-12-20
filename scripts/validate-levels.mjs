// Sanity-checks every level: row sizes, pads referenced by trips exist,
// pads have headroom, and every pad is reachable from the spawn by a
// ship-sized flood fill that avoids hazards.
import { LEVELS } from '../src/levels.js';

const COLS = 30, ROWS = 20;
const SOLID = (ch) => '#Xwf123456789D'.includes(ch);
const HAZARD = (ch) => '^v<>~|='.includes(ch);
let bad = 0;

LEVELS.forEach((L, i) => {
  const errs = [];
  if (L.map.length !== ROWS) errs.push(`rows=${L.map.length}`);
  L.map.forEach((row, r) => { if (row.length !== COLS) errs.push(`row ${r} len ${row.length}`); });
  const g = L.map.map((r) => r.padEnd(COLS, ' ').split(''));
  const at = (c, r) => (c < 0 || r < 0 || c >= COLS || r >= ROWS ? '#' : g[r][c]);
  const pads = {};
  let spawn = null;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const ch = at(c, r);
    if (ch === 'S') spawn = [c, r];
    if ('123456789'.includes(ch)) (pads[ch] ||= []).push([c, r]);
  }
  if (!spawn) errs.push('no spawn');
  for (const [a, b] of L.pax) {
    if (!pads[a]) errs.push(`pad ${a} missing`);
    if (!pads[b]) errs.push(`pad ${b} missing`);
    if (a === b) errs.push(`trip ${a}->${b}`);
  }
  for (const [id, cells] of Object.entries(pads)) {
    const rows = new Set(cells.map((x) => x[1]));
    if (rows.size !== 1) errs.push(`pad ${id} split across rows`);
    if (cells.length < 3) errs.push(`pad ${id} too narrow`);
    const roomy = cells.filter(([c, r]) => !SOLID(at(c, r - 1)) && !SOLID(at(c, r - 2))).length;
    if (roomy < 3) errs.push(`pad ${id} low headroom (${roomy} cols)`);
  }
  // flood fill over empty cells (treat doors as open, lasers as passable)
  const free = (c, r) => { const ch = at(c, r); return !(SOLID(ch) && ch !== 'D') && !'^v<>~'.includes(ch); };
  if (spawn) {
    const seen = new Set([spawn.join()]);
    const q = [spawn];
    while (q.length) {
      const [c, r] = q.shift();
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = [c + dc, r + dr];
        if (!free(...n) || seen.has(n.join())) continue;
        seen.add(n.join()); q.push(n);
      }
    }
    for (const [id, cells] of Object.entries(pads)) {
      if (!cells.some(([c, r]) => seen.has([c, r - 1].join()))) errs.push(`pad ${id} unreachable`);
    }
    // spawn room for 4 ships (+-80px)
    for (let dc = -2; dc <= 2; dc++) if (!free(spawn[0] + dc, spawn[1])) { errs.push('spawn cramped'); break; }
  }
  if (errs.length) { bad++; console.log(`L${i + 1} ${L.name}: ${errs.join('; ')}`); }
});
console.log(bad ? `${bad} level(s) with problems` : `all ${LEVELS.length} levels OK`);
process.exit(bad ? 1 : 0);
