// The snow: up to 1,200 flakes that ride the water, fall slowly, and settle on the ground.
import * as THREE from 'three';
import { ground } from './kinds.js';
const MAX = 1200, { PI, sin, cos, random, hypot, min, max, abs } = Math;
export const FLAKES = { flake: 'Snow', glitter: 'Glitter', star: 'Stars', heart: 'Hearts' };
export const MIX = ['#ff5d8f', '#ffc928', '#3ec9c0', '#5b8def', '#b57bee', '#ffffff'];

function picture(kind) {
  const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }), g = c.getContext('2d');
  g.translate(32, 32); g.fillStyle = '#fff'; g.beginPath();
  if (kind === 'star') for (let i = 0; i < 10; i++) g.lineTo(sin(i * PI / 5) * (i % 2 ? 12 : 30), -cos(i * PI / 5) * (i % 2 ? 12 : 30));
  else if (kind === 'heart') { g.moveTo(0, 28); g.bezierCurveTo(-40, -2, -28, -28, -14, -26); g.bezierCurveTo(-5, -26, 0, -18, 0, -13); g.bezierCurveTo(0, -18, 5, -26, 14, -26); g.bezierCurveTo(28, -28, 40, -2, 0, 28); }
  else if (kind === 'glitter') for (let i = 0; i < 6; i++) g.lineTo(sin(i * PI / 3) * 28, cos(i * PI / 3) * 28);
  else g.arc(0, 0, 27, 0, PI * 2);
  g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Snow {
  constructor() {
    this.p = new Float32Array(MAX * 3); this.v = new Float32Array(MAX * 3); this.c = new Float32Array(MAX * 3); this.own = new Float32Array(MAX * 3);
    this.rest = new Uint8Array(MAX); this.phase = Float32Array.from({ length: MAX }, () => random() * PI * 2);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.c, 3));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ vertexColors: true, alphaTest: 0.45, toneMapped: false, sizeAttenuation: true })); this.points.frustumCulled = false; this.points.name = 'snow';
    this.maps = {}; this.energy = 0; this.spin = 1; this.time = 0; this.moving = 0; this.n = 0;
  }
  set(s, kind) {
    const fresh = kind !== this.kind, before = this.n;
    this.kind = kind; this.shape = s.shape; this.motor = s.swirl; this.n = min(MAX, s.amount);
    const m = this.points.material; m.map = this.maps[s.shape] ??= picture(s.shape); m.size = { flake: 0.05, glitter: 0.045, star: 0.1, heart: 0.1 }[s.shape]; m.needsUpdate = true;
    const col = new THREE.Color();
    for (let i = 0; i < MAX; i++) { col.set(s.color === 'mix' ? MIX[i % MIX.length] : s.color).toArray(this.own, i * 3); }
    this.c.set(this.own); this.points.geometry.attributes.color.needsUpdate = true;
    this.points.geometry.setDrawRange(0, this.n);
    for (let i = fresh ? 0 : before; i < this.n; i++) this.place(i);
    if (this.motor) this.rest.fill(0);
    this.moving = this.n;
  }
  place(i) {
    const k = this.kind, y = k.floor.y + random() * (k.lid - k.floor.y) * 0.95, r = k.room(y) * 0.95, a = random() * PI * 2, d = Math.sqrt(random()) * r;
    this.p[i * 3] = k.square ? (random() * 2 - 1) * r : sin(a) * d; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = k.square ? (random() * 2 - 1) * r : cos(a) * d;
    this.v.fill(0, i * 3, i * 3 + 3); this.rest[i] = 0;
  }
  shake() {
    this.energy = 1; this.spin = random() < 0.5 ? -1 : 1; this.moving = this.n;
    for (let i = 0; i < this.n; i++) { this.rest[i] = 0; this.v[i * 3] += random() - 0.5; this.v[i * 3 + 1] += 0.3 + random() * 1.3; this.v[i * 3 + 2] += random() - 0.5; }
  }
  /** Moves the snow on and says whether anything moved. */
  step(dt) {
    if (!this.moving) return false;
    const { p, v, kind: k, phase, rest } = this, t = this.time += dt, E = this.energy *= Math.exp(-dt * 0.75), y0 = k.floor.y, H = k.lid - y0;
    const pull = 1 - Math.exp(-dt * 3.2), motor = this.motor ? 0.42 : 0;
    let moving = 0;
    for (let i = 0; i < this.n; i++) {
      if (rest[i]) continue;
      moving++;
      const a = i * 3, x = p[a], y = p[a + 1], z = p[a + 2], q = phase[i], d = hypot(x, z) || 1e-4, R = k.room(y) || 0.01, f = min(1, d / R), h = (y - y0) / H;
      const turn = (E * 0.9 * this.spin + motor * 0.9) * f, wild = E * 0.8 + motor * 0.12;
      let ux = z / d * turn + wild * sin(y * 9 + t * 2.3 + q) + 0.025 * sin(t * 1.3 + q * 3), uz = -x / d * turn + wild * cos(x * 9 + t * 2.1 + q * 2) + 0.025 * cos(t * 1.1 + q * 5), uy = wild * 0.8 * sin(z * 8 + t * 1.9 + q * 3) - 0.09 - 0.05 * sin(q * 7);
      if (motor) { const out = -motor * 0.8 * max(h < 0.3 ? 0.55 * min(1, f * 4) : 0, sin(PI * f)) * cos(PI * h); ux += x / d * out; uz += z / d * out; uy += motor * 1.5 * cos(PI * f * 0.95) * sin(PI * min(1, max(0.2, h))); } // up the middle, down the walls (US 7,065,908 and US 5,711,099)
      v[a] += (ux - v[a]) * pull; v[a + 1] += (uy - v[a + 1]) * pull; v[a + 2] += (uz - v[a + 2]) * pull;
      let nx = x + v[a] * dt, ny = min(k.lid - 0.01, y + v[a + 1] * dt), nz = z + v[a + 2] * dt;
      const r = k.room(max(ny, y0)) * 0.975;
      if (k.square) { if (abs(nx) > r) { nx = Math.sign(nx) * r; v[a] *= -0.3; } if (abs(nz) > r) { nz = Math.sign(nz) * r; v[a + 2] *= -0.3; } }
      else { const nd = hypot(nx, nz); if (nd > r) { nx *= r / nd; nz *= r / nd; const b = 0.25 + 0.35 * E; v[a] = v[a] * 0.4 - nx / nd * b; v[a + 2] = v[a + 2] * 0.4 - nz / nd * b; if (ny > y0 + H * 0.6) v[a + 1] -= 0.25; } }
      if (ny > k.lid - 0.03) v[a + 1] = -0.3 - 0.3 * E;
      const g = ground(k, nx, nz) + 0.004;
      if (ny < g) { ny = g; v[a + 1] = max(0, v[a + 1]); if (E < 0.12 && !motor) { rest[i] = 1; v[a] = v[a + 1] = v[a + 2] = 0; } }
      p[a] = nx; p[a + 1] = ny; p[a + 2] = nz;
    }
    this.moving = moving;
    this.points.geometry.attributes.position.needsUpdate = true;
    if (this.shape === 'glitter' && moving) { for (let i = 0; i < this.n; i++) { const b = rest[i] ? 0.9 : 0.55 + 0.75 * max(0, sin(t * 7 + phase[i] * 9)) ** 3; for (let j = 0; j < 3; j++) this.c[i * 3 + j] = this.own[i * 3 + j] * b; } this.points.geometry.attributes.color.needsUpdate = true; }
    return moving > 0;
  }
}
