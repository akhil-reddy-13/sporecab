import { World, VW, VH, PAINTS } from './world.js';
import { LEVELS } from './levels.js';
import { Renderer, fmtTime } from './render.js';
import { Audio } from './audio.js';
import { Input, KEYSETS } from './input.js';
import { load, save, UPGRADES, PAINT_STARS } from './save.js';
import { NetHost, NetGuest } from './net.js';
import { drawShip, drawSporeling, drawGem, drawSpike, drawDrifter, drawTurret, drawKey, drawVent, drawBeam, drawEmitter, drawAcidRun } from './art.js';

const canvas = document.getElementById('game');
const ui = document.getElementById('ui');
const dock = document.getElementById('dock');
const stage = document.getElementById('stage');
const R = new Renderer(canvas);
const audio = new Audio();
const input = new Input();
let S = load();
audio.musicOn = S.music; audio.sfxOn = S.sfx;

const G = {
  mode: 'local',      // local | host | guest
  screen: 'title',
  world: null,
  level: 0,
  net: null,
  mySlot: 0,
  peers: {},          // host: slot -> {name, paint, upg}
  result: null,
  lastSnap: 0,
  lowFuelT: 0,
  attract: null,
};

// ---------------------------------------------------------------- layout
function fit() {
  const s = Math.min(innerWidth / (VW + 24), innerHeight / (VH + 24));
  stage.style.transform = `scale(${s}) translate(-50%, -50%)`;
  stage.style.transform = `translate(-50%, -50%) scale(${s})`;
  stage.style.transformOrigin = '50% 50%';
}
addEventListener('resize', fit); fit();
const unlockAudio = () => audio.init();
addEventListener('pointerdown', unlockAudio);
addEventListener('keydown', unlockAudio);

// ---------------------------------------------------------------- helpers
const h = (html) => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; };
const totalStars = () => Object.values(S.stars).reduce((a, b) => a + b, 0);
const myPaint = () => PAINTS[S.paint] || PAINTS[0];
function show(el) { ui.innerHTML = ''; if (el) ui.appendChild(el); }
function toast(msg) { const t = h(`<div class="toast">${msg}</div>`); ui.appendChild(t); setTimeout(() => t.remove(), 3100); }
function click() { audio.sfx('click'); }
function bind(el, sel, fn) { el.querySelectorAll(sel).forEach((b) => b.addEventListener('click', (e) => { click(); fn(e, b); })); }
function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

// keyboard navigation for menu buttons
function menuKeys() {
  const btns = [...ui.querySelectorAll('.btn:not(:disabled), .node:not(.locked)')];
  if (!btns.length) return;
  let i = btns.findIndex((b) => b.classList.contains('focus') || b.classList.contains('sel'));
  const move = (d) => { btns.forEach((b) => b.classList.remove('focus')); i = (i + d + btns.length) % btns.length; btns[i].classList.add('focus'); if (btns[i].classList.contains('node')) btns[i].click(); };
  if (input.wasPressed('ArrowRight') || input.wasPressed('ArrowDown') || input.wasPressed('Tab')) move(1);
  if (input.wasPressed('ArrowLeft') || input.wasPressed('ArrowUp')) move(-1);
  if (input.wasPressed('Enter') || input.wasPressed('Space')) {
    const f = ui.querySelector('.btn.focus') || ui.querySelector('.btn.primary');
    if (f && !f.disabled) f.click();
  }
}

// ---------------------------------------------------------------- screens
function goTitle() {
  leaveNet();
  G.screen = 'title'; G.world = null; dock.classList.add('hidden');
  audio.play('title');
  setAttract();
  const el = h(`
    <div class="screen">
      <div class="logo">Spore<span class="b">cab</span></div>
      <div class="tag">cavern taxi service · est. deep underground</div>
      <div class="title-btns">
        <button class="btn primary" data-go="map">▶ Play</button>
        <button class="btn alt" data-go="online">Online Co-op</button>
        <button class="btn warm" data-go="garage">Garage</button>
        <button class="btn ghost" data-go="how">How to Play</button>
      </div>
      <div class="foot">★ ${totalStars()} / ${LEVELS.length * 3} &nbsp; · &nbsp; music & art made from scratch</div>
    </div>`);
  bind(el, '[data-go]', (e, b) => ({ map: goMap, online: goOnline, garage: goGarage, how: goHow }[b.dataset.go])());
  show(el);
}

