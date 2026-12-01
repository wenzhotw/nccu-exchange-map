// Procedural cartoon campus buildings, the NCCU home campus and small props.
import * as THREE from 'three';
import { Kit, rng, pick } from './kit.js';

const WALLS = ['#f4ead4', '#f7f4ee', '#efe2c8', '#f3dccb', '#e8e4dc', '#f6e7b8'];
const ROOFS = ['#d9534f', '#c8653a', '#4a78b8', '#3f9e96', '#55606c', '#5c9a5b', '#8c5a9a'];
const WIN = '#46586b';

function pad(k, r = 0.5) {
  k.cyl(r, r + 0.02, 0.035, '#e9e1cf', 0, 0, 0, 18);
}

const S = {};

S.hall = (k, r) => {
  const wall = pick(r, WALLS), roof = pick(r, ROOFS);
  const w = 0.6 + r() * 0.12, d = 0.36 + r() * 0.08, h = 0.32 + r() * 0.1, y = 0.035;
  k.box(w, h, d, wall, 0, y, 0);
  k.gable(d + 0.07, 0.19, w + 0.07, roof, 0, y + h, 0, Math.PI / 2);
  const cols = 4;
  k.windows(cols, h > 0.38 ? 2 : 1, 0.07, 0.08, -w / 2 + 0.1, y + 0.1, d / 2 + 0.011, (w - 0.2) / (cols - 1), 0.15, WIN);
  k.box(0.1, 0.14, 0.02, '#7a5236', 0, y, d / 2 + 0.012);
  if (r() < 0.65) {
    k.box(0.16, 0.26, 0.16, wall, 0, y + h + 0.06, 0);
    k.add(new THREE.CylinderGeometry(0.05, 0.05, 0.01, 14), '#fbf7ea', 0, y + h + 0.24, 0.082, Math.PI / 2);
    k.pyramid(0.21, 0.2, 0.21, roof, 0, y + h + 0.32, 0);
  }
};

S.dome = (k, r) => {
  const wall = pick(r, ['#f6f3ec', '#efe6d2', '#e9e1d0', '#f2e2c4']);
  const domeC = pick(r, ['#7fb3c9', '#5aa58c', '#d9b45a', '#9aa6b2', '#c8653a']);
  const w = 0.64, d = 0.4, h = 0.32, y = 0.035;
  k.box(w, h, d, wall, 0, y, 0);
  k.box(w + 0.04, 0.04, d + 0.04, '#d8cfbe', 0, y + h, 0);
  for (let i = 0; i < 4; i++) k.cyl(0.022, 0.022, h - 0.04, wall, -0.15 + i * 0.1, y, d / 2 + 0.08, 8);
  k.box(0.38, 0.04, 0.14, wall, 0, y + h - 0.04, d / 2 + 0.06);
  k.gable(0.4, 0.1, 0.12, wall, 0, y + h, d / 2 + 0.07);
  k.windows(2, 1, 0.06, 0.09, -0.26, y + 0.12, d / 2 + 0.011, 0.52, 0, WIN);
  k.cyl(0.14, 0.15, 0.1, wall, 0, y + h + 0.04, -0.02, 14);
  k.dome(0.15, domeC, 0, y + h + 0.14, -0.02, 14, 1.1);
  k.sphere(0.025, '#e6b84a', 0, y + h + 0.32, -0.02, 6, 4);
};

S.gothic = (k, r) => {
  const stone = pick(r, ['#d3cab9', '#cdbfa9', '#bfb3a0', '#d8cfbd', '#c9b49a']);
  const roof = pick(r, ['#4f5b66', '#5a6573', '#46505c', '#6a5a4c']);
  const w = 0.62, d = 0.36, h = 0.36, y = 0.035;
  k.box(w, h, d, stone, 0, y, -0.02);
  k.gable(d + 0.05, 0.26, w + 0.02, roof, 0, y + h, -0.02, Math.PI / 2);
  for (const x of [-0.22, 0.22]) {
    k.box(0.14, 0.62, 0.14, stone, x, y, d / 2 - 0.02);
    if (r() < 0.5) k.pyramid(0.17, 0.22, 0.17, roof, x, y + 0.62, d / 2 - 0.02);
    else for (const [dx, dz] of [[0.05, 0.05], [-0.05, 0.05], [0.05, -0.05], [-0.05, -0.05]]) k.box(0.035, 0.05, 0.035, stone, x + dx, y + 0.62, d / 2 - 0.02 + dz);
  }
  k.windows(3, 1, 0.05, 0.16, -0.08, y + 0.1, d / 2 - 0.009, 0.08, 0, WIN);
  k.box(0.1, 0.16, 0.02, '#5c4433', 0, y, d / 2 + 0.06);
};

