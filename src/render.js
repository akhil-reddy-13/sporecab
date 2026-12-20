import { T, VW, VH } from './world.js';
import {
  INK, drawShip, drawSporeling, drawGem, drawSpike, drawAcidRun, drawEmitter, drawBeam, drawDrifter,
  drawTurret, drawBullet, drawVent, drawKey, drawDoor, drawPad, drawHut, buildTerrain, buildBackdrop, roundRect, shade,
} from './art.js';

export class Renderer {
  constructor(canvas) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.particles = [];
    this.texts = [];
    this.spores = Array.from({ length: 50 }, () => ({ x: Math.random() * VW, y: Math.random() * VH, s: 0.5 + Math.random() * 1.8, v: 6 + Math.random() * 14, ph: Math.random() * 7 }));
    this.world = null;
    this.prevSt = {};
    this.shake = 0;
    this.dark = document.createElement('canvas'); this.dark.width = VW; this.dark.height = VH;
    this.backdrop = buildBackdrop(1);
  }

  setWorld(world) {
    this.world = world;
    this.terrain = buildTerrain(world);
    this.backdrop = buildBackdrop(world.idx + 2);
    this.particles = []; this.texts = []; this.prevSt = {};
    this.acidRuns = runs(world.L.acid);
    this.beams = beamRuns(world);
    this.introT = 0;
  }

  // world events that become visuals
  onEvent(ev) {
    if (ev.type === 'fx') this.burst(ev.kind, ev.x, ev.y, ev.color);
    else if (ev.type === 'text') this.texts.push({ ...ev, t: 0 });
  }

  burst(kind, x, y, color = '#fff') {
    const P = this.particles;
    if (kind === 'explode') {
      this.shake = 10;
      for (let i = 0; i < 26; i++) {
        const a = Math.random() * 7, s = 60 + Math.random() * 260;
        P.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, life: 0.7 + Math.random() * 0.7, max: 1.4, r: 2 + Math.random() * 4, col: Math.random() < 0.5 ? color : (Math.random() < 0.5 ? '#ffd27a' : '#ff7b4a'), g: 300, kind: 'chunk' });
      }
      for (let i = 0; i < 12; i++) {
        const a = Math.random() * 7, s = 20 + Math.random() * 60;
        P.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.8 + Math.random() * 0.6, max: 1.4, r: 8 + Math.random() * 10, col: 'rgba(200,210,220,0.25)', g: -30, kind: 'smoke' });
      }
      P.push({ x, y, vx: 0, vy: 0, life: 0.25, max: 0.25, r: 46, col: '#fff3c4', g: 0, kind: 'flash' });
    } else if (kind === 'sparkle') {
      for (let i = 0; i < 14; i++) {
        const a = Math.random() * 7, s = 40 + Math.random() * 110;
        P.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.5 + Math.random() * 0.4, max: 0.9, r: 1.5 + Math.random() * 2, col: color, g: 60, kind: 'spark' });
      }
    } else if (kind === 'dust') {
      for (let i = 0; i < 10; i++) {
        const dir = i % 2 ? 1 : -1;
        P.push({ x: x + dir * 8, y, vx: dir * (30 + Math.random() * 70), vy: -10 - Math.random() * 30, life: 0.5, max: 0.5, r: 3 + Math.random() * 4, col: 'rgba(200,230,220,0.35)', g: 20, kind: 'smoke' });
      }
    } else if (kind === 'puff') {
      for (let i = 0; i < 6; i++) {
        const a = Math.random() * 7, s = 20 + Math.random() * 50;
        P.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.35, max: 0.35, r: 2 + Math.random() * 2, col: color, g: 0, kind: 'spark' });
      }
    }
  }

  // detect ship state transitions to drive explosions, dust, etc.
  shipFx(audio) {
    const w = this.world;
    for (const s of w.ships) {
      if (!s) continue;
      const prev = this.prevSt[s.slot];
      if (prev && prev !== s.st) {
        if (s.st === 'dead') { this.burst('explode', s.x, s.y, s.color); audio && audio.sfx('crash'); }
        if (s.st === 'landed' && prev === 'fly') { this.burst('dust', s.x, s.y + 12); audio && audio.sfx('land'); }
        if (s.st === 'ready' && prev === 'dead') { this.burst('sparkle', s.x, s.y, s.color); audio && audio.sfx('respawn'); }
      }
      this.prevSt[s.slot] = s.st;
      // exhaust particles
      if (s.st === 'fly' && (s.thr & 1) && Math.random() < 0.7) {
        this.particles.push({ x: s.x + (Math.random() - 0.5) * 6, y: s.y + 16, vx: s.vx * 0.2 + (Math.random() - 0.5) * 30, vy: 120 + Math.random() * 60, life: 0.35, max: 0.35, r: 2 + Math.random() * 3, col: 'rgba(255,200,120,0.5)', g: 0, kind: 'smoke' });
      }
    }
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt; if (p.life <= 0) { this.particles.splice(i, 1); continue; }
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.kind === 'chunk') { p.vx *= 1 - dt; }
    }
    for (let i = this.texts.length - 1; i >= 0; i--) { const t = this.texts[i]; t.t += dt; if (t.t > 1.6) this.texts.splice(i, 1); }
    for (const s of this.spores) { s.y -= s.v * dt; s.x += Math.sin(s.ph + s.y * 0.02) * 0.3; if (s.y < -5) { s.y = VH + 5; s.x = Math.random() * VW; } }
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 30);
    this.introT += dt;
  }

  // -------------------------------------------------------------- frame
  draw({ hud = true, ghostSlots = [], mySlot = -1, rt }) {
    const ctx = this.ctx, w = this.world;
    const t = rt;
    ctx.save();
    if (this.shake > 0) ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    ctx.drawImage(this.backdrop, 0, 0);
    // spores
    for (const s of this.spores) {
      ctx.fillStyle = `rgba(190,255,220,${0.25 + 0.25 * Math.sin(t * 2 + s.ph)})`;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.s, 0, 7); ctx.fill();
    }
    if (!w) { ctx.restore(); return; }
    const L = w.L;
    // wind streaks
    for (const f of L.fans) {
      const h = f.y1 - f.y0;
      const g = ctx.createLinearGradient(0, f.y1, 0, f.y0);
      g.addColorStop(0, 'rgba(127,246,255,0.14)'); g.addColorStop(1, 'rgba(127,246,255,0)');
      ctx.fillStyle = g; ctx.fillRect(f.x0 + 2, f.y0, T - 4, h);
      ctx.strokeStyle = 'rgba(200,250,255,0.45)'; ctx.lineWidth = 1.5;
      for (let i = 0; i < 3; i++) {
        const ph = ((t * 1.6 + i / 3 + f.c * 0.13) % 1);
        const y = f.y1 - ph * h, x = f.x0 + 8 + i * 8 + Math.sin(t * 5 + i) * 2;
        ctx.globalAlpha = 1 - ph;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 12); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    // hints (chalk)
    if (L.def.hints) {
      ctx.font = '600 15px Fredoka, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(200,240,235,0.45)';
      for (const h of L.def.hints) ctx.fillText(h.text, h.c * T, h.r * T + T / 2);
    }
    // destination highlight per pad (ship colour)
    const hl = {};
    for (const p of w.pax) {
      if (p.st === 'ride' && w.ships[p.ship]) hl[p.to] = w.ships[p.ship].color;
    }
    for (const pad of L.padList) drawHut(ctx, pad, pad.num + L.idx);
    ctx.drawImage(this.terrain, 0, 0);
    for (const pad of L.padList) drawPad(ctx, pad, w, t, hl[pad.id]);
    for (const sp of L.spikes) drawSpike(ctx, sp.c, sp.r, sp.ch, t);
    for (const f of L.fans) drawVent(ctx, f.c, f.r);
    for (const d of L.doors) drawDoor(ctx, d.c, d.r, w.doorsOpen, t);
    // lasers
    for (const b of this.beams) {
      const st = w.laserState({ v: b.v });
      drawBeam(ctx, b.x0, b.y0, b.x1, b.y1, st, t);
      drawEmitter(ctx, b.x0, b.y0, b.v ? Math.PI : Math.PI / 2, st);
      drawEmitter(ctx, b.x1, b.y1, b.v ? 0 : -Math.PI / 2, st);
    }
    // coins & keys
    L.coins.forEach((c, i) => { if (!w.coinsTaken[i]) drawGem(ctx, c.x, c.y, t, i * 0.7); });
    L.keys.forEach((k, i) => { if (!w.keysTaken[i]) drawKey(ctx, k.x, k.y, t); });
    // passengers
    for (const p of w.pax) {
      if (p.st === 'ride') continue;
      const alpha = p.st === 'appear' ? Math.min(1, p.t * 2) : p.st === 'done' ? Math.max(0, 1 - p.t * 2) : 1;
      if (alpha <= 0) continue;
      const walking = p.st === 'board' || p.st === 'exit' || (p.st === 'wait' && Math.abs(p.x - p.homeX) > 1);
      ctx.save(); ctx.translate(p.x, p.y);
      drawSporeling(ctx, { look: p.look, t: t + p.id, walking, wave: p.st === 'wait' && !walking, face: p.face, alpha, happy: p.st === 'exit' || p.st === 'done' });
      ctx.restore();
      if (p.st === 'wait' || p.st === 'board') bubble(ctx, p.x, p.y - 38, String(p.to), t);
    }
    // enemies, turrets, bullets
    const near = (x, y) => {
      let best = null, bd = 1e9;
      for (const s of w.ships) if (s && s.st !== 'dead' && s.st !== 'out') { const d = (s.x - x) ** 2 + (s.y - y) ** 2; if (d < bd) { bd = d; best = s; } }
      return best ? [best.x - x, best.y - y] : [0, 1];
    };
    for (const e of w.enemies) { const [lx, ly] = near(e.x, e.y); drawDrifter(ctx, e.rx ?? e.x, e.ry ?? e.y, t, lx, ly); }
    w.turrets.forEach((tu, i) => drawTurret(ctx, tu.x, tu.y, tu.ang, t, tu.cd ?? 1));
    for (const b of w.bullets) drawBullet(ctx, b.x, b.y);
    // acid on top of terrain edges
    for (const a of this.acidRuns) drawAcidRun(ctx, a.x0, a.x1, a.y, t);
    // ships
    for (const s of w.ships) {
      if (!s || s.st === 'dead' || s.st === 'out') continue;
      const x = s.rx ?? s.x, y = s.ry ?? s.y;
      const flick = s.inv > 0 && Math.floor(t * 12) % 2 === 0;
      const pax = s.pax >= 0 ? w.pax.find((p) => p.id === s.pax) : null;
      ctx.save(); ctx.translate(x, y);
      if (s.st === 'ready') {
        ctx.strokeStyle = s.color; ctx.globalAlpha = 0.4 + 0.3 * Math.sin(t * 5); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, 24, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
      }
      drawShip(ctx, { color: s.color, thr: s.thr, t, tilt: s.tilt, pax, alpha: flick ? 0.35 : 1, blink: Math.sin(t * 1.3 + s.slot * 2) > 0.985 });
      ctx.restore();
      // tag
      ctx.font = '700 11px Fredoka, sans-serif'; ctx.textAlign = 'center';
      const tag = s.name ? s.name.slice(0, 10) : `P${s.slot + 1}`;
      ctx.fillStyle = INK; ctx.fillText(tag, x + 1, y - 27); ctx.fillStyle = s.color; ctx.fillText(tag, x, y - 28);
      if (pax) bubble(ctx, x + 20, y - 30, String(pax.to), t, s.color, true);
      if (s.refuel) { ctx.fillStyle = '#ffd34d'; ctx.fillText('refuelling', x, y + 26); }
      if (s.fuel <= 0 && s.st === 'fly') { ctx.fillStyle = '#ff7b6b'; ctx.fillText('NO FUEL!', x, y + 26); }
    }
    // particles
    for (const p of this.particles) {
      const a = Math.max(0, p.life / p.max);
      if (p.kind === 'flash') {
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * (1.4 - a));
        g.addColorStop(0, `rgba(255,243,196,${a})`); g.addColorStop(1, 'rgba(255,200,120,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1.4 - a), 0, 7); ctx.fill();
        continue;
      }
      ctx.globalAlpha = p.kind === 'smoke' ? a : Math.min(1, a * 1.5);
      ctx.fillStyle = p.col;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.kind === 'smoke' ? p.r * (1.6 - a) : p.r, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // darkness
    if (L.def.dark) this.drawDark(ctx, w, t);
    // floating texts
    for (const tx of this.texts) {
      const a = Math.min(1, (1.6 - tx.t) * 2);
      ctx.globalAlpha = a;
      ctx.font = `700 ${tx.big ? 24 : tx.small ? 13 : 16}px Fredoka, sans-serif`; ctx.textAlign = 'center';
      const y = tx.y - tx.t * 30;
      ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.strokeText(tx.text, tx.x, y);
      ctx.fillStyle = tx.color; ctx.fillText(tx.text, tx.x, y);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    if (hud) this.drawHud(ctx, w, t, ghostSlots, mySlot);
  }

  drawDark(ctx, w, t) {
    const d = this.dark.getContext('2d');
    d.globalCompositeOperation = 'source-over';
    d.clearRect(0, 0, VW, VH);
    d.fillStyle = 'rgba(2,8,14,0.93)'; d.fillRect(0, 0, VW, VH);
    d.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r, k = 1) => {
      const g = d.createRadialGradient(x, y, r * 0.2, x, y, r);
      g.addColorStop(0, `rgba(0,0,0,${k})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      d.fillStyle = g; d.beginPath(); d.arc(x, y, r, 0, 7); d.fill();
    };
    for (const s of w.ships) if (s && s.st !== 'out' && s.st !== 'dead') hole(s.rx ?? s.x, s.ry ?? s.y, 150 + Math.sin(t * 7) * 3);
    for (const pad of w.L.padList) hole(pad.x1 - 12, pad.y - 30, 46, 0.8);
    for (const p of w.pax) if (p.st !== 'ride' && p.st !== 'done') hole(p.x, p.y - 12, 40, 0.7);
    for (const e of w.enemies) hole(e.rx ?? e.x, e.ry ?? e.y, 30, 0.55);
    for (const b of w.bullets) hole(b.x, b.y, 24, 0.8);
    w.L.coins.forEach((c, i) => { if (!w.coinsTaken[i]) hole(c.x, c.y, 22, 0.6); });
    for (const p of this.particles) if (p.kind === 'flash') hole(p.x, p.y, 120, 1);
    ctx.drawImage(this.dark, 0, 0);
  }

  // -------------------------------------------------------------- HUD
  drawHud(ctx, w, t, ghostSlots, mySlot) {
    // ship panels: slots 0,2 on the left; 1,3 on the right
    const pos = [[12, 10], [VW - 12 - 196, 10], [12 + 204, 10], [VW - 12 - 400, 10]];
    for (let slot = 0; slot < 4; slot++) {
      const s = w.ships[slot];
      const [x, y] = pos[slot];
      if (!s) {
        if (ghostSlots.includes(slot)) {
          const key = ['', 'W', 'I'][slot] || '';
          ctx.globalAlpha = 0.55 + 0.25 * Math.sin(t * 3);
          panel(ctx, x, y, 196, 46);
          ctx.font = '700 15px Fredoka, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillStyle = '#c8ff6a'; ctx.fillText(`P${slot + 1}: press ${key} to join`, x + 98, y + 23);
          ctx.globalAlpha = 1;
        }
        continue;
      }
      panel(ctx, x, y, 196, 46, slot === mySlot ? s.color : null);
      ctx.save(); ctx.translate(x + 24, y + 24);
      drawShip(ctx, { color: s.color, t, scale: 0.85, alpha: s.st === 'out' ? 0.3 : 1 });
      ctx.restore();
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.font = '700 12px Fredoka, sans-serif';
      ctx.fillStyle = s.color; ctx.fillText(s.name ? s.name.slice(0, 9) : `P${s.slot + 1}`, x + 46, y + 13);
      // lives
      for (let i = 0; i < Math.max(s.lives, 0) && i < 6; i++) heart(ctx, x + 108 + i * 13, y + 13);
      if (s.st === 'out') { ctx.fillStyle = '#ff8b7b'; ctx.fillText('OUT', x + 108, y + 13); }
      // fuel bar
      const fx = x + 46, fy = y + 25, fw = 120, fh = 10;
      ctx.fillStyle = INK; roundRect(ctx, fx - 2, fy - 2, fw + 4, fh + 4, 5); ctx.fill();
      ctx.fillStyle = '#1b2c36'; roundRect(ctx, fx, fy, fw, fh, 4); ctx.fill();
      const fr = Math.max(0, s.fuel / s.maxFuel);
      const low = fr < 0.25;
      ctx.fillStyle = low ? (Math.sin(t * 12) > 0 ? '#ff6b5b' : '#ffb14d') : '#ffd34d';
      if (fr > 0) { roundRect(ctx, fx, fy, Math.max(6, fw * fr), fh, 4); ctx.fill(); }
      fuelIcon(ctx, fx + fw + 14, fy + 5);
      // passenger destination
      const pax = s.pax >= 0 ? w.pax.find((p) => p.id === s.pax) : null;
      if (pax) {
        ctx.font = '700 11px Fredoka, sans-serif'; ctx.fillStyle = '#c8ff6a';
        ctx.fillText(`→ ${pax.to}  $${pax.fare}`, x + 140, y + 13);
      }
    }
    // centre: deliveries + gems + time
    const cx = VW / 2, cw = 250;
    panel(ctx, cx - cw / 2, 8, cw, 50);
    ctx.save(); ctx.translate(cx - cw / 2 + 24, 44); drawSporeling(ctx, { look: 0, t, scale: 0.95 }); ctx.restore();
    const bx = cx - cw / 2 + 48, bw = cw - 64;
    ctx.fillStyle = INK; roundRect(ctx, bx - 2, 18, bw + 4, 16, 8); ctx.fill();
    ctx.fillStyle = '#1b2c36'; roundRect(ctx, bx, 20, bw, 12, 6); ctx.fill();
    const pr = w.total ? w.delivered / w.total : 0;
    if (pr > 0) { ctx.fillStyle = '#7fdc5a'; roundRect(ctx, bx, 20, Math.max(12, bw * pr), 12, 6); ctx.fill(); }
    ctx.font = '700 12px Fredoka, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
    ctx.fillText(`${w.delivered} / ${w.total}`, bx + bw / 2, 26.5);
    ctx.textAlign = 'left'; ctx.fillStyle = '#ffd34d'; ctx.font = '700 13px Fredoka, sans-serif';
    drawGem(ctx, bx + 6, 47, 0); ctx.fillText(String(w.coinsEarned), bx + 16, 47);
    ctx.textAlign = 'right'; ctx.fillStyle = '#bfe9e3';
    const tt = w.status === 'play' ? w.t : w.endT;
    ctx.fillText(fmtTime(tt), bx + bw, 47);
    // level tag
    ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic'; ctx.font = '700 22px Fredoka, sans-serif';
    ctx.fillStyle = 'rgba(7,19,28,0.6)'; ctx.fillText(`Level ${w.idx + 1}`, VW - 16, VH - 12);
    ctx.fillStyle = 'rgba(200,255,220,0.55)'; ctx.fillText(`Level ${w.idx + 1}`, VW - 17, VH - 13);
    // intro banner
    if (this.introT < 2.6) {
      const a = Math.min(1, this.introT * 3, (2.6 - this.introT) * 2);
      ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '700 46px Fredoka, sans-serif'; ctx.lineWidth = 8; ctx.strokeStyle = INK;
      const ttl = w.L.def.name;
      ctx.strokeText(ttl, VW / 2, VH / 2 - 40); ctx.fillStyle = '#e8fff4'; ctx.fillText(ttl, VW / 2, VH / 2 - 40);
      ctx.font = '600 18px Fredoka, sans-serif'; ctx.lineWidth = 5;
      const sub = `Level ${w.idx + 1}  ·  ${w.total} passengers`;
      ctx.strokeText(sub, VW / 2, VH / 2); ctx.fillStyle = '#c8ff6a'; ctx.fillText(sub, VW / 2, VH / 2);
      ctx.globalAlpha = 1;
    }
    if (w.paused) {
      ctx.fillStyle = 'rgba(3,10,16,0.5)'; ctx.fillRect(0, 0, VW, VH);
    }
  }
}

export function fmtTime(t) {
  const m = Math.floor(t / 60), s = Math.floor(t % 60), d = Math.floor((t * 10) % 10);
  return `${m}:${String(s).padStart(2, '0')}.${d}`;
}

function runs(cells) {
  const out = [];
  const key = new Set(cells.map((c) => `${c.c},${c.r}`));
  const seen = new Set();
  for (const c of cells) {
    const k = `${c.c},${c.r}`;
    if (seen.has(k)) continue;
    let e = c.c;
    while (key.has(`${e + 1},${c.r}`)) { e++; seen.add(`${e},${c.r}`); }
    seen.add(k);
    out.push({ x0: c.c * T, x1: (e + 1) * T, y: c.r * T });
  }
  return out;
}

function beamRuns(world) {
  const out = [];
  const seen = new Set();
  for (const l of world.L.lasers) {
    const k = `${l.c},${l.r}`;
    if (seen.has(k)) continue;
    const ch = l.v ? '|' : '=';
    if (l.v) {
      let r0 = l.r, r1 = l.r;
      while (world.tile(l.c, r1 + 1) === ch) r1++;
      for (let r = r0; r <= r1; r++) seen.add(`${l.c},${r}`);
      out.push({ v: true, x0: l.c * T + T / 2, y0: r0 * T + 4, x1: l.c * T + T / 2, y1: (r1 + 1) * T - 4 });
    } else {
      let c1 = l.c;
      while (world.tile(c1 + 1, l.r) === ch) c1++;
      for (let c = l.c; c <= c1; c++) seen.add(`${c},${l.r}`);
      out.push({ v: false, x0: l.c * T + 4, y0: l.r * T + T / 2, x1: (c1 + 1) * T - 4, y1: l.r * T + T / 2 });
    }
  }
  return out;
}

function panel(ctx, x, y, w, h, accent) {
  ctx.fillStyle = INK; roundRect(ctx, x - 3, y - 3, w + 6, h + 6, 16); ctx.fill();
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#22495a'); g.addColorStop(1, '#173444');
  ctx.fillStyle = g; roundRect(ctx, x, y, w, h, 13); ctx.fill();
  if (accent) { ctx.strokeStyle = accent; ctx.lineWidth = 2; roundRect(ctx, x + 1, y + 1, w - 2, h - 2, 12); ctx.stroke(); }
}

function heart(ctx, x, y) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(0, 6); ctx.bezierCurveTo(-9, -1, -5, -8, 0, -3); ctx.bezierCurveTo(5, -8, 9, -1, 0, 6); ctx.fill();
  ctx.fillStyle = '#ff5d73'; ctx.scale(0.72, 0.72); ctx.beginPath(); ctx.moveTo(0, 6); ctx.bezierCurveTo(-9, -1, -5, -8, 0, -3); ctx.bezierCurveTo(5, -8, 9, -1, 0, 6); ctx.fill();
  ctx.restore();
}

function fuelIcon(ctx, x, y) {
  ctx.fillStyle = '#ffd34d';
  ctx.beginPath(); ctx.moveTo(x, y - 7); ctx.quadraticCurveTo(x + 6, y, x, y + 5); ctx.quadraticCurveTo(x - 6, y, x, y - 7); ctx.fill();
}

function bubble(ctx, x, y, text, t, color = '#e8fff4', small = false) {
  const w = small ? 22 : 26, h = small ? 18 : 22;
  const by = y + Math.sin(t * 3) * 1.5;
  ctx.fillStyle = INK; roundRect(ctx, x - w / 2 - 2, by - h / 2 - 2, w + 4, h + 4, 8); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - 5, by + h / 2); ctx.lineTo(x, by + h / 2 + 7); ctx.lineTo(x + 5, by + h / 2); ctx.fill();
  ctx.fillStyle = color; roundRect(ctx, x - w / 2, by - h / 2, w, h, 6); ctx.fill();
  ctx.fillStyle = INK; ctx.font = `700 ${small ? 12 : 14}px Fredoka, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x, by + 1);
}
