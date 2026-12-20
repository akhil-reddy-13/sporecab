// Headless rules test: landing, crashing, boarding, delivery, completion.
import { World, T, HH } from '../src/world.js';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const run = (w, secs, inp = {}) => { for (let i = 0; i < secs * 120; i++) w.step(1 / 120, inp); };
const placeAbove = (s, pad, h = 30) => { s.x = pad.cx; s.y = pad.y - HH - h; s.vx = 0; s.vy = 0; s.st = 'fly'; s.inv = 0; };

const w = new World(0);
const s = w.addShip(0, {});
run(w, 1);
ok(s.st === 'ready' && Math.abs(s.y - w.L.spawns[0].y) < 1, 'ship hovers until input');
// soft landing on pad 1
placeAbove(s, w.L.pads['1'], 20);
run(w, 1);
ok(s.st === 'landed' && s.pad === '1', `soft landing on pad 1 (st=${s.st}, pad=${s.pad})`);
run(w, 3);
const p = w.pax[0];
ok(p && p.st === 'ride' && s.pax === p.id, `passenger boards (pax st=${p && p.st})`);
// fly to pad 2
placeAbove(s, w.L.pads['2'], 20); s.st = 'fly';
run(w, 2);
ok(w.delivered === 1 && s.pax === -1, `delivered (delivered=${w.delivered})`);
ok(w.coinsEarned > 0, `fare paid (${w.coinsEarned})`);
// second passenger appears at pad 2 and boards the same ship
run(w, 3);
ok(s.pax >= 0, 'second passenger boards');
placeAbove(s, w.L.pads['1'], 20); s.st = 'fly';
run(w, 2);
ok(w.status === 'complete', `level complete (status=${w.status})`);

// hard landing crashes
const w2 = new World(0); const s2 = w2.addShip(0, {});
placeAbove(s2, w2.L.pads['1'], 200); s2.vy = 400;
run(w2, 0.5);
ok(s2.st === 'dead' || s2.lives < 3, `hard landing crashes (st=${s2.st})`);
run(w2, 2.5);
ok(s2.st === 'ready' && s2.lives === 2, 'respawns with one less life');
// crashing with passenger returns them
const w3 = new World(0); const s3 = w3.addShip(0, {});
placeAbove(s3, w3.L.pads['1'], 10); run(w3, 3.5);
ok(s3.pax >= 0, 'w3 boarded');
s3.st = 'fly'; s3.y -= 60; s3.vy = 0; w3.crash(s3); run(w3, 0.1);
ok(w3.pax[0].st === 'appear' || w3.pax[0].st === 'wait', 'passenger returns to pad after crash');
// thrust lifts
const w4 = new World(0); const s4 = w4.addShip(0, {});
const y0 = s4.y; run(w4, 0.6, { 0: { u: true } });
ok(s4.y < y0 - 10, 'thrust lifts the ship');
const f0 = s4.fuel; ok(f0 < s4.maxFuel, 'thrust burns fuel');
// spikes kill
const w5 = new World(4); const s5 = w5.addShip(0, {});
const sp = w5.L.spikes.find((x) => x.ch === '^');
s5.x = sp.c * T + 16; s5.y = sp.r * T + 4; s5.st = 'fly'; s5.inv = 0; s5.vx = 0; s5.vy = 30;
run(w5, 0.3);
ok(s5.st === 'dead', 'spikes destroy');
// all levels construct & snapshot round-trips
for (let i = 0; i < 20; i++) {
  const a = new World(i); a.addShip(0, {}); a.addShip(1, {}); run(a, 2, { 0: { u: true }, 1: { r: true } });
  const b = new World(i, { authority: false }); b.addShip(1, {}); b.applySnapshot(JSON.parse(JSON.stringify(a.snapshot())), 1);
  if (!b.ships[0] || b.pax.length !== a.pax.length) { ok(false, `snapshot L${i + 1}`); }
}
ok(true, 'all 20 levels simulate + snapshot');
// fail state
const w6 = new World(0); const s6 = w6.addShip(0, {}); s6.lives = 1; s6.st = 'fly'; w6.crash(s6); run(w6, 2.5);
ok(w6.status === 'failed', 'out of lives -> failed');
process.exit(fails ? 1 : 0);
