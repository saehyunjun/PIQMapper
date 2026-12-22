// The three snow globes. One unit is 100 mm, y is up, and the table is y = 0. Where each size comes from: docs/GLOBE.md.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const { PI, sqrt, sin, cos, min, max } = Math, V2 = (x, y) => new THREE.Vector2(x, y);
export const KINDS = {
  round: { name: 'Round globe', high: 1.562, wide: 1.08, base: { h: 0.58, top: 0.375, foot: 0.485 }, floor: { y: 0.72, r: 0.42 }, lid: 1.545,
    parts: [['Glass globe', 'glass', 1.15], ['Scene and snow', 'scene', 0.5], ['Rubber stopper', 'stopper', 0.3], ['Base', 'base', 0]],
    room(y) { return sqrt(max(0, 0.52 ** 2 - (y - 1.022) ** 2)); } },
  dome: { name: 'Domed cylinder', high: 1.64, wide: 1.08, base: { h: 0.28, top: 0.5, foot: 0.54 }, floor: { y: 0.36, r: 0.425 }, lid: 1.625,
    parts: [['Clear dome', 'glass', 1.35], ['Scene and snow', 'scene', 0.45], ['Bottom plate and drain plug', 'stopper', 0.25], ['Base', 'base', 0]],
    room(y) { return y < 1.19 ? 0.43 : sqrt(max(0, 0.43 ** 2 - (y - 1.19) ** 2)); } },
  lantern: { name: 'Lantern', high: 2.8, wide: 0.98, square: true, base: { h: 0.49, top: 0.45, foot: 0.485 }, floor: { y: 0.6, r: 0.325 }, lid: 2.02,
    parts: [['Frame, windows, and roof', 'glass', 1.75], ['Scene and snow', 'scene', 0.55], ['Motor and fan', 'stopper', 0.3], ['Base', 'base', 0]],
    room() { return 0.335; } },
};
export const ground = (k, x, z) => { const d = k.square ? max(Math.abs(x), Math.abs(z)) : Math.hypot(x, z); return k.floor.y + 0.03 * (1 - min(1, d / k.floor.r) ** 2); };
export function inside(k, x, y, z) {
  if (y > k.lid) return false;
  const r = k.room(y);
  return k.square ? Math.abs(x) <= r && Math.abs(z) <= r : Math.hypot(x, z) <= r;
}

/** A profile turned round the middle, or made square with flat sides. */
function turned(points, square, smooth) {
  const p = points.map(([r, y]) => V2(max(r, 0.0001) * (square ? Math.SQRT2 : 1), y));
  let g = new THREE.LatheGeometry(p, square ? 4 : 96, square ? PI / 4 : 0);
  if (square || !smooth) { g = g.toNonIndexed(); g.computeVertexNormals(); if (!square) roundOff(g); }
  return g;
}
/** Smooth round the circle, crisp between steps: every normal keeps its slope and turns to face straight out. */
function roundOff(g) {
  const p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const flat = Math.hypot(n.getX(i), n.getZ(i)), r = Math.hypot(p.getX(i), p.getZ(i)), out = n.getX(i) * p.getX(i) + n.getZ(i) * p.getZ(i) < 0 ? -1 : 1;
    if (r > 0.001) n.setXYZ(i, p.getX(i) / r * flat * out, n.getY(i), p.getZ(i) / r * flat * out);
  }
}

// Base shapes. Each point is [how far out from the top's width (0) to the foot's width (1), height from 0 to 1]. `band` is the straight part that holds the pattern.
export const SHAPES = {
  flared: { name: 'Flared', at: [[1, 0], [1, 0.1], [0.9, 0.12], [0.1, 0.9], [0.22, 0.92], [0.22, 1]], band: [2, 3] },
  stepped: { name: 'Stepped', at: [[1, 0], [1, 0.16], [0.75, 0.18], [0.75, 0.26], [0.4, 0.28], [0.4, 0.8], [0.7, 0.82], [0.7, 0.92], [0.15, 0.94], [0.15, 1]], band: [4, 5] },
  curved: { name: 'Curved', at: [[1, 0], [1, 0.1], [0.94, 0.13], [0.72, 0.17], [0.42, 0.23], [0.3, 0.3], [0.3, 0.74], [0.42, 0.8], [0.66, 0.85], [0.8, 0.9], [0.8, 0.96], [0.2, 1]], band: [5, 6] },
};

