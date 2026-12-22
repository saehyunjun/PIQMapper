// The snow globe maker: choose a globe, build a scene in it, and set the snow and the base. Everything stays in this browser.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { KINDS, SHAPES, PATTERNS, FINISHES, buildGlobe, ground, inside } from './kinds.js';
import { PIECES, photoCard } from './pieces.js';
import { Snow, FLAKES } from './snow.js';
import { SCENES, GROUNDS, starter, pieces, newId } from './scenes.js';
import { DRAWINGS } from './drawings.js';
import { listObjects, loadModel, saveFile } from './objects.js';

const $ = (id) => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)'), dark = matchMedia('(prefers-color-scheme: dark)');
const ROOMS = { day: { name: 'Day', bg: '#62bfe3', env: 1, sun: 1.3, glass: '#2f6d86', rim: 0.34 }, dawn: { name: 'Morning', bg: '#ffc9a9', env: 0.95, sun: 1.1, glass: '#8a4a34', rim: 0.3 },
  evening: { name: 'Evening', bg: '#4a2a6e', env: 0.8, sun: 0.9, glass: '#eadcff', rim: 0.42, dark: true }, night: { name: 'Night', bg: '#12233f', env: 0.68, sun: 0.75, glass: '#d9edff', rim: 0.42, dark: true } };
const GLASS = { clear: ['Clear', '#ffffff'], blue: ['Blue', '#58b4e8'], pink: ['Pink', '#ff8db4'], gold: ['Gold', '#f2b84b'] };
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

let objects = [], state, photos = {}, tab = 'globe', chosen = null, last = '', back = [], ahead = [], dirty = true, deleting = null;
const k = () => KINDS[state.kind], roomName = () => state.room ?? (document.documentElement.dataset.theme === 'dark' || (document.documentElement.dataset.theme !== 'light' && dark.matches) ? 'night' : 'day');
const note = (t) => { $('note').textContent = t; };

