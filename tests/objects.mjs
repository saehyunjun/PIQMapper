// Checks Aaron's objects on the built site, served from a subfolder as on GitHub Pages. Usage: npm run build && node tests/objects.mjs [screenshot folder] [address of a live site] [desktop, phone, or objects]
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { mkdirSync, readFileSync } from 'node:fs';
const shots = process.argv[2] ?? 'screenshots/objects', TYPES = { js: 'text/javascript', css: 'text/css', html: 'text/html', webp: 'image/webp' };
mkdirSync(shots, { recursive: true });
const srv = createServer((q, r) => { const p = q.url.replace(/^\/PIQMapper\//, '') || 'index.html'; try { r.writeHead(200, { 'content-type': TYPES[p.split('.').pop()] ?? 'application/octet-stream' }).end(readFileSync(`dist/${p}`)); } catch { r.writeHead(404).end(); } });
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const url = process.argv[3] || `http://localhost:${srv.address().port}/PIQMapper/`, ids = JSON.parse(readFileSync('web/objects/state.json')).objects.map((o) => o.id);
let passed = 0, total = 0; const is = (n, v, got = '') => { total++; if (v) passed++; else console.log('FAIL', n, got); };
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
await Promise.all([['desktop', 1440, 900, 'pier,treats'], ['phone', 390, 844, 'pier'], ['objects', 320, 480, '']].filter(([s]) => !process.argv[4] || s === process.argv[4]).map(async ([size, width, height, scenes]) => {
  const page = await browser.newPage({ viewport: { width, height } }), bad = []; page.setDefaultTimeout(50000);
  page.on('pageerror', (e) => bad.push(e.message)); page.on('response', (r) => r.status() >= 400 && bad.push(`${r.status()} ${r.url()}`));
  const ready = () => page.waitForFunction(() => window.snowGlobe && !snowGlobe.loading), note = () => page.textContent('#note');
  await page.goto(url); await ready();
  is(`${size} opens on the sea lion scene`, await page.evaluate(() => snowGlobe.state.pieces.some((p) => p.src === 'o:0dec96df3039')));
  await page.screenshot({ path: `${shots}/${size}-bay.png` });
  await page.click('#tab-scene'); is(`${size} lists every object`, await page.evaluate((l) => l.every((id) => document.getElementById(`add-${id}`)), ids));
  for (const s of scenes.split(',').filter(Boolean)) {
    await page.click(`#start-${s}`); await page.waitForTimeout(300); await ready();
    is(`${size} ${s} loads every piece`, !/did not load/.test(await note()), await note());
    is(`${size} ${s} fits the glass`, await page.evaluate(() => snowGlobe.state.pieces.every(snowGlobe.fits)));
    await page.screenshot({ path: `${shots}/${size}-${s}.png` });
  }
  if (size === 'objects') {
    for (const id of ids) {
      await page.evaluate((id) => { document.getElementById('start-empty').click(); document.getElementById(`add-${id}`).click(); }, id); await page.waitForTimeout(100); await ready();
      is(`${id} loads`, await page.evaluate((id) => snowGlobe.state.pieces.length === 1 && snowGlobe.state.pieces[0].src === `o:${id}`, id) && !/did not load/.test(await note()), await note());
    }
    is('every picture loads', await page.evaluate(async (l) => { const p = l.map((id) => document.querySelector(`#add-${id} img`)); p.forEach((i) => { i.loading = 'eager'; }); await Promise.all(p.map((i) => i.decode().catch(() => {}))); return p.every((i) => i.naturalWidth > 0); }, ids));
  }
  is(`${size} no errors`, !bad.length, bad.join(' | '));
}));
await browser.close(); srv.close(); console.log(`${passed} of ${total} passed`); process.exit(passed === total ? 0 : 1);