function setAttract() {
  G.attract = new World(0, { authority: true });
  R.setWorld(G.attract);
  R.introT = 99;
}

function goMap() {
  G.screen = 'map'; dock.classList.add('hidden');
  if (G.mode === 'guest') return guestWait();
  audio.play('title');
  if (!G.attract) setAttract();
  const sel = Math.min(G.level, S.unlocked - 1);
  // snake layout: 4 rows x 5
  const pts = LEVELS.map((_, i) => {
    const row = Math.floor(i / 5), k = i % 5, col = row % 2 ? 4 - k : k;
    return [110 + col * 170 + (row % 2 ? 30 : 0), 60 + row * 108 + (k % 2 ? 16 : -8)];
  });
  const path = pts.map((p, i) => (i ? 'L' : 'M') + p[0] + ' ' + p[1]).join(' ');
  const el = h(`
    <div class="screen dim">
      <div class="topbar">
        <button class="btn ghost small" data-act="back">← Back</button>
        <h3>${G.mode === 'host' ? `Hosting · room <b>${G.net ? G.net.code : ''}</b> · ${1 + Object.keys(G.peers).length} player(s)` : 'Choose a level'}</h3>
        <div class="row"><span class="wallet stars">★ ${totalStars()}</span><span class="wallet">◆ ${S.wallet}</span></div>
      </div>
      <div class="mapwrap" style="margin-top:-30px">
        <svg width="900" height="470"><path d="${path}" stroke="#07131c" stroke-width="16" fill="none" stroke-linejoin="round"/><path d="${path}" stroke="#2f6073" stroke-width="8" fill="none" stroke-dasharray="2 14" stroke-linecap="round" stroke-linejoin="round"/></svg>
        ${LEVELS.map((L, i) => {
          const st = S.stars[i] || 0, locked = i >= S.unlocked;
          return `<div class="node ${locked ? 'locked' : st ? 'done' : ''} ${i === sel ? 'sel' : ''}" data-i="${i}" style="left:${pts[i][0]}px;top:${pts[i][1]}px">${locked ? '🔒' : i + 1}${locked ? '' : `<span class="stars">${'★'.repeat(st)}<i>${'★'.repeat(3 - st)}</i></span>`}</div>`;
        }).join('')}
      </div>
      <div class="info card" style="padding:12px 22px">
        <div style="text-align:left;min-width:300px"><h3 id="lvname"></h3><p id="lvinfo" style="margin:2px 0 0"></p></div>
        <button class="btn primary" data-act="play">▶ Fly!</button>
      </div>
    </div>`);
  const pick = (i) => {
    G.level = i;
    el.querySelectorAll('.node').forEach((n) => n.classList.toggle('sel', +n.dataset.i === i));
    const L = LEVELS[i];
    el.querySelector('#lvname').textContent = `${i + 1}. ${L.name}`;
    const tags = [L.dark && 'dark', L.gravity && L.gravity < 1 && 'low gravity', L.gravity > 1 && 'heavy gravity', L.fuel && 'low fuel'].filter(Boolean);
    el.querySelector('#lvinfo').textContent = `${L.pax.length} passengers · par ${fmtTime(L.par).slice(0, -2)}${S.best[i] ? ` · best ${fmtTime(S.best[i])}` : ''}${tags.length ? ' · ' + tags.join(', ') : ''}`;
  };
  el.querySelectorAll('.node').forEach((n) => n.addEventListener('click', () => { if (!n.classList.contains('locked')) { click(); pick(+n.dataset.i); } }));
  bind(el, '[data-act=back]', () => (G.mode === 'host' ? goOnline() : goTitle()));
  bind(el, '[data-act=play]', () => startLevel(G.level));
  pick(sel);
  show(el);
}

