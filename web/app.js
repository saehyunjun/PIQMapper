import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadObject } from '/model.js';

const $ = (id) => document.getElementById(id);
const state = { objects: [], progress: {}, missing: null, open: null, photo: null };

async function call(path, options) {
  const r = await fetch(path, options);
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || `The server answered ${r.status}.`);
  return r;
}
const post = (path, data) => call(path, { method: 'POST', body: data instanceof Blob ? data : JSON.stringify(data) });
let noticeTimer;
function notice(text) {
  $('notice').textContent = text;
  $('notice').hidden = !text;
  clearTimeout(noticeTimer);
  if (text) noticeTimer = setTimeout(() => ($('notice').hidden = true), 9000);
}
const guard = (fn) => async (...a) => { try { await fn(...a); } catch (e) { notice(e.message); } };
function show(id) {
  for (const s of ['choose', 'cut', 'show']) $(s).hidden = s !== id;
  if (id !== 'show') { state.open = null; drawShelf(); }
}

/* Photo */
async function usePhoto(info) {
  const img = new Image();
  img.src = `/photos/${info.id}.jpg`;
  await img.decode();
  Object.assign(cut, { info, img, history: [], points: [], labels: [], mask: blankMask(img), job: cut.job + 1 });
  $('canvas').width = img.naturalWidth;
  $('canvas').height = img.naturalHeight;
  $('name').value = '';
  state.photo = info.id;
  setTool('add');
  show('cut');
  draw();
}
const upload = guard(async (file) => {
  if (!file) return;
  notice('');
  await usePhoto(await (await post(`/api/photo?name=${encodeURIComponent(file.name)}`, file)).json());
});
$('file').onchange = (e) => { upload(e.target.files[0]); e.target.value = ''; };
for (const type of ['dragover', 'dragleave', 'drop']) addEventListener(type, (e) => {
  e.preventDefault();
  $('drop').classList.toggle('over', type === 'dragover');
  if (type === 'drop') upload(e.dataTransfer.files[0]);
});
$('new').onclick = () => show('choose');

/* Selection */
const cut = { job: 0, tool: 'add', history: [], points: [], labels: [] };
function blankMask(img) {
  const c = document.createElement('canvas');
  c.width = img.naturalWidth; c.height = img.naturalHeight;
  return c;
}
const copyOf = (c) => { const n = document.createElement('canvas'); n.width = c.width; n.height = c.height; n.getContext('2d').drawImage(c, 0, 0); return n; };
const HINTS = {
  add: 'Click the object. Click again on any part that was missed.',
  remove: 'Click a part that does not belong, such as a hand or the table.',
  paint: 'Drag over parts of the object that are missing.',
  erase: 'Drag over parts that do not belong.',
};
function setTool(tool) {
  cut.tool = tool;
  for (const b of document.querySelectorAll('[data-tool]')) b.setAttribute('aria-pressed', b.dataset.tool === tool);
  $('size-label').hidden = tool === 'add' || tool === 'remove';
  $('hint').textContent = HINTS[tool];
}
for (const b of document.querySelectorAll('[data-tool]')) b.onclick = () => setTool(b.dataset.tool);

