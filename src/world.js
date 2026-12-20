// Game simulation. Pure state + rules; no rendering, no DOM.
// Authority model for online play: every machine simulates the physics of
// the ships it owns (ctrl === 'local'); the host additionally owns all game
// logic (passengers, gems, enemies, turrets, completion).
import { LEVELS } from './levels.js';

export const T = 32, COLS = 30, ROWS = 20, VW = COLS * T, VH = ROWS * T;
export const PAINTS = ['#3fe0c5', '#ff7a5c', '#b58cff', '#ffd34d', '#6fb7ff', '#ff5fa8', '#9be564', '#f2f2f2'];
export const HW = 14, HH = 12;

const BASE = { g: 300, thrust: 720, side: 400, crashLand: 180, crashLandX: 150, crashWall: 160, fuel: 100 };
const FUEL_UP = 3.2, FUEL_SIDE = 1.4;
const DIGITS = '123456789';

export function shipStats(upg = {}) {
  const e = upg.engine || 0, h = upg.hull || 0;
  return {
    thrust: BASE.thrust * (1 + 0.07 * e),
    side: BASE.side * (1 + 0.07 * e),
    crashLand: BASE.crashLand * (1 + 0.12 * h),
    crashLandX: BASE.crashLandX * (1 + 0.12 * h),
    crashWall: BASE.crashWall * (1 + 0.12 * h),
    tank: 25 * (upg.tank || 0),
    lives: 3 + (upg.life || 0),
  };
}

export function parseLevel(idx) {
  const def = LEVELS[idx];
  const grid = [];
  for (let r = 0; r < ROWS; r++) grid.push((def.map[r] || '').padEnd(COLS, ' ').slice(0, COLS).split(''));
  const L = {
    idx, def, grid, pads: {}, padList: [], spawns: [], coins: [], enemies: [], turrets: [],
    lasers: [], fans: [], keys: [], acid: [], spikes: [], doors: [],
  };
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const ch = grid[r][c];
      const x = c * T + T / 2, y = r * T + T / 2;
      if (ch === 'S') { L.spawns.push({ x, y }); grid[r][c] = ' '; }
      else if (ch === 'c') { L.coins.push({ x, y }); grid[r][c] = ' '; }
      else if (ch === 'b' || ch === 'B') { L.enemies.push({ x, y, axis: ch === 'b' ? 'x' : 'y', dir: 1, sp: 75 }); grid[r][c] = ' '; }
      else if (ch === 'k') { L.keys.push({ x, y }); grid[r][c] = ' '; }
      else if (ch === 'X') L.turrets.push({ x, y, c, r });
      else if (ch === '|' || ch === '=') L.lasers.push({ c, r, v: ch === '|' });
      else if (ch === 'w') L.fans.push({ c, r });
      else if (ch === '~') L.acid.push({ c, r });
      else if ('^v<>'.includes(ch)) L.spikes.push({ c, r, ch });
      else if (ch === 'D') L.doors.push({ c, r });
    }
  }
  // pads: horizontal runs of the same digit (or 'f' for fuel)
  for (let r = 0; r < ROWS; r++) {
    let c = 0;
    while (c < COLS) {
      const ch = grid[r][c];
      if (DIGITS.includes(ch) || ch === 'f') {
        let e = c;
        while (e + 1 < COLS && grid[r][e + 1] === ch) e++;
        const pad = {
          id: ch === 'f' ? 'f' + L.padList.length : ch, num: ch === 'f' ? 0 : +ch, fuel: ch === 'f',
          c0: c, c1: e, row: r, x0: c * T, x1: (e + 1) * T, y: r * T, cx: (c + e + 1) * T / 2,
        };
        pad.homeX = pad.x0 + 16;
        L.pads[pad.id] = pad; L.padList.push(pad);
        c = e + 1;
      } else c++;
    }
  }
  // laser beams: group contiguous cells so emitters can be drawn at the ends
  // wind columns above each vent
  for (const f of L.fans) {
    let rr = f.r - 1, n = 0;
    while (rr >= 0 && n < 7 && !isSolidCh(grid[rr][f.c], false) && !'^v<>'.includes(grid[rr][f.c])) { rr--; n++; }
    f.y0 = (rr + 1) * T; f.y1 = f.r * T; f.x0 = f.c * T; f.x1 = f.x0 + T;
  }
  if (!L.spawns.length) L.spawns.push({ x: VW / 2, y: VH / 2 });
  return L;
}

