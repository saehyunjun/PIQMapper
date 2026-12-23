// Checks the snow globe maker at desktop and phone sizes with drawn pieces only. Usage: node tests/globe.mjs [screenshot folder] [desktop or phone]
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
const only = process.argv[3], PORT = only === 'phone' ? 5396 : 5394, shots = process.argv[2] ?? 'screenshots/globe';
mkdirSync(shots, { recursive: true });
const srv = spawn(process.execPath, ['server.mjs', String(PORT), 'drawn'], { stdio: ['ignore', 'pipe', 'inherit'] });
let passed = 0, total = 0;
const ok = (name, v, got = '') => { total++; if (v) passed++; else console.log('FAIL', name, got); };
try {
  let log = '';
  await new Promise((r, j) => { srv.stdout.on('data', (d) => { log += d; if (log.includes('http://')) r(); }); srv.on('exit', () => j(new Error('server stopped'))); setTimeout(() => j(new Error('server did not start')), 20000); });
  const ball = 'tests/ball.jpg', browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--mute-audio', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])] });
  await Promise.all([['desktop', { width: 1440, height: 900 }], ['phone', { width: 390, height: 844 }]].filter(([s]) => !only || s === only).map(async ([size, viewport]) => {
    const page = await browser.newPage({ viewport, acceptDownloads: true }), errors = []; page.setDefaultTimeout(10000);
    page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => ['error', 'warning'].includes(m.type()) && errors.push(m.text()));
    const is = (n, v, got) => ok(`${size} ${n}`, v, got), get = (f, a) => page.evaluate(f, a), shot = (n) => page.screenshot({ path: `${shots}/${size}-${n}.png` });
    const state = () => get(() => JSON.parse(JSON.stringify(snowGlobe.state))), tab = (t) => page.click(`#tab-${t}`), ready = () => page.waitForFunction(() => window.snowGlobe && !snowGlobe.loading);
    const slide = (id, v) => get(([id, v]) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input')); e.dispatchEvent(new Event('change')); }, [id, v]);
    const wide = async (n) => is(`${n} has no sideways scroll`, await get(() => document.documentElement.scrollWidth <= innerWidth));
    const strays = () => get(async () => { const { inside, KINDS } = await import('/globe/kinds.js'), { snow: s, state } = snowGlobe, k = KINDS[state.kind]; let n = 0; for (let i = 0; i < s.n; i++) if (!inside(k, s.p[i * 3], s.p[i * 3 + 1], s.p[i * 3 + 2]) || s.p[i * 3 + 1] < k.floor.y - 0.001) n++; return n; });
    const drawn = () => page.locator('#stage canvas').screenshot();
    await page.goto(`http://localhost:${PORT}/globe.html`); await ready(); await page.waitForTimeout(300);
    is('opens with a scene', (await state()).pieces.length === 7); await wide('start'); await shot('1-start');

    for (const kind of ['round', 'dome', 'lantern']) {
      await tab('globe'); await page.click(`#kind-${kind}`); await page.waitForTimeout(250);
      is(`${kind} is chosen`, (await state()).kind === kind);
      is(`${kind} drawing loads`, await get(() => [...document.querySelectorAll('#panel img')].every((i) => i.naturalWidth > 0)));
      is(`${kind} lists its sizes and links`, await page.locator('#panel dd').count() >= 4 && await page.locator('#panel a[href^="https://"]').count() >= 1);
      is(`${kind} keeps the scene in the glass`, await get(() => snowGlobe.state.pieces.every(snowGlobe.fits)));
      await page.click('#shake'); await page.waitForTimeout(500);
      const air = await get(() => { const s = snowGlobe.snow; let n = 0; for (let i = 0; i < s.n; i++) n += s.rest[i] ? 0 : 1; return n / s.n; }); is(`${kind} snow flies when shaken`, air > 0.95, air);
      let out = 0; for (let i = 0; i < 6; i++) { await get(() => { for (let j = 0; j < 40; j++) snowGlobe.snow.step(1 / 60); }); out += await strays(); }
      is(`${kind} snow stays in the glass`, out === 0, out); await shot(`2-${kind}`);
      const still = await get(() => { for (let j = 0; j < 3600; j++) snowGlobe.snow.step(1 / 60); return snowGlobe.snow.moving; });
      is(kind === 'lantern' ? 'lantern motor keeps the snow moving' : `${kind} snow settles`, kind === 'lantern' ? still > 500 : still === 0, still);
      if (kind === 'lantern') { const high = await get(() => { const s = snowGlobe.snow; let n = 0; for (let i = 0; i < s.n; i++) if (s.p[i * 3 + 1] > 0.9) n++; return n / s.n; }); is('lantern motor lifts the snow', high > 0.3, high); }
      await page.click('#apart'); await page.waitForFunction(() => !document.getElementById('labels').hidden);
      is(`${kind} names its four parts`, await page.locator('#labels span').count() === 4);
      is(`${kind} part names stay on the stage`, await get(() => { const s = document.getElementById('stage').getBoundingClientRect(); return [...document.querySelectorAll('#labels span')].every((e) => { const b = e.getBoundingClientRect(); return b.left >= s.left && b.right <= s.right + 1 && b.top >= s.top && b.bottom <= s.bottom; }); }));
      is(`${kind} part names do not overlap`, await get(() => { const b = [...document.querySelectorAll('#labels span')].map((e) => e.getBoundingClientRect()).sort((x, y) => x.top - y.top); return b.every((x, i) => !i || b[i - 1].bottom <= x.top + 1); }));
      await shot(`3-${kind}-apart`); await page.click('#apart'); await page.waitForTimeout(900);
    }
    await tab('globe'); await page.click('#kind-round');
    for (const r of ['dawn', 'evening', 'night', 'day']) { await page.click(`#room-${r}`); is(`${r} words are readable`, await get(() => { const lum = (c) => { const q = document.createElement('canvas').getContext('2d'); q.fillStyle = c; q.fillRect(0, 0, 1, 1); const [r, g, b] = [...q.getImageData(0, 0, 1, 1).data].map((v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }; const s = getComputedStyle(document.querySelector('#light')), a = lum(s.color), b = lum(s.backgroundColor); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) > 4.5; })); if (r === 'night') { await page.click('#light'); await page.waitForTimeout(200); await shot('4-night'); await page.click('#light'); } }
    for (const g of ['blue', 'pink', 'gold', 'clear']) { await page.click(`#glass-${g}`); is(`${g} glass`, (await state()).glass === g); }

    await tab('scene'); await wide('scene'); await page.click('#start-empty'); is('Empty clears the scene', (await state()).pieces.length === 0);
    const kinds = ['pine', 'palm', 'house', 'snowman', 'person', 'lamp', 'pier', 'fence', 'rock', 'star'];
    for (const p of kinds) await page.click(`#add-${p}`);
    await page.waitForTimeout(200); is('adds all ten drawn pieces', (await state()).pieces.map((p) => p.src).join() === kinds.join());
    is('every added piece fits', await get(() => snowGlobe.state.pieces.every(snowGlobe.fits)));
    is('every piece has a picture', await get(() => [...document.querySelectorAll('.tiles img')].every((i) => i.naturalWidth > 0)));
    await page.click('#start-empty'); await page.click('#add-snowman'); await page.waitForTimeout(150);
    const at = () => get(() => { const g = [...snowGlobe.placed.values()].at(-1).group, v = g.position.clone(); v.y += 0.08; g.parent.localToWorld(v); v.project(snowGlobe.camera); const b = document.querySelector('#stage canvas').getBoundingClientRect(); return [b.left + (v.x + 1) / 2 * b.width, b.top + (1 - v.y) / 2 * b.height]; });
    await page.locator('#stage').scrollIntoViewIfNeeded(); let [x, y] = await at(); const p0 = (await state()).pieces[0], c0 = await get(() => snowGlobe.camera.position.toArray());
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 40, y + 6, { steps: 6 }); await page.mouse.up(); const p1 = (await state()).pieces[0];
    is('dragging the chosen piece moves it', p1.x > p0.x + 0.1, `${p0.x} ${p1.x}`); is('dragging a piece leaves the view alone', (await get(() => snowGlobe.camera.position.toArray())).every((v, i) => Math.abs(v - c0[i]) < 0.02));
    await page.click('#undo'); is('Undo puts it back', Math.abs((await state()).pieces[0].x - p0.x) < 1e-6); await page.click('#redo'); is('Redo moves it again', Math.abs((await state()).pieces[0].x - p1.x) < 1e-6);
    await page.click('#m-done'); is('Done lets go of the piece', await page.locator('.chosen').count() === 0);
    [x, y] = await at(); await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 60, y, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(400);
    is('dragging anywhere else turns the globe', (await get(() => snowGlobe.camera.position.x)) !== c0[0] && Math.abs((await state()).pieces[0].x - p1.x) < 1e-6);
    [x, y] = await at(); await page.mouse.click(x, y); is('a tap on a piece chooses it', await page.locator('.chosen').count() === 1);
    await slide('m-turn', 90); await slide('m-y', 0.2); is('sliders turn and lift', await state().then(({ pieces: [q] }) => q.turn === 90 && q.y === 0.2));
    await slide('m-size', 2.5); is('says when a piece goes through the glass', (await page.textContent('#fit-note')).includes('through the glass')); await page.click('#m-fit'); is('Make It Fit brings it inside', await get(() => snowGlobe.fits(snowGlobe.state.pieces[0])));
    await page.focus('#stage'); const kx = (await state()).pieces[0].x; await page.keyboard.press('ArrowLeft'); is('arrow keys move the piece', (await state()).pieces[0].x < kx);
    await page.click('#m-copy'); await page.waitForTimeout(100); is('Copy adds a second one', (await state()).pieces.length === 2); await page.click('#m-remove'); is('Remove takes it away', (await state()).pieces.length === 1);
    await page.click('#ground-e8cf9a'); is('ground colour changes', (await state()).ground === '#e8cf9a');
    await page.setInputFiles('#photo-copy', ball); await page.waitForSelector('#guide:not([hidden])'); await slide('guide-fade', 0.8); is('a photo lies over the globe', await get(() => document.getElementById('guide').style.opacity === '0.8' && document.getElementById('guide').naturalWidth > 0)); await shot('5-guide'); await page.click('#guide-off'); is('the photo goes away', await page.isHidden('#guide'));
    await page.setInputFiles('#photo-add', ball); await page.waitForFunction(() => snowGlobe.state.pieces.at(-1).src.startsWith('photo:') && !snowGlobe.loading); await page.waitForTimeout(150); is('a photo stands in the globe and fits', await get(() => snowGlobe.fits(snowGlobe.state.pieces.at(-1)))); await shot('6-photo');

    await tab('snow'); await wide('snow'); let a = await drawn(); await page.click('#snow-mix'); await page.click('#flake-heart'); await slide('amount', 1200); await page.waitForTimeout(150);
    is('snow takes colour, shape, and amount', await state().then((s) => s.snow.color === 'mix' && s.snow.shape === 'heart' && s.snow.amount === 1200) && !a.equals(await drawn())); await page.click('#shake'); await page.waitForTimeout(700); await shot('7-hearts');
    const ms = await get(() => new Promise((r) => { const t = []; let b = performance.now(); const f = (n) => { t.push(n - b); b = n; t.length < 60 ? requestAnimationFrame(f) : r(t.sort((x, y) => x - y)[30]); }; requestAnimationFrame(f); })); is('a frame with 1,200 flakes takes under 34 ms', ms < 34, ms);
    await slide('amount', 0); is('no snow is possible', await get(() => snowGlobe.snow.n) === 0); await slide('amount', 500);

    await tab('base'); await wide('base');
    for (const shape of ['flared', 'stepped', 'curved']) { await page.click(`#shape-${shape}`); for (const q of ['none', 'flake', 'star', 'heart', 'paw', 'leaf', 'scroll']) { a = await drawn(); await page.click(`#pattern-${q}`); await page.waitForTimeout(40); is(`${shape} base with ${q}`, (await state()).base.pattern === q && !a.equals(await drawn())); } }
    for (const f of ['paint', 'china', 'metal', 'wood']) { a = await drawn(); await page.click(`#finish-${f}`); await page.waitForTimeout(40); is(`${f} finish shows`, !a.equals(await drawn())); }
    for (const f of ['none', 'ring', 'beads']) { a = await drawn(); await page.click(`#edge-${f}`); await page.waitForTimeout(40); is(`${f} edge shows`, !a.equals(await drawn())); }
    await page.click('#base-1f3f77'); await page.fill('#plate', 'A windy day'); await page.click('#tab-save'); is('one press leaves the plate field and opens the tab', await page.isVisible('#save')); is('the plate keeps its words', (await state()).base.plate === 'A windy day');

    await page.fill('#name', 'Test globe'); await page.click('#save'); is('Save lists the globe', await page.locator('.saved').count() === 1 && (await page.textContent('.saved')).includes('Test globe')); await wide('save'); await shot('8-saved');
    const [file] = await Promise.all([page.waitForEvent('download'), page.click('#picture')]); const png = readFileSync(await file.path()); is('Save a Picture gives a 1600 by 2000 PNG', file.suggestedFilename() === 'Test globe.png' && png.readUInt32BE(16) === 1600 && png.readUInt32BE(20) === 2000, file.suggestedFilename());
    const was = JSON.stringify(await state()); await page.reload(); await ready(); await page.waitForTimeout(200); is('a reload brings the globe back', JSON.stringify(await state()) === was);
    await tab('scene'); await page.click('#start-empty'); await tab('save'); await page.click('.saved button >> nth=0'); await page.waitForTimeout(200); is('Open brings back a saved globe', (await state()).pieces.length === 2 && (await state()).name === 'Test globe');
    await page.click('.saved button >> nth=1'); is('Delete asks first', await page.locator('.saved').count() === 1); await page.click('.saved button >> nth=1'); is('Delete removes it', await page.locator('.saved').count() === 0);
    is('buttons are at least 44 px high', await get(() => [...document.querySelectorAll('button,.button')].filter((b) => b.offsetParent).every((b) => b.offsetHeight >= 44)));
    is('no errors', errors.length === 0, errors.join(' | '));
  }));
  await browser.close();
} catch (e) { ok('ran to the end', false, e.message); } finally { srv.kill(); }
console.log(`${passed} of ${total} passed`);
process.exit(passed === total ? 0 : 1);