S.modern = (k, r) => {
  const frame = pick(r, ['#f4f6f8', '#e9ecef', '#ffffff', '#dde3ea', '#f3ede2']);
  const glass = pick(r, ['#8fc4e6', '#7fb8d8', '#9fd0e0', '#a3c7e8', '#88b9c9']);
  const y = 0.035, h1 = 0.36 + r() * 0.2;
  k.box(0.52, h1, 0.4, frame, -0.06, y, 0);
  const bands = Math.max(2, Math.round(h1 / 0.13));
  for (let i = 0; i < bands; i++) {
    k.box(0.53, 0.06, 0.41, glass, -0.06, y + 0.06 + i * (h1 - 0.08) / bands, 0);
  }
  const h2 = 0.22 + r() * 0.14;
  k.box(0.3, h2, 0.3, frame, 0.2, y, 0.12);
  k.box(0.31, 0.06, 0.31, glass, 0.2, y + h2 * 0.5, 0.12);
  if (r() < 0.5) k.box(0.3, 0.02, 0.24, '#7bbd65', -0.08, y + h1, -0.02);
};

S.colonial = (k, r) => {
  const brick = pick(r, ['#b65a3e', '#a94f36', '#b8674a', '#9e4b35']);
  const roof = pick(r, ['#4d4f55', '#3f4a56', '#5b4a44']);
  const w = 0.66, d = 0.38, h = 0.36, y = 0.035;
  k.box(w, h, d, brick, 0, y, 0);
  k.box(w + 0.02, 0.035, d + 0.02, '#f7f4ee', 0, y + h - 0.02, 0);
  k.gable(d + 0.06, 0.17, w + 0.06, roof, 0, y + h, 0, Math.PI / 2);
  for (let i = 0; i < 4; i++) k.cyl(0.022, 0.022, h - 0.02, '#fbfbf8', -0.14 + i * 0.093, y, d / 2 + 0.07, 8);
  k.gable(0.36, 0.11, 0.1, '#fbfbf8', 0, y + h - 0.02, d / 2 + 0.06);
  k.windows(4, 2, 0.06, 0.09, -0.27, y + 0.08, d / 2 + 0.011, 0.18, 0.14, '#f7f4ee');
  k.cyl(0.09, 0.09, 0.14, '#fbfbf8', 0, y + h + 0.12, 0, 8);
  k.dome(0.09, pick(r, ['#5aa58c', '#fbfbf8', '#d9b45a']), 0, y + h + 0.26, 0, 10, 1.2);
  k.cyl(0.008, 0.008, 0.12, '#e6b84a', 0, y + h + 0.36, 0, 4);
};

S.asian = (k, r) => {
  const wall = pick(r, ['#f7f4ee', '#f1e9da', '#efe2c8']);
  const roof = pick(r, ['#3e4a5a', '#4c7a6a', '#7a3b2e', '#55606c']);
  const y = 0.035;
  k.box(0.7, 0.06, 0.48, '#d8cfbd', 0, y, 0);
  k.box(0.58, 0.28, 0.36, wall, 0, y + 0.06, 0);
  for (let i = 0; i < 5; i++) k.cyl(0.02, 0.02, 0.28, '#b3463a', -0.24 + i * 0.12, y + 0.06, 0.19, 6);
  k.pyramid(0.84, 0.13, 0.6, roof, 0, y + 0.34, 0);
  k.box(0.34, 0.12, 0.2, wall, 0, y + 0.44, 0);
  k.pyramid(0.55, 0.16, 0.36, roof, 0, y + 0.55, 0);
};