// ---------- the 3D view ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = THREE.NeutralToneMapping;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1, 0.05, 60), sun = new THREE.DirectionalLight(0xffffff, 1.3), lamp = new THREE.PointLight(0xffd59a, 0, 4, 2);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture; sun.position.set(2, 4, 3);
const globe = new THREE.Group(), snow = new Snow(), placed = new Map(), shapes = new Map(), ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.045, 8, 48), new THREE.MeshBasicMaterial({ color: '#ff3d7f' }));
ring.rotation.x = Math.PI / 2; ring.visible = false;
const shade = (() => { const c = Object.assign(document.createElement('canvas'), { width: 128, height: 128 }), g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 26, 64, 64, 64); r.addColorStop(0, 'rgba(0,0,0,.42)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); const m = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = -0.002; return m; })();
scene.add(sun, globe, shade);
const controls = new OrbitControls(camera, renderer.domElement);
Object.assign(controls, { enableDamping: true, enablePan: false, maxPolarAngle: 1.6, minPolarAngle: 0.15 });
controls.addEventListener('change', () => { dirty = true; });
$('stage').prepend(renderer.domElement);
let parts = null, built = '', apart = 0, apartTo = 0, wobble = 0;

function frame(w = $('stage').clientWidth, h = $('stage').clientHeight, tools = 72) {
  const spare = 1.13 * h / (h - tools);
  const up = apart * k().parts[0][2], high = k().high + up, wide = k().wide + apart * 0.9, t = Math.tan(camera.fov * Math.PI / 360), dir = camera.position.clone().sub(controls.target).normalize();
  if (!dir.lengthSq()) dir.set(0.12, 0.2, 1).normalize();
  const far = Math.max(high * spare / 2 / t, wide * spare / 2 / t / (w / h)) + 0.4;
  controls.target.set(0, high / 2 - high * spare * tools / h * 0.42, 0); controls.minDistance = far * 0.25; controls.maxDistance = far * 1.6;
  camera.position.copy(controls.target).addScaledVector(dir, far); camera.aspect = w / h; camera.updateProjectionMatrix(); camera.lookAt(controls.target); dirty = true;
}
const free = (g) => g.traverse((n) => { n.geometry?.dispose(); if (n.material) { if (n.name === 'plate') n.material.map?.dispose(); n.material.dispose(); } });

const watchSize = new ResizeObserver(() => { const { clientWidth: w, clientHeight: h } = $('stage'); if (!w || !h) return; renderer.setSize(w, h); frame(); });

/** Brings the 3D view in line with `state`. Only what changed is built again. */
function refresh() {
  const r = ROOMS[roomName()], key = JSON.stringify([state.kind, state.base, state.glass, state.ground, roomName()]);
  if (key !== built) {
    built = key;
    const kindBefore = parts?.kind;
    if (parts) for (const g of [parts.glass, parts.stopper, parts.base, ...parts.scene.children.filter((n) => n.name === 'ground')]) { g.removeFromParent(); free(g); }
    const tint = GLASS[state.glass], look = { glass: state.glass === 'clear' ? r.glass : tint[1], rim: r.rim, body: state.glass === 'clear' ? 0.015 : 0.15, ground: state.ground, water: state.ground === '#2f86b5' };
    const fresh = buildGlobe(state.kind, state.base, look), stay = parts?.scene;
    if (stay) { stay.add(...fresh.scene.children); fresh.scene = stay; } else fresh.scene.add(snow.points, ring, lamp);
    parts = { ...fresh, kind: state.kind }; globe.add(parts.glass, parts.scene, parts.stopper, parts.base);
    lamp.position.set(0, k().floor.y + (k().lid - k().floor.y) * 0.72, 0);
    if (kindBefore !== state.kind) frame();
    pose();
  }
  document.documentElement.style.setProperty('--field', r.bg); document.documentElement.classList.toggle('dark', !!r.dark);
  scene.environmentIntensity = r.env; sun.intensity = r.sun; lamp.intensity = state.light ? 0.9 : 0;
  const s = JSON.stringify([state.snow, state.kind]);
  if (s !== refresh.snow) { refresh.snow = s; snow.set(state.snow, k()); }
  for (const [id, o] of placed) if (!state.pieces.some((p) => p.id === id && p.src === o.src && p.color === o.color)) { o.group.removeFromParent(); placed.delete(id); }
  for (const p of state.pieces) { if (!placed.has(p.id)) place(p); position(p); }
  dirty = true;
}
function pose() { for (const [, name, up] of k().parts) parts[name].position.y = up * apart; snow.points.visible = apart < 0.02; const fan = parts.stopper.getObjectByName('fan'); if (fan) parts.fan = fan; }

// Each kind of piece is loaded once and copied. `points` are a sample of its surface, used to see whether it fits.
function shapeOf(p) {
  const key = PIECES[p.src] ? `${p.src} ${p.color ?? PIECES[p.src].color}` : p.src;
  if (!shapes.has(key)) shapes.set(key, (async () => {
    let g;
    if (PIECES[p.src]) g = PIECES[p.src].make(p.color ?? PIECES[p.src].color);
    else if (p.src.startsWith('photo:')) { const img = new Image(); img.src = photos[p.src.slice(6)]; await img.decode(); g = photoCard(img); }
    else { const m = await loadModel(p.src.slice(2)); g = new THREE.Group(); g.add(m); m.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(m); m.position.y -= b.min.y; g.scale.setScalar(0.42); const out = new THREE.Group(); out.add(g); g = out; }
    g.updateMatrixWorld(true);
    const points = [], v = new THREE.Vector3(); let meshes = 0; g.traverse((n) => { if (n.isMesh) meshes++; });
    g.traverse((n) => { const a = n.geometry?.attributes.position; if (a) for (let i = 0, step = Math.max(1, Math.ceil(a.count * meshes / 3000)); i < a.count; i += step) points.push(v.fromBufferAttribute(a, i).applyMatrix4(n.matrixWorld).clone()); });
    return { g, points, wide: points.reduce((m, q) => Math.max(m, Math.hypot(q.x, q.z)), 0.02) };
  })().catch((e) => { shapes.delete(key); throw e; }));
  return shapes.get(key);
}
const nameOf = (p) => PIECES[p.src]?.name ?? (p.src.startsWith('photo:') ? 'Photo' : objects.find((o) => `o:${o.id}` === p.src)?.name ?? 'Object');
let loading = 0;
async function place(p) {
  const o = { group: new THREE.Group(), src: p.src, color: p.color }; o.group.userData.id = p.id;
  placed.set(p.id, o); parts.scene.add(o.group);
  const slow = !PIECES[p.src]; if (slow) { loading++; note(`Loading ${nameOf(p)}`); }
  try {
    const s = await shapeOf(p); if (placed.get(p.id) !== o) return;
    o.group.add(s.g.clone()); o.shape = s;
    const now = state.pieces.find((q) => q.id === p.id); if (!now) return;
    if (now.fit) { delete now.fit; makeFit(now); last = JSON.stringify(state); keep(); }
    position(now);
  } catch { if (placed.get(p.id) === o) { state.pieces = state.pieces.filter((q) => q.id !== p.id); placed.delete(p.id); o.group.removeFromParent(); if (chosen === p.id) chosen = null; last = JSON.stringify(state); keep(); note(`${nameOf(p)} did not load, so it was left out.`); draw(); } }
  finally { if (slow && !--loading && $('note').textContent.startsWith('Loading')) note(''); dirty = true; if (chosen === p.id) draw(); }
}
const spot = (p) => { const R = k().floor.r * 0.94; return [p.x * R, p.z * R]; };
function position(p) {
  const o = placed.get(p.id); if (!o) return;
  const [x, z] = spot(p); o.group.position.set(x, ground(k(), x, z) + p.y, z); o.group.rotation.y = p.turn * Math.PI / 180; o.group.scale.setScalar(p.size);
  if (p.id === chosen) { ring.position.set(x, ground(k(), x, z) + Math.max(0, p.y) + 0.004, z); ring.scale.setScalar(Math.min(k().floor.r, Math.max(0.035, (o.shape?.wide ?? 0.06) * p.size * 0.9))); }
  dirty = true;
}
function fits(p) {
  const s = placed.get(p.id)?.shape; if (!s) return true;
  const [x, z] = spot(p), y = ground(k(), x, z) + p.y, c = Math.cos(p.turn * Math.PI / 180) * p.size, n = Math.sin(p.turn * Math.PI / 180) * p.size;
  return s.points.every((q) => y + q.y * p.size < k().floor.y || inside(k(), x + q.x * c + q.z * n, y + q.y * p.size, z - q.x * n + q.z * c));
}
function makeFit(p) { for (let i = 0; i < 90 && !fits(p); i++) { p.size *= 0.965; p.x *= 0.985; p.z *= 0.985; } }
const pen = (p) => { const d = k().square ? Math.max(Math.abs(p.x), Math.abs(p.z)) : Math.hypot(p.x, p.z); if (d > 1) { p.x /= d; p.z /= d; } };

// ---------- changes, undo, and saving ----------
let kept = true;
function keep() { kept = write('snow-globe-now', { state, photos: used(state) }); return kept; }
const used = (s) => Object.fromEntries(s.pieces.filter((p) => p.src.startsWith('photo:')).map((p) => [p.src.slice(6), photos[p.src.slice(6)]]));
/** Text fields pass false: a redraw as the field loses focus would swallow the press that took it. */
function commit(redraw = true) {
  const now = JSON.stringify(state); if (now === last) return;
  back.push(last); if (back.length > 80) back.shift(); ahead = []; last = now;
  if (!keep()) note('This browser has no room to keep your globe. Save a picture of it.');
  if (redraw === false) buttons(); else draw();
}
const edit = (fn, done = true) => { fn(state); refresh(); if (done) commit(); };
function step(from, to) {
  if (!from.length) return; to.push(last); last = from.pop(); state = JSON.parse(last);
  if (!state.pieces.some((p) => p.id === chosen)) chosen = null; refresh(); choose(chosen); keep();
}
function choose(id) { chosen = id; ring.visible = !!id; const p = state.pieces.find((q) => q.id === id); if (p) position(p); dirty = true; draw(); }
function open(s, pics = {}) { Object.assign(photos, pics); state = JSON.parse(JSON.stringify(s)); chosen = null; ring.visible = false; refresh(); }

// ---------- the panel ----------
function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [a, v] of Object.entries(props)) if (a.startsWith('on')) e[a] = v; else if (a === 'class') e.className = v; else if (v === true) e.setAttribute(a, ''); else if (v !== false && v != null) e.setAttribute(a, v);
  e.append(...kids.flat(9).filter((x) => x != null && x !== false)); return e;
}
const pick = (id, options, now, set) => h('div', { class: 'row' }, Object.entries(options).map(([v, name]) => h('button', { type: 'button', id: `${id}-${v}`, 'aria-pressed': String(now === v), onclick: () => set(v) }, name)));
function colours(id, list, now, set) { // a row of colours and one of your own
  const own = !(now in list), hex = /^#/.test(now) ? now : '#ffffff';
  return h('div', { class: 'row' }, Object.entries(list).map(([v, name]) => h('button', { type: 'button', class: 'swatch', id: `${id}-${v.replace('#', '')}`, title: name, 'aria-label': name, 'aria-pressed': String(now === v), style: `background:${v === 'mix' ? 'conic-gradient(#ff5d8f,#ffc928,#3ec9c0,#5b8def,#b57bee,#ff5d8f)' : v}`, onclick: () => { set(v); commit(); } })),
    h('label', { class: 'own' }, h('input', { type: 'color', id: `${id}-own`, value: hex, oninput: (e) => set(e.target.value), onchange: commit }), own ? 'Your colour' : 'Other colour'));
}
const slide = (id, name, min, max, by, value, set) => h('label', { class: 'slide' }, name, h('input', { type: 'range', id, min, max, step: by, value, oninput: (e) => set(Number(e.target.value)), onchange: commit }));
const title = (t) => h('h2', {}, t), toggle = (id, name, on, set) => h('button', { type: 'button', id, 'aria-pressed': String(on), onclick: set }, name);
const pics = {};
const filePick = (id, name, use) => h('label', { class: 'button file' }, name, h('input', { type: 'file', id, accept: 'image/*', onchange: async (e) => { const f = e.target.files[0]; if (!f) return; try { use(await readPhoto(f)); } catch { note('This browser cannot open that photo. Use a JPG or PNG.'); } } }));
async function readPhoto(file) {
  const img = await createImageBitmap(file), s = Math.min(1, 1000 / Math.max(img.width, img.height)), c = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * s), height: Math.round(img.height * s) });
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.82);
}
function add(src, more = {}) {
  const p = { id: newId(), src, x: 0, z: state.pieces.length ? 0.25 : 0, size: 1, turn: 0, y: 0, fit: true, ...more };
  chosen = p.id; edit((s) => s.pieces.push(p)); choose(p.id);
}
const addPhoto = (data) => { const id = newId(); photos[id] = data; add(`photo:${id}`, { z: 0 }); };

