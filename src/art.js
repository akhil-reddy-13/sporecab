// Procedural art for Sporecab. Everything is drawn with canvas paths.
import { T, COLS, ROWS, VW, VH } from './world.js';

export const INK = '#07131c';
export const CAPS = [
  { cap: '#ff5d73', spot: '#ffe3e8' },
  { cap: '#4fb4ff', spot: '#e1f3ff' },
  { cap: '#ffae3b', spot: '#fff1d6' },
  { cap: '#b77bff', spot: '#f1e6ff' },
  { cap: '#7fdc5a', spot: '#effbe6' },
];

export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; };
}

export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const f = (v) => Math.max(0, Math.min(255, Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt)));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
export { rr as roundRect };

// ---------------------------------------------------------------- ship
// Drawn centred at (0,0); feet at y=+12.
export function drawShip(ctx, { color, thr = 0, t = 0, tilt = 0, pax = null, alpha = 1, scale = 1, blink = false }) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.scale(scale, scale);
  ctx.rotate(tilt);
  const dark = shade(color, -0.45), light = shade(color, 0.35);
  // flames
  if (thr & 1) {
    const L = 12 + Math.sin(t * 60) * 3 + Math.random() * 4;
    const g = ctx.createLinearGradient(0, 8, 0, 8 + L);
    g.addColorStop(0, '#fff6c2'); g.addColorStop(0.4, '#ffb347'); g.addColorStop(1, 'rgba(255,80,60,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(-6, 7); ctx.quadraticCurveTo(0, 10 + L * 1.3, 6, 7); ctx.fill();
  }
  const puff = (sx) => {
    const L = 6 + Math.random() * 4;
    ctx.fillStyle = 'rgba(255,220,150,0.85)';
    ctx.beginPath(); ctx.ellipse(sx * (19 + L / 2), 3, L / 2, 3, 0, 0, Math.PI * 2); ctx.fill();
  };
  if (thr & 2) puff(1);
  if (thr & 4) puff(-1);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // legs
  ctx.strokeStyle = INK; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-7, 6); ctx.lineTo(-11, 12); ctx.moveTo(7, 6); ctx.lineTo(11, 12); ctx.stroke();
  ctx.strokeStyle = dark; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(-7, 6); ctx.lineTo(-11, 12); ctx.moveTo(7, 6); ctx.lineTo(11, 12); ctx.stroke();
  ctx.fillStyle = INK; ctx.fillRect(-15, 10.5, 8, 3); ctx.fillRect(7, 10.5, 8, 3);
  // side pods
  for (const sx of [-1, 1]) {
    ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(sx * 15, 3, 6.5, 5.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = dark; ctx.beginPath(); ctx.ellipse(sx * 15, 3, 4.5, 3.8, 0, 0, Math.PI * 2); ctx.fill();
  }
  // body: wide bean
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.ellipse(0, 0, 17, 12.5, 0, 0, Math.PI * 2); ctx.fill();
  const bg = ctx.createLinearGradient(0, -12, 0, 12);
  bg.addColorStop(0, light); bg.addColorStop(0.55, color); bg.addColorStop(1, dark);
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.ellipse(0, 0, 14.8, 10.3, 0, 0, Math.PI * 2); ctx.fill();
  // belt
  ctx.fillStyle = dark; ctx.fillRect(-14, 3, 28, 2.5);
  ctx.fillStyle = '#fff7'; for (let i = -10; i <= 10; i += 5) ctx.fillRect(i - 0.8, 3.4, 1.6, 1.6);
  // passenger peeking behind canopy
  if (pax) {
    const cp = CAPS[pax.look % CAPS.length];
    ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(0, -13, 10, 6.5, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = cp.cap; ctx.beginPath(); ctx.ellipse(0, -13, 8, 5, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = cp.spot; ctx.beginPath(); ctx.arc(-3, -15, 1.4, 0, 7); ctx.arc(3, -14.5, 1.1, 0, 7); ctx.fill();
  }
  // canopy dome
  ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(0, -4, 9.5, 8.5, 0, 0, Math.PI * 2); ctx.fill();
  const cg = ctx.createRadialGradient(-3, -8, 1, 0, -4, 9);
  cg.addColorStop(0, '#e9fdff'); cg.addColorStop(0.35, '#8fe3f0'); cg.addColorStop(1, '#1f5a73');
  ctx.fillStyle = cg; ctx.beginPath(); ctx.ellipse(0, -4, 7.5, 6.8, 0, 0, Math.PI * 2); ctx.fill();
  // pilot eyes
  if (!blink) {
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.ellipse(-2.6, -3.5, 1.5, 2.1, 0, 0, 7); ctx.ellipse(2.6, -3.5, 1.5, 2.1, 0, 0, 7); ctx.fill();
  } else { ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-4, -3.5); ctx.lineTo(-1.2, -3.5); ctx.moveTo(1.2, -3.5); ctx.lineTo(4, -3.5); ctx.stroke(); }
  ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.ellipse(-3.5, -7.5, 2.2, 1.3, -0.5, 0, 7); ctx.fill();
  // antenna
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(6, -9); ctx.lineTo(9, -16); ctx.stroke();
  const glow = 0.6 + Math.sin(t * 6) * 0.4;
  ctx.fillStyle = `rgba(200,255,120,${0.35 * glow})`; ctx.beginPath(); ctx.arc(9, -17, 5, 0, 7); ctx.fill();
  ctx.fillStyle = '#d4ff7a'; ctx.beginPath(); ctx.arc(9, -17, 2.2, 0, 7); ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- sporeling
// Feet at (0,0).
export function drawSporeling(ctx, { look = 0, t = 0, walking = false, wave = false, face = 1, alpha = 1, scale = 1, happy = false }) {
  const cp = CAPS[look % CAPS.length];
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.scale(scale * (face < 0 ? -1 : 1), scale);
  const bob = walking ? Math.abs(Math.sin(t * 14)) * 2 : Math.sin(t * 3) * 0.6;
  ctx.translate(0, -bob);
  ctx.lineJoin = 'round';
  // feet
  const st = walking ? Math.sin(t * 14) * 3 : 0;
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.ellipse(-3 + st, bob - 1.5, 3, 2, 0, 0, 7); ctx.ellipse(3 - st, bob - 1.5, 3, 2, 0, 0, 7); ctx.fill();
  // stem body
  ctx.fillStyle = INK; rr(ctx, -6.5, -15, 13, 14, 5); ctx.fill();
  ctx.fillStyle = '#f4ecd8'; rr(ctx, -5, -14, 10, 12, 4); ctx.fill();
  ctx.fillStyle = '#ddd0b2'; ctx.fillRect(-5, -7, 10, 2);
  // arm (wave)
  ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
  if (wave) {
    const a = Math.sin(t * 12) * 0.5;
    ctx.beginPath(); ctx.moveTo(4, -10); ctx.lineTo(4 + Math.cos(-1.2 + a) * 8, -10 + Math.sin(-1.2 + a) * 8); ctx.stroke();
  } else { ctx.beginPath(); ctx.moveTo(4.5, -9); ctx.lineTo(7, -5); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(-4.5, -9); ctx.lineTo(-7, -5); ctx.stroke();
  // face on stem
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.ellipse(-1.8, -10.5, 1.2, 1.7, 0, 0, 7); ctx.ellipse(2.4, -10.5, 1.2, 1.7, 0, 0, 7); ctx.fill();
  if (happy) { ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(0.3, -8, 1.8, 0.2, Math.PI - 0.2); ctx.stroke(); }
  // cap
  ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(0, -14, 13, 9.5, 0, Math.PI, 0); ctx.closePath(); ctx.fill();
  ctx.beginPath(); rr(ctx, -13, -15.5, 26, 4, 2); ctx.fill();
  ctx.fillStyle = cp.cap; ctx.beginPath(); ctx.ellipse(0, -14.5, 11.2, 8, 0, Math.PI, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = shade(cp.cap, -0.3); ctx.fillRect(-11, -14.8, 22, 1.8);
  ctx.fillStyle = cp.spot;
  ctx.beginPath(); ctx.arc(-5, -18, 2.2, 0, 7); ctx.arc(2, -20.5, 1.8, 0, 7); ctx.arc(6.5, -16.5, 1.5, 0, 7); ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- gems
export function drawGem(ctx, x, y, t, phase = 0) {
  const s = Math.cos(t * 3 + phase);
  const w = Math.max(0.15, Math.abs(s));
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 2.4 + phase) * 2.5);
  const gl = ctx.createRadialGradient(0, 0, 1, 0, 0, 15);
  gl.addColorStop(0, 'rgba(255,214,90,0.55)'); gl.addColorStop(1, 'rgba(255,214,90,0)');
  ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, 0, 15, 0, 7); ctx.fill();
  ctx.scale(w, 1);
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(8, -3); ctx.lineTo(5, 9); ctx.lineTo(-5, 9); ctx.lineTo(-8, -3); ctx.closePath(); ctx.fill();
  ctx.fillStyle = s > 0 ? '#ffc93d' : '#f29a1f';
  ctx.beginPath(); ctx.moveTo(0, -7.5); ctx.lineTo(5.8, -2.5); ctx.lineTo(3.6, 6.8); ctx.lineTo(-3.6, 6.8); ctx.lineTo(-5.8, -2.5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.moveTo(0, -7.5); ctx.lineTo(2.5, -2.5); ctx.lineTo(-2.5, -2.5); ctx.closePath(); ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- hazards
export function drawSpike(ctx, c, r, ch, t) {
  const X = c * T, Y = r * T;
  ctx.save();
  ctx.translate(X + T / 2, Y + T / 2);
  ctx.rotate({ '^': 0, 'v': Math.PI, '>': Math.PI / 2, '<': -Math.PI / 2 }[ch]);
  const shards = [[-9, 9, 14], [0, 11, 22], [9, 8, 15]];
  for (const [sx, w, h] of shards) {
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.moveTo(sx - w / 2 - 2, 16); ctx.lineTo(sx, 16 - h - 3); ctx.lineTo(sx + w / 2 + 2, 16); ctx.fill();
    const g = ctx.createLinearGradient(sx - w / 2, 0, sx + w / 2, 0);
    g.addColorStop(0, '#ff3d8b'); g.addColorStop(0.5, '#ff9ccc'); g.addColorStop(1, '#c21d6a');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(sx - w / 2, 16); ctx.lineTo(sx, 16 - h); ctx.lineTo(sx + w / 2, 16); ctx.fill();
  }
  ctx.fillStyle = `rgba(255,120,190,${0.12 + 0.06 * Math.sin(t * 3 + c)})`;
  ctx.beginPath(); ctx.arc(0, 8, 16, 0, 7); ctx.fill();
  ctx.restore();
}

export function drawAcidRun(ctx, x0, x1, y, t, deep = false) {
  const top = y + 10;
  const g = ctx.createLinearGradient(0, top, 0, y + T);
  g.addColorStop(0, 'rgba(150,255,110,0.95)'); g.addColorStop(1, 'rgba(40,160,80,0.95)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x0, y + T);
  for (let x = x0; x <= x1; x += 4) ctx.lineTo(x, top + Math.sin(x * 0.12 + t * 3) * 2 + Math.sin(x * 0.05 - t * 2) * 1.5);
  ctx.lineTo(x1, y + T); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#e8ffb8'; ctx.lineWidth = 2; ctx.beginPath();
  for (let x = x0; x <= x1; x += 4) {
    const yy = top + Math.sin(x * 0.12 + t * 3) * 2 + Math.sin(x * 0.05 - t * 2) * 1.5;
    x === x0 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy);
  }
  ctx.stroke();
  // bubbles
  ctx.fillStyle = 'rgba(230,255,190,0.8)';
  for (let x = x0 + 8; x < x1; x += 23) {
    const ph = (t * 0.7 + x * 0.37) % 1;
    ctx.beginPath(); ctx.arc(x + Math.sin(ph * 9) * 2, y + T - 4 - ph * 16, 1.5 + ph * 1.5, 0, 7); ctx.fill();
  }
  ctx.fillStyle = 'rgba(140,255,110,0.12)';
  ctx.fillRect(x0, top - 14, x1 - x0, 14);
}

export function drawEmitter(ctx, x, y, ang, state) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  ctx.fillStyle = INK; rr(ctx, -9, -7, 18, 12, 4); ctx.fill();
  ctx.fillStyle = '#4a5b6e'; rr(ctx, -7, -5, 14, 8, 3); ctx.fill();
  ctx.fillStyle = state === 'on' ? '#ff4d6d' : state === 'warn' ? '#ffb14d' : '#5c2633';
  ctx.beginPath(); ctx.arc(0, 4, 3.5, 0, 7); ctx.fill();
  ctx.restore();
}

export function drawBeam(ctx, x0, y0, x1, y1, state, t) {
  if (state === 'off') return;
  ctx.save();
  ctx.lineCap = 'round';
  if (state === 'warn') {
    if (Math.sin(t * 40) > 0) {
      ctx.strokeStyle = 'rgba(255,180,90,0.6)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 6]);
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    }
  } else {
    const w = 1 + Math.sin(t * 50) * 0.3;
    ctx.strokeStyle = 'rgba(255,60,110,0.25)'; ctx.lineWidth = 14 * w;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,80,130,0.8)'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.strokeStyle = '#fff0f5'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  }
  ctx.restore();
}

export function drawDrifter(ctx, x, y, t, lookX = 0, lookY = 0) {
  ctx.save(); ctx.translate(x, y);
  const rot = t * 2;
  ctx.fillStyle = INK;
  for (let i = 0; i < 10; i++) {
    const a = rot + i * Math.PI / 5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a - 0.25) * 9, Math.sin(a - 0.25) * 9);
    ctx.lineTo(Math.cos(a) * 17, Math.sin(a) * 17);
    ctx.lineTo(Math.cos(a + 0.25) * 9, Math.sin(a + 0.25) * 9);
    ctx.fill();
  }
  ctx.fillStyle = '#c86bff';
  for (let i = 0; i < 10; i++) {
    const a = rot + i * Math.PI / 5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a - 0.17) * 9, Math.sin(a - 0.17) * 9);
    ctx.lineTo(Math.cos(a) * 15, Math.sin(a) * 15);
    ctx.lineTo(Math.cos(a + 0.17) * 9, Math.sin(a + 0.17) * 9);
    ctx.fill();
  }
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(0, 0, 11.5, 0, 7); ctx.fill();
  const g = ctx.createRadialGradient(-3, -4, 1, 0, 0, 11);
  g.addColorStop(0, '#e3a8ff'); g.addColorStop(1, '#6a2bb8');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 9.8, 0, 7); ctx.fill();
  const d = Math.hypot(lookX, lookY) || 1;
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, 5, 0, 7); ctx.fill();
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(lookX / d * 2.2, lookY / d * 2.2, 2.6, 0, 7); ctx.fill();
  ctx.restore();
}