S.tower = (k, r) => {
  const frame = pick(r, ['#eef1f4', '#dfe5ea', '#f6f2ea']);
  const glass = pick(r, ['#7fb8d8', '#6ea7c8', '#93c4d9', '#8fb0c9']);
  const y = 0.035, h = 0.75 + r() * 0.3;
  k.box(0.62, 0.16, 0.48, frame, 0, y, 0);
  k.box(0.3, h, 0.3, glass, -0.08, y + 0.16, -0.02);
  for (let i = 1; i < 6; i++) k.box(0.31, 0.025, 0.31, frame, -0.08, y + 0.16 + (h * i) / 6, -0.02);
  k.box(0.2, 0.35, 0.22, frame, 0.2, y + 0.16, 0.06);
  k.box(0.21, 0.05, 0.23, glass, 0.2, y + 0.3, 0.06);
};

const STYLE_BY_COUNTRY = (id) => {
  if (id === 'us' || id === 'ca') return [['colonial', 0.45], ['dome', 0.2], ['gothic', 0.2], ['hall', 0.15]];
  if (id === 'gb' || id === 'ie') return [['gothic', 0.5], ['hall', 0.3], ['modern', 0.2]];
  if (id === 'tr') return [['dome', 0.3], ['modern', 0.45], ['hall', 0.25]];
  if (id === 'jp') return [['modern', 0.4], ['hall', 0.2], ['asian', 0.25], ['tower', 0.15]];
  if (id === 'kr') return [['gothic', 0.25], ['modern', 0.35], ['asian', 0.15], ['tower', 0.25]];
  if (id === 'hk' || id === 'sg') return [['tower', 0.55], ['modern', 0.45]];
  if (['vn', 'th', 'my', 'id', 'ph'].includes(id)) return [['hall', 0.3], ['modern', 0.3], ['asian', 0.2], ['dome', 0.2]];
  if (id === 'in') return [['dome', 0.5], ['modern', 0.5]];
  if (['mx', 'pe', 'cl'].includes(id)) return [['dome', 0.4], ['hall', 0.4], ['modern', 0.2]];
  return [['hall', 0.35], ['dome', 0.2], ['gothic', 0.2], ['modern', 0.25]];
};

export function buildSchool(countryId, seed) {
  const r = rng(seed * 7 + 13);
  const opts = STYLE_BY_COUNTRY(countryId);
  let u = r(), style = opts[0][0];
  for (const [s, w] of opts) { if (u <= w) { style = s; break; } u -= w; }
  const k = new Kit();
  pad(k);
  S[style](k, r);
  return k.geo();
}

// ------------------------------------------------------------------ NCCU home campus
export function buildHome() {
  const k = new Kit();
  k.cyl(1.25, 1.3, 0.05, '#e8e0cf', 0, 0, 0, 28);
  const red = '#b8352d', roof = '#2f5c63', wall = '#f4efe5', gold = '#e2b64e';
  // main hall
  k.box(1.3, 0.12, 0.78, '#d8cdb9', 0, 0.05, -0.25);
  k.box(1.0, 0.44, 0.52, wall, 0, 0.17, -0.25);
  for (let i = 0; i < 6; i++) k.cyl(0.03, 0.03, 0.44, red, -0.45 + i * 0.18, 0.17, 0.03, 8);
  k.pyramid(1.42, 0.2, 0.88, roof, 0, 0.61, -0.25);
  k.box(0.66, 0.15, 0.34, wall, 0, 0.74, -0.25);
  k.pyramid(1.0, 0.28, 0.58, roof, 0, 0.89, -0.25);
  k.box(0.5, 0.035, 0.035, gold, 0, 1.16, -0.25);
  k.box(0.14, 0.22, 0.02, '#7a2f2a', 0, 0.17, 0.02);
  // stairs
  k.box(0.5, 0.05, 0.18, '#d8cdb9', 0, 0.05, 0.22);
  // ceremonial gate (paifang) in front
  for (const x of [-0.42, 0.42]) k.cyl(0.04, 0.045, 0.62, red, x, 0.05, 0.75, 8);
  k.box(1.02, 0.05, 0.08, red, 0, 0.55, 0.75);
  k.pyramid(1.18, 0.14, 0.22, roof, 0, 0.6, 0.75);
  // modern library block on the side
  k.box(0.42, 0.36, 0.42, '#e9ecef', 0.82, 0.05, -0.55);
  k.box(0.43, 0.08, 0.43, '#8fc4e6', 0.82, 0.2, -0.55);
  // flagpole
  k.cyl(0.012, 0.015, 1.25, '#e9ecef', -0.82, 0.05, 0.35, 6);
  return k.geo();
}