const TABS = { globe: 'Globe', scene: 'Scene', snow: 'Snow', base: 'Base', save: 'Save' };
const PANELS = {
  globe() {
    const d = DRAWINGS[state.kind];
    return [title('Choose a globe'), h('div', { class: 'kinds' }, Object.entries(KINDS).map(([v, q]) => h('button', { type: 'button', id: `kind-${v}`, 'aria-pressed': String(state.kind === v), onclick: () => { edit((s) => { s.kind = v; if (v === 'lantern') s.snow.swirl = true; else if (state.snow.swirl) s.snow.swirl = false; }, false); for (const p of state.pieces) { pen(p); makeFit(p); position(p); } commit(); } }, h('img', { src: `${ART}${DRAWINGS[v].pic}`, alt: '' }), q.name))),
      title('Glass'), pick('glass', Object.fromEntries(Object.entries(GLASS).map(([v, [n]]) => [v, n])), state.glass, (v) => edit((s) => { s.glass = v; })),
      title('Time of day'), pick('room', Object.fromEntries(Object.entries(ROOMS).map(([v, r]) => [v, r.name])), roomName(), (v) => edit((s) => { s.room = v; })),
      title('Light'), toggle('light', state.light ? 'Light Is On' : 'Turn On the Light Inside', state.light, () => edit((s) => { s.light = !s.light; })),
      title('The drawing it was built from'), h('p', {}, d.text), h('img', { class: 'drawing', src: `${ART}${d.pic}`, alt: d.alt }),
      h('dl', {}, d.sizes.map(([a, b]) => [h('dt', {}, a), h('dd', {}, b)])), h('p', {}, d.guesses), h('ul', {}, d.links.map(([t, u]) => h('li', {}, h('a', { href: u, target: '_blank', rel: 'noopener' }, t))))];
  },
  scene() {
    const p = state.pieces.find((q) => q.id === chosen), live = (fn) => { fn(); pen(p); position(p); warn(p); };
    const own = p && PIECES[p.src];
    return [p && h('div', { class: 'chosen' }, title(nameOf(p)), h('p', { id: 'fit-note' }, fits(p) ? 'Drag it in the globe to move it, or use the sliders.' : 'Part of this goes through the glass.'),
      slide('m-size', 'Size', 0.15, 2.5, 0.01, p.size, (v) => live(() => { p.size = v; })), slide('m-turn', 'Turn', -180, 180, 1, p.turn, (v) => live(() => { p.turn = v; })), slide('m-x', 'Left or right', -1, 1, 0.01, p.x, (v) => live(() => { p.x = v; })), slide('m-z', 'Back or front', -1, 1, 0.01, p.z, (v) => live(() => { p.z = v; })), slide('m-y', 'Height', -0.15, 0.7, 0.005, p.y, (v) => live(() => { p.y = v; })),
      own && colours('m-color', { [own.color]: 'First colour', '#d8344c': 'Red', '#ffc928': 'Yellow', '#3a78d6': 'Blue', '#ffffff': 'White' }, p.color ?? own.color, (v) => { p.color = v; refresh(); }),
      h('div', { class: 'row', style: 'margin-top:10px' }, h('button', { type: 'button', id: 'm-fit', onclick: () => { makeFit(p); position(p); commit(); draw(); } }, 'Make It Fit'), h('button', { type: 'button', id: 'm-copy', onclick: () => add(p.src, { ...p, id: newId(), x: p.x + 0.2 > 0.9 ? p.x - 0.2 : p.x + 0.2 }) }, 'Copy'), h('button', { type: 'button', id: 'm-remove', onclick: remove }, 'Remove'), h('button', { type: 'button', id: 'm-done', onclick: () => choose(null) }, 'Done'))),
    title('Start from a scene'), h('div', { class: 'row' }, Object.entries(SCENES).filter(([, s]) => s.pieces.every((q) => !q.src.startsWith('o:') || objects.some((o) => `o:${o.id}` === q.src))).map(([v, s]) => h('button', { type: 'button', id: `start-${v}`, onclick: () => { chosen = null; ring.visible = false; edit((t) => { t.pieces = pieces(v); t.ground = s.ground; }); } }, s.name))),
    title('In the globe'), state.pieces.length ? h('div', { class: 'row' }, state.pieces.map((q) => h('button', { type: 'button', id: `piece-${q.id}`, 'aria-pressed': String(q.id === chosen), onclick: () => choose(q.id === chosen ? null : q.id) }, nameOf(q)))) : h('p', {}, 'The globe is empty. Add something below.'),
    objects.length ? [title('Add one of your objects'), h('div', { class: 'tiles' }, objects.map((o) => h('button', { type: 'button', id: `add-${o.id}`, onclick: () => add(`o:${o.id}`) }, h('img', { src: o.pic, alt: '', loading: 'lazy' }), o.name)))] : null,
    title('Add a drawn piece'), h('div', { class: 'tiles' }, Object.entries(PIECES).map(([v, q]) => h('button', { type: 'button', id: `add-${v}`, onclick: () => add(v) }, h('img', { src: pics[v], alt: '' }), q.name))),
    title('Use a photo'), h('p', {}, 'The photo stays on this device.'), h('div', { class: 'row' }, filePick('photo-add', 'Stand a Photo in the Globe', addPhoto), filePick('photo-copy', 'Copy a Scene From a Photo', (d) => { guide = { src: d, fade: 0.45 }; showGuide(); draw(); })),
    guide && h('div', { style: 'margin-top:12px' }, h('p', {}, 'Your photo lies faintly over the globe. Turn the globe to the same angle, then move the pieces to match it.'), slide('guide-fade', 'Photo strength', 0, 1, 0.01, guide.fade, (v) => { guide.fade = v; showGuide(); }), h('button', { type: 'button', id: 'guide-off', onclick: () => { guide = null; showGuide(); draw(); } }, 'Take the Photo Away')),
    title('Ground'), colours('ground', GROUNDS, state.ground, (v) => edit((s) => { s.ground = v; }, false))];
  },
  snow() {
    const s = state.snow, set = (key) => (v) => edit((t) => { t.snow[key] = v; }, false);
    return [title('Colour'), colours('snow', { '#ffffff': 'White', '#ffc928': 'Gold', '#ff7fae': 'Pink', '#5b8def': 'Blue', '#c7ccd6': 'Silver', mix: 'Many colours' }, s.color, set('color')),
      title('Shape'), pick('flake', FLAKES, s.shape, (v) => { set('shape')(v); commit(); }), title('Amount'), slide('amount', 'How much', 0, 1200, 10, s.amount, set('amount')),
      title('Movement'), h('p', {}, s.swirl ? 'The motor in the base keeps the snow moving.' : 'The snow settles after each shake.'), toggle('swirl', 'Keep the Snow Moving', s.swirl, () => { set('swirl')(!s.swirl); if (!state.snow.swirl) snow.moving = snow.n; commit(); })];
  },
  base() {
    const b = state.base, set = (key) => (v) => edit((t) => { t.base[key] = v; }, false), now = (key) => (v) => { set(key)(v); commit(); };
    return [title('Shape'), pick('shape', Object.fromEntries(Object.entries(SHAPES).map(([v, q]) => [v, q.name])), b.shape, now('shape')), title('Material'), pick('finish', FINISHES, b.finish, now('finish')),
      title('Colour'), colours('base', { '#8a4b2a': 'Walnut', '#d9a066': 'Oak', '#fffaf2': 'White', '#1f2226': 'Black', '#b3202c': 'Red', '#1f3f77': 'Navy', '#e0b54f': 'Gold' }, b.color, set('color')),
      title('Pattern'), pick('pattern', PATTERNS, b.pattern, now('pattern')), title('Edges'), pick('edge', { none: 'Plain', ring: 'Rings', beads: 'Beads' }, b.edge, now('edge')),
      title('Colour of the pattern, edges, and plate'), colours('accent', { '#e0b54f': 'Gold', '#d5dae0': 'Silver', '#d98a62': 'Copper', '#fffaf2': 'White', '#b3202c': 'Red' }, b.accent, set('accent')),
      title('Words on the plate'), h('input', { type: 'text', id: 'plate', 'aria-label': 'Words on the plate', maxlength: 28, value: b.plate, placeholder: 'A place, a name, or a date', oninput: (e) => set('plate')(e.target.value), onchange: () => commit(false) })];
  },
  save() {
    const all = read('snow-globes') ?? [];
    return [title('Name'), h('input', { type: 'text', id: 'name', 'aria-label': 'Name of this globe', maxlength: 40, value: state.name, oninput: (e) => { state.name = e.target.value; }, onchange: () => commit(false) }),
      h('div', { class: 'row', style: 'margin-top:12px' }, h('button', { type: 'button', id: 'save', onclick: saveGlobe }, 'Save This Globe'), h('button', { type: 'button', id: 'picture', onclick: savePicture }, 'Save a Picture')),
      title('Your globes'), all.length ? all.map((g) => h('div', { class: 'saved' }, h('img', { src: g.pic, alt: '' }), h('strong', {}, g.state.name || 'Snow globe'), h('div', { class: 'row' }, h('button', { type: 'button', id: `open-${g.id}`, onclick: () => { back.push(last); ahead = []; open(g.state, g.photos); last = JSON.stringify(state); keep(); draw(); } }, 'Open'), h('button', { type: 'button', id: `delete-${g.id}`, onclick: () => { if (deleting !== g.id) { deleting = g.id; return draw(); } deleting = null; write('snow-globes', all.filter((x) => x.id !== g.id)); draw(); } }, deleting === g.id ? 'Delete It?' : 'Delete')))) : h('p', {}, 'Saved globes show here.'),
      h('p', {}, 'Globes are saved in this browser on this device.')];
  },
};
const ART = document.documentElement.dataset.art ?? '/globe/drawings/';
let guide = null;
function showGuide() { $('guide').hidden = !guide; if (guide) { if ($('guide').src !== guide.src) $('guide').src = guide.src; $('guide').style.opacity = guide.fade; } }
function warn(p) { const n = $('fit-note'); if (n) n.textContent = fits(p) ? 'Drag it in the globe to move it, or use the sliders.' : 'Part of this goes through the glass.'; }
const buttons = () => { $('undo').disabled = !back.length; $('redo').disabled = !ahead.length; };
$('tabs').append(...Object.entries(TABS).map(([v, name]) => h('button', { type: 'button', role: 'tab', id: `tab-${v}`, 'aria-controls': 'panel', onclick: () => { tab = v; deleting = null; draw(); } }, name)));
function draw() {
  buttons(); for (const v in TABS) $(`tab-${v}`).setAttribute('aria-selected', String(v === tab));
  const id = document.activeElement?.id;
  $('panel').replaceChildren(...PANELS[tab]().flat(3).filter(Boolean)); $('panel').setAttribute('aria-labelledby', `tab-${tab}`);
  if (id && document.activeElement?.id !== id) $(id)?.focus({ preventScroll: true });
}
function remove() { const id = chosen; chosen = null; ring.visible = false; edit((s) => { s.pieces = s.pieces.filter((p) => p.id !== id); }); }