function goGarage() {
  G.screen = 'garage';
  audio.play('title');
  const ts = totalStars();
  const el = h(`
    <div class="screen dim">
      <div class="topbar">
        <button class="btn ghost small" data-act="back">← Back</button>
        <h2 style="font-size:34px">Garage</h2>
        <span class="wallet">◆ ${S.wallet}</span>
      </div>
      <div class="card garage" style="margin-top:30px">
        <div>
          <canvas id="shipprev" width="240" height="180"></canvas>
          <h3>Paint job</h3>
          <div class="paints">${PAINTS.map((c, i) => {
            const locked = ts < PAINT_STARS[i];
            return `<div class="paint ${i === S.paint ? 'sel' : ''} ${locked ? 'locked' : ''}" data-i="${i}" data-need="★${PAINT_STARS[i]}" style="background:${c}" title="${locked ? `Needs ${PAINT_STARS[i]} stars` : ''}"></div>`;
          }).join('')}</div>
          <p style="margin-top:10px">Name tag (online)</p>
          <input class="name" maxlength="10" placeholder="Pilot" value="${esc(S.name)}" />
        </div>
        <div>${UPGRADES.map((u) => {
          const lv = S.upg[u.key] || 0, maxed = lv >= u.max, cost = u.cost[lv];
          return `<div class="upg"><div><b>${u.name}</b><span class="pips">${Array.from({ length: u.max }, (_, k) => `<i class="${k < lv ? 'on' : ''}"></i>`).join('')}</span></div>
            <button class="btn small ${maxed ? 'ghost' : ''}" data-buy="${u.key}" ${maxed || S.wallet < cost ? 'disabled' : ''}>${maxed ? 'MAX' : `◆ ${cost}`}</button>
            <small>${u.desc}</small></div>`;
        }).join('')}
        <p>Earn ◆ by collecting gems and delivering passengers fast.</p></div>
      </div>
    </div>`);
  const pc = el.querySelector('#shipprev').getContext('2d');
  let raf;
  const drawPrev = (t) => {
    if (!el.isConnected) return cancelAnimationFrame(raf);
    pc.clearRect(0, 0, 240, 180);
    pc.save(); pc.translate(120, 90 + Math.sin(t / 400) * 6);
    drawShip(pc, { color: myPaint(), thr: 1, t: t / 1000, scale: 3.2, tilt: Math.sin(t / 900) * 0.12 });
    pc.restore();
    raf = requestAnimationFrame(drawPrev);
  };
  raf = requestAnimationFrame(drawPrev);
  bind(el, '[data-act=back]', goTitle);
  el.querySelectorAll('.paint').forEach((p) => p.addEventListener('click', () => {
    if (p.classList.contains('locked')) return audio.sfx('deny');
    click(); S.paint = +p.dataset.i; save(S); goGarage();
  }));
  el.querySelector('input.name').addEventListener('input', (e) => { S.name = e.target.value.slice(0, 10); save(S); });
  bind(el, '[data-buy]', (e, b) => {
    const u = UPGRADES.find((x) => x.key === b.dataset.buy);
    const lv = S.upg[u.key] || 0;
    if (lv >= u.max || S.wallet < u.cost[lv]) return audio.sfx('deny');
    S.wallet -= u.cost[lv]; S.upg[u.key] = lv + 1; save(S);
    audio.sfx('buy'); goGarage();
  });
  show(el);
}