function isSolidCh(ch, doorsOpen) {
  if (ch === '#' || ch === 'X' || ch === 'w' || ch === 'f' || DIGITS.includes(ch)) return true;
  if (ch === 'D') return !doorsOpen;
  return false;
}

const ALIVE = (s) => s && (s.st === 'fly' || s.st === 'landed' || s.st === 'ready');

export class World {
  constructor(idx, { authority = true } = {}) {
    this.idx = idx;
    this.L = parseLevel(idx);
    this.def = this.L.def;
    this.authority = authority;
    this.g = BASE.g * (this.def.gravity || 1);
    this.t = 0;
    this.ships = [];
    this.pax = [];
    this.queue = this.def.pax.map(([from, to]) => ({ from: String(from), to: String(to) }));
    this.nextPax = 0;
    this.total = this.queue.length;
    this.delivered = 0;
    this.coinsTaken = this.L.coins.map(() => false);
    this.keysTaken = this.L.keys.map(() => false);
    this.doorsOpen = false;
    this.enemies = this.L.enemies.map((e) => ({ ...e }));
    this.turrets = this.L.turrets.map((tu, i) => ({ x: tu.x, y: tu.y, ang: -Math.PI / 2, cd: 1.6 + i * 0.5 }));
    this.bullets = [];
    this.coinsEarned = 0;
    this.deaths = 0;
    this.status = 'play';
    this.endT = 0;
    this.paused = false;
    this.events = [];
    this.paxSeq = 0;
  }

  // ---------- tiles ----------
  tile(c, r) { return c < 0 || r < 0 || c >= COLS || r >= ROWS ? '#' : this.L.grid[r][c]; }
  solidAt(c, r) { return isSolidCh(this.tile(c, r), this.doorsOpen); }
  boxSolid(x0, y0, x1, y1) {
    const c0 = Math.floor(x0 / T), c1 = Math.floor(x1 / T), r0 = Math.floor(y0 / T), r1 = Math.floor(y1 / T);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (this.solidAt(c, r)) return true;
    return false;
  }
  circleSolid(x, y, rad) { return this.boxSolid(x - rad, y - rad, x + rad, y + rad); }
  padUnder(x, row) {
    for (const p of this.L.padList) if (p.row === row && x >= p.x0 - 6 && x <= p.x1 + 6) return p;
    return null;
  }
  laserState(cell) {
    const cfg = this.def.laser || { on: 1.6, off: 1.6 };
    const per = cfg.on + cfg.off;
    const ph = ((this.t + (cfg.alt && !cell.v ? per / 2 : 0)) % per + per) % per;
    if (ph < cfg.on) return 'on';
    if (ph > per - 0.45) return 'warn';
    return 'off';
  }
  emit(ev) { this.events.push(ev); }

  // ---------- ships ----------
  spawnPoint(slot) {
    const sp = this.L.spawns[slot % this.L.spawns.length];
    const k = Math.floor(slot / this.L.spawns.length) + (this.L.spawns.length === 1 ? slot : 0);
    const offs = [0, 44, -44, 88][k] || 0;
    return { x: sp.x + offs, y: sp.y };
  }
  addShip(slot, { upg = {}, paint, name = '', ctrl = 'local' } = {}) {
    const st = shipStats(upg);
    const sp = this.spawnPoint(slot);
    const maxFuel = (this.def.fuel || BASE.fuel) + st.tank;
    const s = {
      slot, ctrl, name, color: paint || PAINTS[slot] || PAINTS[0], p: st,
      x: sp.x, y: sp.y, vx: 0, vy: 0, st: 'ready', lives: st.lives, fuel: maxFuel, maxFuel,
      thr: 0, inv: 1.5, respawnT: 0, landT: 0, pad: null, pax: -1, tilt: 0,
    };
    this.ships[slot] = s;
    this.emit({ type: 'sfx', name: 'join' });
    return s;
  }
  removeShip(slot) {
    const s = this.ships[slot];
    if (!s) return;
    for (const p of this.pax) if (p.ship === slot && (p.st === 'ride' || p.st === 'board')) this.returnPax(p);
    this.ships[slot] = undefined;
  }
  activeShips() { return this.ships.filter(Boolean); }