function hasMask() {
  const s = document.createElement('canvas');
  s.width = s.height = 64;
  const g = s.getContext('2d', { willReadFrequently: true });
  g.drawImage(cut.mask, 0, 0, 64, 64);
  const d = g.getImageData(0, 0, 64, 64).data;
  for (let i = 3; i < d.length; i += 4) if (d[i] > 30) return true;
  return false;
}
function draw() {
  const c = $('canvas'), g = c.getContext('2d'), on = hasMask();
  g.globalCompositeOperation = 'source-over';
  g.drawImage(cut.img, 0, 0);
  if (on) { // the photo fades and the selected object stays at full strength
    g.fillStyle = 'rgba(244,241,234,.78)';
    g.fillRect(0, 0, c.width, c.height);
    const o = copyOf(cut.mask), og = o.getContext('2d');
    og.globalCompositeOperation = 'source-in';
    og.drawImage(cut.img, 0, 0);
    g.drawImage(o, 0, 0);
  }
  const r = c.width / 130;
  cut.points.forEach(([x, y], i) => {
    g.beginPath(); g.arc(x, y, r, 0, 7);
    g.fillStyle = cut.labels[i] ? '#1c1a17' : '#b4381c'; g.fill();
    g.lineWidth = r / 3; g.strokeStyle = '#fff'; g.stroke();
  });
  $('go').disabled = !on;
  $('undo').disabled = $('clear').disabled = !cut.history.length;
}
const remember = () => cut.history.push({ mask: copyOf(cut.mask), points: [...cut.points], labels: [...cut.labels] });
$('undo').onclick = () => { cut.job++; $('stage').classList.remove('busy'); Object.assign(cut, cut.history.pop()); draw(); };
$('clear').onclick = () => { cut.job++; $('stage').classList.remove('busy'); Object.assign(cut, cut.history[0], { history: [] }); draw(); };

const at = (e) => {
  const b = $('canvas').getBoundingClientRect();
  return [(e.clientX - b.left) / b.width * $('canvas').width, (e.clientY - b.top) / b.height * $('canvas').height];
};
const clickAt = guard(async (p, include) => {
  if (!include && !cut.points.length) throw new Error('Click the object first, then remove parts of it.');
  remember();
  cut.points = [...cut.points, p.map(Math.round)];
  cut.labels = [...cut.labels, include];
  const job = ++cut.job;
  draw();
  $('stage').classList.add('busy');
  $('hint').textContent = 'Finding the edges.';
  try {
    const blob = await (await post('/api/select', { photo: cut.info.id, points: cut.points, labels: cut.labels })).blob();
    const m = await createImageBitmap(blob);
    if (job !== cut.job) return;
    const c = blankMask(cut.img), g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(m, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height);
    for (let i = 0; i < d.data.length; i += 4) d.data[i + 3] = d.data[i]; // grey level becomes opacity
    g.putImageData(d, 0, 0);
    cut.mask = c;
  } catch (e) {
    if (job === cut.job) Object.assign(cut, cut.history.pop());
    throw e;
  } finally {
    if (job === cut.job) { $('stage').classList.remove('busy'); $('hint').textContent = HINTS[cut.tool]; draw(); }
  }
});
let stroke = null;
function brush(to) {
  const g = cut.mask.getContext('2d'), scale = $('canvas').width / $('canvas').getBoundingClientRect().width;
  g.globalCompositeOperation = cut.tool === 'erase' ? 'destination-out' : 'source-over';
  g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineWidth = $('size').value * scale;
  g.beginPath(); g.moveTo(...stroke); g.lineTo(...to); g.stroke();
  g.globalCompositeOperation = 'source-over';
  stroke = to;
  draw();
}
$('canvas').onpointerdown = (e) => {
  if (e.button) return;
  if (cut.tool === 'add' || cut.tool === 'remove') return void clickAt(at(e), cut.tool === 'add');
  $('canvas').setPointerCapture(e.pointerId);
  remember();
  stroke = at(e);
  brush(stroke);
};
$('canvas').onpointermove = (e) => { if (stroke) brush(at(e)); };
$('canvas').onpointerup = $('canvas').onpointercancel = () => (stroke = null);

$('make').onsubmit = guard(async (e) => {
  e.preventDefault();
  $('go').disabled = true;
  try {
    const c = document.createElement('canvas'); // white object on black, as the server expects
    c.width = cut.mask.width; c.height = cut.mask.height;
    const g = c.getContext('2d');
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(cut.mask, 0, 0);
    const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
    const q = new URLSearchParams({ photo: cut.info.id, name: $('name').value });
    const info = await (await post(`/api/object?${q}`, blob)).json();
    await refresh();
    open(info.id);
  } finally { $('go').disabled = !hasMask(); }
});