/** A picture of the globe at a set size, on the page's colour. */
function snap(w, hh) {
  const pos = camera.position.clone(), target = controls.target.clone(), ratio = renderer.getPixelRatio(), show = ring.visible, was = apart;
  ring.visible = false; apart = 0; pose(); renderer.setPixelRatio(1); renderer.setSize(w, hh, false); frame(w, hh, 0); renderer.render(scene, camera);
  const c = Object.assign(document.createElement('canvas'), { width: w, height: hh }), g = c.getContext('2d'); g.fillStyle = ROOMS[roomName()].bg; g.fillRect(0, 0, w, hh); g.drawImage(renderer.domElement, 0, 0, w, hh);
  ring.visible = show; apart = was; pose(); renderer.setPixelRatio(ratio); renderer.setSize($('stage').clientWidth, $('stage').clientHeight); frame(); camera.position.copy(pos); controls.target.copy(target); controls.update(); dirty = true;
  return c;
}
function saveGlobe() {
  const all = read('snow-globes') ?? [], one = { id: newId(), state: JSON.parse(JSON.stringify(state)), photos: used(state), pic: snap(288, 360).toDataURL('image/jpeg', 0.8) };
  note(write('snow-globes', [one, ...all]) ? 'Saved.' : 'This browser has no room for another globe. Delete one first.'); draw();
}
const savePicture = () => snap(1600, 2000).toBlob(async (b) => { try { note(await saveFile(b, `${(state.name || 'snow globe').replace(/[^\p{L}\p{N} -]/gu, '').trim() || 'snow globe'}.png`)); } catch { note('The picture was not saved.'); } }, 'image/png');