function goHow() {
  G.screen = 'how';
  const items = [
    ['ship', 'Your Puffpod. Land soft and slow. Hit the ground too fast and it pops.'],
    ['pax', 'Sporelings wait on pads. Land on their pad and they hop aboard.'],
    ['gem', 'Glow gems are worth ◆5. Fares pay more for quick trips.'],
    ['spike', 'Crystal spikes and acid destroy your pod on touch.'],
    ['laser', 'Lasers blink on and off. They flicker orange right before they fire.'],
    ['drifter', 'Urchins patrol back and forth. Don\'t touch them.'],
    ['turret', 'Barnacles fire at pods in their line of sight.'],
    ['key', 'Key crystals open the crystal doors.'],
    ['vent', 'Vents blow you upward. Fuel pads refill your tank.'],
  ];
  const el = h(`
    <div class="screen dim">
      <div class="card" style="padding:18px 28px">
        <h2 style="font-size:32px">How to fly</h2>
        <div class="keys">
          <div><b style="color:${PAINTS[0]}">P1</b> <span class="kbd">←</span><span class="kbd">↑</span><span class="kbd">→</span></div>
          <div><b style="color:${PAINTS[1]}">P2</b> <span class="kbd">A</span><span class="kbd">W</span><span class="kbd">D</span></div>
          <div><b style="color:${PAINTS[2]}">P3</b> <span class="kbd">J</span><span class="kbd">I</span><span class="kbd">L</span></div>
          <div>🎮 gamepads work too</div>
        </div>
        <p style="margin-top:-6px">Up thrusts, left and right steer. Extra players join mid-level by pressing their thrust key. <span class="kbd">Esc</span> pause · <span class="kbd">R</span> restart</p>
        <div class="how" style="margin-top:10px">${items.map(([k, t]) => `<div class="item"><canvas width="56" height="46" data-k="${k}"></canvas><span>${t}</span></div>`).join('')}</div>
        <div class="row" style="margin-top:14px"><button class="btn primary" data-act="back">Got it</button></div>
      </div>
    </div>`);
  el.querySelectorAll('canvas[data-k]').forEach((c) => {
    const x = c.getContext('2d'); x.translate(28, 25);
    const k = c.dataset.k;
    if (k === 'ship') drawShip(x, { color: myPaint(), t: 0, thr: 1 });
    if (k === 'pax') { x.translate(0, 16); drawSporeling(x, { look: 0, t: 0, wave: true }); }
    if (k === 'gem') drawGem(x, 0, 0, 0);
    if (k === 'spike') { x.translate(-16, -10); drawSpike(x, 0, 0, '^', 0); }
    if (k === 'laser') { drawBeam(x, -22, 0, 22, 0, 'on', 0); drawEmitter(x, -22, 0, Math.PI / 2, 'on'); drawEmitter(x, 22, 0, -Math.PI / 2, 'on'); }
    if (k === 'drifter') drawDrifter(x, 0, 0, 0, 1, 0);
    if (k === 'turret') drawTurret(x, 0, 0, -0.6, 0, 1);
    if (k === 'key') drawKey(x, 0, 0, 0);
    if (k === 'vent') { x.translate(-16, -12); drawVent(x, 0, 0); }
  });
  bind(el, '[data-act=back]', () => (G.world ? showPause() : goTitle()));
  show(el);
}

// ---------------------------------------------------------------- online lobby
function goOnline() {
  G.screen = 'online';
  audio.play('title');
  if (!G.attract) setAttract();
  if (G.mode === 'host' && G.net) return hostLobby();
  const el = h(`
    <div class="screen dim">
      <div class="card col" style="width:560px">
        <h2 style="font-size:34px">Online Co-op</h2>
        <p>Up to 4 pilots, each on their own computer. One person hosts and shares the room code.</p>
        <input class="name" maxlength="10" placeholder="Your name" value="${esc(S.name)}" />
        <div class="row" style="margin-top:6px"><button class="btn primary" data-act="host">Host a room</button></div>
        <p style="margin-top:8px">or join a friend</p>
        <input class="code" maxlength="5" placeholder="CODE" />
        <div class="row"><button class="btn alt" data-act="join">Join</button><button class="btn ghost" data-act="back">Back</button></div>
        <div class="err"></div>
      </div>
    </div>`);
  const nameIn = el.querySelector('input.name');
  nameIn.addEventListener('input', () => { S.name = nameIn.value.slice(0, 10); save(S); });
  bind(el, '[data-act=back]', goTitle);
  bind(el, '[data-act=host]', () => startHost());
  const codeIn = el.querySelector('input.code');
  const doJoin = () => {
    const c = codeIn.value.trim().toUpperCase();
    if (c.length !== 5) { el.querySelector('.err').textContent = 'Room codes are 5 characters.'; return; }
    startGuest(c, el.querySelector('.err'));
  };
  bind(el, '[data-act=join]', doJoin);
  codeIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') doJoin(); });
  show(el);
}

function playerChips() {
  const chips = [`<span class="pchip" style="background:${myPaint()}">${esc(S.name || 'P1')} (host)</span>`];
  for (const [slot, p] of Object.entries(G.peers)) chips.push(`<span class="pchip" style="background:${p.paint}">${esc(p.name || 'P' + (+slot + 1))}</span>`);
  return chips.join('');
}

function hostLobby() {
  G.screen = 'online';
  const el = h(`
    <div class="screen dim">
      <div class="card col" style="width:560px">
        <h3>Your room code</h3>
        <div class="bigcode">${G.net.code || '·····'}</div>
        <p>Friends open this site, click <b>Online Co-op</b>, and enter the code.</p>
        <div class="players">${playerChips()}</div>
        <div class="row"><button class="btn primary" data-act="map" ${G.net.code ? '' : 'disabled'}>Choose level →</button><button class="btn ghost" data-act="leave">Close room</button></div>
      </div>
    </div>`);
  bind(el, '[data-act=map]', goMap);
  bind(el, '[data-act=leave]', () => { leaveNet(); goOnline(); });
  show(el);
}