// signboard texture with text
export function textTexture(lines, opts = {}) {
  const w = opts.w || 512, h = opts.h || 256;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = opts.bg || '#7a2f2a';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = opts.border || '#e2b64e';
  g.lineWidth = 14;
  g.strokeRect(10, 10, w - 20, h - 20);
  g.fillStyle = opts.fg || '#fff6e0';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  lines.forEach((ln, i) => {
    g.font = `${ln.weight || 700} ${ln.size}px "Huninn","Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif`;
    g.fillText(ln.text, w / 2, ln.y);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// ------------------------------------------------------------------ props
export function treeGeos() {
  const trunk = [], crown = [];
  // 0 round
  let t = new Kit(); t.cyl(0.03, 0.045, 0.2, '#8a5a3b', 0, 0, 0, 5); trunk.push(t.geo());
  let c = new Kit();
  c.add(new THREE.IcosahedronGeometry(0.2, 0), '#ffffff', 0, 0.34, 0, 0, 0, 0, 1, 0.9, 1);
  c.add(new THREE.IcosahedronGeometry(0.12, 0), '#f2f2f2', 0.1, 0.27, 0.06);
  crown.push(c.geo());
  // 1 pine
  t = new Kit(); t.cyl(0.03, 0.04, 0.12, '#7a5236', 0, 0, 0, 5); trunk.push(t.geo());
  c = new Kit(); c.cone(0.2, 0.3, '#ffffff', 0, 0.1, 0, 7); c.cone(0.15, 0.26, '#f4f4f4', 0, 0.28, 0, 7); c.cone(0.09, 0.2, '#ffffff', 0, 0.45, 0, 7); crown.push(c.geo());
  // 2 palm
  t = new Kit();
  t.add(new THREE.CylinderGeometry(0.025, 0.035, 0.22, 5), '#9a6b45', 0.0, 0.11, 0, 0, 0, -0.12);
  t.add(new THREE.CylinderGeometry(0.02, 0.026, 0.22, 5), '#a37650', 0.035, 0.32, 0, 0, 0, -0.25);
  trunk.push(t.geo());
  c = new Kit();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    c.add(new THREE.BoxGeometry(0.26, 0.015, 0.07), '#ffffff', 0.07 + Math.cos(a) * 0.12, 0.43, Math.sin(a) * 0.12, 0, -a, -0.35);
  }
  c.sphere(0.035, '#d9c08a', 0.07, 0.42, 0, 6, 4);
  crown.push(c.geo());
  // 3 cactus
  t = new Kit(); t.cyl(0.001, 0.001, 0.001, '#5f9e55'); trunk.push(t.geo());
  c = new Kit();
  c.cyl(0.05, 0.055, 0.42, '#ffffff', 0, 0, 0, 7); c.sphere(0.05, '#ffffff', 0, 0.42, 0, 7, 4);
  c.cyl(0.03, 0.03, 0.12, '#f2f2f2', 0.1, 0.2, 0, 6); c.box(0.08, 0.03, 0.03, '#f2f2f2', 0.06, 0.18, 0);
  c.cyl(0.03, 0.03, 0.1, '#f2f2f2', -0.09, 0.14, 0, 6); c.box(0.07, 0.03, 0.03, '#f2f2f2', -0.05, 0.13, 0);
  crown.push(c.geo());
  // 4 cypress
  t = new Kit(); t.cyl(0.02, 0.03, 0.08, '#7a5236', 0, 0, 0, 5); trunk.push(t.geo());
  c = new Kit(); c.sphere(0.1, '#ffffff', 0, 0.32, 0, 8, 6, 2.6); crown.push(c.geo());
  return { trunk, crown };
}

export function mountainGeo(snow) {
  const k = new Kit();
  const g = new THREE.ConeGeometry(1, 1, 7, 2);
  const pos = g.attributes.position;
  const r = rng(snow ? 5 : 9);
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < 0.49 && y > -0.49) pos.setXYZ(i, pos.getX(i) * (0.92 + r() * 0.16), y + (r() - 0.5) * 0.06, pos.getZ(i) * (0.92 + r() * 0.16));
  }
  g.computeVertexNormals();
  k.addShaded(g, (x, y) => (snow ? (y > 0.12 ? '#fbfdff' : y > -0.18 ? '#a7a29a' : '#8f8a7f') : (y > 0.15 ? '#9a8f7c' : '#7f9a62')), 0, 0.5, 0);
  return k.geo();
}

