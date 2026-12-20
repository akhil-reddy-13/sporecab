const puppeteer = require(process.env.HOME + '/twinwave/node_modules/puppeteer-core');
(async () => {
  const out = process.argv[2];
  const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage();
  await p.setViewport({ width: 1000, height: 680 });
  const errs = [];
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:5199/', { waitUntil: 'networkidle0' });
  await new Promise((r) => setTimeout(r, 800));
  await p.screenshot({ path: out + '/title.png' });
  await p.click('[data-go=map]'); await new Promise((r) => setTimeout(r, 400));
  await p.screenshot({ path: out + '/map.png' });
  for (const i of (process.argv[3] || '0').split(',').map(Number)) {
    await p.evaluate((i) => window.__sporecab.startLevel(i), i);
    await new Promise((r) => setTimeout(r, 3000));
    await p.screenshot({ path: out + `/level${i + 1}.png` });
  }
  await p.evaluate(() => { window.__sporecab.G.screen = 'title'; });
  console.log(errs.length ? 'ERRORS:\n' + errs.join('\n') : 'no console errors');
  await b.close();
})();