function startHost() {
  leaveNet();
  G.mode = 'host'; G.mySlot = 0; G.peers = {};
  G.net = new NetHost({
    onOpen: () => { if (G.screen === 'online') hostLobby(); },
    onError: (e) => { toast('Network error: ' + (e.type || e.message)); },
    onMessage: (slot, m) => hostMessage(slot, m),
    onLeave: (slot) => {
      const p = G.peers[slot]; delete G.peers[slot];
      if (G.world) G.world.removeShip(slot);
      toast(`${p ? esc(p.name || 'A pilot') : 'A pilot'} left`);
      if (G.screen === 'online') hostLobby();
      if (G.screen === 'map') goMap();
    },
  });
  G.net.code = G.net.code; // shown after open
  hostLobby();
}

function hostMessage(slot, m) {
  if (m.t === 'hello') {
    G.peers[slot] = { name: (m.name || '').slice(0, 10), paint: m.paint || PAINTS[slot], upg: m.upg || {} };
    audio.sfx('join');
    toast(`${esc(G.peers[slot].name || 'P' + (slot + 1))} joined!`);
    if (G.screen === 'online') hostLobby();
    if (G.screen === 'map') goMap();
    if (G.world && G.screen === 'play') {
      G.net.send(slot, { t: 'level', idx: G.world.idx });
      const s = G.world.addShip(slot, { ...G.peers[slot], ctrl: 'remote' });
      s.st = 'ready';
    } else G.net.send(slot, { t: 'screen', name: G.screen === 'results' ? 'results' : 'wait', result: G.result });
  } else if (m.t === 'ship' && G.world && G.world.idx === m.idx) {
    if (G.world.ships[slot]) G.world.applyShipState(m.s, true);
  }
}

function startGuest(code, errEl) {
  leaveNet();
  G.mode = 'guest';
  errEl.textContent = 'Connecting…';
  G.net = new NetGuest(code, {
    onOpen: () => { errEl.textContent = 'Connected!'; },
    onError: (e) => { errEl.textContent = e.type === 'peer-unavailable' || e.type === 'timeout' ? 'Room not found. Check the code?' : 'Connection failed: ' + (e.type || e.message); G.mode = 'local'; },
    onClose: () => { toast('Disconnected from host'); G.mode = 'local'; G.net = null; goTitle(); },
    onMessage: (m) => guestMessage(m),
  });
}

function guestMessage(m) {
  if (m.t === 'welcome') {
    G.mySlot = m.slot;
    G.net.send({ t: 'hello', name: S.name, paint: myPaint(), upg: S.upg });
    guestWait();
  } else if (m.t === 'full') {
    toast('That room is full (4 pilots max).');
  } else if (m.t === 'level') {
    startLevel(m.idx, true);
  } else if (m.t === 'snap' && G.world && G.world.idx === m.idx) {
    G.world.applySnapshot(m.s, G.mySlot);
    for (const ev of m.ev || []) handleEvent(ev);
  } else if (m.t === 'screen') {
    if (m.name === 'results' && m.result) { G.result = m.result; showResults(true); }
    else guestWait();
  }
}

function guestWait() {
  G.screen = 'wait'; G.world = null; dock.classList.add('hidden');
  if (!G.attract) setAttract();
  R.setWorld(G.attract); R.introT = 99;
  audio.play('title');
  const el = h(`
    <div class="screen dim">
      <div class="card col" style="width:520px">
        <h2 style="font-size:32px">You're in!</h2>
        <p>Connected as <b style="color:${myPaint()}">P${G.mySlot + 1}</b>. Waiting for the host to pick a level…</p>
        <p>Fly with <span class="kbd">←</span><span class="kbd">↑</span><span class="kbd">→</span> or <span class="kbd">A</span><span class="kbd">W</span><span class="kbd">D</span></p>
        <button class="btn ghost" data-act="leave">Leave room</button>
      </div>
    </div>`);
  bind(el, '[data-act=leave]', () => { leaveNet(); goTitle(); });
  show(el);
}

function leaveNet() {
  if (G.net) { try { G.net.close(); } catch {} }
  G.net = null; G.mode = 'local'; G.peers = {}; G.mySlot = 0;
}