export function drawTurret(ctx, x, y, ang, t, cd) {
  ctx.save(); ctx.translate(x, y);
  // barrel
  ctx.save(); ctx.rotate(ang);
  ctx.fillStyle = INK; rr(ctx, 2, -6.5, 21, 13, 5); ctx.fill();
  ctx.fillStyle = '#d27b4a'; rr(ctx, 4, -4.5, 17, 9, 3.5); ctx.fill();
  ctx.fillStyle = '#3b1d12'; ctx.beginPath(); ctx.arc(20, 0, 3, 0, 7); ctx.fill();
  ctx.restore();
  // shell
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(0, 0, 15.5, 0, 7); ctx.fill();
  const g = ctx.createRadialGradient(-4, -5, 2, 0, 0, 15);
  g.addColorStop(0, '#ffc79a'); g.addColorStop(1, '#a44d2a');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 13, 0, 7); ctx.fill();
  ctx.strokeStyle = '#7a3519'; ctx.lineWidth = 1.5;
  for (let i = 0; i < 5; i++) { const a = i * 1.256 + 0.3; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 5, Math.sin(a) * 5); ctx.lineTo(Math.cos(a) * 12, Math.sin(a) * 12); ctx.stroke(); }
  const charge = cd < 0.6 ? 1 - cd / 0.6 : 0;
  ctx.fillStyle = `rgb(${255},${Math.round(200 - charge * 150)},${Math.round(90 - charge * 60)})`;
  ctx.beginPath(); ctx.arc(0, 0, 4 + charge * 2, 0, 7); ctx.fill();
  ctx.restore();
}