/* Viewer */
let view;
function viewer() {
  if (view) return view;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, 0.01, 50);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  const sun = new THREE.DirectionalLight(0xffffff, 1.2);
  sun.position.set(2, 4, 3);
  scene.add(sun);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.autoRotate = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  controls.addEventListener('start', () => (controls.autoRotate = false));
  $('viewer').prepend(renderer.domElement);
  const fit = () => {
    const w = $('viewer').clientWidth, h = $('viewer').clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(fit).observe($('viewer'));
  fit();
  renderer.setAnimationLoop(() => { if (!$('show').hidden && view.model) { controls.update(); renderer.render(scene, camera); } });
  return (view = { renderer, scene, camera, controls, model: null, url: null });
}
function clearModel() {
  if (!view) return;
  view.url = null;
  view.model?.traverse((n) => {
    n.geometry?.dispose();
    if (n.material) { for (const v of Object.values(n.material)) if (v?.isTexture) v.dispose(); n.material.dispose(); }
  });
  view.model?.removeFromParent();
  view.model = null;
  view.renderer.clear();
}
async function loadModel(url, built) {
  const v = viewer();
  if (v.url === url) return;
  clearModel();
  v.url = url;
  $('viewer-text').textContent = 'Opening the model.';
  const model = await loadObject(url, built);
  if (v.url !== url) return;
  v.scene.add(model);
  v.model = model;
  const far = 2.5 / Math.min(1, v.camera.aspect);
  v.camera.position.set(far * 0.35, far * 0.25, far * 0.9);
  v.controls.target.set(0, 0, 0);
  $('viewer-text').textContent = '';
}

/* Object card */
const current = () => state.objects.find((o) => o.id === state.open);
const day = (t) => new Date(t.slice(0, 10) + 'T12:00').toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
function open(id) {
  state.open = id;
  show('show');
  const o = current();
  $('c-name').value = o.name;
  $('c-height').value = o.heightCm ?? '';
  $('c-note').value = o.note;
  $('saved').textContent = '';
  const facts = [['Taken', o.takenAt && day(o.takenAt)], ['Place', o.geo && `${o.geo.lat.toFixed(4)}, ${o.geo.lon.toFixed(4)}`], ['Elevation', o.elevation != null && `${o.elevation} metres`]].filter((f) => f[1]);
  $('facts').replaceChildren(...facts.flatMap(([k, v]) => { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = k; d.textContent = v; return [t, d]; }));
  $('colours').replaceChildren(...o.colours.map((c) => { const i = document.createElement('i'); i.style.cssText = `background:${c.hex};flex:${c.share}`; i.title = c.hex; return i; }));
  state.shown = null;
  drawObject();
  drawGuide();
  drawShelf();
  scrollTo({ top: 0 });
}
const drawObject = guard(async () => {
  const o = current();
  if (!o) return;
  const busy = o.status === 'waiting' || o.status === 'working', n = o.versions.length;
  $('again').disabled = busy;
  $('again').textContent = o.status === 'failed' && !n ? 'Try Again' : 'Make Another Version';
  if (state.shown !== `${o.id}:${n}`) {
    state.shown = `${o.id}:${n}`;
    $('versions').replaceChildren(...o.versions.map((v, i) => new Option(`Version ${i + 1}, ${v.mode === 'guide' ? 'from measurements' : 'from the photo'}`, i, i === n - 1, i === n - 1)));
    $('versions-label').hidden = n < 2;
    $('download').hidden = !n;
  }
  const p = state.progress[o.id];
  const words = o.status === 'failed' ? `The model was not made. ${o.error}` : o.status === 'waiting' ? 'Waiting for its turn.' : busy ? `${p?.words ?? 'Starting'}. Step ${Math.min((p?.step ?? 0) + 1, p?.of ?? 8)} of ${p?.of ?? 8}.` : '';
  if (!n) { clearModel(); $('viewer-text').textContent = words; return; }
  $('saved').textContent = words;
  await pickVersion();
});
async function pickVersion() {
  const o = current(), v = o.versions[$('versions').value];
  const url = `/objects/${o.id}/${v.file}`;
  $('download').href = url;
  $('download').download = `${o.name.replace(/[^\p{L}\p{N}]+/gu, '-').toLowerCase()}.glb`;
  await loadModel(url, v.mode === 'guide');
}