const petal = (s, a, w, l) => { const c = cos(a), n = sin(a), at = (x, y) => [x * c - y * n, x * n + y * c]; s.push([at(-w, 0), at(w, 0), at(w, l), at(-w, l)]); };
const poly = (pts) => new THREE.Shape(pts.map(([x, y]) => V2(x, y)));
const circle = (x, y, r) => { const s = new THREE.Shape(); s.absellipse(x, y, r, r, 0, PI * 2); return s; };
const oval = (x, y, a, b, turn) => { const s = new THREE.Shape(); s.absellipse(x, y, a, b, 0, PI * 2, false, turn); return s; };
/** Raised shapes for the base, each about one unit high. */
const PATTERN = {
  flake: () => { const q = []; for (let i = 0; i < 6; i++) { const a = i * PI / 3; petal(q, a, 0.035, 0.5); for (const s of [-1, 1]) { const b = []; petal(b, s * PI / 3.4, 0.03, 0.17); q.push(b[0].map(([x, y]) => [x * cos(a) - (y + 0.26) * sin(a), x * sin(a) + (y + 0.26) * cos(a)])); } } return q.map(poly); },
  star: () => [poly(Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 0.21 : 0.5, a = i * PI / 5; return [sin(a) * r, cos(a) * r]; }))],
  heart: () => { const s = new THREE.Shape(); s.moveTo(0, -0.46); s.bezierCurveTo(-0.62, -0.02, -0.5, 0.42, -0.24, 0.42); s.bezierCurveTo(-0.08, 0.42, 0, 0.3, 0, 0.2); s.bezierCurveTo(0, 0.3, 0.08, 0.42, 0.24, 0.42); s.bezierCurveTo(0.5, 0.42, 0.62, -0.02, 0, -0.46); return [s]; },
  paw: () => [oval(0, -0.17, 0.27, 0.23, 0), oval(-0.34, 0.1, 0.1, 0.14, 0.4), oval(-0.13, 0.3, 0.1, 0.15, 0.1), oval(0.13, 0.3, 0.1, 0.15, -0.1), oval(0.34, 0.1, 0.1, 0.14, -0.4)],
  leaf: () => { const s = new THREE.Shape(); s.moveTo(-0.5, -0.12); s.quadraticCurveTo(-0.36, 0.34, 0, 0.12); s.quadraticCurveTo(-0.14, -0.32, -0.5, -0.12); const t = new THREE.Shape(); t.moveTo(0.5, -0.12); t.quadraticCurveTo(0.36, 0.34, 0, 0.12); t.quadraticCurveTo(0.14, -0.32, 0.5, -0.12); return [s, t, circle(-0.08, 0.2, 0.09), circle(0.08, 0.2, 0.09), circle(0, 0.06, 0.09)]; },
};
export const PATTERNS = { none: 'None', flake: 'Snowflakes', star: 'Stars', heart: 'Hearts', paw: 'Paws', leaf: 'Leaves', scroll: 'Scrolls' };
function patternGeometry(name) {
  if (name === 'scroll') {
    const curl = (m) => Array.from({ length: 40 }, (_, i) => { const t = i / 39, a = t * PI * 3.1, r = 0.05 + 0.2 * t; return new THREE.Vector3(m * (0.32 - r * cos(a)), m * r * sin(a) * 1.05, 0); });
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([...curl(-1), ...curl(1).reverse()]), 160, 0.045, 6);
    return g;
  }
  return mergeGeometries(PATTERN[name]().map((s) => new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelThickness: 0.03, bevelSize: 0.02, bevelSegments: 2, curveSegments: 14 })));
}

let grain;
function wood() {
  if (grain) return grain;
  const c = Object.assign(document.createElement('canvas'), { width: 512, height: 256 }), g = c.getContext('2d');
  g.fillStyle = '#e2d6c8'; g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 120; i++) { // long uneven lines, the same at both ends so the join does not show
    const y = (i * 71.7) % 256, a = 3 + (i * 13) % 9, dark = 90 + (i * 37) % 90;
    g.strokeStyle = `rgba(${dark},${dark * 0.8},${dark * 0.65},${0.1 + (i % 5) * 0.06})`; g.lineWidth = 0.6 + (i % 4) * 0.7;
    g.beginPath(); for (let x = 0; x <= 512; x += 16) g.lineTo(x, y + a * sin(x / 512 * PI * 2 * (1 + i % 2) + i)); g.stroke();
  }
  grain = new THREE.CanvasTexture(c); grain.colorSpace = THREE.SRGBColorSpace; grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.repeat.set(2, 0.6);
  return grain;
}
export const FINISHES = { wood: 'Wood', paint: 'Glossy paint', china: 'China', metal: 'Metal' };
const finish = (kind, colour) => new THREE.MeshPhysicalMaterial({ color: colour, side: THREE.DoubleSide,
  ...{ wood: { map: wood(), roughness: 0.5, clearcoat: 0.4, clearcoatRoughness: 0.3 }, paint: { roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.08 }, china: { roughness: 0.55, clearcoat: 0.6, clearcoatRoughness: 0.2 }, metal: { metalness: 1, roughness: 0.28 } }[kind] });