export function drawBullet(ctx, x, y) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, 10);
  g.addColorStop(0, 'rgba(255,230,150,1)'); g.addColorStop(0.4, 'rgba(255,140,50,0.8)'); g.addColorStop(1, 'rgba(255,100,40,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 10, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff6d0'; ctx.beginPath(); ctx.arc(x, y, 3.2, 0, 7); ctx.fill();
}

export function drawVent(ctx, c, r) {
  const X = c * T, Y = r * T;
  ctx.fillStyle = INK; rr(ctx, X + 1, Y + 2, T - 2, T - 2, 5); ctx.fill();
  ctx.fillStyle = '#3c5566'; rr(ctx, X + 3, Y + 4, T - 6, T - 6, 4); ctx.fill();
  ctx.fillStyle = '#1b2a35';
  for (let i = 0; i < 4; i++) ctx.fillRect(X + 6, Y + 8 + i * 5, T - 12, 2.5);
  ctx.fillStyle = '#7ff6ff'; ctx.fillRect(X + 6, Y + 4, T - 12, 2);
}

export function drawKey(ctx, x, y, t) {
  ctx.save(); ctx.translate(x, y + Math.sin(t * 2.5) * 3);
  const gl = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
  gl.addColorStop(0, 'rgba(127,246,255,0.6)'); gl.addColorStop(1, 'rgba(127,246,255,0)');
  ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, 0, 22, 0, 7); ctx.fill();
  ctx.rotate(Math.sin(t * 1.7) * 0.2);
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(8, -4); ctx.lineTo(0, 14); ctx.lineTo(-8, -4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#7ff6ff';
  ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(5.5, -4); ctx.lineTo(0, 10); ctx.lineTo(-5.5, -4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e6feff'; ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(2.5, -4); ctx.lineTo(-2.5, -4); ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function drawDoor(ctx, c, r, open, t) {
  const X = c * T, Y = r * T;
  if (open) {
    ctx.strokeStyle = 'rgba(127,246,255,0.15)'; ctx.setLineDash([3, 4]); ctx.lineWidth = 1;
    ctx.strokeRect(X + 3, Y + 3, T - 6, T - 6); ctx.setLineDash([]);
    return;
  }
  ctx.fillStyle = 'rgba(40,120,150,0.55)'; ctx.fillRect(X, Y, T, T);
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeRect(X + 1, Y + 1, T - 2, T - 2);
  for (let i = 0; i < 3; i++) {
    const xx = X + 6 + i * 10;
    const g = ctx.createLinearGradient(xx, 0, xx + 5, 0);
    g.addColorStop(0, '#7ff6ff'); g.addColorStop(1, '#2a9ab8');
    ctx.fillStyle = g; ctx.fillRect(xx, Y + 2, 5, T - 4);
  }
  ctx.fillStyle = `rgba(200,255,255,${0.15 + 0.1 * Math.sin(t * 4 + c + r)})`; ctx.fillRect(X, Y, T, T);
}

// ---------------------------------------------------------------- pads
export function drawPad(ctx, pad, world, t, highlight) {
  const { x0, x1, y } = pad;
  // scaffold legs down to the ground
  let depth = 1;
  while (depth < 8 && !world.solidAt(pad.c0, pad.row + depth) && !world.solidAt(pad.c1, pad.row + depth) && pad.row + depth < ROWS) depth++;
  const legBottom = y + depth * T;
  ctx.strokeStyle = INK; ctx.lineWidth = 6;
  const legs = [x0 + 10, x1 - 10];
  for (let i = 1; (x1 - x0) / 64 > i; i++) legs.push(x0 + i * 64);
  ctx.beginPath(); for (const lx of legs) { ctx.moveTo(lx, y + 10); ctx.lineTo(lx, legBottom); } ctx.stroke();
  ctx.strokeStyle = '#8a5a35'; ctx.lineWidth = 3;
  ctx.beginPath(); for (const lx of legs) { ctx.moveTo(lx, y + 10); ctx.lineTo(lx, legBottom); } ctx.stroke();
  if (depth > 1) {
    ctx.strokeStyle = 'rgba(160,190,200,0.5)'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < legs.length - 1; i++) {
      ctx.moveTo(legs[i], y + 14); ctx.lineTo(legs[i + 1], legBottom - 4);
      ctx.moveTo(legs[i + 1], y + 14); ctx.lineTo(legs[i], legBottom - 4);
    }
    ctx.stroke();
  }
  // deck
  ctx.fillStyle = INK; rr(ctx, x0 - 2, y - 1, x1 - x0 + 4, 15, 5); ctx.fill();
  const deck = pad.fuel ? '#e7a93a' : '#c58a52';
  ctx.fillStyle = deck; rr(ctx, x0, y + 1, x1 - x0, 11, 4); ctx.fill();
  ctx.fillStyle = shade(deck, 0.35); ctx.fillRect(x0 + 3, y + 2, x1 - x0 - 6, 2.5);
  if (pad.fuel) {
    ctx.save(); ctx.beginPath(); rr(ctx, x0, y + 1, x1 - x0, 11, 4); ctx.clip();
    ctx.fillStyle = '#26303a';
    for (let x = x0 - 10; x < x1; x += 14) { ctx.beginPath(); ctx.moveTo(x, y + 12); ctx.lineTo(x + 7, y + 1); ctx.lineTo(x + 12, y + 1); ctx.lineTo(x + 5, y + 12); ctx.fill(); }
    ctx.restore();
  } else {
    ctx.strokeStyle = shade(deck, -0.35); ctx.lineWidth = 1.5;
    ctx.beginPath(); for (let x = x0 + 14; x < x1 - 4; x += 14) { ctx.moveTo(x, y + 4); ctx.lineTo(x - 3, y + 11); } ctx.stroke();
  }
  // landing lights
  const on = highlight ? (Math.sin(t * 10) > 0) : (Math.sin(t * 2 + pad.c0) > 0.3);
  ctx.fillStyle = on ? (highlight || '#c8ff6a') : '#40523a';
  ctx.beginPath(); ctx.arc(x0 + 5, y + 7, 2.4, 0, 7); ctx.arc(x1 - 5, y + 7, 2.4, 0, 7); ctx.fill();
  // sign post
  const sx = x1 - 12, sy = y - 30;
  ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(sx, y); ctx.lineTo(sx, sy); ctx.stroke();
  ctx.strokeStyle = '#8a5a35'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(sx, y); ctx.lineTo(sx, sy); ctx.stroke();
  if (highlight) {
    ctx.fillStyle = highlight; ctx.globalAlpha = 0.25 + 0.15 * Math.sin(t * 8);
    ctx.beginPath(); ctx.arc(sx, sy, 18, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
  }
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(sx, sy, 11.5, 0, 7); ctx.fill();
  ctx.fillStyle = pad.fuel ? '#ffd34d' : '#1d3a48'; ctx.beginPath(); ctx.arc(sx, sy, 9.5, 0, 7); ctx.fill();
  if (pad.fuel) {
    ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(sx, sy - 6); ctx.quadraticCurveTo(sx + 6, sy + 1, sx, sy + 5); ctx.quadraticCurveTo(sx - 6, sy + 1, sx, sy - 6); ctx.fill();
  } else {
    ctx.fillStyle = '#e8fff4'; ctx.font = '700 14px Fredoka, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(pad.num), sx, sy + 1);
  }
}

// mushroom hut behind a pad's home end
export function drawHut(ctx, pad, look) {
  if (pad.fuel) {
    // fuel tank
    const x = pad.x0 + 22, y = pad.y;
    ctx.fillStyle = INK; rr(ctx, x - 13, y - 34, 26, 34, 8); ctx.fill();
    ctx.fillStyle = '#d9543f'; rr(ctx, x - 11, y - 32, 22, 31, 7); ctx.fill();
    ctx.fillStyle = '#ffd34d'; ctx.fillRect(x - 11, y - 20, 22, 6);
    ctx.fillStyle = '#ffffff55'; ctx.fillRect(x - 7, y - 29, 3, 20);
    return;
  }
  if (pad.x1 - pad.x0 < 3 * T) return;
  const cp = CAPS[look % CAPS.length];
  const x = pad.x0 + 26, y = pad.y;
  ctx.save();
  ctx.globalAlpha = 0.95;
  ctx.fillStyle = INK; rr(ctx, x - 14, y - 30, 28, 30, 5); ctx.fill();
  ctx.fillStyle = '#d9cdb0'; rr(ctx, x - 12, y - 28, 24, 28, 4); ctx.fill();
  ctx.fillStyle = '#5a3a28'; rr(ctx, x - 5, y - 15, 10, 15, 5); ctx.fill();
  ctx.fillStyle = '#ffe27a'; ctx.beginPath(); ctx.arc(x + 7, y - 21, 2.8, 0, 7); ctx.fill();
  ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(x, y - 28, 25, 17, 0, Math.PI, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = shade(cp.cap, -0.15); ctx.beginPath(); ctx.ellipse(x, y - 29, 22.5, 14.5, 0, Math.PI, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = cp.spot; ctx.globalAlpha = 0.8;
  ctx.beginPath(); ctx.arc(x - 10, y - 35, 3.5, 0, 7); ctx.arc(x + 3, y - 39, 3, 0, 7); ctx.arc(x + 13, y - 32, 2.6, 0, 7); ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- terrain & backdrop
const ROCK = { base: '#24485a', light: '#33657a', dark: '#16303e', deep: '#112532', edge: '#4c8a96' };

export function buildTerrain(world) {
  const cv = document.createElement('canvas');
  cv.width = VW; cv.height = VH;
  const ctx = cv.getContext('2d');
  const g = world.L.grid;
  const rock = (c, r) => c < 0 || r < 0 || c >= COLS || r >= ROWS || g[r][c] === '#';
  const R = rng(1234 + world.idx * 77);
  // distance-from-air field for depth shading
  const dist = [];
  for (let r = 0; r < ROWS; r++) { dist.push([]); for (let c = 0; c < COLS; c++) dist[r].push(rock(c, r) ? 99 : 0); }
  for (let it = 0; it < 6; it++) for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (!rock(c, r)) continue;
    let m = 99;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const cc = c + dc, rr2 = r + dr;
      const v = cc < 0 || rr2 < 0 || cc >= COLS || rr2 >= ROWS ? 99 : dist[rr2][cc];
      m = Math.min(m, v + 1);
    }
    dist[r][c] = Math.min(dist[r][c], m);
  }
  const shape = (c, r, grow) => {
    const X = c * T - grow, Y = r * T - grow, S = T + grow * 2;
    const up = rock(c, r - 1), dn = rock(c, r + 1), lf = rock(c - 1, r), rt = rock(c + 1, r);
    const rad = 12;
    const tl = !up && !lf ? rad : 0, tr = !up && !rt ? rad : 0, br = !dn && !rt ? rad : 0, bl = !dn && !lf ? rad : 0;
    ctx.beginPath();
    ctx.moveTo(X + tl, Y);
    ctx.lineTo(X + S - tr, Y); if (tr) ctx.quadraticCurveTo(X + S, Y, X + S, Y + tr);
    ctx.lineTo(X + S, Y + S - br); if (br) ctx.quadraticCurveTo(X + S, Y + S, X + S - br, Y + S);
    ctx.lineTo(X + bl, Y + S); if (bl) ctx.quadraticCurveTo(X, Y + S, X, Y + S - bl);
    ctx.lineTo(X, Y + tl); if (tl) ctx.quadraticCurveTo(X, Y, X + tl, Y);
    ctx.closePath();
  };
  // outline pass
  ctx.fillStyle = INK;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (rock(c, r)) { shape(c, r, 4); ctx.fill(); }
  // fill pass with depth shading
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (!rock(c, r)) continue;
    const d = dist[r][c];
    ctx.fillStyle = d <= 1 ? ROCK.base : d === 2 ? '#1e3f50' : ROCK.dark;
    shape(c, r, 0.5); ctx.fill();
  }
  // cobbles
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (!rock(c, r)) continue;
    const d = dist[r][c];
    const n = d <= 2 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const cx = c * T + 6 + R() * (T - 12), cy = r * T + 6 + R() * (T - 12);
      const w = 5 + R() * 7, h = 4 + R() * 5;
      ctx.fillStyle = d <= 1 ? 'rgba(10,25,35,0.55)' : 'rgba(5,15,22,0.5)';
      ctx.beginPath(); ctx.ellipse(cx, cy + 1.5, w, h, R() * 3, 0, 7); ctx.fill();
      ctx.fillStyle = d <= 1 ? ROCK.light : d === 2 ? ROCK.base : ROCK.dark;
      ctx.beginPath(); ctx.ellipse(cx, cy, w - 1.5, h - 1.5, R() * 3, 0, 7); ctx.fill();
    }
  }
  // exposed edges: mossy tops, drippy undersides
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (!rock(c, r)) continue;
    const X = c * T, Y = r * T;
    if (!rock(c, r - 1)) {
      ctx.fillStyle = ROCK.edge; ctx.fillRect(X + (rock(c - 1, r) ? 0 : 8), Y + 1, T - (rock(c - 1, r) ? 0 : 8) - (rock(c + 1, r) ? 0 : 8), 4);
      // moss tufts
      ctx.fillStyle = '#4f9a54';
      for (let i = 0; i < 3; i++) {
        const mx = X + 6 + R() * (T - 12);
        if (!rock(c - 1, r) && mx < X + 9) continue;
        if (!rock(c + 1, r) && mx > X + T - 9) continue;
        ctx.beginPath(); ctx.ellipse(mx, Y + 1, 4 + R() * 3, 3, 0, Math.PI, 0); ctx.fill();
      }
      if (R() < 0.28) {
        // glow mushroom
        const mx = X + 8 + R() * (T - 16), h = 6 + R() * 6, col = R() < 0.5 ? '#7ff6ff' : '#c8ff6a';
        ctx.strokeStyle = '#c9e7d9'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(mx, Y + 1); ctx.lineTo(mx, Y - h); ctx.stroke();
        const gg = ctx.createRadialGradient(mx, Y - h, 0, mx, Y - h, 12);
        gg.addColorStop(0, col + '88'); gg.addColorStop(1, col + '00');
        ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(mx, Y - h, 12, 0, 7); ctx.fill();
        ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(mx, Y - h, 5, 3.5, 0, Math.PI, 0); ctx.fill();
      } else if (R() < 0.2) {
        // grass blades
        ctx.strokeStyle = '#6cc46a'; ctx.lineWidth = 1.5;
        const mx = X + 8 + R() * (T - 16);
        ctx.beginPath();
        for (let k = -1; k <= 1; k++) { ctx.moveTo(mx + k * 3, Y + 1); ctx.quadraticCurveTo(mx + k * 4, Y - 6, mx + k * 7, Y - 10 - R() * 4); }
        ctx.stroke();
      }
    }
    if (!rock(c, r + 1) && R() < 0.35) {
      const mx = X + 6 + R() * (T - 12), L = 6 + R() * 10;
      ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(mx - 5, Y + T); ctx.lineTo(mx, Y + T + L + 2); ctx.lineTo(mx + 5, Y + T); ctx.fill();
      ctx.fillStyle = ROCK.base; ctx.beginPath(); ctx.moveTo(mx - 3.5, Y + T - 1); ctx.lineTo(mx, Y + T + L); ctx.lineTo(mx + 3.5, Y + T - 1); ctx.fill();
    }
    if (!rock(c, r + 1) && R() < 0.15) {
      // hanging vine
      ctx.strokeStyle = '#3f8a5a'; ctx.lineWidth = 2;
      const mx = X + 6 + R() * (T - 12), L = 12 + R() * 22;
      ctx.beginPath(); ctx.moveTo(mx, Y + T); ctx.quadraticCurveTo(mx + 5, Y + T + L / 2, mx, Y + T + L); ctx.stroke();
      ctx.fillStyle = '#c8ff6a'; ctx.beginPath(); ctx.arc(mx, Y + T + L, 2.5, 0, 7); ctx.fill();
    }
  }
  return cv;
}