  crash(s) {
    s.st = 'dead'; s.respawnT = 1.8; s.lives--; s.thr = 0; s.landT = 0; s.pad = null;
  }
  respawn(s) {
    const sp = this.spawnPoint(s.slot);
    Object.assign(s, { x: sp.x, y: sp.y, vx: 0, vy: 0, st: 'ready', fuel: s.maxFuel, inv: 2, thr: 0, landT: 0, pad: null });
  }

  shipPhysics(s, inp, dt) {
    if (s.st === 'dead') {
      s.respawnT -= dt;
      if (s.respawnT <= 0) { if (s.lives > 0) this.respawn(s); else s.st = 'out'; }
      return;
    }
    if (s.st === 'out') return;
    if (s.inv > 0) s.inv -= dt;
    const any = inp.u || inp.l || inp.r;
    const tiltTarget = ((inp.r ? 1 : 0) - (inp.l ? 1 : 0)) * 0.28 + s.vx * 0.0005;
    s.tilt += (tiltTarget - s.tilt) * Math.min(1, dt * 8);
    if (s.st === 'ready') { s.thr = 0; if (!any) return; s.st = 'fly'; }
    const p = s.p;
    const canThrust = s.fuel > 0;
    s.thr = 0;
    if (s.st === 'landed') {
      s.vx = 0; s.vy = 0;
      if (inp.u && canThrust) { s.st = 'fly'; s.vy = -70; s.y -= 1.5; s.landT = 0; s.pad = null; }
      else {
        s.landT += dt;
        // lost support (e.g. a door slid away)
        if (!this.boxSolid(s.x - HW + 2, s.y + HH + 1, s.x + HW - 2, s.y + HH + 3)) { s.st = 'fly'; s.pad = null; }
        const pad = s.pad && this.L.pads[s.pad];
        if (pad && pad.fuel && s.fuel < s.maxFuel) { s.fuel = Math.min(s.maxFuel, s.fuel + 45 * dt); s.refuel = true; } else s.refuel = false;
        return;
      }
    }
    s.refuel = false;
    let ax = 0, ay = this.g;
    if (canThrust) {
      if (inp.u) { ay -= p.thrust; s.thr |= 1; s.fuel -= FUEL_UP * dt; }
      if (inp.l) { ax -= p.side; s.thr |= 2; s.fuel -= FUEL_SIDE * dt; }
      if (inp.r) { ax += p.side; s.thr |= 4; s.fuel -= FUEL_SIDE * dt; }
      if (s.fuel < 0) s.fuel = 0;
    }
    for (const f of this.L.fans) {
      if (s.x > f.x0 - 6 && s.x < f.x1 + 6 && s.y > f.y0 - 10 && s.y < f.y1 && s.vy > -210) {
        const k = 1 - (f.y1 - s.y) / (8 * T);
        ay -= 1050 * Math.max(0.35, k);
      }
    }
    s.vx += ax * dt; s.vy += ay * dt;
    s.vx -= s.vx * 0.9 * dt; s.vy -= s.vy * 0.25 * dt;
    const sp = Math.hypot(s.vx, s.vy);
    if (sp > 470) { s.vx *= 470 / sp; s.vy *= 470 / sp; }

    // X axis
    let nx = s.x + s.vx * dt;
    if (this.boxSolid(nx - HW, s.y - HH, nx + HW, s.y + HH - 1)) {
      if (Math.abs(s.vx) > p.crashWall) return this.crash(s);
      if (s.vx > 0) nx = Math.floor((nx + HW) / T) * T - HW - 0.01;
      else nx = (Math.floor((nx - HW) / T) + 1) * T + HW + 0.01;
      if (this.boxSolid(nx - HW, s.y - HH, nx + HW, s.y + HH - 1)) nx = s.x;
      s.vx *= -0.25;
    }
    s.x = nx;
    // Y axis
    let ny = s.y + s.vy * dt;
    if (this.boxSolid(s.x - HW, ny - HH, s.x + HW, ny + HH)) {
      if (s.vy > 0) {
        const row = Math.floor((ny + HH) / T);
        ny = row * T - HH - 0.01;
        if (s.vy > p.crashLand || Math.abs(s.vx) > p.crashLandX) { s.y = ny; return this.crash(s); }
        s.y = ny; s.vy = 0; s.vx = 0; s.st = 'landed'; s.landT = 0;
        const pad = this.padUnder(s.x, row);
        s.pad = pad ? pad.id : null;
        return;
      } else {
        if (-s.vy > p.crashWall) return this.crash(s);
        ny = (Math.floor((ny - HH) / T) + 1) * T + HH + 0.01;
        s.vy *= -0.2;
      }
      if (this.boxSolid(s.x - HW, ny - HH, s.x + HW, ny + HH)) ny = s.y;
    }
    s.y = ny;
    // other ships: push our own ship away
    for (const o of this.ships) {
      if (!o || o === s || !ALIVE(o)) continue;
      const dx = s.x - o.x, dy = s.y - o.y, d = Math.hypot(dx, dy);
      if (d < 28 && d > 0.01) {
        const nxv = dx / d, nyv = dy / d, push = (28 - d) * 0.5;
        if (!this.boxSolid(s.x + nxv * push - HW, s.y + nyv * push - HH, s.x + nxv * push + HW, s.y + nyv * push + HH)) {
          s.x += nxv * push; s.y += nyv * push;
        }
        const rel = (s.vx - o.vx) * nxv + (s.vy - o.vy) * nyv;
        if (rel < 0) { s.vx -= rel * nxv * 0.8; s.vy -= rel * nyv * 0.8; }
      }
    }
    if (s.inv <= 0 && this.hazardHit(s)) return this.crash(s);
    if (s.x < -20 || s.x > VW + 20 || s.y < -20 || s.y > VH + 20) return this.crash(s);
  }

