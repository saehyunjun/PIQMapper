// Drawn pieces for the scene. Each stands on y = 0, faces +z, and comes back at its default size (one unit is 100 mm).
import * as THREE from 'three';
const { PI, sin, cos } = Math;
const mat = (color, more) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...more });
const mesh = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); return o; };
const box = (w, h, d, m, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z), ball = (r, m, x, y, z) => mesh(new THREE.SphereGeometry(r, 24, 16), m, x, y, z);
const rod = (a, b, h, m, x, y, z, n = 16) => mesh(new THREE.CylinderGeometry(a, b, h, n), m, x, y, z), cone = (r, h, m, x, y, z, n = 20) => mesh(new THREE.ConeGeometry(r, h, n), m, x, y, z);
const group = (...a) => { const g = new THREE.Group(); g.add(...a); return g; };
const prism = (w, h, d, m) => { const s = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [0, h]].map(([x, y]) => new THREE.Vector2(x, y))), g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2); return new THREE.Mesh(g, m); };
const SNOW = () => mat('#fbfdff', { roughness: 0.9 }), WOOD = () => mat('#7a5136');

export const PIECES = {
  pine: { name: 'Pine tree', color: '#2f7d4f', make(c) {
    const g = group(rod(0.018, 0.024, 0.08, WOOD(), 0, 0.04, 0)), leaf = mat(c), snow = SNOW();
    [[0.13, 0.17, 0.13], [0.105, 0.15, 0.22], [0.075, 0.13, 0.305]].forEach(([r, h, y]) => g.add(cone(r, h, leaf, 0, y, 0), cone(r * 0.56, h * 0.5, snow, 0, y + h * 0.262, 0)));
    return g; } },
  palm: { name: 'Palm tree', color: '#3f9b4e', make(c) {
    const g = new THREE.Group(), bark = mat('#a17850'), leaf = mat(c, { side: THREE.DoubleSide });
    for (let i = 0; i < 9; i++) g.add(rod(0.015, 0.02, 0.05, bark, sin(i / 9) * 0.05, 0.02 + i * 0.043, 0, 10));
    for (let i = 0; i < 9; i++) {
      const s = new THREE.PlaneGeometry(0.045, 0.21, 2, 8), p = s.attributes.position;
      for (let j = 0; j < p.count; j++) { const t = p.getY(j) / 0.21 + 0.5, x = p.getX(j) * (0.35 + 1.4 * t * (1 - t) * 1.6); p.setXYZ(j, x, 0.05 * sin(t * PI * 0.9) - 0.1 * t * t - Math.abs(x) * 0.4, t * 0.2); }
      s.computeVertexNormals(); const f = mesh(s, leaf, 0.042, 0.4, 0); f.rotation.y = i / 9 * PI * 2; g.add(f);
    }
    return g; } },
  house: { name: 'House', color: '#c8493a', make(c) {
    const wall = mat(c), glow = mat('#ffd36b', { emissive: '#ffb02e', emissiveIntensity: 0.9 }), white = SNOW(), g = group(box(0.24, 0.15, 0.18, wall, 0, 0.075, 0));
    const gable = prism(0.24, 0.11, 0.18, wall); gable.position.y = 0.15; g.add(gable);
    for (const s of [-1, 1]) { const r = box(0.185, 0.024, 0.22, white, s * 0.066, 0.207, 0); r.rotation.z = -s * 0.742; g.add(r); }
    g.add(box(0.035, 0.09, 0.035, mat('#8c5a48'), 0.07, 0.25, -0.03), box(0.043, 0.014, 0.043, white, 0.07, 0.3, -0.03), box(0.048, 0.085, 0.008, WOOD(), 0, 0.043, 0.092));
    for (const x of [-0.075, 0.075]) g.add(box(0.05, 0.05, 0.004, white, x, 0.088, 0.091), box(0.04, 0.04, 0.008, glow, x, 0.088, 0.091));
    return g; } },
  snowman: { name: 'Snowman', color: '#d8344c', make(c) {
    const w = SNOW(), k = mat('#26242b'), s = mat(c), g = group(ball(0.062, w, 0, 0.055, 0), ball(0.046, w, 0, 0.142, 0), ball(0.034, w, 0, 0.21, 0));
    const scarf = mesh(new THREE.TorusGeometry(0.031, 0.01, 10, 28), s, 0, 0.181, 0); scarf.rotation.x = PI / 2; g.add(scarf, box(0.016, 0.05, 0.008, s, 0.02, 0.155, 0.043));
    const nose = cone(0.007, 0.034, mat('#f2801e'), 0, 0.209, 0.048); nose.rotation.x = PI / 2; g.add(nose, ball(0.005, k, -0.012, 0.22, 0.031), ball(0.005, k, 0.012, 0.22, 0.031), ball(0.005, k, 0, 0.15, 0.046), ball(0.005, k, 0, 0.13, 0.045));
    g.add(rod(0.036, 0.036, 0.006, k, 0, 0.236, 0), rod(0.024, 0.024, 0.036, k, 0, 0.255, 0));
    for (const d of [-1, 1]) { const a = rod(0.003, 0.004, 0.08, WOOD(), d * 0.07, 0.163, 0, 6); a.rotation.z = -d * 1; g.add(a); }
    return g; } },
  person: { name: 'Person', color: '#3a78d6', make(c) {
    const coat = mat(c), skin = mat('#e3a981'), dark = mat('#3a2b2b'), g = group(rod(0.013, 0.013, 0.05, dark, -0.015, 0.025, 0), rod(0.013, 0.013, 0.05, dark, 0.015, 0.025, 0), rod(0.02, 0.04, 0.085, coat, 0, 0.088, 0), ball(0.028, skin, 0, 0.152, 0));
    const hat = mesh(new THREE.SphereGeometry(0.03, 24, 12, 0, PI * 2, 0, PI * 0.45), coat, 0, 0.156, -0.002); g.add(hat, ball(0.01, SNOW(), 0, 0.19, -0.002), ball(0.003, dark, -0.009, 0.155, 0.027), ball(0.003, dark, 0.009, 0.155, 0.027));
    for (const d of [-1, 1]) { const a = rod(0.009, 0.01, 0.06, coat, d * 0.036, 0.1, 0, 10); a.rotation.z = d * 0.45; g.add(a, ball(0.01, skin, d * 0.05, 0.071, 0)); }
    return g; } },
  lamp: { name: 'Lamp post', color: '#2b3440', make(c) {
    const m = mat(c, { metalness: 0.5, roughness: 0.4 }), glow = mat('#fff0b8', { emissive: '#ffc44d', emissiveIntensity: 1.4 });
    return group(rod(0.02, 0.026, 0.03, m, 0, 0.015, 0), rod(0.006, 0.009, 0.28, m, 0, 0.16, 0), rod(0.02, 0.012, 0.012, m, 0, 0.3, 0), rod(0.022, 0.015, 0.05, glow, 0, 0.33, 0, 6), cone(0.03, 0.026, m, 0, 0.368, 0, 6), ball(0.006, m, 0, 0.384, 0)); } },
  pier: { name: 'Pier', color: '#9a7350', make(c) {
    const m = mat(c), d = mat('#5b4333'), g = new THREE.Group();
    for (let i = 0; i < 11; i++) g.add(box(0.042, 0.014, 0.24, m, (i - 5) * 0.046, 0.083, 0));
    for (const x of [-0.21, 0, 0.21]) for (const z of [-0.1, 0.1]) g.add(rod(0.013, 0.013, 0.13, d, x, 0.055, z, 10));
    return g; } },
  fence: { name: 'Fence', color: '#ffffff', make(c) {
    const m = mat(c), g = group(box(0.32, 0.01, 0.006, m, 0, 0.03, 0), box(0.32, 0.01, 0.006, m, 0, 0.065, 0));
    for (let i = 0; i < 8; i++) { const x = (i - 3.5) * 0.042, t = cone(0.013, 0.014, m, x, 0.097, 0.004, 4); t.rotation.y = PI / 4; t.scale.z = 0.5; g.add(box(0.018, 0.09, 0.008, m, x, 0.045, 0.004), t); }
    return g; } },
  rock: { name: 'Rock', color: '#8b8f97', make(c) {
    const g = new THREE.IcosahedronGeometry(0.1, 1), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.18 * sin(x * 47 + z * 31) * cos(y * 39); p.setXYZ(i, x * k * 1.25, Math.max(0, y * k * 0.62 + 0.03), z * k); }
    g.computeVertexNormals(); return group(new THREE.Mesh(g, mat(c))); } },
  star: { name: 'Star', color: '#ffc928', make(c) {
    const s = new THREE.Shape(Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 0.03 : 0.065; return new THREE.Vector2(sin(i * PI / 5) * r, cos(i * PI / 5) * r + 0.055); }));
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelThickness: 0.008, bevelSize: 0.005, bevelSegments: 2 }); g.translate(0, 0, -0.006); return group(new THREE.Mesh(g, mat(c, { emissive: c, emissiveIntensity: 0.25, roughness: 0.35, metalness: 0.3 }))); } },
};

/** A photo printed on a white card that stands up, the same on both sides. */
export function photoCard(img) {
  const wide = img.width >= img.height, w = wide ? 0.5 : 0.5 * img.width / img.height, h = wide ? 0.5 * img.height / img.width : 0.5, edge = 0.018;
  const map = new THREE.Texture(img); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; map.needsUpdate = true;
  const g = group(box(w + edge * 2, h + edge * 2, 0.012, mat('#ffffff'), 0, h / 2 + edge, 0)), pic = new THREE.MeshStandardMaterial({ map, roughness: 0.6 });
  for (const s of [0, PI]) { const p = mesh(new THREE.PlaneGeometry(w, h), pic, 0, h / 2 + edge, s ? -0.0065 : 0.0065); p.rotation.y = s; g.add(p); }
  return g;
}