/** Clear glass that shows its rim and its reflections and nothing else, so the snow behind it stays bright. */
function glassMaterial(tint, rim, body) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.02, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const u = { uTint: { value: new THREE.Color(tint) }, uRim: { value: rim }, uBody: { value: body } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.fragmentShader = `uniform vec3 uTint;uniform float uRim;uniform float uBody;\n${s.fragmentShader.replace('#include <opaque_fragment>', `
      float edge = pow(1.0 - saturate(abs(dot(normal, normalize(vViewPosition)))), 3.0);
      float shine = max(totalSpecular.r, max(totalSpecular.g, totalSpecular.b));
      float cover = clamp(uBody + edge * uRim + shine, 0.0, 0.95);
      gl_FragColor = vec4((totalSpecular + uTint * (uBody + edge * uRim)) / max(cover, 0.001), cover);`)}`;
  };
  return m;
}

/** Text on a small plate, cut to the front of the base. */
function plate(text, metal, r0, r1, y0, y1, square) {
  const h = Math.hypot(y1 - y0, r0 - r1), mid = (r0 + r1) / 2, w = min(h * 4, mid * 1.24), long = Math.round(256 * w / h);
  const c = Object.assign(document.createElement('canvas'), { width: long, height: 256 }), g = c.getContext('2d'), dark = new THREE.Color(metal).getHSL({}, THREE.SRGBColorSpace).l > 0.45;
  g.fillStyle = metal; g.fillRect(0, 0, long, 256);
  g.strokeStyle = g.fillStyle = dark ? '#2b1a10' : '#fff6e6'; g.lineWidth = 7; g.strokeRect(20, 20, long - 40, 216);
  let px = 130; do g.font = `500 ${px}px Rubik, ui-rounded, system-ui, sans-serif`; while (g.measureText(text).width > long - 100 && (px -= 4) > 30);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, long / 2, 134);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  let geo;
  if (square) { geo = new THREE.BoxGeometry(w, h, 0.012); geo.rotateX(-Math.atan2(r0 - r1, y1 - y0)); geo.translate(0, (y0 + y1) / 2, mid + 0.008); }
  else { const a = w / mid; geo = new THREE.CylinderGeometry(r1 + 0.012, r0 + 0.012, y1 - y0, 40, 1, true, -a / 2, a); geo.translate(0, (y0 + y1) / 2, 0); }
  const mesh = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ map, roughness: 0.35, metalness: 0.25, side: THREE.DoubleSide }));
  mesh.name = 'plate';
  return { mesh, half: w / 2 };
}