export function buildBackdrop(seed = 1) {
  const cv = document.createElement('canvas');
  cv.width = VW; cv.height = VH;
  const ctx = cv.getContext('2d');
  const R = rng(seed * 991 + 5);
  const g = ctx.createLinearGradient(0, 0, 0, VH);
  g.addColorStop(0, '#0a2230'); g.addColorStop(0.5, '#0f3240'); g.addColorStop(1, '#081a24');
  ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
  // far columns & formations
  const layer = (col, count, minH, maxH, alpha) => {
    ctx.fillStyle = col; ctx.globalAlpha = alpha;
    for (let i = 0; i < count; i++) {
      const x = R() * VW, w = 30 + R() * 80, h = minH + R() * (maxH - minH);
      // stalagmite from bottom
      ctx.beginPath(); ctx.moveTo(x - w, VH); ctx.quadraticCurveTo(x - w * 0.3, VH - h * 0.6, x, VH - h); ctx.quadraticCurveTo(x + w * 0.3, VH - h * 0.6, x + w, VH); ctx.fill();
      // stalactite from top
      const x2 = R() * VW, h2 = (minH + R() * (maxH - minH)) * 0.8, w2 = 20 + R() * 60;
      ctx.beginPath(); ctx.moveTo(x2 - w2, 0); ctx.quadraticCurveTo(x2 - w2 * 0.2, h2 * 0.5, x2, h2); ctx.quadraticCurveTo(x2 + w2 * 0.2, h2 * 0.5, x2 + w2, 0); ctx.fill();
    }
    ctx.globalAlpha = 1;
  };
  layer('#123b4b', 10, 120, 360, 0.8);
  // light shafts
  for (let i = 0; i < 4; i++) {
    const x = 120 + R() * (VW - 240), w = 40 + R() * 70, sk = 80 + R() * 120;
    const lg = ctx.createLinearGradient(0, 0, 0, VH * 0.85);
    lg.addColorStop(0, 'rgba(140,240,255,0.16)'); lg.addColorStop(1, 'rgba(140,240,255,0)');
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + w, 0); ctx.lineTo(x + w + sk, VH * 0.85); ctx.lineTo(x + sk - w * 0.3, VH * 0.85); ctx.closePath(); ctx.fill();
  }
  layer('#0d2c39', 9, 80, 240, 0.9);
  // distant glow fungi clusters
  for (let i = 0; i < 18; i++) {
    const x = R() * VW, y = VH * 0.55 + R() * VH * 0.45, rad = 2 + R() * 3;
    const col = R() < 0.5 ? '127,246,255' : '200,255,106';
    const gg = ctx.createRadialGradient(x, y, 0, x, y, rad * 6);
    gg.addColorStop(0, `rgba(${col},0.35)`); gg.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(x, y, rad * 6, 0, 7); ctx.fill();
    ctx.fillStyle = `rgba(${col},0.7)`; ctx.beginPath(); ctx.arc(x, y, rad, 0, 7); ctx.fill();
  }
  return cv;
}
