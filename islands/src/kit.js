// Small geometry kit: build cartoon models from primitives, baked into one
// BufferGeometry with vertex colours so each model is a single draw call.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

export function toonGradient() {
  const data = new Uint8Array([90, 160, 215, 255]);
  const t = new THREE.DataTexture(data, data.length, 1, THREE.RedFormat);
  t.minFilter = THREE.NearestFilter;
  t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
}

export class Kit {
  constructor() { this.parts = []; }

  // add any geometry; transform order: scale, rotate (XYZ), translate
  add(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    if (g.attributes.uv) g.deleteAttribute('uv');
    if (g.attributes.uv1) g.deleteAttribute('uv1');
    _e.set(rx, ry, rz);
    _q.setFromEuler(_e);
    _p.set(x, y, z);
    _s.set(sx, sy, sz);
    _m.compose(_p, _q, _s);
    g.applyMatrix4(_m);
    _c.set(color);
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = _c.r; arr[i * 3 + 1] = _c.g; arr[i * 3 + 2] = _c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    this.parts.push(g);
    return this;
  }
  // primitives are positioned by the centre of their base
  box(w, h, d, color, x = 0, y = 0, z = 0, ry = 0) {
    return this.add(new THREE.BoxGeometry(w, h, d), color, x, y + h / 2, z, 0, ry, 0);
  }
  cyl(rt, rb, h, color, x = 0, y = 0, z = 0, seg = 12, ry = 0) {
    return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), color, x, y + h / 2, z, 0, ry, 0);
  }
  cone(r, h, color, x = 0, y = 0, z = 0, seg = 12, ry = 0) {
    return this.add(new THREE.ConeGeometry(r, h, seg), color, x, y + h / 2, z, 0, ry, 0);
  }
  // square pyramid roof over a w x d footprint
  pyramid(w, h, d, color, x = 0, y = 0, z = 0, ry = 0) {
    const g = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4);
    g.rotateY(Math.PI / 4);
    return this.add(g, color, x, y + h / 2, z, 0, ry, 0, w, h, d);
  }
  sphere(r, color, x = 0, y = 0, z = 0, ws = 12, hs = 8, sy = 1) {
    return this.add(new THREE.SphereGeometry(r, ws, hs), color, x, y, z, 0, 0, 0, 1, sy, 1);
  }
  dome(r, color, x = 0, y = 0, z = 0, ws = 14, sy = 1) {
    return this.add(new THREE.SphereGeometry(r, ws, 6, 0, Math.PI * 2, 0, Math.PI / 2), color, x, y, z, 0, 0, 0, 1, sy, 1);
  }
  // gable roof (triangular prism) of width w (span), height h, length d along z
  gable(w, h, d, color, x = 0, y = 0, z = 0, ry = 0) {
    const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]);
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
    g.translate(0, 0, -d / 2);
    return this.add(g, color, x, y, z, 0, ry, 0);
  }
  lathe(profile, color, x = 0, y = 0, z = 0, seg = 14, sc = 1) {
    const pts = profile.map(([a, b]) => new THREE.Vector2(a * sc, b * sc));
    return this.add(new THREE.LatheGeometry(pts, seg), color, x, y, z);
  }
  torus(r, t, color, x = 0, y = 0, z = 0, rx = Math.PI / 2, ry = 0, arc = Math.PI * 2, seg = 16) {
    return this.add(new THREE.TorusGeometry(r, t, 6, seg, arc), color, x, y, z, rx, ry, 0);
  }
  // a beam from point a to point b (cylinder)
  beam(a, b, r, color, seg = 6) {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
    const len = va.distanceTo(vb);
    const g = new THREE.CylinderGeometry(r, r, len, seg);
    const dir = vb.clone().sub(va).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    g.applyQuaternion(q);
    const mid = va.add(vb).multiplyScalar(0.5);
    return this.add(g, color, mid.x, mid.y, mid.z);
  }
  // row of little windows on a facade facing +z (or rotated with ry)
  windows(cols, rows, w, h, x0, y0, z, dx, dy, color, ry = 0) {
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const g = new THREE.BoxGeometry(w, h, 0.02);
        const lx = x0 + i * dx, ly = y0 + j * dy;
        // rotate the offset around y
        const c = Math.cos(ry), s = Math.sin(ry);
        this.add(g, color, lx * c + z * s, ly, -lx * s + z * c, 0, ry, 0);
      }
    }
    return this;
  }
  // add a geometry that already carries a colour attribute (e.g. another kit's output)
  addGeo(geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (g.attributes.uv) g.deleteAttribute('uv');
    _e.set(rx, ry, rz);
    _q.setFromEuler(_e);
    _p.set(x, y, z);
    _s.set(s, s, s);
    _m.compose(_p, _q, _s);
    g.applyMatrix4(_m);
    this.parts.push(g);
    return this;
  }
  // geometry whose vertex colours come from a function of the local position
  addShaded(geo, colorFn, x = 0, y = 0, z = 0, ry = 0) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    if (g.attributes.uv) g.deleteAttribute('uv');
    const pos = g.attributes.position;
    const arr = new Float32Array(pos.count * 3);
    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      tmp.set(colorFn(pos.getX(i), pos.getY(i), pos.getZ(i)));
      arr[i * 3] = tmp.r; arr[i * 3 + 1] = tmp.g; arr[i * 3 + 2] = tmp.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    _e.set(0, ry, 0);
    _q.setFromEuler(_e);
    _p.set(x, y, z);
    _s.set(1, 1, 1);
    _m.compose(_p, _q, _s);
    g.applyMatrix4(_m);
    this.parts.push(g);
    return this;
  }
  // flat ramp / staircase between two points
  ramp(a, b, width, thick, color) {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
    const len = va.distanceTo(vb);
    const g = new THREE.BoxGeometry(width, thick, len);
    const dir = vb.clone().sub(va).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
    g.applyQuaternion(q);
    const mid = va.add(vb).multiplyScalar(0.5);
    return this.add(g, color, mid.x, mid.y, mid.z);
  }
  geo() {
    if (!this.parts.length) return new THREE.BufferGeometry();
    const g = mergeGeometries(this.parts, false);
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

// seeded random
export function rng(seed) {
  let s = (seed % 2147483647 + 2147483647) % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
export function pick(r, arr) { return arr[Math.floor(r() * arr.length) % arr.length]; }