// ---------------------------------------------------------------- play
function startLevel(idx, asGuest = false) {
  G.level = idx;
  const w = new World(idx, { authority: !asGuest });
  G.world = w;
  G.screen = 'play';
  G.result = null;
  const me = { upg: S.upg, paint: myPaint(), name: S.name, ctrl: 'local' };
  if (G.mode === 'local') {
    w.addShip(0, { ...me, name: '' });
  } else if (G.mode === 'host') {
    w.addShip(0, me);
    for (const [slot, p] of Object.entries(G.peers)) w.addShip(+slot, { ...p, ctrl: 'remote' });
    G.net.broadcast({ t: 'level', idx });
  } else {
    w.addShip(G.mySlot, me);
  }
  w.events = [];
  R.setWorld(w);
  audio.play(LEVELS[idx].music || 'cave');
  dock.classList.remove('hidden');
  syncDock();
  show(null);
}

function restartLevel() { if (G.mode !== 'guest') startLevel(G.level); }

function localJoin() {
  if (G.mode !== 'local' || !G.world || G.world.status !== 'play') return;
  for (let slot = 1; slot < KEYSETS.length; slot++) {
    if (G.world.ships[slot]) continue;
    const k = input.set(slot);
    if (k.u) {
      const s = G.world.addShip(slot, { upg: S.upg, paint: slot === 1 && S.paint === 1 ? PAINTS[0] : PAINTS[slot] });
      s.st = 'fly';
    }
  }
}

function handleEvent(ev) {
  if (ev.type === 'sfx') audio.sfx(ev.name);
  else if (ev.type === 'fuel') G.world && G.world.applyFuel(ev);
  else R.onEvent(ev);
}

function hostBroadcastSnap(now, evs) {
  if (G.mode !== 'host' || !G.net || !G.world) return;
  if (evs.length) G.pendingEv = (G.pendingEv || []).concat(evs);
  if (now - G.lastSnap < 33) return;
  G.lastSnap = now;
  G.net.broadcast({ t: 'snap', idx: G.world.idx, s: G.world.snapshot(), ev: G.pendingEv || [] });
  G.pendingEv = [];
}

function guestSendShip(now) {
  if (G.mode !== 'guest' || !G.net || !G.world) return;
  if (now - G.lastSnap < 33) return;
  G.lastSnap = now;
  const s = G.world.ships[G.mySlot];
  if (s) G.net.send({ t: 'ship', idx: G.world.idx, s: G.world.shipState(s) });
}

function onLevelEnd() {
  const w = G.world;
  const ok = w.status === 'complete';
  const par = LEVELS[w.idx].par;
  const stars = ok ? 1 + (w.deaths === 0 ? 1 : 0) + (w.endT <= par ? 1 : 0) : 0;
  G.result = { ok, idx: w.idx, time: w.endT, coins: w.coinsEarned, deaths: w.deaths, stars, delivered: w.delivered, total: w.total, par };
  applyResult(G.result);
  showResults(false);
  if (G.mode === 'host' && G.net) G.net.broadcast({ t: 'screen', name: 'results', result: G.result });
}

function applyResult(r) {
  if (!r.ok || r.applied) return;
  r.newBest = !S.best[r.idx] || r.time < S.best[r.idx];
  S.wallet += r.coins;
  S.stars[r.idx] = Math.max(S.stars[r.idx] || 0, r.stars);
  if (r.newBest) S.best[r.idx] = r.time;
  S.unlocked = Math.max(S.unlocked, Math.min(LEVELS.length, r.idx + 2));
  save(S);
  r.applied = true;
}