function buildBase(k, b) {
  const g = new THREE.Group(), { h, top, foot } = k.base, shape = SHAPES[b.shape], R = (t) => top + (foot - top) * t, pts = shape.at.map(([t, y]) => [R(t), y * h]);
  g.add(new THREE.Mesh(turned([[0, 0], ...pts, [0, h]], k.square, false), finish(b.finish, b.color)));
  const metal = new THREE.MeshPhysicalMaterial({ color: b.accent, metalness: 0.85, roughness: 0.3, side: THREE.DoubleSide });
  const [[r0, y0], [r1, y1]] = [pts[shape.band[0]], pts[shape.band[1]]], long = Math.hypot(r0 - r1, y1 - y0), tilt = -Math.atan2(r0 - r1, y1 - y0), mid = (r0 + r1) / 2, y = (y0 + y1) / 2;
  let clear = 0;
  if (b.plate.trim()) { const m = 0.12 * (y1 - y0), s = (r0 - r1) * 0.12, p = plate(b.plate.trim(), b.accent, r0 - s, r1 + s, y0 + m, y1 - m, k.square); g.add(p.mesh); clear = p.half; }
  const spots = [], dummy = new THREE.Object3D(); dummy.rotation.order = 'YXZ';
  const put = (x, yy, z, turn, tip, s) => { dummy.position.set(x, yy, z); dummy.rotation.set(tip, turn, 0); dummy.scale.setScalar(s); dummy.updateMatrix(); spots.push(dummy.matrix.clone()); };
  const strew = (geo) => { const m = new THREE.InstancedMesh(geo, metal, spots.length); spots.forEach((s, i) => m.setMatrixAt(i, s)); g.add(m); spots.length = 0; };
  if (b.pattern !== 'none') {
    const size = long * (b.pattern === 'scroll' ? 0.72 : 0.68), step = size * (b.pattern === 'scroll' ? 1.5 : 1.42);
    if (k.square) {
      const n = max(1, Math.floor(r1 * 2 / step));
      for (let side = 0; side < 4; side++) for (let i = 0; i < n; i++) {
        const u = (i - (n - 1) / 2) * r1 * 2 / n, a = side * PI / 2;
        if (side === 0 && clear && Math.abs(u) < clear + size / 2) continue;
        put(u * cos(a) + mid * sin(a), y, -u * sin(a) + mid * cos(a), a, tilt, size);
      }
    } else {
      const n = Math.floor(PI * 2 * mid / step), gap = clear ? (clear + size * 0.62) / mid : -1;
      for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * PI * 2, near = min(a, PI * 2 - a); if (near > gap) put(sin(a) * mid, y, cos(a) * mid, a, tilt, size); }
    }
    if (spots.length) strew(patternGeometry(b.pattern));
  }
  if (b.edge !== 'none') {
    const lines = [[r0 + 0.004, y0 - 0.004], [r1 + 0.006, y1 + 0.006]];
    if (b.edge === 'beads') {
      for (const [r, yy] of lines) {
        const s = 0.017;
        if (k.square) { const n = Math.round(r * 2 / (s * 2.2)); for (let side = 0; side < 4; side++) for (let i = 0; i < n; i++) { const u = (i / n - 0.5) * 2 * r, a = side * PI / 2; put(u * cos(a) + r * sin(a), yy, -u * sin(a) + r * cos(a), 0, 0, s); } }
        else { const n = Math.round(PI * 2 * r / (s * 2.2)); for (let i = 0; i < n; i++) put(sin(i / n * PI * 2) * r, yy, cos(i / n * PI * 2) * r, 0, 0, s); }
      }
      strew(new THREE.SphereGeometry(1, 12, 8));
    } else for (const [r, yy] of lines) {
      let t; if (k.square) t = turned([[r - 0.01, yy - 0.011], [r + 0.008, yy - 0.011], [r + 0.008, yy + 0.011], [r - 0.01, yy + 0.011]], true); else { t = new THREE.TorusGeometry(r, 0.012, 10, 96); t.rotateX(PI / 2); t.translate(0, yy, 0); }
      g.add(new THREE.Mesh(t, metal));
    }
  }
  return g;
}

function buildLanternFrame(b) {
  const g = new THREE.Group(), body = finish(b.finish, b.color), metal = new THREE.MeshPhysicalMaterial({ color: b.accent, metalness: 0.85, roughness: 0.3, side: THREE.DoubleSide });
  const arch = (w, foot, spring, tip) => (s) => { s.moveTo(-w, foot); s.lineTo(w, foot); s.lineTo(w, spring); s.quadraticCurveTo(w, spring + (tip - spring) * 0.62, 0, tip); s.quadraticCurveTo(-w, spring + (tip - spring) * 0.62, -w, spring); s.lineTo(-w, foot); return s; };
  const wall = poly([[-0.38, 0.49], [0.38, 0.49], [0.38, 2.03], [-0.38, 2.03]]); wall.holes.push(arch(0.3, 0.57, 1.33, 1.94)(new THREE.Path()));
  const trim = arch(0.318, 0.552, 1.33, 1.968)(new THREE.Shape()); trim.holes.push(arch(0.298, 0.572, 1.33, 1.936)(new THREE.Path()));
  const w = new THREE.ExtrudeGeometry(wall, { depth: 0.035, bevelEnabled: false, curveSegments: 20 }), t = new THREE.ExtrudeGeometry(trim, { depth: 0.012, bevelEnabled: false, curveSegments: 20 });
  for (let i = 0; i < 4; i++) for (const [geo, mat, z] of [[w, body, 0.345], [t, metal, 0.38]]) { const m = new THREE.Mesh(geo, mat); m.rotation.y = i * PI / 2; m.position.set(sin(i * PI / 2) * z, 0, cos(i * PI / 2) * z); g.add(m); }
  g.add(new THREE.Mesh(turned([[0, 2.03], [0.4, 2.03], [0.415, 2.045], [0.415, 2.065], [0.39, 2.08], [0, 2.08]], true), body));
  g.add(new THREE.Mesh(turned([[0.375, 2.08], [0.36, 2.1], [0.31, 2.13], [0.25, 2.155], [0.2, 2.17], [0, 2.17]], false, true), body));
  g.add(new THREE.Mesh(turned([[0.165, 2.17], [0.165, 2.28]], false, true), new THREE.MeshStandardMaterial({ color: '#3a2a20', side: THREE.DoubleSide })));
  const bars = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.009, 0.009, 0.11, 8), metal, 20), d = new THREE.Object3D();
  for (let i = 0; i < 20; i++) { d.position.set(sin(i * PI / 10) * 0.185, 2.225, cos(i * PI / 10) * 0.185); d.updateMatrix(); bars.setMatrixAt(i, d.matrix); }
  g.add(bars, new THREE.Mesh(turned([[0, 2.28], [0.235, 2.28], [0.235, 2.3], [0.18, 2.33], [0.12, 2.38], [0.07, 2.4], [0.05, 2.44], [0.065, 2.49], [0.04, 2.53], [0, 2.54]], false, true), body));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.015, 12, 64), metal); ring.position.y = 2.64; g.add(ring);
  return g;
}