// ---------- touching the globe ----------
const ray = new THREE.Raycaster(), at = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0)), hit = new THREE.Vector3();
let grab = null, down = null;
const aim = (e) => { const b = renderer.domElement.getBoundingClientRect(); at.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); ray.setFromCamera(at, camera); };
function under(e) { aim(e); const f = ray.intersectObjects([...placed.values()].map((o) => o.group), true)[0]; let n = f?.object; while (n && !n.userData.id) n = n.parent; return n?.userData.id ?? null; }
const el = renderer.domElement;
el.addEventListener('pointerdown', (e) => {
  if (!e.isPrimary) { grab = null; controls.enabled = true; return; }
  down = { x: e.clientX, y: e.clientY, id: under(e) };
  if (chosen && down.id === chosen) { // only the chosen piece is dragged, so a swipe anywhere else turns the globe
    const p = state.pieces.find((q) => q.id === chosen), o = placed.get(chosen); plane.constant = -(o.group.position.y + parts.scene.position.y);
    if (ray.ray.intersectPlane(plane, hit)) { grab = { p, dx: o.group.position.x - hit.x, dz: o.group.position.z - hit.z }; controls.enabled = false; el.setPointerCapture(e.pointerId); el.style.cursor = 'grabbing'; }
  }
}, true);
el.addEventListener('pointermove', (e) => {
  if (!grab || !e.isPrimary) return; aim(e); if (!ray.ray.intersectPlane(plane, hit)) return;
  const R = k().floor.r * 0.94; grab.p.x = (hit.x + grab.dx) / R; grab.p.z = (hit.z + grab.dz) / R; pen(grab.p); position(grab.p); warn(grab.p);
});
const up = (e) => {
  if (!e.isPrimary) return; el.style.cursor = '';
  if (grab) { grab = null; controls.enabled = true; commit(); }
  else if (down && e.type === 'pointerup' && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6 && down.id !== chosen) { if (down.id) tab = 'scene'; choose(down.id); }
  down = null;
};
el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
$('stage').addEventListener('keydown', (e) => {
  if (e.target !== $('stage')) return; const p = state.pieces.find((q) => q.id === chosen), move = { ArrowLeft: [-0.04, 0], ArrowRight: [0.04, 0], ArrowUp: [0, -0.04], ArrowDown: [0, 0.04] }[e.key];
  if (e.key === 'Escape') choose(null); else if (p && move) { p.x += move[0]; p.z += move[1]; pen(p); position(p); commit(); } else if (p && (e.key === 'Delete' || e.key === 'Backspace')) remove(); else return;
  e.preventDefault();
});
addEventListener('keydown', (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && e.target.type !== 'text') { e.preventDefault(); if (e.shiftKey) step(ahead, back); else step(back, ahead); } });
$('undo').onclick = () => step(back, ahead); $('redo').onclick = () => step(ahead, back);
$('shake').onclick = () => { if (apartTo) $('apart').click(); snow.shake(); wobble = calm.matches ? 0 : 1; dirty = true; };
$('apart').onclick = () => { apartTo = apartTo ? 0 : 1; $('apart').textContent = apartTo ? 'Put It Together' : 'Take It Apart'; $('apart').setAttribute('aria-pressed', String(!!apartTo)); if (calm.matches) { apart = apartTo; pose(); frame(); } dirty = true; };
function label() {
  const show = apart > 0.95; $('labels').hidden = !show; if (!show) return;
  const w = $('stage').clientWidth, hh = $('stage').clientHeight, right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion), q = k(), where = { glass: [q.high * 0.74, q.wide / 2], scene: [q.floor.y, q.floor.r], stopper: [q.base.h * (q.square ? 0.6 : 0.86), 0.3], base: [q.base.h * 0.4, q.base.foot] };
  if ($('labels').children.length !== 4 || $('labels').dataset.kind !== state.kind) { $('labels').dataset.kind = state.kind; $('labels').replaceChildren(...q.parts.map(([t]) => h('span', {}, t))); }
  let floor = -99; // each name starts below the one above it
  q.parts.forEach(([, name, lift], i) => { const v = right.clone().multiplyScalar(where[name][1] + 0.04); v.y += where[name][0] + lift; v.project(camera); const e = $('labels').children[i], y = Math.max(floor, (1 - v.y) / 2 * hh - 10); e.style.transform = `translate(${Math.min(w - 132, (v.x + 1) / 2 * w)}px,${y}px)`; floor = y + e.offsetHeight + 4; });
}