  hazardHit(s) {
    const x0 = s.x - HW + 3, x1 = s.x + HW - 3, y0 = s.y - HH + 3, y1 = s.y + HH - 1;
    const ov = (a0, b0, a1, b1) => x0 < a1 && x1 > a0 && y0 < b1 && y1 > b0;
    const c0 = Math.floor(x0 / T), c1 = Math.floor(x1 / T), r0 = Math.floor(y0 / T), r1 = Math.floor(y1 / T);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const ch = this.tile(c, r), X = c * T, Y = r * T;
      if (ch === '^' && ov(X + 3, Y + 12, X + T - 3, Y + T)) return true;
      if (ch === 'v' && ov(X + 3, Y, X + T - 3, Y + T - 12)) return true;
      if (ch === '>' && ov(X, Y + 3, X + T - 12, Y + T - 3)) return true;
      if (ch === '<' && ov(X + 12, Y + 3, X + T, Y + T - 3)) return true;
      if (ch === '~' && ov(X, Y + 10, X + T, Y + T)) return true;
      if ((ch === '|' || ch === '=') && this.laserState({ v: ch === '|' }) === 'on') {
        if (ch === '|' && ov(X + T / 2 - 4, Y, X + T / 2 + 4, Y + T)) return true;
        if (ch === '=' && ov(X, Y + T / 2 - 4, X + T, Y + T / 2 + 4)) return true;
      }
    }
    const circ = (cx, cy, rad) => {
      const qx = Math.max(x0, Math.min(cx, x1)), qy = Math.max(y0, Math.min(cy, y1));
      return (qx - cx) ** 2 + (qy - cy) ** 2 < rad * rad;
    };
    for (const e of this.enemies) if (circ(e.x, e.y, 11)) return true;
    for (const b of this.bullets) if (circ(b.x, b.y, 5)) return true;
    return false;
  }

  // ---------- game logic (authority only) ----------
  returnPax(p) {
    const pad = this.L.pads[p.from];
    p.st = 'appear'; p.t = 0; p.ship = -1; p.x = p.homeX; p.y = pad.y;
    this.emit({ type: 'text', x: pad.cx, y: pad.y - 40, text: 'Passenger rescued...', color: '#ffb0b0' });
  }

  spawnPax() {
    const ships = this.ships.filter((s) => s && s.st !== 'out').length;
    const want = Math.max(1, Math.min(3, ships));
    let active = this.pax.filter((p) => p.st !== 'done').length;
    while (active < want && this.nextPax < this.queue.length) {
      const q = this.queue[this.nextPax++];
      const pad = this.L.pads[q.from], to = this.L.pads[q.to];
      const crowd = this.pax.filter((p) => p.st !== 'done' && p.from === q.from).length;
      const homeX = pad.homeX + crowd * 16;
      const dist = Math.hypot(pad.cx - to.cx, pad.y - to.y);
      this.pax.push({
        id: this.paxSeq++, from: q.from, to: q.to, st: 'appear', x: homeX, y: pad.y, homeX,
        t: 0, ship: -1, look: (this.paxSeq * 7 + this.idx) % 5, fare: 0, base: Math.round(22 + dist / 22), call: 0, face: 1,
      });
      active++;
    }
  }

  logic(dt) {
    const L = this.L;
    // track deaths
    for (const s of this.ships) {
      if (!s) continue;
      if (s.st === 'dead' && s._prev !== 'dead') this.deaths++;
      s._prev = s.st;
    }
    // enemies
    for (const e of this.enemies) {
      const nx = e.axis === 'x' ? e.x + e.dir * e.sp * dt : e.x;
      const ny = e.axis === 'y' ? e.y + e.dir * e.sp * dt : e.y;
      if (this.circleSolid(nx, ny, 12) || nx < 12 || nx > VW - 12 || ny < 12 || ny > VH - 12) e.dir *= -1;
      else { e.x = nx; e.y = ny; }
    }
    // turrets
    for (const tu of this.turrets) {
      let best = null, bd = 470;
      for (const s of this.ships) {
        if (!ALIVE(s) || s.st === 'ready') continue;
        const d = Math.hypot(s.x - tu.x, s.y - tu.y);
        if (d < bd && this.los(tu.x, tu.y, s.x, s.y)) { bd = d; best = s; }
      }
      tu.cd -= dt;
      if (best) {
        const want = Math.atan2(best.y - tu.y, best.x - tu.x);
        let da = want - tu.ang;
        while (da > Math.PI) da -= Math.PI * 2;
        while (da < -Math.PI) da += Math.PI * 2;
        tu.ang += da * Math.min(1, dt * 5);
        if (tu.cd <= 0) {
          tu.cd = this.def.turretRate || 2.3;
          const sp = 215;
          this.bullets.push({ x: tu.x + Math.cos(tu.ang) * 18, y: tu.y + Math.sin(tu.ang) * 18, vx: Math.cos(tu.ang) * sp, vy: Math.sin(tu.ang) * sp, life: 4 });
          this.emit({ type: 'sfx', name: 'shoot' });
        }
      } else if (tu.cd < 0.6) tu.cd = 0.6;
    }
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      if (b.life <= 0 || this.solidAt(Math.floor(b.x / T), Math.floor(b.y / T))) {
        this.bullets.splice(i, 1);
        this.emit({ type: 'fx', kind: 'puff', x: b.x, y: b.y, color: '#ffb347' });
      }
    }
    // gems + keys
    for (let i = 0; i < L.coins.length; i++) {
      if (this.coinsTaken[i]) continue;
      const c = L.coins[i];
      for (const s of this.ships) {
        if (!ALIVE(s)) continue;
        if (Math.abs(s.x - c.x) < 22 && Math.abs(s.y - c.y) < 20) {
          this.coinsTaken[i] = true; this.coinsEarned += 5;
          this.emit({ type: 'sfx', name: 'coin' });
          this.emit({ type: 'fx', kind: 'sparkle', x: c.x, y: c.y, color: '#ffd34d' });
          this.emit({ type: 'text', x: c.x, y: c.y - 10, text: '+5', color: '#c8ff6a' });
          break;
        }
      }
    }
    for (let i = 0; i < L.keys.length; i++) {
      if (this.keysTaken[i]) continue;
      const k = L.keys[i];
      for (const s of this.ships) {
        if (!ALIVE(s)) continue;
        if (Math.abs(s.x - k.x) < 24 && Math.abs(s.y - k.y) < 24) {
          this.keysTaken[i] = true;
          if (this.keysTaken.every(Boolean)) { this.doorsOpen = true; this.emit({ type: 'sfx', name: 'door' }); }
          this.emit({ type: 'sfx', name: 'key' });
          this.emit({ type: 'fx', kind: 'sparkle', x: k.x, y: k.y, color: '#7ff6ff' });
          this.emit({ type: 'text', x: k.x, y: k.y - 18, text: 'Doors open!', color: '#7ff6ff' });
          break;
        }
      }
    }
    // passengers
    if (this.status === 'play') this.spawnPax();
    for (const p of this.pax) this.paxStep(p, dt);
    // completion / failure
    if (this.status === 'play') {
      if (this.delivered >= this.total) {
        this.status = 'complete'; this.endT = this.t;
        this.emit({ type: 'sfx', name: 'complete' });
      } else {
        const ss = this.activeShips();
        if (ss.length && ss.every((s) => s.st === 'out')) {
          this.status = 'failed'; this.endT = this.t;
          this.emit({ type: 'sfx', name: 'fail' });
        }
      }
    }
  }

  los(x0, y0, x1, y1) {
    const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / 10);
    for (let i = 2; i < n; i++) {
      const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n;
      if (this.solidAt(Math.floor(x / T), Math.floor(y / T))) return false;
    }
    return true;
  }

  paxStep(p, dt) {
    const pad = this.L.pads[p.from];
    const walk = (tx, sp = 70) => {
      const d = tx - p.x;
      if (Math.abs(d) < 1) { p.x = tx; return true; }
      p.face = Math.sign(d);
      p.x += Math.sign(d) * Math.min(Math.abs(d), sp * dt);
      return false;
    };
    p.t += dt;
    if (p.st === 'appear') {
      p.y = pad.y;
      if (p.t > 0.5) { p.st = 'wait'; p.t = 0; }
    } else if (p.st === 'wait') {
      walk(p.homeX, 50);
      p.call -= dt;
      for (const s of this.ships) {
        if (!ALIVE(s)) continue;
        if (s.st === 'landed' && s.pad === p.from && s.pax < 0 && s.landT > 0.2 &&
            !this.pax.some((o) => o !== p && o.st === 'board' && o.ship === s.slot)) {
          p.st = 'board'; p.ship = s.slot; p.t = 0;
          break;
        }
        if (s.st === 'fly' && s.pax < 0 && p.call <= 0 && Math.hypot(s.x - p.x, s.y - p.y) < 190) {
          p.call = 4;
          this.emit({ type: 'sfx', name: 'hey' });
          this.emit({ type: 'text', x: p.x, y: p.y - 46, text: 'Taxi!', color: '#ffffff', small: true });
        }
      }
    } else if (p.st === 'board') {
      const s = this.ships[p.ship];
      if (!ALIVE(s) || s.st !== 'landed' || s.pad !== p.from || s.pax >= 0) { p.st = 'wait'; p.ship = -1; return; }
      if (walk(s.x, 85)) {
        p.st = 'ride'; p.t = 0; s.pax = p.id;
        this.emit({ type: 'sfx', name: 'pickup' });
        this.emit({ type: 'text', x: s.x, y: s.y - 34, text: `To pad ${p.to}!`, color: s.color });
      }
    } else if (p.st === 'ride') {
      const s = this.ships[p.ship];
      if (!s || s.st === 'dead' || s.st === 'out') { if (s) s.pax = -1; this.returnPax(p); return; }
      p.x = s.x; p.y = s.y;
      p.fare = Math.max(8, Math.round(p.base - p.t * 1.1));
      if (s.st === 'landed' && s.pad === p.to && s.landT > 0.15) {
        s.pax = -1;
        const to = this.L.pads[p.to];
        p.st = 'exit'; p.t = 0; p.y = to.y; p.exitX = to.homeX; p.from = p.to;
        this.delivered++;
        this.coinsEarned += p.fare;
        this.emit({ type: 'sfx', name: 'deliver' });
        this.emit({ type: 'fuel', slot: s.slot, amt: 35 });
        this.emit({ type: 'text', x: s.x, y: s.y - 34, text: `+${p.fare}`, color: '#c8ff6a', big: true });
        this.emit({ type: 'fx', kind: 'sparkle', x: s.x, y: s.y - 10, color: '#c8ff6a' });
      }
    } else if (p.st === 'exit') {
      if (walk(p.exitX, 60) || p.t > 3) { p.st = 'done'; p.t = 0; }
    }
  }

  // ---------- main step ----------
  // inputs: { [slot]: {u,l,r} } for local ships
  step(dt, inputs) {
    if (this.paused) return;
    this.t += dt;
    for (const s of this.ships) {
      if (!s || s.ctrl !== 'local') continue;
      if (this.status !== 'play') { s.thr = 0; continue; }
      this.shipPhysics(s, inputs[s.slot] || {}, dt);
    }
    if (this.authority) this.logic(dt);
  }

  applyFuel(ev) {
    const s = this.ships[ev.slot];
    if (s && s.ctrl === 'local') s.fuel = Math.min(s.maxFuel, s.fuel + ev.amt);
  }

  // ---------- networking ----------
  shipState(s) {
    return {
      slot: s.slot, x: +s.x.toFixed(1), y: +s.y.toFixed(1), vx: Math.round(s.vx), vy: Math.round(s.vy),
      st: s.st, lives: s.lives, fuel: Math.round(s.fuel), maxFuel: s.maxFuel, thr: s.thr, inv: +s.inv.toFixed(2),
      tilt: +s.tilt.toFixed(3), pad: s.pad, landT: +s.landT.toFixed(2), color: s.color, name: s.name, refuel: !!s.refuel,
    };
  }
  applyShipState(st, keepPax = true) {
    let s = this.ships[st.slot];
    if (!s) { s = this.addShip(st.slot, { paint: st.color, name: st.name, ctrl: 'remote' }); this.events.pop(); }
    const pax = s.pax;
    Object.assign(s, st);
    if (keepPax) s.pax = pax;
  }
  snapshot() {
    return {
      t: +this.t.toFixed(3), st: this.status, endT: this.endT, pz: this.paused,
      ships: this.ships.filter(Boolean).map((s) => ({ ...this.shipState(s), pax: s.pax })),
      pax: this.pax.filter((p) => p.st !== 'done' || p.t < 1).map((p) => ({ ...p, x: +p.x.toFixed(1), y: +p.y.toFixed(1) })),
      ct: this.coinsTaken.map((b) => (b ? 1 : 0)).join(''),
      kt: this.keysTaken.map((b) => (b ? 1 : 0)).join(''),
      dO: this.doorsOpen,
      en: this.enemies.map((e) => [Math.round(e.x), Math.round(e.y), e.dir]),
      tu: this.turrets.map((t) => +t.ang.toFixed(2)),
      bu: this.bullets.map((b) => [Math.round(b.x), Math.round(b.y), Math.round(b.vx), Math.round(b.vy)]),
      ce: this.coinsEarned, dl: this.delivered, de: this.deaths, np: this.nextPax,
    };
  }
  applySnapshot(sn, mySlot) {
    this.t = sn.t; this.status = sn.st; this.endT = sn.endT; this.paused = sn.pz;
    const present = new Set();
    for (const st of sn.ships) {
      present.add(st.slot);
      if (st.slot === mySlot && this.ships[mySlot]) { this.ships[mySlot].pax = st.pax; continue; }
      if (st.slot === mySlot) continue;
      this.applyShipState(st, false);
    }
    this.ships.forEach((s, i) => { if (s && !present.has(i) && i !== mySlot) this.ships[i] = undefined; });
    this.pax = sn.pax;
    this.coinsTaken = sn.ct.split('').map((c) => c === '1');
    this.keysTaken = sn.kt.split('').map((c) => c === '1');
    this.doorsOpen = sn.dO;
    sn.en.forEach(([x, y, d], i) => { const e = this.enemies[i]; if (e) { e.x = x; e.y = y; e.dir = d; } });
    sn.tu.forEach((a, i) => { if (this.turrets[i]) this.turrets[i].ang = a; });
    this.bullets = sn.bu.map(([x, y, vx, vy]) => ({ x, y, vx, vy, life: 1 }));
    this.coinsEarned = sn.ce; this.delivered = sn.dl; this.deaths = sn.de; this.nextPax = sn.np;
  }
  // guest-side: advance cosmetic/predicted bits between snapshots
  guestTick(dt) {
    if (this.paused) return;
    this.t += dt;
    for (const e of this.enemies) {
      const nx = e.axis === 'x' ? e.x + e.dir * e.sp * dt : e.x;
      const ny = e.axis === 'y' ? e.y + e.dir * e.sp * dt : e.y;
      if (!this.circleSolid(nx, ny, 12)) { e.x = nx; e.y = ny; }
    }
    for (const b of this.bullets) { b.x += b.vx * dt; b.y += b.vy * dt; }
  }
}