/** Everything but the pieces and the snow: { glass, scene, stopper, base } groups. */
export function buildGlobe(kindName, b, look) {
  const k = KINDS[kindName], out = { glass: new THREE.Group(), scene: new THREE.Group(), stopper: new THREE.Group(), base: buildBase(k, b) };
  const clear = glassMaterial(look.glass, look.rim, look.body), rubber = new THREE.MeshStandardMaterial({ color: '#2a2626', roughness: 0.85, side: THREE.DoubleSide }), grey = new THREE.MeshStandardMaterial({ color: '#9aa2a8', roughness: 0.4, metalness: 0.6 });
  let shell;
  if (kindName === 'round') { const a = Math.asin(0.31 / 0.54); shell = Array.from({ length: 73 }, (_, i) => { const t = PI - a - (PI - a) * i / 72; return [0.54 * sin(t), 1.022 + 0.54 * cos(t)]; }); shell.unshift([0.31, 0.47]); }
  else if (kindName === 'dome') shell = [[0.45, 0.05], [0.45, 1.19], ...Array.from({ length: 36 }, (_, i) => { const t = (i + 1) / 36 * PI / 2; return [0.45 * cos(t), 1.19 + 0.45 * sin(t)]; })];
  else shell = [[0.342, 0.5], [0.342, 2.03]];
  const glass = new THREE.Mesh(turned(shell, k.square, true), clear); glass.renderOrder = 5; glass.name = 'glass';
  out.glass.add(glass);
  if (kindName === 'lantern') out.glass.add(buildLanternFrame(b));
  // the ground fills the globe from the stopper up to the scene
  const low = k.base.h + 0.004, side = Array.from({ length: 8 }, (_, i) => { const y = low + (k.floor.y - low) * i / 7; return [Math.min(k.room(y), k.floor.r + 0.005), y]; });
  const mound = Array.from({ length: 14 }, (_, i) => { const r = k.floor.r * (1 - i / 13); return [r, ground(k, r, 0)]; });
  const soil = new THREE.Mesh(turned([[0, low], ...side, ...mound], k.square, true), new THREE.MeshStandardMaterial({ color: look.ground, roughness: look.water ? 0.12 : 0.95, side: THREE.DoubleSide })); soil.name = 'ground';
  out.scene.add(soil);
  if (kindName === 'round') out.stopper.add(new THREE.Mesh(turned([[0, 0.575], [0.325, 0.575], [0.325, 0.55], [0.305, 0.54], [0.305, 0.44], [0.3, 0.44], [0.3, 0.55], [0, 0.55]], false), rubber));
  if (kindName === 'dome') { out.stopper.add(new THREE.Mesh(turned([[0, 0.245], [0.44, 0.245], [0.44, 0.275], [0, 0.275]], false), grey)); const plug = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.05, 24), rubber); plug.position.set(0.27, 0.235, 0.12); out.stopper.add(plug); }
  if (kindName === 'lantern') {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.22), grey); box.position.y = 0.24; const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.12), grey); rod.position.y = 0.39; out.stopper.add(box, rod);
    const fan = new THREE.Group(); fan.name = 'fan'; fan.position.y = 0.44;
    for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.012, 0.06), rubber); f.rotation.set(0.5, 0, 0); f.position.x = 0.09; const arm = new THREE.Group(); arm.rotation.y = i * PI / 2; arm.add(f); fan.add(arm); } out.stopper.add(fan);
  }
  return out;
}
