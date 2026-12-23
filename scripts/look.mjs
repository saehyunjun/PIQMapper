// Seven views of every finished object, saved to library/tmp/looks/. Needs the tool running on port 5391.
// Usage: node scripts/look.mjs [object id ...]
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { cachedShell, GL } from '../tests/shell.mjs';
const base = 'http://localhost:5391', out = 'library/tmp/looks';
mkdirSync(out, { recursive: true });
const { objects } = await (await fetch(`${base}/api/state`)).json();
const browser = await chromium.launch({ executablePath: cachedShell(), args: ['--mute-audio', ...GL] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('page error', e.message));
await page.goto(base);
for (const o of objects.filter((o) => o.versions.length && (process.argv.length < 3 || process.argv.includes(o.id)))) {
  const png = await page.evaluate(async ([id, file, built]) => {
    const T = await import('three'), { loadObject } = await import('/model.js'), { RoomEnvironment } = await import('three/addons/environments/RoomEnvironment.js');
    const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }), S = 420;
    r.setSize(S * 4, S * 2); r.toneMapping = T.NeutralToneMapping; r.setScissorTest(true);
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, 0.01, 50);
    scene.background = new T.Color('#e9e4d8');
    scene.environment = new T.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
    const sun = new T.DirectionalLight(0xffffff, 1.2); sun.position.set(2, 4, 3); scene.add(sun);
    const m = await loadObject(`/objects/${id}/${file}`, built); m.scale.multiplyScalar(.8); scene.add(m);
    const img = new Image(); img.src = `/objects/${id}/cutout.png`; await img.decode();
    [[0, .15], [90, .15], [180, .15], [270, .15], [35, .6], [215, .6], [20, -.7]].forEach(([deg, up], i) => {
      const a = deg * Math.PI / 180, k = (i + 1) % 4, row = (i + 1) >> 2;
      cam.position.set(Math.sin(a) * Math.cos(up), Math.sin(up), Math.cos(a) * Math.cos(up)).multiplyScalar(2.1); cam.lookAt(0, 0, 0);
      r.setViewport(k * S, (1 - row) * S, S, S); r.setScissor(k * S, (1 - row) * S, S, S); r.render(scene, cam);
    });
    const c = document.createElement('canvas'); c.width = S * 4; c.height = S * 2;
    const g = c.getContext('2d'); g.drawImage(r.domElement, 0, 0); g.fillStyle = '#fff'; g.fillRect(0, 0, S, S);
    const f = Math.min((S - 20) / img.width, (S - 20) / img.height); g.drawImage(img, (S - img.width * f) / 2, (S - img.height * f) / 2, img.width * f, img.height * f);
    r.dispose(); r.forceContextLoss();
    return c.toDataURL('image/png').split(',')[1];
  }, [o.id, o.versions.at(-1).file, o.versions.at(-1).mode === 'guide']);
  const path = `${out}/${o.name.replace(/\W+/g, '-').toLowerCase()}-${o.versions.length}.png`;
  writeFileSync(path, Buffer.from(png, 'base64'));
  console.log(path);
}
await browser.close();
