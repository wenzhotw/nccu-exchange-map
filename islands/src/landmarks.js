// Cartoon landmarks, one per country. Units: world units (~1 degree), ground at y = 0,
// the model's front faces +z (towards the default camera).
import * as THREE from 'three';
import { Kit, rng } from './kit.js';

const TAU = Math.PI * 2;

function jitterGeo(g, amt, seed, keepTop = true) {
  const r = rng(seed);
  const pos = g.attributes.position;
  const map = new Map();
  for (let i = 0; i < pos.count; i++) {
    const key = `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
    if (!map.has(key)) map.set(key, [(r() - 0.5) * amt, (r() - 0.5) * amt * 0.6, (r() - 0.5) * amt]);
    const d = map.get(key);
    const y = pos.getY(i);
    const maxY = g.boundingBox ? g.boundingBox.max.y : 1e9;
    if (keepTop && Math.abs(y - maxY) < 1e-3) continue;
    pos.setXYZ(i, pos.getX(i) + d[0], y + d[1], pos.getZ(i) + d[2]);
  }
  g.computeVertexNormals();
  return g;
}

const B = {};

B.taipei101 = (k) => {
  const glass = '#5aa99c', dark = '#2f6d66', base = '#86c2b6';
  k.box(0.95, 0.45, 0.95, base);
  k.box(1.0, 0.05, 1.0, dark, 0, 0.45, 0);
  let y = 0.5;
  k.cyl(0.36, 0.4, 0.4, glass, 0, y, 0, 4, Math.PI / 4); y += 0.4;
  for (let i = 0; i < 8; i++) {
    k.cyl(0.41, 0.3, 0.36, glass, 0, y, 0, 4, Math.PI / 4);
    k.cyl(0.42, 0.42, 0.035, dark, 0, y + 0.325, 0, 4, Math.PI / 4);
    y += 0.36;
  }
  k.cyl(0.22, 0.27, 0.3, glass, 0, y, 0, 4, Math.PI / 4); y += 0.3;
  k.cyl(0.13, 0.17, 0.25, dark, 0, y, 0, 8); y += 0.25;
  k.cyl(0.018, 0.04, 0.95, '#e6ecec', 0, y, 0, 6);
};

B.fuji = (k) => {
  const R = 2.15, H = 2.35, rt = 0.24;
  k.add(new THREE.CylinderGeometry(rt, R, H, 22, 1), '#6f8fbd', 0, H / 2, 0);
  // snow cap hugging the slope, jagged lower edge
  const seg = 22, ys = 1.25;
  const snow = new THREE.CylinderGeometry(rt + 0.02, 1, 1, seg, 1);
  const pos = snow.attributes.position;
  const rAt = (y) => R - (R - rt) * (y / H) + 0.025;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const ang = Math.atan2(z, x);
    let ny;
    if (y > 0) ny = H + 0.01;
    else {
      const step = Math.round((ang + Math.PI) / (TAU / seg));
      ny = ys - (step % 2 ? 0.32 : 0) - (step % 3 === 0 ? 0.12 : 0);
    }
    const rr = Math.hypot(x, z) < 1e-4 ? 0 : rAt(ny);
    const a = Math.atan2(z, x);
    pos.setXYZ(i, Math.cos(a) * rr, ny, Math.sin(a) * rr);
  }
  snow.computeVertexNormals();
  k.add(snow, '#fbfdff');
  // torii gate at the foot
  const red = '#d9473c';
  const tx = 0.95, tz = 2.05;
  k.cyl(0.035, 0.04, 0.56, red, tx - 0.24, 0, tz, 8);
  k.cyl(0.035, 0.04, 0.56, red, tx + 0.24, 0, tz, 8);
  k.box(0.66, 0.05, 0.06, red, tx, 0.4, tz);
  k.box(0.78, 0.06, 0.09, '#2e2a29', tx, 0.54, tz);
};

B.namsan = (k) => {
  k.dome(1.0, '#6caa5a', 0, 0, 0, 18, 0.42);
  const t = 0.4;
  k.cyl(0.07, 0.12, 2.0, '#ecebe6', 0, t, 0, 10);
  k.cyl(0.27, 0.18, 0.12, '#d4d9de', 0, t + 1.7, 0, 16);
  k.cyl(0.28, 0.28, 0.2, '#6d8599', 0, t + 1.82, 0, 16);
  k.cyl(0.21, 0.28, 0.1, '#ecebe6', 0, t + 2.02, 0, 16);
  k.cyl(0.045, 0.06, 0.5, '#ecebe6', 0, t + 2.12, 0, 8);
  for (let i = 0; i < 5; i++) k.cyl(0.026, 0.026, 0.12, i % 2 ? '#ffffff' : '#e2463c', 0, t + 2.62 + i * 0.12, 0, 6);
  k.box(0.5, 0.18, 0.3, '#dfe3e6', 0.35, t - 0.05, 0.2);
};

B.boc = (k) => {
  const glass = '#3f6f9e', frame = '#eef3f7';
  k.box(1.0, 0.22, 1.0, '#cfd6dd');
  const y0 = 0.22, s = 0.36;
  // four triangular shafts of different heights (plan split by the diagonals)
  const corners = [[-s, -s], [s, -s], [s, s], [-s, s]];
  const hs = [3.6, 2.9, 2.2, 1.5];
  for (let q = 0; q < 4; q++) {
    const a = corners[q], b = corners[(q + 1) % 4];
    const shape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(a[0], -a[1]), new THREE.Vector2(b[0], -b[1])]);
    const g = new THREE.ExtrudeGeometry(shape, { depth: hs[q], bevelEnabled: false });
    k.add(g, glass, 0, y0, 0, -Math.PI / 2, 0, 0);
  }
  // white bracing
  for (const [ax, az, bx, bz] of [[-s, s, s, s], [s, s, s, -s], [s, -s, -s, -s], [-s, -s, -s, s]]) {
    for (let j = 0; j < 3; j++) {
      const ya = y0 + j * 0.5, yb = ya + 0.5;
      k.beam([ax * 1.01, ya, az * 1.01], [bx * 1.01, yb, bz * 1.01], 0.018, frame, 4);
      k.beam([bx * 1.01, ya, bz * 1.01], [ax * 1.01, yb, az * 1.01], 0.018, frame, 4);
    }
  }
  k.cyl(0.015, 0.02, 0.6, '#dfe4e8', -0.08, y0 + 3.6, 0.1, 6);
  k.cyl(0.015, 0.02, 0.5, '#dfe4e8', 0.06, y0 + 3.6, 0.16, 6);
};

B.onepillar = (k) => {
  k.cyl(1.0, 1.04, 0.05, '#c7b48c', 0, -0.01, 0, 4, Math.PI / 4);
  k.cyl(0.92, 0.92, 0.06, '#69b3d2', 0, 0, 0, 4, Math.PI / 4);
  for (const [x, z] of [[0.45, 0.3], [-0.4, 0.45], [0.35, -0.45], [-0.5, -0.25], [0.15, 0.55]]) k.cyl(0.09, 0.09, 0.02, '#5fa955', x, 0.06, z, 10);
  k.cyl(0.03, 0.03, 0.05, '#f08aa8', 0.45, 0.08, 0.3, 6);
  k.cyl(0.11, 0.13, 0.55, '#b5ad9f', 0, 0, 0, 10);
  k.box(0.62, 0.06, 0.62, '#6d3a2c', 0, 0.55, 0);
  k.box(0.42, 0.26, 0.42, '#b0463a', 0, 0.61, 0);
  k.pyramid(0.86, 0.3, 0.86, '#4c3a31', 0, 0.86, 0);
  k.cyl(0.03, 0.05, 0.12, '#d9b44e', 0, 1.14, 0, 6);
  k.ramp([0, 0.06, 0.95], [0, 0.56, 0.32], 0.2, 0.05, '#c7b48c');
};

B.watarun = (k) => {
  const w = '#f2ece0', acc = '#e2a24b', tl = '#5fa7a0';
  k.box(1.7, 0.12, 1.7, '#d6c9ae');
  k.box(1.3, 0.15, 1.3, w, 0, 0.12, 0);
  k.box(0.95, 0.15, 0.95, w, 0, 0.27, 0);
  const prof = [[0.42, 0], [0.4, 0.28], [0.33, 0.31], [0.32, 0.6], [0.27, 0.63], [0.26, 0.95], [0.2, 0.98], [0.19, 1.3], [0.14, 1.33], [0.12, 1.6], [0.07, 1.66], [0.05, 1.95], [0, 2.35]];
  k.lathe(prof, w, 0, 0.42, 0, 12, 1.15);
  for (const [r, y] of [[0.46, 0.36], [0.37, 0.72], [0.3, 1.1], [0.22, 1.48]]) k.torus(r, 0.025, y > 1 ? tl : acc, 0, 0.42 + y, 0);
  for (const [x, z] of [[0.62, 0.62], [-0.62, 0.62], [0.62, -0.62], [-0.62, -0.62]]) {
    k.lathe(prof, w, x, 0.12, z, 10, 0.42);
    k.torus(0.15, 0.015, acc, x, 0.25, z);
  }
};

B.petronas = (k) => {
  const c = '#cdd6e0', d = '#9aa8b6';
  k.box(1.7, 0.2, 0.8, '#d9d3c9');
  const tower = (x) => {
    let y = 0.2;
    for (const [r, h] of [[0.31, 1.2], [0.28, 0.8], [0.25, 0.6], [0.21, 0.5], [0.17, 0.4], [0.13, 0.3], [0.09, 0.25]]) {
      k.cyl(r, r, h, c, x, y, 0, 16);
      k.cyl(r + 0.015, r + 0.015, 0.03, d, x, y + h - 0.03, 0, 16);
      y += h;
    }
    k.cyl(0.025, 0.07, 0.85, c, x, y, 0, 8);
  };
  tower(-0.42); tower(0.42);
  k.box(0.56, 0.08, 0.12, d, 0, 1.55, 0);
  k.beam([-0.22, 1.2, 0], [-0.05, 1.55, 0], 0.025, d);
  k.beam([0.22, 1.2, 0], [0.05, 1.55, 0], 0.025, d);
};

B.mbs = (k) => {
  const t = '#c9d6df', g = '#83abc4';
  for (const x of [-0.62, 0, 0.62]) {
    k.box(0.3, 2.25, 0.5, t, x, 0, 0);
    k.box(0.31, 2.25, 0.02, g, x, 0, 0.255);
    k.box(0.31, 2.25, 0.02, g, x, 0, -0.255);
  }
  k.add(new THREE.CylinderGeometry(0.2, 0.2, 2.4, 3), '#f3f5f6', 0.2, 2.35, 0, 0, 0, Math.PI / 2, 1, 1, 1.05);
  k.box(1.9, 0.04, 0.24, '#5faf6b', 0.15, 2.42, 0);
  k.box(0.55, 0.03, 0.2, '#56b9e3', 1.05, 2.42, 0);
  k.box(2.0, 0.12, 0.7, '#e7e9ea', 0, 0, 0);
};

B.borobudur = (k) => {
  const st = '#918777', st2 = '#a59b8b';
  let y = 0;
  [[1.9, 0.13], [1.66, 0.13], [1.44, 0.13], [1.23, 0.13], [1.03, 0.13]].forEach(([w, h], i) => {
    k.box(w, h, w, i % 2 ? st : st2, 0, y, 0); y += h;
  });
  const bell = [[0, 0], [0.6, 0], [0.62, 0.1], [0.56, 0.45], [0.4, 0.75], [0.18, 0.92], [0.12, 1.0], [0.1, 1.25], [0.04, 1.5], [0, 1.6]];
  for (const [r, n] of [[0.72, 12], [0.53, 9], [0.34, 6]]) {
    k.cyl(r + 0.1, r + 0.14, 0.09, st2, 0, y, 0, 20);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      k.lathe(bell, st, Math.cos(a) * r, y + 0.09, Math.sin(a) * r, 8, 0.1);
    }
    y += 0.11;
  }
  k.lathe(bell, st, 0, y, 0, 12, 0.3);
};

B.chocolate = (k) => {
  const hills = [[0, 0, 0.4], [0.68, 0.24, 0.32], [-0.62, 0.33, 0.34], [0.24, -0.66, 0.3], [-0.44, -0.52, 0.32], [0.6, -0.42, 0.27], [-0.08, 0.72, 0.29], [0.86, 0.62, 0.21], [-0.88, -0.08, 0.24], [0.3, 0.42, 0.2]];
  hills.forEach(([x, z, r], i) => {
    k.sphere(r, i % 3 ? '#8a5a34' : '#7a4c2b', x, 0, z, 12, 8, 0.95);
  });
};

B.taj = (k) => {
  const w = '#f7f4ee', w2 = '#e6e0d3', gold = '#d8b45a';
  k.box(2.3, 0.16, 2.0, w2);
  k.cyl(0.62, 0.62, 0.62, w, 0, 0.16, 0, 8, Math.PI / 8);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    k.add(new THREE.BoxGeometry(0.3, 0.42, 0.02), '#d8cfbf', Math.sin(a) * 0.575, 0.38, Math.cos(a) * 0.575, 0, a, 0);
  }
  k.cyl(0.3, 0.3, 0.18, w, 0, 0.78, 0, 16);
  const onion = [[0, 0], [0.75, 0], [1, 0.25], [1.05, 0.55], [0.8, 1.0], [0.36, 1.4], [0.08, 1.75], [0, 1.95]];
  k.lathe(onion, w, 0, 0.96, 0, 16, 0.4);
  k.cyl(0.012, 0.012, 0.22, gold, 0, 1.73, 0, 6);
  for (const [x, z] of [[0.38, 0.38], [-0.38, 0.38], [0.38, -0.38], [-0.38, -0.38]]) {
    k.cyl(0.08, 0.08, 0.12, w, x, 0.78, z, 8);
    k.dome(0.09, w, x, 0.9, z, 10, 1.1);
  }
  for (const [x, z] of [[1.0, 0.85], [-1.0, 0.85], [1.0, -0.85], [-1.0, -0.85]]) {
    k.cyl(0.055, 0.07, 1.15, w, x, 0.16, z, 10);
    k.cyl(0.09, 0.09, 0.03, w2, x, 0.55, z, 10);
    k.cyl(0.09, 0.09, 0.03, w2, x, 0.95, z, 10);
    k.dome(0.075, w, x, 1.31, z, 10, 1.2);
  }
};

B.hagia = (k) => {
  const wall = '#dca089', roof = '#8c9eb2', min = '#efe9dd';
  k.box(1.6, 0.55, 1.35, wall);
  k.box(1.08, 0.3, 1.08, wall, 0, 0.55, 0);
  k.cyl(0.5, 0.5, 0.12, wall, 0, 0.85, 0, 20);
  k.dome(0.52, roof, 0, 0.97, 0, 20, 0.72);
  for (const s of [1, -1]) {
    k.add(new THREE.SphereGeometry(0.4, 14, 5, Math.PI / 2, Math.PI, 0, Math.PI / 2), roof, 0, 0.85, s * 0.5, 0, -s * Math.PI / 2, 0, 1, 0.8, 1);
  }
  for (const [x, z] of [[0.95, 0.82], [-0.95, 0.82], [0.95, -0.82], [-0.95, -0.82]]) {
    k.cyl(0.045, 0.055, 1.9, min, x, 0, z, 10);
    k.cyl(0.075, 0.075, 0.04, min, x, 1.35, z, 10);
    k.cone(0.065, 0.36, roof, x, 1.9, z, 10);
  }
};

B.bigben = (k) => {
  const stone = '#dcc58c', slate = '#4e5b6c', gold = '#e2b64e';
  k.box(0.7, 0.12, 0.7, '#c9b27a');
  k.box(0.48, 2.2, 0.48, stone, 0, 0.12, 0);
  for (let i = 1; i < 5; i++) k.box(0.5, 0.04, 0.5, '#c4ac72', 0, 0.12 + i * 0.44, 0);
  k.box(0.58, 0.56, 0.58, stone, 0, 2.32, 0);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    const cx = Math.sin(a) * 0.3, cz = Math.cos(a) * 0.3;
    k.add(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 20), '#faf6e8', cx, 2.6, cz, Math.PI / 2, a, 0);
    k.add(new THREE.BoxGeometry(0.02, 0.15, 0.01), '#2b2b2b', cx * 1.04, 2.64, cz * 1.04, 0, a, 0);
    k.add(new THREE.BoxGeometry(0.1, 0.02, 0.01), '#2b2b2b', cx * 1.04 + Math.cos(a) * 0.04, 2.6, cz * 1.04 - Math.sin(a) * 0.04, 0, a, 0);
  }
  for (const [x, z] of [[0.29, 0.29], [-0.29, 0.29], [0.29, -0.29], [-0.29, -0.29]]) k.cone(0.05, 0.28, slate, x, 2.88, z, 6);
  k.box(0.46, 0.3, 0.46, stone, 0, 2.88, 0);
  k.pyramid(0.52, 0.78, 0.52, slate, 0, 3.18, 0);
  k.cyl(0.012, 0.02, 0.24, gold, 0, 3.96, 0, 6);
};

B.roundtower = (k) => {
  k.cyl(0.19, 0.24, 2.0, '#a8a198', 0, 0, 0, 12);
  k.cone(0.23, 0.55, '#8d867c', 0, 2.0, 0, 12);
  k.box(0.08, 0.16, 0.02, '#4a3f36', 0, 0.55, 0.22);
  const c = '#9c958c';
  k.box(0.06, 0.48, 0.06, c, 0.48, 0, 0.32);
  k.box(0.26, 0.06, 0.06, c, 0.48, 0.32, 0.32);
  k.torus(0.075, 0.016, c, 0.48, 0.35, 0.32, 0);
  for (const [x, z, r] of [[-0.42, 0.3, 0.09], [-0.3, -0.42, 0.07], [0.35, -0.38, 0.08]]) k.sphere(r, '#b3ada5', x, 0.02, z, 8, 6, 0.7);
};

B.eiffel = (k) => {
  const c = '#7e5b43', c2 = '#664633';
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    k.beam([sx * 0.78, 0, sz * 0.78], [sx * 0.3, 1.15, sz * 0.3], 0.085, c, 4);
    k.beam([sx * 0.62, 0, sz * 0.62], [sx * 0.3, 0.75, sz * 0.3], 0.035, c2, 4);
  }
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    k.add(new THREE.TorusGeometry(0.5, 0.035, 5, 14, Math.PI), c2, Math.sin(a) * 0.55, 0.02, Math.cos(a) * 0.55, 0, a, 0, 1, 1.1, 1);
  }
  k.box(1.0, 0.09, 1.0, c2, 0, 1.1, 0);
  k.cyl(0.2, 0.45, 1.25, c, 0, 1.19, 0, 4, Math.PI / 4);
  k.box(0.44, 0.07, 0.44, c2, 0, 2.42, 0);
  k.cyl(0.045, 0.19, 1.7, c, 0, 2.49, 0, 4, Math.PI / 4);
  k.box(0.13, 0.09, 0.13, c2, 0, 4.16, 0);
  k.cyl(0.012, 0.02, 0.35, '#dcd3c7', 0, 4.25, 0, 6);
};

B.sagrada = (k) => {
  const s = '#d1b791', s2 = '#b99d77';
  k.box(1.3, 0.7, 0.6, s2);
  k.gable(0.62, 0.35, 1.32, s, 0, 0.7, 0, Math.PI / 2);
  const tips = ['#e8c64e', '#e0705a', '#5fa7c9', '#7cbf63'];
  const spires = [[-0.45, 0.32, 2.0], [-0.15, 0.32, 2.3], [0.15, 0.32, 2.3], [0.45, 0.32, 2.0], [-0.45, -0.32, 1.8], [-0.15, -0.32, 2.1], [0.15, -0.32, 2.1], [0.45, -0.32, 1.8], [0, 0, 3.1], [0.22, 0, 2.6], [-0.22, 0, 2.6]];
  spires.forEach(([x, z, h], i) => {
    k.cyl(0.035, 0.11, h, i > 7 ? '#d8c7a6' : s, x, 0.4, z, 8);
    k.sphere(0.06, tips[i % 4], x, 0.4 + h, z, 8, 6);
  });
};

B.atomium = (k) => {
  const a = 0.86, cy = 1.5, col = '#d9dfe6';
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 1, 1).normalize(), new THREE.Vector3(0, 1, 0));
  const verts = [];
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
    const v = new THREE.Vector3(x * a / 2, y * a / 2, z * a / 2).applyQuaternion(q);
    verts.push([v.x, v.y + cy, v.z]);
  }
  const ctr = [0, cy, 0];
  verts.forEach((v) => k.sphere(0.155, col, v[0], v[1], v[2], 12, 8));
  k.sphere(0.165, col, 0, cy, 0, 12, 8);
  for (let i = 0; i < 8; i++) {
    for (let j = i + 1; j < 8; j++) {
      const d = Math.hypot(verts[i][0] - verts[j][0], verts[i][1] - verts[j][1], verts[i][2] - verts[j][2]);
      if (Math.abs(d - a) < 1e-3) k.beam(verts[i], verts[j], 0.032, '#b9c2cc', 6);
    }
    k.beam(verts[i], ctr, 0.032, '#b9c2cc', 6);
  }
  const low = verts.reduce((m, v) => (v[1] < m[1] ? v : m));
  k.beam(low, [low[0], 0, low[2]], 0.05, '#b9c2cc', 8);
  for (let i = 0; i < 3; i++) {
    const ang = (i / 3) * TAU;
    k.beam([Math.cos(ang) * 0.55, 0, Math.sin(ang) * 0.55], [Math.cos(ang) * 0.3, 1.05, Math.sin(ang) * 0.3], 0.04, '#b9c2cc', 6);
  }
};

B.windmill = (k, anim) => {
  k.cyl(0.33, 0.35, 0.12, '#8a7a66');
  k.cyl(0.19, 0.3, 1.0, '#5e564d', 0, 0.12, 0, 8);
  k.box(0.1, 0.2, 0.02, '#c9b28a', 0, 0.12, 0.3);
  k.torus(0.31, 0.02, '#4a433c', 0, 0.45, 0);
  k.add(new THREE.SphereGeometry(0.22, 10, 6, 0, TAU, 0, Math.PI / 2), '#3d3833', 0, 1.1, 0, 0, 0, 0, 1, 0.9, 1.25);
  const tulips = ['#e2463c', '#f2c94c', '#ef8fb5', '#f08a3c'];
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 7; i++) {
      k.box(0.07, 0.07, 0.07, tulips[row], -0.15 + i * 0.12 + 0.35, 0, -0.55 + row * 0.16 + 0.75);
    }
  }
  const bl = new Kit();
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    const ca = Math.cos(a), sa = Math.sin(a);
    bl.add(new THREE.BoxGeometry(0.035, 0.62, 0.02), '#f4efe6', -sa * 0.33, ca * 0.33, 0, 0, 0, a);
    bl.add(new THREE.BoxGeometry(0.11, 0.5, 0.012), i % 2 ? '#d4473d' : '#efe7da', -sa * 0.38 + ca * 0.06, ca * 0.38 + sa * 0.06, 0, 0, 0, a);
  }
  bl.cyl(0.04, 0.04, 0.06, '#2f2b27', 0, -0.03, 0, 8);
  anim.spin = { geo: bl.geo(), pos: [0, 1.0, 0.3], speed: 1.4 };
};

B.neuschwanstein = (k) => {
  k.cyl(0.85, 1.2, 0.42, '#8d9378', 0, 0, 0, 12);
  const wall = '#f3f0ea', roof = '#5a6f8d', y = 0.42;
  k.box(0.95, 0.72, 0.36, wall, 0, y, -0.12);
  k.gable(0.38, 0.34, 0.97, roof, 0, y + 0.72, -0.12, Math.PI / 2);
  k.windows(5, 2, 0.06, 0.1, -0.36, y + 0.2, 0.065, 0.18, 0.28, '#5d6e86');
  for (const [x, z, r, h] of [[-0.52, 0.15, 0.13, 1.28], [0.48, 0.2, 0.11, 1.05], [0.12, 0.26, 0.09, 1.5], [-0.18, 0.22, 0.07, 1.72], [0.5, -0.28, 0.12, 0.95], [-0.15, -0.38, 0.1, 1.15]]) {
    k.cyl(r, r, h, wall, x, y, z, 12);
    k.cone(r * 1.28, r * 3.1, roof, x, y + h, z, 12);
  }
  k.box(0.5, 0.36, 0.3, '#d9b9a0', 0.12, y, 0.32);
  k.gable(0.32, 0.18, 0.5, roof, 0.12, y + 0.36, 0.32, Math.PI / 2);
};

B.nyhavn = (k) => {
  k.box(0.38, 0.02, 2.0, '#5aa9d6');
  const cols = ['#f2c94c', '#e2563f', '#4a90c2', '#f09a3e', '#6fb36a', '#efe7d6', '#d1557a', '#7fc4c0'];
  let n = 0;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const z = -0.84 + i * 0.28, h = 0.4 + ((i * 7 + (side > 0 ? 3 : 0)) % 4) * 0.07;
      const x = side * 0.44, col = cols[n++ % cols.length];
      k.box(0.42, h, 0.25, col, x, 0, z);
      k.gable(0.25, 0.16, 0.42, '#9c4a3a', x, h, z, Math.PI / 2);
      k.windows(1, 2, 0.06, 0.08, 0, 0.12, side < 0 ? 0.215 : 0.215, 0, 0.14, '#fbf7ee', side < 0 ? Math.PI / 2 : -Math.PI / 2);
      k.add(new THREE.BoxGeometry(0.02, 0.08, 0.06), '#fbf7ee', x - side * 0.215, 0.26, z);
    }
  }
  k.box(0.14, 0.06, 0.34, '#8b5a3c', 0, 0.02, 0.3);
  k.cyl(0.01, 0.01, 0.45, '#5b4636', 0, 0.06, 0.3, 4);
};

B.stave = (k) => {
  const wood = '#4b3428', roof = '#35261d';
  k.box(0.62, 0.34, 0.62, wood);
  k.pyramid(0.98, 0.24, 0.98, roof, 0, 0.34, 0);
  k.box(0.46, 0.3, 0.46, wood, 0, 0.48, 0);
  k.pyramid(0.72, 0.24, 0.72, roof, 0, 0.78, 0);
  k.box(0.32, 0.28, 0.32, wood, 0, 0.92, 0);
  k.pyramid(0.5, 0.24, 0.5, roof, 0, 1.2, 0);
  k.box(0.17, 0.24, 0.17, wood, 0, 1.34, 0);
  k.pyramid(0.25, 0.58, 0.25, roof, 0, 1.58, 0);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    k.add(new THREE.ConeGeometry(0.03, 0.2, 5), '#2a1d16', Math.sin(a) * 0.2, 1.36, Math.cos(a) * 0.2, Math.cos(a) * 0.9, 0, -Math.sin(a) * 0.9);
  }
};

B.stadshuset = (k) => {
  const brick = '#ab4a31', gold = '#e3b84a';
  k.box(1.55, 0.5, 0.9, brick, -0.1, 0, -0.1);
  k.box(1.57, 0.05, 0.92, '#7c3624', -0.1, 0.5, -0.1);
  k.box(0.55, 0.12, 0.4, '#5f9e86', -0.4, 0.55, -0.1);
  k.windows(6, 2, 0.07, 0.1, -0.7, 0.12, 0.36, 0.24, 0.2, '#f1e2c2');
  k.box(0.36, 1.9, 0.36, brick, 0.52, 0, 0.22);
  k.box(0.3, 0.26, 0.3, '#cdc6b9', 0.52, 1.9, 0.22);
  k.cyl(0.11, 0.16, 0.3, '#5f9e86', 0.52, 2.16, 0.22, 8);
  k.cyl(0.012, 0.012, 0.42, gold, 0.52, 2.46, 0.22, 6);
  for (let i = 0; i < 3; i++) k.torus(0.05, 0.013, gold, 0.52, 2.56 + i * 0.1, 0.22, Math.PI / 2, i * 0.6);
};

B.helsinki = (k) => {
  const w = '#f4f3ee', g = '#5aa58c', gold = '#e2b64e';
  k.box(1.7, 0.12, 1.7, '#d9d4c8');
  k.box(1.45, 0.12, 1.45, '#e6e1d6', 0, 0.12, 0);
  k.box(1.05, 0.5, 0.45, w, 0, 0.24, 0);
  k.box(0.45, 0.5, 1.05, w, 0, 0.24, 0);
  for (let i = 0; i < 6; i++) k.cyl(0.028, 0.028, 0.42, w, -0.2 + i * 0.08, 0.24, 0.56, 8);
  k.gable(0.46, 0.18, 0.12, w, 0, 0.66, 0.56);
  k.cyl(0.28, 0.28, 0.34, w, 0, 0.74, 0, 16);
  k.dome(0.3, g, 0, 1.08, 0, 16, 1.15);
  k.cyl(0.05, 0.05, 0.12, w, 0, 1.42, 0, 8);
  k.sphere(0.05, gold, 0, 1.6, 0, 8, 6);
  for (const [x, z] of [[0.33, 0.33], [-0.33, 0.33], [0.33, -0.33], [-0.33, -0.33]]) {
    k.cyl(0.08, 0.08, 0.18, w, x, 0.74, z, 10);
    k.dome(0.09, g, x, 0.92, z, 10, 1.25);
  }
};

B.trakai = (k) => {
  k.cyl(1.15, 1.15, 0.03, '#5aa9d6', 0, 0, 0, 26);
  k.cyl(0.72, 0.78, 0.08, '#7cb65e', 0, 0, 0, 16);
  const brick = '#b5523b', roof = '#9a372a', y = 0.08;
  for (const [x, z, w, d] of [[0, 0.4, 0.84, 0.08], [0, -0.4, 0.84, 0.08], [0.4, 0, 0.08, 0.84], [-0.4, 0, 0.08, 0.84]]) k.box(w, 0.3, d, brick, x, y, z);
  for (const [x, z] of [[0.4, 0.4], [-0.4, 0.4], [0.4, -0.4], [-0.4, -0.4]]) {
    k.cyl(0.1, 0.1, 0.45, brick, x, y, z, 12);
    k.cone(0.13, 0.25, roof, x, y + 0.45, z, 12);
  }
  k.box(0.3, 0.9, 0.3, brick, 0.08, y, -0.12);
  k.pyramid(0.38, 0.36, 0.38, roof, 0.08, y + 0.9, -0.12);
  k.box(0.13, 0.04, 0.55, '#8a6a4a', 0, 0.06, 0.82);
};

B.pkin = (k) => {
  const c = '#dccfb8', c2 = '#c4b79e';
  k.box(1.6, 0.45, 0.7, c2);
  k.box(0.92, 0.9, 0.72, c);
  k.box(0.62, 0.9, 0.56, c, 0, 0.9, 0);
  k.box(0.47, 0.6, 0.47, c, 0, 1.8, 0);
  k.box(0.35, 0.5, 0.35, c, 0, 2.4, 0);
  k.box(0.25, 0.35, 0.25, c, 0, 2.9, 0);
  for (const [x, z, y] of [[0.42, 0.32, 0.9], [-0.42, 0.32, 0.9], [0.42, -0.32, 0.9], [-0.42, -0.32, 0.9], [0.28, 0.25, 1.8], [-0.28, 0.25, 1.8], [0.28, -0.25, 1.8], [-0.28, -0.25, 1.8]]) k.cone(0.04, 0.2, c2, x, y, z, 6);
  k.windows(3, 6, 0.05, 0.08, -0.15, 0.95, 0.285, 0.15, 0.16, '#8c7f6b');
  k.cone(0.12, 0.55, c2, 0, 3.25, 0, 8);
  k.cyl(0.012, 0.02, 0.6, '#d0d0d0', 0, 3.75, 0, 6);
};

B.tyn = (k) => {
  const wall = '#ebe2cf', dark = '#3d4148', gold = '#e0b84c';
  k.box(0.62, 0.55, 1.0, wall, 0, 0, -0.12);
  k.gable(0.62, 0.52, 1.0, '#5a5f68', 0, 0.55, -0.12);
  k.gable(0.48, 0.42, 0.1, wall, 0, 0.55, 0.38);
  for (const x of [-0.23, 0.23]) {
    k.box(0.25, 1.2, 0.25, wall, x, 0, 0.46);
    k.pyramid(0.3, 1.15, 0.3, dark, x, 1.2, 0.46);
    k.sphere(0.035, gold, x, 2.37, 0.46, 8, 6);
    for (const [dx, dz] of [[0.14, 0.14], [-0.14, 0.14], [0.14, -0.14], [-0.14, -0.14]]) {
      k.cone(0.035, 0.38, dark, x + dx, 1.2, 0.46 + dz, 6);
      k.sphere(0.02, gold, x + dx, 1.6, 0.46 + dz, 6, 4);
    }
  }
};

B.schonbrunn = (k) => {
  const y = '#f1c14d', roof = '#7a8d84';
  k.box(2.3, 0.48, 0.45, y, 0, 0, -0.35);
  k.box(0.62, 0.62, 0.56, y, 0, 0, -0.3);
  k.box(2.32, 0.07, 0.47, roof, 0, 0.48, -0.35);
  k.box(0.64, 0.08, 0.58, roof, 0, 0.62, -0.3);
  for (const s of [-1, 1]) k.box(0.32, 0.44, 0.62, y, s * 1.0, 0, 0.05);
  k.windows(9, 2, 0.06, 0.1, -1.0, 0.1, -0.12, 0.25, 0.2, '#fbf5e6');
  k.box(1.6, 0.02, 0.75, '#7fbf6a', 0, 0, 0.62);
  k.box(0.12, 0.022, 0.75, '#e9dcc0', 0, 0, 0.62);
  k.box(1.6, 0.022, 0.1, '#e9dcc0', 0, 0, 0.62);
  k.cyl(0.14, 0.15, 0.05, '#e9dcc0', 0, 0, 0.62, 14);
  k.cyl(0.1, 0.1, 0.055, '#78c2dd', 0, 0.01, 0.62, 14);
};

B.parliament = (k) => {
  const w = '#f0e8d9', red = '#b5443a';
  k.box(2.9, 0.02, 0.42, '#5aa9d6', 0, 0, 0.78);
  k.box(2.4, 0.42, 0.55, w);
  k.gable(0.55, 0.3, 2.4, red, 0, 0.42, 0, Math.PI / 2);
  for (const x of [-0.95, -0.6, 0.6, 0.95]) {
    k.box(0.22, 0.55, 0.6, w, x, 0, 0);
    k.pyramid(0.26, 0.3, 0.26, red, x, 0.55, 0.1);
  }
  for (let i = 0; i < 9; i++) k.cone(0.025, 0.24, w, -1.1 + i * 0.275, 0.42, 0.28, 6);
  k.cyl(0.26, 0.28, 0.36, w, 0, 0.42, 0, 16);
  k.lathe([[0, 0], [0.3, 0], [0.31, 0.12], [0.26, 0.35], [0.15, 0.52], [0.05, 0.62], [0, 0.68]], red, 0, 0.78, 0, 16);
  k.cyl(0.012, 0.03, 0.42, w, 0, 1.44, 0, 6);
  k.windows(10, 1, 0.06, 0.12, -1.1, 0.15, 0.285, 0.245, 0, '#8d7d66');
};

B.matterhorn = (k) => {
  const g = new THREE.ConeGeometry(1.42, 3.15, 6, 4);
  g.computeBoundingBox();
  jitterGeo(g, 0.22, 73);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) + 1.575;
    pos.setX(i, pos.getX(i) - Math.max(0, y / 3.15) ** 1.6 * 0.38);
  }
  g.computeVertexNormals();
  k.addShaded(g, (x, y) => (y > 0.25 ? '#fbfdff' : y > -0.35 ? '#c9cdd4' : '#8b919a'), 0, 1.575, 0);
  for (const [x, z, r] of [[1.0, 0.75, 0.55], [-1.05, 0.6, 0.5], [0.3, 1.15, 0.42]]) k.dome(r, '#7fae62', x, 0, z, 10, 0.45);
  k.box(0.26, 0.17, 0.2, '#8a5a3b', 0.95, 0.18, 1.1);
  k.gable(0.32, 0.14, 0.26, '#5a3b2a', 0.95, 0.35, 1.1);
};

B.vaduz = (k) => {
  k.cyl(0.55, 0.86, 0.5, '#7f8c6a', 0, 0, 0, 10);
  const w = '#f1ede4', r = '#9a4a34', y = 0.5;
  k.box(0.72, 0.34, 0.42, w, 0, y, 0);
  k.gable(0.42, 0.22, 0.72, r, 0, y + 0.34, 0, Math.PI / 2);
  k.box(0.26, 0.62, 0.26, w, -0.22, y, -0.06);
  k.pyramid(0.3, 0.3, 0.3, r, -0.22, y + 0.62, -0.06);
  k.cyl(0.16, 0.18, 0.36, '#e9e4d9', 0.34, y, 0.16, 12);
  k.cone(0.2, 0.2, r, 0.34, y + 0.36, 0.16, 12);
};

B.pisa = (k) => {
  const m = '#f5f2eb', m2 = '#dfd8ca';
  k.cyl(0.62, 0.65, 0.04, '#8fc070');
  const t = new Kit();
  t.cyl(0.32, 0.34, 0.4, m, 0, 0, 0, 18);
  for (let i = 0; i < 6; i++) {
    t.cyl(0.3, 0.3, 0.32, m, 0, 0.4 + i * 0.32, 0, 18);
    t.cyl(0.335, 0.335, 0.035, m2, 0, 0.4 + (i + 1) * 0.32 - 0.035, 0, 18);
  }
  t.cyl(0.22, 0.22, 0.3, m, 0, 2.32, 0, 14);
  t.cyl(0.235, 0.235, 0.03, m2, 0, 2.62, 0, 14);
  k.addGeo(t.geo(), 0, 0.04, 0, 0, 0, -0.15);
};

B.liberty = (k) => {
  const cu = '#79b9a6', stone = '#cbc1af', gold = '#f2c14e';
  k.cyl(0.82, 0.88, 0.14, '#bdb2a0', 0, 0, 0, 11);
  k.box(0.72, 0.16, 0.72, stone, 0, 0.14, 0);
  k.cyl(0.24, 0.31, 0.9, stone, 0, 0.3, 0, 4, Math.PI / 4);
  k.box(0.42, 0.08, 0.42, '#b6ab98', 0, 1.2, 0);
  k.cyl(0.12, 0.2, 0.86, cu, 0, 1.28, 0, 10);
  k.cyl(0.1, 0.12, 0.26, cu, 0, 2.14, 0, 10);
  k.sphere(0.085, cu, 0, 2.47, 0, 10, 8);
  for (let i = 0; i < 7; i++) {
    const t = (i - 3) * 0.36;
    const d = new THREE.Vector3(Math.sin(t), Math.cos(t), -0.25).normalize();
    k.beam([d.x * 0.07, 2.5 + d.y * 0.07, d.z * 0.07], [d.x * 0.2, 2.5 + d.y * 0.2, d.z * 0.2], 0.013, cu, 4);
  }
  k.beam([0.09, 2.28, 0], [0.17, 2.78, 0.02], 0.035, cu);
  k.cyl(0.04, 0.03, 0.08, cu, 0.17, 2.76, 0.02, 8);
  k.cone(0.05, 0.13, gold, 0.17, 2.84, 0.02, 8);
  k.add(new THREE.BoxGeometry(0.1, 0.16, 0.04), cu, -0.13, 2.06, 0.07, 0.2, 0, 0.2);
};

B.cntower = (k) => {
  const c = '#dad9d3';
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    k.add(new THREE.BoxGeometry(0.06, 1.3, 0.34), c, Math.cos(a) * 0.14, 0.65, Math.sin(a) * 0.14, 0, -a, 0);
  }
  k.cyl(0.07, 0.13, 3.2, c, 0, 0, 0, 12);
  k.cyl(0.28, 0.22, 0.12, c, 0, 3.0, 0, 16);
  k.cyl(0.3, 0.3, 0.14, '#5d7c92', 0, 3.12, 0, 16);
  k.cyl(0.24, 0.3, 0.1, c, 0, 3.26, 0, 16);
  k.cyl(0.06, 0.07, 0.9, c, 0, 3.36, 0, 10);
  k.cyl(0.11, 0.09, 0.12, c, 0, 4.26, 0, 12);
  for (let i = 0; i < 5; i++) k.cyl(0.025, 0.03, 0.2, i % 2 ? '#ffffff' : '#e2463c', 0, 4.38 + i * 0.2, 0, 6);
};

B.chichen = (k) => {
  const s = '#cfbb8f', s2 = '#b9a477';
  for (let i = 0; i < 9; i++) {
    const w = 2.0 - i * 0.18;
    k.box(w, 0.14, w, i % 2 ? s : s2, 0, i * 0.14, 0);
  }
  k.box(0.52, 0.32, 0.52, s, 0, 1.26, 0);
  k.box(0.58, 0.06, 0.58, s2, 0, 1.58, 0);
  k.box(0.14, 0.2, 0.02, '#4a3d2c', 0, 1.26, 0.27);
  const st = new Kit();
  st.ramp([0, 0.04, 1.02], [0, 1.27, 0.27], 0.34, 0.05, '#a8936a');
  st.box(0.08, 0.08, 0.12, '#7d9b5a', -0.2, 0, 1.0);
  st.box(0.08, 0.08, 0.12, '#7d9b5a', 0.2, 0, 1.0);
  const sg = st.geo();
  for (let i = 0; i < 4; i++) k.addGeo(sg, 0, 0, 0, 0, i * Math.PI / 2, 0);
};

B.machupicchu = (k) => {
  const pk = new THREE.ConeGeometry(0.72, 2.3, 7, 3);
  pk.computeBoundingBox();
  jitterGeo(pk, 0.18, 11);
  k.addShaded(pk, (x, y) => (y > 0.6 ? '#4e7f44' : y > -0.2 ? '#5f9450' : '#6d9a58'), 0.25, 1.15, -0.62);
  k.add(new THREE.ConeGeometry(0.45, 1.2, 6), '#6f9c5a', -0.65, 0.6, -0.55);
  for (let i = 0; i < 5; i++) k.box(1.9 - i * 0.22, 0.12, 0.28, i % 2 ? '#86b862' : '#79ad57', -0.1, i * 0.12, 0.85 - i * 0.24);
  for (const [x, z, y] of [[-0.5, 0.35, 0.36], [-0.15, 0.2, 0.48], [0.2, 0.32, 0.36], [0.45, 0.1, 0.48], [-0.05, -0.05, 0.6]]) {
    k.box(0.2, 0.13, 0.16, '#a7a39a', x, y, z);
    k.gable(0.2, 0.12, 0.17, '#b89b5e', x, y + 0.13, z);
  }
  const ll = '#f4efe6';
  const lx = 0.62, lz = 0.85;
  k.box(0.16, 0.08, 0.07, ll, lx, 0.12, lz);
  for (const [dx, dz] of [[-0.06, -0.025], [0.06, -0.025], [-0.06, 0.025], [0.06, 0.025]]) k.box(0.025, 0.12, 0.025, ll, lx + dx, 0, lz + dz);
  k.box(0.035, 0.14, 0.035, ll, lx + 0.07, 0.18, lz);
  k.box(0.07, 0.045, 0.04, ll, lx + 0.09, 0.31, lz);
};

B.moai = (k) => {
  k.box(1.3, 0.12, 0.36, '#8d867a');
  const st = '#7b766d', dk = '#67625a';
  for (let i = 0; i < 5; i++) {
    const x = -0.5 + i * 0.25, hh = i === 2 ? 1.12 : 1.0;
    k.box(0.16, 0.3 * hh, 0.12, st, x, 0.12, 0);
    k.box(0.15, 0.32 * hh, 0.14, st, x, 0.12 + 0.3 * hh, 0);
    k.box(0.165, 0.04, 0.06, dk, x, 0.12 + 0.52 * hh, 0.06);
    k.box(0.035, 0.12, 0.05, dk, x, 0.12 + 0.36 * hh, 0.08);
    if (i % 2 === 0) k.cyl(0.07, 0.08, 0.07, '#a9553b', x, 0.12 + 0.62 * hh, 0, 10);
  }
};

export const LANDMARK_KEYS = Object.keys(B);

export function buildLandmark(key) {
  const k = new Kit();
  const anim = {};
  (B[key] || B.roundtower)(k, anim);
  return { geo: k.geo(), anim };
}