export function cloudGeo(seed) {
  const k = new Kit();
  const r = rng(seed);
  const n = 3 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) {
    const rr = 0.9 + r() * 0.8;
    k.add(new THREE.IcosahedronGeometry(rr, 1), i % 2 ? '#ffffff' : '#f4f8fc', (i - n / 2) * 1.1 + r() * 0.4, r() * 0.5, (r() - 0.5) * 1.2, 0, 0, 0, 1, 0.72, 1);
  }
  return k.geo();
}

export function planeGeo() {
  const k = new Kit();
  k.add(new THREE.CylinderGeometry(0.09, 0.07, 0.7, 10), '#ffffff', 0, 0, 0, 0, 0, Math.PI / 2);
  k.add(new THREE.SphereGeometry(0.09, 10, 8), '#ffffff', 0.35, 0, 0);
  k.add(new THREE.ConeGeometry(0.07, 0.18, 10), '#ffffff', -0.43, 0.02, 0, 0, 0, Math.PI / 2);
  k.box(0.18, 0.02, 0.86, '#ffffff', 0.04, -0.02, 0);
  k.box(0.1, 0.2, 0.02, '#ff6f59', -0.42, 0.02, 0);
  k.box(0.1, 0.015, 0.3, '#ffffff', -0.42, 0.02, 0);
  k.box(0.5, 0.03, 0.182, '#ff6f59', -0.02, 0.02, 0);
  return k.geo();
}

export function pinGeo() {
  const k = new Kit();
  k.sphere(0.32, '#ff6f59', 0, 0.85, 0, 18, 12);
  k.add(new THREE.ConeGeometry(0.27, 0.6, 18), '#ff6f59', 0, 0.45, 0, Math.PI, 0, 0);
  k.sphere(0.13, '#ffffff', 0, 0.88, 0.22, 12, 8);
  return k.geo();
}

export function starGeo() {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const rr = i % 2 ? 0.16 : 0.38;
    const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
    if (i === 0) s.moveTo(x, y); else s.lineTo(x, y);
  }
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 2 });
  g.translate(0, 0, -0.05);
  const k = new Kit();
  k.add(g, '#f6c445');
  return k.geo();
}

export function boatGeo(seed) {
  const k = new Kit();
  const r = rng(seed);
  const hull = pick(r, ['#e2563f', '#4a90c2', '#f2c94c', '#ffffff']);
  const sh = new THREE.Shape([new THREE.Vector2(-0.3, 0.05), new THREE.Vector2(0.3, 0.05), new THREE.Vector2(0.22, -0.06), new THREE.Vector2(-0.24, -0.06)]);
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.16, bevelEnabled: false });
  g.translate(0, 0, -0.08);
  k.add(g, hull);
  k.cyl(0.01, 0.01, 0.42, '#7a5236', 0, 0.05, 0, 4);
  const sail = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0.22, 0), new THREE.Vector2(0, 0.34)]);
  k.add(new THREE.ShapeGeometry(sail), '#fbfaf5', 0.01, 0.1, 0);
  k.add(new THREE.ShapeGeometry(sail), '#fbfaf5', 0.01, 0.1, 0, 0, Math.PI, 0);
  return k.geo();
}