function showResults(fromHost) {
  const r = G.result;
  if (fromHost) applyResult(r);
  G.screen = 'results';
  dock.classList.add('hidden');
  const guest = G.mode === 'guest';
  const last = r.idx >= LEVELS.length - 1;
  const el = h(`
    <div class="screen dim">
      <div class="card" style="min-width:440px">
        <h2>${r.ok ? (last ? 'Grand Terminal cleared!' : 'Shift complete!') : 'Out of pods!'}</h2>
        ${r.ok ? `<div class="bigstars">${[0, 1, 2].map((i) => `<span class="${i < r.stars ? 'on' : ''}" style="animation-delay:${0.15 + i * 0.25}s">★</span>`).join('')}</div>` : `<p style="font-size:18px">${r.delivered} of ${r.total} passengers delivered</p>`}
        <div class="stats">
          <span>Time</span><span>${fmtTime(r.time)}${r.newBest && r.ok ? ' · best!' : ''}</span>
          <span>Par</span><span>${fmtTime(r.par)}</span>
          <span>Pods lost</span><span>${r.deaths}</span>
          <span>Earned</span><span>◆ ${r.ok ? r.coins : 0}</span>
        </div>
        ${r.ok ? `<p>★ finish · ★ no pods lost · ★ beat par</p>` : '<p>Gems are only banked when you finish the shift.</p>'}
        <div class="row" style="margin-top:14px">
          ${guest ? '<p>Waiting for host…</p>' : `
          ${r.ok && !last ? '<button class="btn primary" data-act="next">Next ▶</button>' : ''}
          <button class="btn ${r.ok ? 'alt' : 'primary'}" data-act="retry">Retry</button>
          <button class="btn ghost" data-act="map">Level map</button>`}
        </div>
      </div>
    </div>`);
  bind(el, '[data-act=next]', () => startLevel(r.idx + 1));
  bind(el, '[data-act=retry]', () => startLevel(r.idx));
  bind(el, '[data-act=map]', () => { G.world = null; if (G.mode === 'host') G.net.broadcast({ t: 'screen', name: 'wait' }); goMap(); });
  show(el);
}

function showPause() {
  if (!G.world) return;
  if (G.mode !== 'guest') G.world.paused = true;
  G.screen = 'pause';
  const el = h(`
    <div class="screen dim">
      <div class="card col" style="min-width:340px">
        <h2>Paused</h2>
        ${G.mode === 'host' ? `<p>Room <b>${G.net.code}</b> · paused for everyone</p>` : ''}
        ${G.mode === 'guest' ? '<p>The game keeps running for others!</p>' : ''}
        <button class="btn primary" data-act="resume">Resume</button>
        ${G.mode !== 'guest' ? '<button class="btn alt" data-act="restart">Restart level</button>' : ''}
        <button class="btn ghost" data-act="how">Controls</button>
        <button class="btn warm" data-act="quit">${G.mode === 'guest' ? 'Leave room' : 'Quit to map'}</button>
      </div>
    </div>`);
  bind(el, '[data-act=resume]', resume);
  bind(el, '[data-act=restart]', restartLevel);
  bind(el, '[data-act=how]', goHow);
  bind(el, '[data-act=quit]', () => {
    if (G.mode === 'guest') { leaveNet(); return goTitle(); }
    G.world = null;
    if (G.mode === 'host') G.net.broadcast({ t: 'screen', name: 'wait' });
    goMap();
  });
  show(el);
}
function resume() { if (!G.world) return; G.world.paused = false; G.screen = 'play'; show(null); }

// ---------------------------------------------------------------- dock
function syncDock() {
  dock.querySelector('[data-act=music]').classList.toggle('off', !audio.musicOn);
  dock.querySelector('[data-act=sfx]').classList.toggle('off', !audio.sfxOn);
}
function toggleMusic() { audio.setMusic(!audio.musicOn); S.music = audio.musicOn; save(S); syncDock(); }
function toggleSfx() { audio.setSfx(!audio.sfxOn); S.sfx = audio.sfxOn; save(S); syncDock(); }
function toggleFull() { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); }
dock.addEventListener('click', (e) => {
  const a = e.target.closest('button'); if (!a) return;
  ({ music: toggleMusic, sfx: toggleSfx, pause: () => (G.screen === 'pause' ? resume() : showPause()), full: toggleFull }[a.dataset.act])();
  a.blur();
});