/* Build guide */
const BASIS = { published: 'Published size.', drawing: 'From a drawing.', photo: 'Measured from your photo.', guess: 'A guess.' };
function make(tag, text, ...children) { const e = document.createElement(tag); e.append(...(text ? [text] : []), ...children); return e; }
const drawGuide = guard(async () => {
  const id = state.open;
  $('guide').hidden = true;
  const g = await (await call(`/api/object/${id}/guide`)).json();
  if (!g || state.open !== id) return;
  $('g-what').textContent = `${g.what}. ${g.build}`;
  $('g-parts').replaceChildren(...g.checklist.map((c) => make('li', c.part, make('small', [c.seen ? 'Seen in the photo.' : 'Not seen in the photo.', c.note].filter(Boolean).join(' ')))));
  $('g-measures').replaceChildren(...g.measures.flatMap((m) => [make('dt', m.what), make('dd', m.value, make('small', [BASIS[m.basis], m.note].filter(Boolean).join(' ')))]));
  $('g-sources').replaceChildren(...g.sources.map((s) => {
    if (!/^https:\/\//.test(s.url ?? '')) return make('li', s.title);
    const a = make('a', s.title);
    a.href = s.url; a.target = '_blank'; a.rel = 'noreferrer';
    return make('li', '', a);
  }));
  $('guide').hidden = false;
});
$('versions').onchange = guard(pickVersion);
$('card').onsubmit = (e) => e.preventDefault();
for (const [id, key] of [['c-name', 'name'], ['c-height', 'heightCm'], ['c-note', 'note']]) $(id).onchange = guard(async (e) => {
  await post(`/api/object/${state.open}/edit`, { [key]: e.target.value });
  await refresh();
  $('saved').textContent = 'Saved.';
});
$('again').onclick = guard(async () => { await post(`/api/object/${state.open}/again`, {}); await refresh(); });
$('trash').onclick = guard(async () => { await post(`/api/object/${state.open}/trash`, {}); show('choose'); await refresh(); });

/* Shelf */
function drawShelf() {
  $('shelf').hidden = !state.objects.length;
  const key = JSON.stringify([state.open, state.objects.map((o) => [o.id, o.name, o.status])]);
  if (drawShelf.key === key) return;
  drawShelf.key = key;
  $('shelf-grid').replaceChildren(...state.objects.map((o) => {
    const b = document.createElement('button'), i = document.createElement('img'), t = document.createElement('span'), s = document.createElement('small');
    b.type = 'button'; i.src = `/objects/${o.id}/cutout.png`; i.alt = ''; t.textContent = o.name;
    s.textContent = { waiting: 'Waiting', working: 'Being made', failed: 'Not made', done: '' }[o.status];
    b.append(i, t, s);
    b.setAttribute('aria-current', o.id === state.open);
    b.onclick = () => open(o.id);
    return b;
  }));
}
async function refresh() {
  Object.assign(state, await (await call('/api/state')).json());
  drawShelf();
  if (state.open) await drawObject();
}
async function tick() {
  try { await refresh(); } catch { notice('The Memory Objects server is not answering. Start it again.'); }
  const busy = state.objects.some((o) => o.status === 'waiting' || o.status === 'working');
  setTimeout(tick, busy ? 1000 : 5000);
}
await tick();
if (state.missing) notice(state.missing);
guard(async () => {
  const items = await (await call('/api/museum')).json();
  $('museum').hidden = !items.length;
  $('museum-grid').replaceChildren(...items.map((m) => {
    const b = document.createElement('button'), i = document.createElement('img');
    b.type = 'button'; i.src = `/museum/${m.id}.jpg`; i.loading = 'lazy'; i.alt = m.caption || `Photo from ${day(m.takenAt)}`;
    b.append(i);
    b.onclick = guard(async () => usePhoto(await (await post('/api/museum', { id: m.id })).json()));
    return b;
  }));
})();