let before = 0;
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.04, (now - before) / 1000 || 0.016); before = now;
  if (Math.abs(apartTo - apart) > 0.001) { apart += (apartTo - apart) * (1 - Math.exp(-dt * 6)); if (Math.abs(apartTo - apart) < 0.004) apart = apartTo; pose(); frame(); }
  if (wobble > 0) { wobble = Math.max(0, wobble - dt * 1.3); const s = Math.sin(wobble * 34) * wobble; globe.rotation.z = s * 0.13; globe.position.set(s * 0.09, Math.abs(s) * 0.06, 0); dirty = true; }
  if (parts && apart < 0.02 && snow.step(dt)) dirty = true;
  if (parts?.fan && state.snow.swirl && apart > 0.02 && !calm.matches) { parts.fan.rotation.y += dt * 9; dirty = true; }
  controls.update(dt);
  if (dirty && parts) { dirty = false; renderer.render(scene, camera); label(); }
});

function portraits() { // small pictures of the drawn pieces for their buttons
  const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(26, 1, 0.01, 10), l = sun.clone(); l.intensity = 1.3; s.environment = scene.environment; s.add(l);
  const size = renderer.getSize(new THREE.Vector2()), ratio = renderer.getPixelRatio(); renderer.setPixelRatio(1); renderer.setSize(160, 160, false);
  for (const [v, q] of Object.entries(PIECES)) { const g = q.make(q.color), b = new THREE.Box3().setFromObject(g).getBoundingSphere(new THREE.Sphere()); s.add(g); c.position.copy(b.center).add(new THREE.Vector3(0.35, 0.28, 1).normalize().multiplyScalar(b.radius * 4.3)); c.lookAt(b.center); renderer.render(s, c); pics[v] = renderer.domElement.toDataURL(); g.removeFromParent(); free(g); }
  renderer.setPixelRatio(ratio); if (size.x) renderer.setSize(size.x, size.y);
}

portraits();
camera.position.set(0.25, 0.42, 2);
try { objects = await listObjects(); } catch { note('Your objects did not load. The drawn pieces still work.'); }
const now = read('snow-globe-now');
open(now?.state?.v === 1 && KINDS[now.state.kind] ? now.state : starter(objects.some((o) => o.id === '12b1b25fcb3f') ? 'bay' : 'snow'), now?.photos);
last = JSON.stringify(state);
watchSize.observe($('stage')); frame(); draw(); snow.energy = 0.25;
dark.addEventListener('change', () => { refresh(); draw(); });
const themeWatch = new MutationObserver(() => { refresh(); draw(); }); themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
window.snowGlobe = { get state() { return state; }, snow, camera, placed, fits, get loading() { return loading; }, get info() { return renderer.info.render; } }; // for the checks