// ---------------------------------------------------------------- loop
let last = performance.now(), acc = 0, rt = 0;
const STEP = 1 / 120;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now; rt += dt;
  const w = G.world;

  // global keys
  if (input.wasPressed('KeyM')) toggleMusic();
  if (input.wasPressed('KeyN')) toggleSfx();
  if (input.wasPressed('KeyF') && G.screen === 'play') toggleFull();
  if (input.wasPressed('Escape') || input.wasPressed('KeyP')) {
    if (G.screen === 'play') showPause();
    else if (G.screen === 'pause') resume();
  }
  if (input.wasPressed('KeyR') && (G.screen === 'play' || G.screen === 'pause' || G.screen === 'results') && G.mode !== 'guest' && G.world) restartLevel();
  if (G.screen !== 'play') menuKeys();

  if (w && (G.screen === 'play' || G.screen === 'pause' || G.screen === 'results')) {
    if (G.screen === 'play') localJoin();
    // inputs for locally owned ships
    const inputs = {};
    if (G.mode === 'local') for (let i = 0; i < KEYSETS.length; i++) inputs[i] = input.set(i);
    else inputs[G.mySlot] = input.any();
    if (G.screen !== 'play' && G.mode !== 'guest') for (const k in inputs) inputs[k] = {};
    acc += dt;
    while (acc >= STEP) {
      if (G.mode === 'guest') {
        if (!w.paused) {
          const me = w.ships[G.mySlot];
          w.guestTick(STEP);
          if (me && w.status === 'play') w.shipPhysics(me, inputs[G.mySlot] || {}, STEP);
          else if (me) me.thr = 0;
        }
      } else w.step(STEP, inputs);
      acc -= STEP;
    }
    // events
    const evs = w.events; w.events = [];
    for (const ev of evs) handleEvent(ev);
    hostBroadcastSnap(now, evs);
    guestSendShip(now);
    // smoothing for remote ships/enemies
    for (const s of w.ships) {
      if (!s) continue;
      if (s.ctrl === 'local') { s.rx = s.x; s.ry = s.y; }
      else {
        if (s.rx == null || Math.hypot(s.rx - s.x, s.ry - s.y) > 80) { s.rx = s.x; s.ry = s.y; }
        const k = Math.min(1, dt * 18);
        s.rx += (s.x - s.rx) * k; s.ry += (s.y - s.ry) * k;
      }
    }
    if (G.mode === 'guest') for (const e of w.enemies) { e.rx = e.rx == null ? e.x : e.rx + (e.x - e.rx) * Math.min(1, dt * 15); e.ry = e.ry == null ? e.y : e.ry + (e.y - e.ry) * Math.min(1, dt * 15); }
    R.shipFx(audio);
    // thrust audio + low fuel
    const mine = w.ships.filter((s) => s && s.ctrl === 'local');
    audio.setThrust(mine.reduce((a, s) => a + (s.thr & 1 ? 1 : 0) + (s.thr & 6 ? 0.4 : 0), 0));
    G.lowFuelT -= dt;
    if (G.lowFuelT <= 0 && mine.some((s) => s.st === 'fly' && s.fuel > 0 && s.fuel / s.maxFuel < 0.2)) { audio.sfx('lowfuel'); G.lowFuelT = 1.2; }
    // end of level
    if (G.screen === 'play' && w.status !== 'play' && G.mode !== 'guest') {
      if (!w._endAt) w._endAt = rt + 1.4;
      if (rt >= w._endAt) onLevelEnd();
    }
    if (G.screen === 'play' && w.status !== 'play' && G.mode === 'guest') audio.setThrust(0);
    R.update(dt);
    const ghosts = G.mode === 'local' && w.status === 'play' ? [1] : [];
    R.draw({ hud: true, ghostSlots: ghosts, mySlot: G.mode === 'local' ? -1 : G.mySlot, rt });
  } else {
    // attract mode behind menus: a demo pod drifting about
    audio.setThrust(0);
    const a = G.attract;
    if (a) {
      a.t += dt;
      if (!a.ships[0]) { a.addShip(0, { paint: myPaint() }); a.ships[1] = undefined; a.events = []; }
      const s = a.ships[0];
      s.color = myPaint();
      s.st = 'fly'; s.inv = 0;
      s.x = VW / 2 + Math.sin(rt * 0.45) * 300; s.y = 230 + Math.sin(rt * 0.9) * 60;
      s.tilt = Math.cos(rt * 0.45) * 0.25; s.thr = 1 | (Math.cos(rt * 0.45) > 0 ? 4 : 2);
      s.rx = s.x; s.ry = s.y;
      if (!a.pax.length) a.spawnPax();
      for (const p of a.pax) { p.t += dt; if (p.st === 'appear' && p.t > 0.5) p.st = 'wait'; }
      R.world = a;
      R.update(dt);
      R.draw({ hud: false, rt });
    }
  }
  input.endFrame();
  requestAnimationFrame(frame);
}

// expose for debugging/tests
window.__sporecab = { G, S, startLevel, R };
goTitle();
requestAnimationFrame(frame);
