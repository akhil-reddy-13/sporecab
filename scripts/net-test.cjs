const puppeteer = require(process.env.HOME + '/twinwave/node_modules/puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const out = process.argv[2];
  const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new' });
  const errs = [];
  const mk = async (tag) => { const p = await b.newPage(); await p.setViewport({ width: 1000, height: 680 }); p.on('pageerror', (e) => errs.push(tag + ': ' + e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(tag + ': ' + m.text())); await p.goto('http://localhost:5199/', { waitUntil: 'load', timeout: 15000 }); return p; };
  const A = await mk('host'); console.log('A loaded'); const B = await mk('guest'); console.log('B loaded');
  await A.evaluate((q) => document.querySelector(q).click(), '[data-go=online]'); await sleep(200);
  await A.evaluate((q) => document.querySelector(q).click(), '[data-act=host]');
  let code = '';
  for (let i = 0; i < 40 && !code; i++) { await sleep(250); code = await A.evaluate(() => window.__sporecab.G.net && window.__sporecab.G.net.peer.open ? window.__sporecab.G.net.code : ''); }
  console.log('room code', code);
  await B.evaluate((q) => document.querySelector(q).click(), '[data-go=online]'); await sleep(200);
  await B.evaluate((c) => { document.querySelector('input.code').value = c; }, code); await B.evaluate((q) => document.querySelector(q).click(), '[data-act=join]');
  for (let i = 0; i < 40; i++) { await sleep(250); if (await B.evaluate(() => window.__sporecab.G.screen === 'wait')) break; }
  console.log('guest screen:', await B.evaluate(() => window.__sporecab.G.screen), 'slot', await B.evaluate(() => window.__sporecab.G.mySlot));
  await sleep(500);
  console.log('host peers:', await A.evaluate(() => Object.keys(window.__sporecab.G.peers)));
  await A.evaluate(() => window.__sporecab.startLevel(0));
  await sleep(1500);
  // guest holds thrust for a bit
  await B.bringToFront(); await B.keyboard.down('ArrowUp'); await sleep(700); await B.keyboard.up('ArrowUp');
  await sleep(600);
  const hs = await A.evaluate(() => window.__sporecab.G.world.ships.filter(Boolean).map((s) => [s.slot, s.ctrl, s.st, Math.round(s.y)]));
  const gs = await B.evaluate(() => window.__sporecab.G.world && window.__sporecab.G.world.ships.filter(Boolean).map((s) => [s.slot, s.ctrl, s.st, Math.round(s.y)]));
  console.log('host view', JSON.stringify(hs)); console.log('guest view', JSON.stringify(gs));
  await A.screenshot({ path: out + '/net-host.png' }); await B.screenshot({ path: out + '/net-guest.png' });
  console.log(errs.length ? 'ERRORS:\n' + errs.join('\n') : 'no errors');
  await b.close();
})();
