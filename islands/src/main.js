import * as THREE from 'three';
import { MapControls } from 'three/examples/jsm/controls/MapControls.js';
import { Kit, rng, toonGradient } from './kit.js';
import { buildLandmark } from './landmarks.js';
import { buildSchool, buildHome, textTexture, treeGeos, mountainGeo, cloudGeo, planeGeo, pinGeo, starGeo, boatGeo } from './buildings.js';

const $ = (s) => document.querySelector(s);
const LAND = 0.5;
const coarse = matchMedia('(pointer: coarse)').matches;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SHEET = 'https://docs.google.com/spreadsheets/d/1upruwzQJC3IyeDdnk1HW0D_iEtbnuS4Se8bSTICwcyc/edit';
const REGIONS = {
  asia: { name: '亞太', ids: ['tw', 'jp', 'kr', 'hk', 'vn', 'th', 'my', 'sg', 'id', 'ph', 'in'] },
  europe: { name: '歐洲・亞西', ids: ['gb', 'ie', 'fr', 'es', 'be', 'nl', 'de', 'dk', 'no', 'se', 'fi', 'lt', 'pl', 'cz', 'at', 'hu', 'ch', 'li', 'it', 'tr'] },
  na: { name: '北美', ids: ['us', 'ca'] },
  la: { name: '拉丁美洲', ids: ['mx', 'pe', 'cl'] },
};
const PLANE_SVG = '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21.5 15.6v-1.8l-8.1-5V3.4c0-.8-.6-1.4-1.4-1.4s-1.4.6-1.4 1.4v5.4l-8.1 5v1.8l8.1-2.5v5.2l-2.1 1.5V21l3.5-1 3.5 1v-1.2l-2.1-1.5v-5.2z"/></svg>';
const ISLAND_SVG = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 19c3-2 6-2 9 0s6 2 9 0"/><path d="M12 17V8"/><path d="M12 8c-2-3-5-3-7-2M12 8c2-3 5-3 7-2M12 8c-1-2-1-4 1-5"/></svg>';

// ------------------------------------------------------------------ tiny DOM helper (values are always text)
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids) if (kid != null) el.append(kid);
  return el;
}
function icon(svg) { const s = document.createElement('span'); s.innerHTML = svg; return s.firstChild; }

// ------------------------------------------------------------------ loading
function setProgress(f, msg) {
  $('#bar').style.width = `${Math.max(4, Math.min(100, f * 100)).toFixed(0)}%`;
  if (msg) $('#loadmsg').textContent = msg;
}
async function loadJSON(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const total = +res.headers.get('content-length') || 0;
  if (!res.body || !res.body.getReader) return res.json();
  const reader = res.body.getReader();
  const chunks = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    got += value.length;
    setProgress(total ? (got / total) * 0.6 : Math.min(0.55, got / 240000), `下載地圖資料 ${(got / 1024).toFixed(0)} KB`);
  }
  const buf = new Uint8Array(got);
  let o = 0;
  for (const c of chunks) { buf.set(c, o); o += c.length; }
  return JSON.parse(new TextDecoder().decode(buf));
}
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

// ------------------------------------------------------------------ distance field of the coastline (for the water shader)
function edt1d(f, n, d, v, z) {
  let k = 0;
  v[0] = 0; z[0] = -1e20; z[1] = 1e20;
  for (let q = 1; q < n; q++) {
    let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) { k--; s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
    k++; v[k] = q; z[k] = s; z[k + 1] = 1e20;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    d[q] = (q - v[k]) * (q - v[k]) + f[v[k]];
  }
}
function buildSdf(countries, bounds) {
  const pad = 16;
  const minx = bounds[0] - pad, maxx = bounds[2] + pad, miny = bounds[1] - pad, maxy = bounds[3] + pad;
  const Wd = 1280, Ht = Math.round(Wd * (maxy - miny) / (maxx - minx));
  const sx = Wd / (maxx - minx);
  const cv = document.createElement('canvas');
  cv.width = Wd; cv.height = Ht;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#000'; g.fillRect(0, 0, Wd, Ht);
  g.fillStyle = '#fff';
  for (const c of countries) {
    for (const r of c.beach) {
      g.beginPath();
      for (let i = 0; i < r.length; i += 2) {
        const px = (r[i] - minx) * sx, py = (maxy - r[i + 1]) * sx;
        if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.closePath();
      g.fill();
    }
  }
  const img = g.getImageData(0, 0, Wd, Ht).data;
  const f = new Float32Array(Wd * Ht);
  for (let i = 0; i < Wd * Ht; i++) f[i] = img[i * 4] > 127 ? 0 : 1e20;
  const N = Math.max(Wd, Ht);
  const tf = new Float32Array(N), td = new Float32Array(N), v = new Int32Array(N), z = new Float32Array(N + 1);
  for (let x = 0; x < Wd; x++) {
    for (let y = 0; y < Ht; y++) tf[y] = f[y * Wd + x];
    edt1d(tf, Ht, td, v, z);
    for (let y = 0; y < Ht; y++) f[y * Wd + x] = td[y];
  }
  for (let y = 0; y < Ht; y++) {
    for (let x = 0; x < Wd; x++) tf[x] = f[y * Wd + x];
    edt1d(tf, Wd, td, v, z);
    for (let x = 0; x < Wd; x++) f[y * Wd + x] = td[x];
  }
  const out = new Uint8Array(Wd * Ht * 4);
  const dist = new Float32Array(Wd * Ht);
  for (let i = 0; i < Wd * Ht; i++) {
    const d = Math.sqrt(f[i]) / sx;
    dist[i] = d;
    const val = Math.min(255, Math.round((d / 12) * 255));
    out[i * 4] = val; out[i * 4 + 1] = val; out[i * 4 + 2] = val; out[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(out, Wd, Ht, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  const sample = (x, y) => {
    const px = Math.floor((x - minx) * sx), py = Math.floor((maxy - y) * sx);
    if (px < 0 || py < 0 || px >= Wd || py >= Ht) return 99;
    return dist[py * Wd + px];
  };
  return { tex, rect: new THREE.Vector4(minx, -maxy, maxx - minx, maxy - miny), sample };
}

const OCEAN_VS = `
#include <fog_pars_vertex>
varying vec2 vW;
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vW = wp.xz;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const OCEAN_FS = `
uniform sampler2D uSdf; uniform vec4 uRect; uniform float uTime;
uniform vec3 uDeep; uniform vec3 uMid; uniform vec3 uShallow; uniform vec3 uFoam;
varying vec2 vW;
#include <fog_pars_fragment>
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y); }
void main(){
  vec2 uv = (vW - uRect.xy) / uRect.zw;
  float d = 12.0;
  if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) d = texture2D(uSdf, uv).r * 12.0;
  float n = noise(vW * 0.55 + vec2(uTime * 0.07, uTime * 0.04));
  float dd = d + (n - 0.5) * 0.4;
  vec3 col = mix(uShallow, uMid, smoothstep(0.05, 2.6, dd));
  col = mix(col, uDeep, smoothstep(2.6, 11.0, dd));
  float shore = 1.0 - smoothstep(0.05, 0.2, dd);
  float ph = fract(dd * 0.85 + uTime * 0.32);
  float line = smoothstep(0.0, 0.05, ph) * (1.0 - smoothstep(0.08, 0.16, ph));
  line *= (1.0 - smoothstep(0.5, 2.3, dd)) * step(0.2, dd);
  float g = noise(vW * vec2(0.35, 0.9) + vec2(0.0, uTime * 0.12));
  float glint = smoothstep(0.9, 0.95, g) * smoothstep(3.0, 7.0, d);
  col = mix(col, uFoam, clamp(shore + line * 0.55, 0.0, 1.0));
  col = mix(col, uFoam, glint * 0.1);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

function dashMaterial(color, opacity = 1) {
  return new THREE.ShaderMaterial({
    transparent: opacity < 1,
    depthWrite: opacity >= 1,
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(color) }, uOp: { value: opacity } },
    vertexShader: 'varying float vU; void main(){ vU = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uTime; uniform vec3 uColor; uniform float uOp; varying float vU; void main(){ float t = fract(vU * 0.9 - uTime * 0.8); if (t > 0.55) discard; gl_FragColor = vec4(uColor, uOp);\n#include <colorspace_fragment>\n}',
  });
}

// ------------------------------------------------------------------ main
async function start() {
  let W;
  try {
    W = await loadJSON('world.json');
  } catch (e) {
    $('#loadmsg').textContent = `地圖資料載入失敗：${e.message}`;
    return;
  }
  setProgress(0.62, '正在造島…');
  await nextFrame();

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  } catch (e) {
    $('#err').classList.add('on');
    $('#loading').classList.add('done');
    return;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, coarse ? 1.6 : 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  $('#app').append(renderer.domElement);

  const countries = W.countries, schools = W.schools, home = W.home;
  const byId = Object.fromEntries(countries.map((c) => [c.id, c]));
  const schoolsByCountry = {};
  for (const s of schools) (schoolsByCountry[s.c] ||= []).push(s);
  const regionOf = {};
  for (const [k, r] of Object.entries(REGIONS)) for (const id of r.ids) regionOf[id] = k;
  const totalQuota = schools.reduce((a, s) => a + s.q, 0);
  $('#n-school').textContent = schools.length;
  $('#n-country').textContent = countries.length - 1;

  const scene = new THREE.Scene();
  const HORIZON = new THREE.Color('#c4e9f3');
  scene.fog = new THREE.Fog(HORIZON, 150, 600);
  const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.3, 5000);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(2400, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color('#4fa9e6') }, horizon: { value: HORIZON.clone() }, bottom: { value: new THREE.Color('#9fd6e6') } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 horizon; uniform vec3 bottom; varying vec3 vDir; void main(){ float y = vDir.y; vec3 c = y > 0.0 ? mix(horizon, top, pow(smoothstep(0.0, 0.55, y), 0.8)) : mix(horizon, bottom, smoothstep(0.0, -0.25, y)); gl_FragColor = vec4(c, 1.0);\n#include <colorspace_fragment>\n}',
  }));
  sky.renderOrder = -1;
  scene.add(sky);

  scene.add(new THREE.HemisphereLight('#e4f4ff', '#cdb68a', 1.35));
  const sun = new THREE.DirectionalLight('#fff3dc', 2.1);
  const SUN_DIR = new THREE.Vector3(0.55, 1.0, 0.62).normalize();
  sun.castShadow = true;
  sun.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  const grad = toonGradient();
  const toon = (o = {}) => new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: grad, ...o });
  const matLand = toon();

  // ---------------- islands
  const shapeOf = (r) => {
    const pts = [];
    for (let i = 0; i < r.length; i += 2) pts.push(new THREE.Vector2(r[i], r[i + 1]));
    return new THREE.Shape(pts);
  };
  const colorGroups = (g, cap, side) => {
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    const cc = new THREE.Color(cap), cs = new THREE.Color(side);
    for (const gr of g.groups) {
      const col = gr.materialIndex === 0 ? cc : cs;
      for (let i = gr.start; i < Math.min(n, gr.start + gr.count); i++) { arr[i * 3] = col.r; arr[i * 3 + 1] = col.g; arr[i * 3 + 2] = col.b; }
    }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  };
  const placeTop = (g, top) => {
    g.rotateX(-Math.PI / 2);
    g.computeBoundingBox();
    g.translate(0, top - g.boundingBox.max.y, 0);
  };
  const islandMeshes = [];
  for (const c of countries) {
    const k = new Kit();
    for (const r of c.beach) {
      const g = new THREE.ExtrudeGeometry(shapeOf(r), { depth: 0.6, bevelEnabled: false, curveSegments: 1 });
      colorGroups(g, '#f3dea4', '#e3c27f');
      placeTop(g, 0.2);
      k.addGeo(g);
    }
    const top = new THREE.Color(c.color);
    const side = top.clone().multiplyScalar(0.8);
    for (const r of c.rings) {
      const g = new THREE.ExtrudeGeometry(shapeOf(r), { depth: 0.14, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.1, bevelOffset: -0.1, bevelSegments: 2, curveSegments: 1 });
      colorGroups(g, top, side);
      placeTop(g, LAND);
      k.addGeo(g);
    }
    const m = new THREE.Mesh(k.geo(), matLand);
    m.receiveShadow = true;
    m.userData = { kind: 'island', c };
    scene.add(m);
    islandMeshes.push(m);
  }
  setProgress(0.7, '正在畫海…');
  await nextFrame();

  // ---------------- ocean
  const sdf = buildSdf(countries, W.meta.bounds);
  const oceanMat = new THREE.ShaderMaterial({
    fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uSdf: { value: null }, uRect: { value: new THREE.Vector4() }, uTime: { value: 0 },
      uDeep: { value: new THREE.Color('#1f6aa6') }, uMid: { value: new THREE.Color('#2d9cc8') },
      uShallow: { value: new THREE.Color('#62d4d3') }, uFoam: { value: new THREE.Color('#ffffff') },
    }]),
    vertexShader: OCEAN_VS, fragmentShader: OCEAN_FS,
  });
  oceanMat.uniforms.uSdf.value = sdf.tex;
  oceanMat.uniforms.uRect.value.copy(sdf.rect);
  const [bx0, by0, bx1, by1] = W.meta.bounds;
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), oceanMat);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set((bx0 + bx1) / 2, 0, -(by0 + by1) / 2);
  scene.add(ocean);

  // ---------------- trees & mountains
  const tg = treeGeos();
  const counts = [0, 0, 0, 0, 0];
  for (const t of W.trees) counts[t[2]]++;
  const trunks = tg.trunk.map((g, i) => new THREE.InstancedMesh(g, matLand, Math.max(1, counts[i])));
  const crowns = tg.crown.map((g, i) => new THREE.InstancedMesh(g, matLand, Math.max(1, counts[i])));
  const CROWN = {
    round: { temperate: '#5aab4b', boreal: '#549f4c', alpine: '#5aa552', medi: '#8fae4f', subtropic: '#4db35a', tropic: '#3fb15a', dry: '#8ba64a', andes: '#6aa04f' },
  };
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(), col = new THREE.Color();
  const tr = rng(77);
  const fill = [0, 0, 0, 0, 0];
  for (const t of W.trees) {
    const [x, y, type, sc, ci] = t;
    const c = countries[ci];
    q4.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, tr() * Math.PI * 2);
    const S = sc * (type === 1 && c.biome === 'boreal' ? 1.15 : 1) * 1.05;
    s3.set(S, S, S);
    p3.set(x, LAND - 0.02, -y);
    m4.compose(p3, q4, s3);
    const i = fill[type]++;
    trunks[type].setMatrixAt(i, m4);
    crowns[type].setMatrixAt(i, m4);
    let hex;
    if (type === 0) {
      hex = CROWN.round[c.biome] || '#5aab4b';
      const u = tr();
      if (c.id === 'jp' && u < 0.38) hex = u < 0.2 ? '#f7b8cd' : '#f3a1bf';
      if (c.id === 'kr' && u < 0.15) hex = '#f7b8cd';
      if (c.id === 'ca' && u < 0.45) hex = u < 0.15 ? '#e8693c' : u < 0.3 ? '#f29a3a' : '#d9472f';
    } else if (type === 1) hex = c.biome === 'boreal' ? '#2f7a4f' : '#3b8a55';
    else if (type === 2) hex = '#4cb04f';
    else if (type === 3) hex = '#5e9e52';
    else hex = '#2f6e45';
    col.set(hex).multiplyScalar(0.9 + tr() * 0.2);
    crowns[type].setColorAt(i, col);
  }
  for (let i = 0; i < 5; i++) {
    for (const m of [trunks[i], crowns[i]]) {
      m.count = counts[i];
      m.castShadow = true;
      m.receiveShadow = true;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      scene.add(m);
    }
  }
  for (const snow of [true, false]) {
    const list = W.mounts.filter((m) => !!m[4] === snow);
    const im = new THREE.InstancedMesh(mountainGeo(snow), matLand, Math.max(1, list.length));
    list.forEach((m, i) => {
      q4.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, tr() * 6.28);
      m4.compose(p3.set(m[0], LAND - 0.03, -m[1]), q4, s3.set(m[2], m[3], m[2]));
      im.setMatrixAt(i, m4);
    });
    im.count = list.length;
    im.castShadow = true;
    im.receiveShadow = true;
    scene.add(im);
  }
  setProgress(0.8, '蓋學校中…');
  await nextFrame();

  // ---------------- schools
  const schoolMeshes = [];
  for (const s of schools) {
    const geo = buildSchool(s.c, s.seed);
    const mat = toon();
    if (s.cancel) mat.color.set('#bdbdbd');
    const m = new THREE.Mesh(geo, mat);
    m.position.set(s.x, LAND - 0.01, -s.y);
    m.rotation.y = (rng(s.seed)() - 0.5) * 0.7;
    m.castShadow = true;
    m.receiveShadow = true;
    m.userData = { kind: 'school', s, top: geo.boundingBox.max.y };
    s._mesh = m;
    scene.add(m);
    schoolMeshes.push(m);
  }

  // ---------------- landmarks
  const landmarkMeshes = [];
  const spinners = [];
  for (const c of countries) {
    const { geo, anim } = buildLandmark(c.lm.key);
    const m = new THREE.Mesh(geo, toon());
    m.position.set(c.lm.x, LAND - 0.02, -c.lm.y);
    m.castShadow = true;
    m.receiveShadow = true;
    m.userData = { kind: 'landmark', c, top: geo.boundingBox.max.y };
    if (anim.spin) {
      const b = new THREE.Mesh(anim.spin.geo, matLand);
      b.position.set(...anim.spin.pos);
      b.castShadow = true;
      b.userData.speed = anim.spin.speed;
      m.add(b);
      spinners.push(b);
    }
    c._lm = m;
    scene.add(m);
    landmarkMeshes.push(m);
  }

  // ---------------- NCCU home
  const homeGroup = new THREE.Group();
  homeGroup.position.set(home.x, LAND - 0.01, -home.y);
  homeGroup.scale.setScalar(0.86);
  const homeMesh = new THREE.Mesh(buildHome(), toon());
  homeMesh.castShadow = true;
  homeMesh.receiveShadow = true;
  homeMesh.userData = { kind: 'home', top: 1.2 };
  homeGroup.add(homeMesh);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.18), new THREE.MeshBasicMaterial({ map: textTexture([{ text: '國立政治大學', size: 104, y: 100 }], { w: 700, h: 200 }) }));
  sign.position.set(0, 0.42, 0.8);
  homeGroup.add(sign);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.27), new THREE.MeshBasicMaterial({ map: textTexture([{ text: 'NCCU', size: 120, y: 132 }], { w: 400, h: 250, bg: '#ff6f59', border: '#ffffff' }), side: THREE.DoubleSide }));
  flag.position.set(-0.6, 1.14, 0.35);
  homeGroup.add(flag);
  const star = new THREE.Mesh(starGeo(), toon({ emissive: new THREE.Color('#6a4a00') }));
  star.position.set(0, 2.1, 0);
  star.scale.setScalar(1.2);
  star.userData = { kind: 'home' };
  homeGroup.add(star);
  scene.add(homeGroup);

  // ---------------- clouds and boats
  const cloudMat = toon({ transparent: true, opacity: 0.9, depthWrite: false });
  const clouds = [];
  const cr = rng(42);
  for (let i = 0, tries = 0; i < 26 && tries < 2000; tries++) {
    const x = bx0 - 20 + cr() * (bx1 - bx0 + 40), y = by0 - 10 + cr() * (by1 - by0 + 20);
    if (sdf.sample(x, y + 8) < 5) continue;
    i++;
    const m = new THREE.Mesh(cloudGeo(i + 3), cloudMat);
    m.position.set(x, 12 + cr() * 6, -y);
    m.scale.setScalar(0.9 + cr() * 1.0);
    m.userData.v = 0.5 + cr() * 0.7;
    clouds.push(m);
    scene.add(m);
  }
  const boats = [];
  const br = rng(9);
  for (let tries = 0; boats.length < 22 && tries < 4000; tries++) {
    const x = bx0 + br() * (bx1 - bx0), y = by0 + br() * (by1 - by0);
    const d = sdf.sample(x, y);
    if (d < 2.6 || d > 7) continue;
    const m = new THREE.Mesh(boatGeo(tries), matLand);
    m.castShadow = true;
    m.userData = { cx: x, cy: y, r: Math.min(1.6, d - 1.2), a: br() * 6.28, w: (br() < 0.5 ? -1 : 1) * (0.08 + br() * 0.08) };
    m.scale.setScalar(1.3);
    boats.push(m);
    scene.add(m);
  }

  // ---------------- selection visuals: pin, ring, route, plane
  const pin = new THREE.Mesh(pinGeo(), toon({ emissive: new THREE.Color('#3a1006') }));
  pin.scale.setScalar(0.5);
  pin.visible = false;
  scene.add(pin);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.76, 48), new THREE.MeshBasicMaterial({ color: '#ff6f59', transparent: true, opacity: 0.9, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2;
  ring.visible = false;
  scene.add(ring);
  const routeMat = dashMaterial('#ff6f59');
  const allMat = dashMaterial('#fff8ec', 0.9);
  const arc = (ax, ay, bx, by, lift = 0.7) => {
    const a = new THREE.Vector3(ax, LAND + lift, -ay), b = new THREE.Vector3(bx, LAND + lift, -by);
    const d = a.distanceTo(b);
    const hh = 1.6 + d * 0.2;
    const c1 = a.clone().lerp(b, 0.22); c1.y += hh;
    const c2 = a.clone().lerp(b, 0.78); c2.y += hh;
    return new THREE.CubicBezierCurve3(a, c1, c2, b);
  };
  const tube = (curve, r) => {
    const L = curve.getLength();
    const g = new THREE.TubeGeometry(curve, Math.max(24, Math.round(L * 1.4)), r, 6, false);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * L);
    return g;
  };
  let route = null;
  const plane = new THREE.Mesh(planeGeo().rotateY(-Math.PI / 2), toon());
  plane.visible = false;
  plane.castShadow = true;
  scene.add(plane);
  const allRoutes = new THREE.Group();
  allRoutes.visible = false;
  for (const c of countries) {
    if (c.id === 'tw') continue;
    allRoutes.add(new THREE.Mesh(tube(arc(home.x, home.y, c.label[0], c.label[1], 0.5), 0.085), allMat));
  }
  scene.add(allRoutes);
  const setRoute = (s) => {
    if (route) { scene.remove(route.mesh); route.mesh.geometry.dispose(); route = null; }
    plane.visible = false;
    if (!s) return;
    const curve = arc(home.x, home.y, s.x, s.y);
    const mesh = new THREE.Mesh(tube(curve, 0.055), routeMat);
    scene.add(mesh);
    route = { mesh, curve, L: curve.getLength(), t: 0 };
    plane.visible = true;
  };

  // ---------------- camera + controls
  const controls = new MapControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.09;
  controls.screenSpacePanning = false;
  controls.minDistance = 3.2;
  controls.maxDistance = 340;
  controls.maxPolarAngle = 1.2;
  controls.minPolarAngle = 0.1;
  controls.zoomToCursor = true;
  controls.rotateSpeed = 0.55;
  controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };
  let flight = null;
  controls.addEventListener('start', () => { flight = null; });

  const sheetMode = () => innerWidth <= 640;
  const panelOpen = () => $('#panel').classList.contains('on');
  // the part of the screen not covered by the interface
  const viewport = () => {
    const sheet = sheetMode() && panelOpen();
    const side = !sheetMode() && panelOpen() ? 400 : 0;
    const top = sheetMode() ? 96 : 90, bottom = sheet ? innerHeight * 0.62 : 80;
    return { w: Math.max(200, innerWidth - side - 32), h: Math.max(160, innerHeight - top - bottom), dx: -side / 2, dy: (top - bottom) / 2 };
  };
  const fitDistance = (w, hgt, phi) => {
    const vf = THREE.MathUtils.degToRad(camera.fov);
    const v = viewport();
    const tv = Math.tan(vf / 2);
    const dh = ((hgt / 2) * (0.55 + 0.45 * Math.cos(phi))) / (tv * v.h / innerHeight) + hgt * 0.2;
    const dw = (w / 2) / (tv * v.w / innerHeight);
    return Math.max(dh, dw) * 1.12;
  };
  // move the look-at point so the subject sits in the middle of the uncovered part of the screen
  const framed = (target, dist, phi) => {
    const t = target.clone();
    const v = viewport();
    if (!v.dx && !v.dy) return t;
    const off = camera.position.clone().sub(controls.target);
    off.y = 0;
    if (off.lengthSq() < 1e-6) off.set(0, 0, 1);
    off.normalize();
    const right = new THREE.Vector3(-off.z, 0, off.x).negate();
    const upp = (2 * dist * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)) / innerHeight;
    t.addScaledVector(right, -v.dx * upp);
    t.addScaledVector(off, (-v.dy * upp) / Math.max(0.45, Math.cos(phi)));
    return t;
  };
  const angleDelta = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
  function flyTo(target, dist, phi = null, dur = 1.4, theta = null) {
    const off = camera.position.clone().sub(controls.target);
    const s0 = new THREE.Spherical().setFromVector3(off);
    const s1 = new THREE.Spherical(dist, phi ?? THREE.MathUtils.clamp(s0.phi, 0.5, 1.02), theta ?? s0.theta);
    const t1 = framed(target, dist, s1.phi);
    const travel = controls.target.distanceTo(t1);
    flight = {
      t0: controls.target.clone(), t1, s0, s1, start: performance.now(),
      dur: reduced ? 1 : dur * 1000 * (travel > 60 ? 1.3 : 1),
      bump: Math.log(1 + (travel / (s0.radius + dist)) * 1.4),
    };
  }
  const _sph = new THREE.Spherical(), _v = new THREE.Vector3();
  function stepFlight(now) {
    if (!flight) return false;
    const e = Math.min(1, (now - flight.start) / flight.dur);
    const k = e < 0.5 ? 4 * e * e * e : 1 - Math.pow(-2 * e + 2, 3) / 2;
    controls.target.lerpVectors(flight.t0, flight.t1, k);
    const lr = THREE.MathUtils.lerp(Math.log(flight.s0.radius), Math.log(flight.s1.radius), k) + flight.bump * Math.sin(Math.PI * k);
    _sph.set(Math.exp(lr), THREE.MathUtils.lerp(flight.s0.phi, flight.s1.phi, k), flight.s0.theta + angleDelta(flight.s0.theta, flight.s1.theta) * k);
    camera.position.copy(controls.target).add(_v.setFromSpherical(_sph));
    camera.lookAt(controls.target);
    if (e >= 1) flight = null;
    return true;
  }
  const worldBox = [bx0 - 8, by0 - 8, bx1 + 8, by1 + 4];
  const boxOf = (ids) => {
    let a = [1e9, 1e9, -1e9, -1e9];
    for (const id of ids) {
      const b = byId[id].bbox;
      a = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
    }
    return a;
  };
  function flyToBox(b, phi = 0.8, dur = 1.5) {
    const w = b[2] - b[0], hh = b[3] - b[1];
    const c = new THREE.Vector3((b[0] + b[2]) / 2, LAND, -(b[1] + b[3]) / 2);
    flyTo(c, THREE.MathUtils.clamp(fitDistance(w, hh, phi), 8, 330), phi, dur);
  }

  // ---------------- labels
  const layer = $('#labels');
  const cLabels = countries.map((c) => {
    const isHome = c.id === 'tw';
    const el = h('button', { class: `cl${isHome ? ' home' : ''}`, type: 'button', tabindex: '-1', 'aria-hidden': 'true' },
      isHome ? '台灣' : c.zh, h('b', { text: isHome ? '政大' : String(c.n) }));
    el.addEventListener('click', () => (isHome ? selectHome() : selectCountry(c)));
    layer.append(el);
    return { el, c, p: new THREE.Vector3(c.label[0], LAND + 0.9, -c.label[1]), on: false, x: -1, y: -1 };
  });
  const rLabels = Object.entries(REGIONS).map(([key, r]) => {
    const b = boxOf(r.ids);
    const el = h('div', { class: 'rl', text: r.name });
    layer.append(el);
    let p = new THREE.Vector3((b[0] + b[2]) / 2, 6, -(b[3] + 3));
    if (key === 'la') { const pe = byId.pe.bbox; p = new THREE.Vector3(pe[0] - 9, 6, -(pe[1] + pe[3]) / 2); }
    if (key === 'asia') { const kr = byId.kr.bbox; p = new THREE.Vector3((b[0] + b[2]) / 2 - 6, 6, -(kr[3] + 4)); }
    return { el, p, on: false, x: -1, y: -1 };
  });
  // screen areas covered by the interface, so labels never sit under it
  const uiRects = () => ['#top', '#search', '#regions', '#hint', '#panel'].map((s) => {
    const el = $(s);
    if (!el || el.offsetParent === null && getComputedStyle(el).position !== 'fixed') return null;
    if (getComputedStyle(el).display === 'none') return null;
    const r = el.getBoundingClientRect();
    return r.width && r.height ? [r.left - 4, r.top - 4, r.right + 4, r.bottom + 4] : null;
  }).filter(Boolean);
  let uiCache = [], uiAt = 0;
  const sPool = Array.from({ length: 26 }, () => {
    const el = h('div', { class: 'sl' });
    el.addEventListener('click', () => { if (el._s) selectSchool(el._s); });
    layer.append(el);
    return { el, on: false, s: null, x: -1, y: -1, w: 0 };
  });
  requestAnimationFrame(() => {
    for (const L of cLabels) { L.w = L.el.offsetWidth; L.h = L.el.offsetHeight; }
    for (const L of rLabels) { L.w = L.el.offsetWidth; L.h = L.el.offsetHeight; }
  });
  const proj = new THREE.Vector3();
  const toScreen = (p) => {
    proj.copy(p).project(camera);
    return [(proj.x * 0.5 + 0.5) * innerWidth, (-proj.y * 0.5 + 0.5) * innerHeight, proj.z];
  };
  const setOn = (L, on) => { if (L.on !== on) { L.on = on; L.el.classList.toggle('on', on); } };
  const moveTo = (L, x, y) => {
    if (Math.abs(L.x - x) > 0.4 || Math.abs(L.y - y) > 0.4) {
      L.x = x; L.y = y;
      L.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
    }
  };
  const tmpV = new THREE.Vector3();
  function updateLabels() {
    const dist = camera.position.distanceTo(controls.target);
    const nowMs = performance.now();
    if (nowMs - uiAt > 400) { uiCache = uiRects(); uiAt = nowMs; }
    const placed = uiCache.slice();
    const fits = (x0, y0, x1, y1) => {
      for (const r of placed) if (x0 < r[2] && x1 > r[0] && y0 < r[3] && y1 > r[1]) return false;
      placed.push([x0, y0, x1, y1]);
      return true;
    };
    // school labels near the view centre
    let used = 0;
    if (dist < 34) {
      const cand = [];
      const R = dist * 0.95 + 4;
      for (const s of schools) {
        const dx = s.x - controls.target.x, dy = -s.y - controls.target.z;
        const d2 = dx * dx + dy * dy;
        if (d2 < R * R || s === state.sel) cand.push([s === state.sel ? -1 : d2, s]);
      }
      cand.sort((a, b) => a[0] - b[0]);
      for (const [, s] of cand) {
        if (used >= sPool.length) break;
        tmpV.set(s.x, LAND + (s._mesh.userData.top || 0.6) + 0.25, -s.y);
        const [x, y, z] = toScreen(tmpV);
        if (z > 1 || x < -60 || x > innerWidth + 60 || y < -20 || y > innerHeight + 20) continue;
        const L = sPool[used];
        if (L.s !== s) {
          L.s = s; L.el._s = s; L.el.textContent = s.zh; L.w = 0;
        }
        if (!L.w) L.w = L.el.offsetWidth || s.zh.length * 12 + 18;
        const w = L.w, hh = 22;
        const x0 = x - w / 2, y0 = y - hh;
        if (s !== state.sel && !fits(x0, y0, x0 + w, y0 + hh)) continue;
        if (s === state.sel) placed.push([x0, y0, x0 + w, y0 + hh]);
        L.el.classList.toggle('sel', s === state.sel);
        moveTo(L, x0, y0);
        setOn(L, true);
        used++;
      }
    }
    for (let i = used; i < sPool.length; i++) setOn(sPool[i], false);
    // country labels
    const order = cLabels.slice().sort((a, b) => (b.c === state.country) - (a.c === state.country) || b.c.n - a.c.n);
    for (const L of order) {
      let show = dist > 10 && dist < 345;
      if (show) {
        const [x, y, z] = toScreen(L.p);
        const w = L.w || 70, hh = L.h || 26;
        const x0 = x - w / 2, y0 = y - hh;
        show = z < 1 && x > -w && x < innerWidth + w && y > 0 && y < innerHeight + hh && fits(x0 - 4, y0 - 2, x0 + w + 4, y0 + hh + 2);
        if (show) moveTo(L, x0, y0);
      }
      setOn(L, show);
      L.el.classList.toggle('sel', L.c === state.country);
    }
    for (const L of rLabels) {
      let show = dist > 130;
      if (show) {
        const [x, y, z] = toScreen(L.p);
        const w = L.w || 120;
        const hh = L.h || 36;
        show = z < 1 && x > 0 && x < innerWidth && y > 40 && y < innerHeight - 40 && fits(x - w / 2, y - 30, x + w / 2, y - 30 + hh);
        if (show) moveTo(L, x - w / 2, y - 30);
      }
      setOn(L, show);
    }
  }

  // ---------------- panel
  const panel = $('#panel');
  const state = { sel: null, country: null, home: false, hover: null };
  const closeBtn = () => h('button', { class: 'x', type: 'button', 'aria-label': '關閉', onclick: clearSelection, text: '×' });
  const fig = (big, small) => h('div', { class: `fig${typeof big === 'number' ? '' : ' txt'}` }, h('b', { text: String(big) }), h('span', { text: small }));
  function openPanel(...kids) {
    panel.replaceChildren(closeBtn(), ...kids);
    panel.classList.add('on');
    panel.scrollTop = 0;
    document.body.classList.toggle('sheet', true);
  }
  function clearSelection() {
    state.sel = null; state.country = null; state.home = false;
    panel.classList.remove('on');
    document.body.classList.remove('sheet');
    pin.visible = false; ring.visible = false;
    setRoute(null);
  }
  function schoolPanel(s) {
    const c = byId[s.c];
    const list = schoolsByCountry[s.c];
    const i = list.indexOf(s);
    const groups = [...new Set(s.rows.map((r) => r[0].replace('組', '')))];
    const rows = h('ul', { class: 'rows' }, ...s.rows.map((r) => h('li', {}, h('span', { text: `${r[0]}・${r[1]}` }), h('span', { text: `${r[2]} 名` }))));
    openPanel(
      h('div', { class: 'strip' }, icon(PLANE_SVG), h('div', {}, h('small', { text: '政大交換登機證' }), h('span', { class: 'to', text: `臺北 → ${s.city}` }))),
      h('div', { class: 'pbody' },
        h('p', { class: 'where', text: `${c.zh}・${c.en}` }),
        h('h2', { text: s.zh }),
        h('p', { class: 'en', text: s.en }),
        h('div', { class: 'perf' }),
        h('div', { class: 'figs' }, fig(s.cancel ? 0 : s.q, '115-1 甄試名額'), fig(groups.length ? groups.join('・') : '—', '開放語組')),
        s.rows.length ? rows : null,
        s.cancel ? h('p', { class: 'note', text: '本期名額取消：一覽表註明該校無限期暫停招收國際交換生。' }) : null,
        h('div', { class: 'acts' },
          h('a', { class: 'pri', href: SHEET, target: '_blank', rel: 'noopener', text: '看國合處一覽表' }),
          h('a', { href: `https://www.google.com/search?q=${encodeURIComponent(s.en)}`, target: '_blank', rel: 'noopener', text: '搜尋學校官網' })),
        h('div', { class: 'nav' },
          h('button', { type: 'button', disabled: i === 0, onclick: () => selectSchool(list[i - 1]) }, '上一所'),
          h('span', { text: `${c.zh}第 ${i + 1}／${list.length} 所` }),
          h('button', { type: 'button', disabled: i === list.length - 1, onclick: () => selectSchool(list[i + 1]) }, '下一所'))));
  }
  function countryPanel(c) {
    const list = schoolsByCountry[c.id] || [];
    openPanel(
      h('div', { class: 'strip country' }, icon(ISLAND_SVG), h('div', {}, h('small', { text: REGIONS[regionOf[c.id]]?.name || '' }), h('span', { class: 'to', text: `${c.zh}島` }))),
      h('div', { class: 'pbody' },
        h('h2', { text: c.zh }),
        h('p', { class: 'en', text: c.en }),
        h('p', { class: 'lm' }, h('i', { text: '地標' }), `${c.lm.zh}（${c.lm.en}）`),
        h('div', { class: 'perf' }),
        h('div', { class: 'figs' }, fig(list.length, '所姊妹校'), fig(c.quota, '個甄試名額')),
        h('ol', { class: 'list' }, ...list.map((s) => h('li', {}, h('button', { type: 'button', onclick: () => selectSchool(s) },
          h('span', { class: 't', text: s.zh }), h('span', { class: 'c', text: `${s.city}・${s.en}` }), h('span', { class: 'q', text: s.cancel ? '暫停' : `${s.q} 名` })))))));
  }
  function homePanel() {
    const regs = Object.entries(REGIONS).map(([k, r]) => {
      const n = r.ids.reduce((a, id) => a + (schoolsByCountry[id]?.length || 0), 0);
      return h('button', { type: 'button', onclick: () => goRegion(k) }, h('b', { text: String(n) }), h('span', { text: `所在${r.name}` }), h('small', { text: `${r.ids.filter((id) => id !== 'tw').length} 個國家與地區` }));
    });
    openPanel(
      h('div', { class: 'strip home' }, icon(PLANE_SVG), h('div', {}, h('small', { text: '所有航線的起點' }), h('span', { class: 'to', text: '國立政治大學' }))),
      h('div', { class: 'pbody' },
        h('h2', { text: '國立政治大學' }),
        h('p', { class: 'en', text: `${home.en}・${home.city}` }),
        h('div', { class: 'perf' }),
        h('div', { class: 'figs' }, fig(schools.length, '所姊妹校'), fig(totalQuota, '個甄試名額')),
        h('div', { class: 'regs' }, ...regs),
        h('p', { class: 'small', text: '資料：國合處〈115.01 學校清單（總）〉校級交換學校一覽表，名額為 115-1 甄試開放、116 學年出發的交換名額。打開「航線」可以看到政大連到每個國家的路線。' })));
  }

  const setNav = (k) => document.querySelectorAll('#regions button[data-region]').forEach((b) => b.classList.toggle('on', b.dataset.region === k));
  function selectSchool(s, fly = true) {
    if (!s) return;
    setNav(null);
    state.sel = s; state.country = byId[s.c]; state.home = false;
    schoolPanel(s);
    const m = s._mesh;
    pin.position.set(s.x, LAND + m.userData.top + 0.12, -s.y);
    pin.visible = true;
    ring.position.set(s.x, LAND + 0.02, -s.y);
    ring.visible = true;
    setRoute(s);
    if (fly) flyTo(new THREE.Vector3(s.x, LAND, -s.y), sheetMode() ? 14 : 12.5, 0.88);
    bounce(m);
  }
  function selectCountry(c, fly = true) {
    if (c.id === 'tw') return selectHome();
    setNav(null);
    state.sel = null; state.country = c; state.home = false;
    pin.visible = false; ring.visible = false; setRoute(null);
    countryPanel(c);
    if (fly) {
      const b = c.bbox;
      const phi = 0.82;
      const w = b[2] - b[0], hh = b[3] - b[1];
      flyTo(new THREE.Vector3((b[0] + b[2]) / 2, LAND, -(b[1] + b[3]) / 2), THREE.MathUtils.clamp(fitDistance(w, hh, phi) * (sheetMode() ? 1.15 : 1.05), 7, 200), phi);
    }
    bounce(c._lm);
  }
  function selectHome(fly = true) {
    setNav('home');
    state.sel = null; state.country = byId.tw; state.home = true;
    pin.visible = false; ring.visible = false; setRoute(null);
    homePanel();
    if (fly) flyTo(new THREE.Vector3(home.x, LAND, -home.y), sheetMode() ? 20 : 17, 0.9);
  }
  const bounces = [];
  function bounce(m) { if (m && !reduced) bounces.push({ m, t: 0 }); }

  // ---------------- region nav
  const navBtns = [...document.querySelectorAll('#regions button[data-region]')];
  function goRegion(k) {
    navBtns.forEach((b) => b.classList.toggle('on', b.dataset.region === k));
    if (k === 'home') return selectHome();
    if (k === 'all') { clearSelection(); flyToBox(worldBox, 0.62, 1.6); return; }
    clearSelection();
    flyToBox(boxOf(REGIONS[k].ids), 0.8);
  }
  navBtns.forEach((b) => b.addEventListener('click', () => goRegion(b.dataset.region)));
  const routesBtn = $('#routes-btn');
  routesBtn.addEventListener('click', () => {
    allRoutes.visible = !allRoutes.visible;
    routesBtn.setAttribute('aria-pressed', String(allRoutes.visible));
    if (allRoutes.visible) flyToBox(worldBox, 0.62, 1.4);
  });

  // ---------------- search
  const q = $('#q'), results = $('#results');
  const norm = (t) => t.toLowerCase().replace(/臺/g, '台').normalize('NFKD').replace(/[̀-ͯ]/g, '');
  const index = [
    ...countries.filter((c) => c.id !== 'tw').map((c) => ({ c, key: norm(`${c.zh} ${c.en} ${c.lm.zh} ${c.lm.en}`) })),
    { home: true, key: norm('國立政治大學 政大 nccu national chengchi university 台灣 台北') },
    ...schools.map((s) => ({ s, key: norm(`${s.zh} ${s.en} ${s.city} ${byId[s.c].zh} ${byId[s.c].en}`) })),
  ];
  let hits = [], hiIdx = 0;
  function renderResults() {
    const t = norm(q.value.trim());
    if (!t) { results.classList.remove('on'); results.replaceChildren(); return; }
    hits = index.filter((e) => e.key.includes(t)).slice(0, 12);
    hiIdx = 0;
    if (!hits.length) {
      results.replaceChildren(h('li', { class: 'none', text: '找不到符合的姊妹校，換個關鍵字試試。' }));
    } else {
      results.replaceChildren(...hits.map((e, i) => {
        const label = e.s ? e.s.zh : e.c ? `${e.c.zh}（${e.c.n} 所）` : '國立政治大學';
        const meta = e.s ? `${byId[e.s.c].zh}・${e.s.city}` : e.c ? e.c.en : '起點';
        return h('li', { role: 'option' }, h('button', { type: 'button', class: i === 0 ? 'hi' : null, onclick: () => choose(e) }, h('span', { class: 't', text: label }), h('span', { class: 'm', text: meta })));
      }));
    }
    results.classList.add('on');
  }
  function choose(e) {
    results.classList.remove('on');
    q.value = '';
    q.blur();
    if (e.s) selectSchool(e.s);
    else if (e.c) selectCountry(e.c);
    else selectHome();
  }
  q.addEventListener('input', renderResults);
  q.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter' && hits.length) { ev.preventDefault(); choose(hits[hiIdx]); }
    else if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
      ev.preventDefault();
      if (!hits.length) return;
      hiIdx = (hiIdx + (ev.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length;
      [...results.querySelectorAll('button')].forEach((b, i) => b.classList.toggle('hi', i === hiIdx));
    } else if (ev.key === 'Escape') { q.value = ''; renderResults(); q.blur(); }
  });
  document.addEventListener('pointerdown', (ev) => { if (!$('#search').contains(ev.target)) results.classList.remove('on'); });

  // ---------------- about dialog
  const about = $('#about');
  $('#about-btn').addEventListener('click', () => { about.classList.add('on'); $('#about-close').focus(); });
  $('#about-close').addEventListener('click', () => about.classList.remove('on'));
  addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape') return;
    if (about.classList.contains('on')) about.classList.remove('on');
    else if (panel.classList.contains('on')) clearSelection();
  });

  // ---------------- picking
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const pickables = [...schoolMeshes, ...landmarkMeshes, homeMesh, star, ...islandMeshes];
  function pickAt(cx, cy) {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(pickables, false)[0];
    return hit ? hit.object : null;
  }
  const tip = $('#tip');
  let pointer = null, hoverDirty = false, down = null;
  const dom = renderer.domElement;
  dom.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  dom.addEventListener('pointerup', (e) => {
    if (!down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    const quick = performance.now() - down.t < 650;
    down = null;
    if (moved > 7 || !quick) return;
    const o = pickAt(e.clientX, e.clientY);
    if (!o) return;
    const u = o.userData;
    if (u.kind === 'school') selectSchool(u.s);
    else if (u.kind === 'landmark' || u.kind === 'island') selectCountry(u.c);
    else if (u.kind === 'home') selectHome();
  });
  dom.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { pointer = e; hoverDirty = true; } });
  dom.addEventListener('pointerleave', () => { pointer = null; setHover(null); tip.style.display = 'none'; });
  function setHover(o) {
    if (state.hover === o) return;
    const prev = state.hover;
    if (prev && prev.material.emissive && prev.userData.kind !== 'home') prev.material.emissive.setRGB(0, 0, 0);
    state.hover = o;
    if (o && (o.userData.kind === 'school' || o.userData.kind === 'landmark')) o.material.emissive.set('#ff9a4a').multiplyScalar(0.28);
  }
  function doHover() {
    hoverDirty = false;
    if (!pointer || flight || down) { return; }
    const o = pickAt(pointer.clientX, pointer.clientY);
    setHover(o && o.userData.kind !== 'island' ? o : null);
    dom.style.cursor = o ? 'pointer' : '';
    if (!o) { tip.style.display = 'none'; return; }
    const u = o.userData;
    let a = '', b = '';
    if (u.kind === 'school') { a = u.s.zh; b = `${byId[u.s.c].zh}・${u.s.city}・名額 ${u.s.q}`; }
    else if (u.kind === 'landmark') { a = u.c.lm.zh; b = u.c.id === 'tw' ? '台灣・政大的家' : `${u.c.zh}・${u.c.n} 所姊妹校`; }
    else if (u.kind === 'home') { a = '國立政治大學'; b = '所有航線的起點'; }
    else { a = u.c.zh; b = u.c.id === 'tw' ? '政大所在地' : `${u.c.n} 所姊妹校`; }
    tip.replaceChildren(h('b', { text: a }), b);
    tip.style.display = 'block';
    const x = Math.min(innerWidth - tip.offsetWidth - 8, pointer.clientX + 14);
    const y = Math.min(innerHeight - tip.offsetHeight - 8, pointer.clientY + 16);
    tip.style.transform = `translate(${x}px,${y}px)`;
  }

  // ---------------- resize
  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });

  // ---------------- initial view
  const center = new THREE.Vector3((bx0 + bx1) / 2, LAND, -(by0 + by1) / 2);
  controls.target.copy(center);
  camera.position.copy(center).add(_v.setFromSpherical(new THREE.Spherical(520, 0.5, 0)));
  camera.lookAt(center);
  flyToBox(sheetMode() ? boxOf(['tw', 'jp', 'kr', 'hk', 'ph', 'vn']) : worldBox, sheetMode() ? 0.75 : 0.62, reduced ? 0.01 : 2.6);
  if (sheetMode()) setNav('asia');
  if (coarse) $('#hint').textContent = '單指拖曳移動，雙指旋轉縮放；點建築看學校、點地標看國家';

  setProgress(1, '出發！');
  requestAnimationFrame(() => $('#loading').classList.add('done'));
  window.__island = {
    scene, camera, controls, selectSchool, selectCountry, selectHome, goRegion, schools, countries, byId, flyToBox,
    look: (id, d = 6.5) => { const c = byId[id]; flight = null; const t = new THREE.Vector3(c.lm.x, LAND + 1, -c.lm.y); controls.target.copy(t); camera.position.copy(t).add(new THREE.Vector3(0, d * 0.62, d * 0.78)); camera.lookAt(t); },
    screenOf: (s) => { const p = toScreen(new THREE.Vector3(s.x, LAND + 0.3, -s.y)); return [p[0], p[1]]; },
  };

  // ---------------- loop
  const clock = new THREE.Clock();
  const sunHalf = { v: 0 };
  function tick() {
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    const now = performance.now();
    if (!stepFlight(now)) controls.update();
    // keep the view near the world
    const tx = THREE.MathUtils.clamp(controls.target.x, bx0 - 30, bx1 + 30);
    const tz = THREE.MathUtils.clamp(controls.target.z, -by1 - 30, -by0 + 30);
    if (tx !== controls.target.x || tz !== controls.target.z) {
      const dx = tx - controls.target.x, dz = tz - controls.target.z;
      controls.target.x += dx; controls.target.z += dz;
      camera.position.x += dx; camera.position.z += dz;
    }
    const dist = camera.position.distanceTo(controls.target);
    scene.fog.near = dist * 1.05 + 20;
    scene.fog.far = dist * 3.6 + 160;
    sky.position.copy(camera.position);
    // sun + shadow frustum follow the view
    const half = THREE.MathUtils.clamp(dist * 0.62, 7, 90);
    sun.position.copy(controls.target).addScaledVector(SUN_DIR, 150);
    sun.target.position.copy(controls.target);
    if (Math.abs(sunHalf.v - half) > half * 0.08) {
      sunHalf.v = half;
      const sc = sun.shadow.camera;
      sc.left = -half; sc.right = half; sc.top = half; sc.bottom = -half;
      sc.near = 10; sc.far = 320;
      sc.updateProjectionMatrix();
    }
    oceanMat.uniforms.uTime.value = t;
    routeMat.uniforms.uTime.value = t;
    allMat.uniforms.uTime.value = t;
    for (const b of spinners) b.rotation.z -= b.userData.speed * dt;
    const camH = camera.position.y;
    cloudMat.opacity = THREE.MathUtils.clamp((camH - 55) / 60, 0, 0.92);
    const cv = cloudMat.opacity > 0.02;
    for (const c of clouds) {
      c.visible = cv;
      c.position.x += c.userData.v * dt;
      if (c.position.x > bx1 + 30) c.position.x = bx0 - 30;
    }
    for (const b of boats) {
      const u = b.userData;
      u.a += u.w * dt;
      b.position.set(u.cx + Math.cos(u.a) * u.r, 0.02 + Math.sin(t * 2 + u.a) * 0.02, -(u.cy + Math.sin(u.a) * u.r));
      b.rotation.y = -u.a + (u.w > 0 ? 0 : Math.PI);
    }
    star.rotation.y = t * 1.2;
    star.position.y = 2.1 + (reduced ? 0 : Math.sin(t * 2) * 0.12);
    if (pin.visible) {
      pin.position.y = LAND + state.sel._mesh.userData.top + 0.12 + (reduced ? 0 : Math.abs(Math.sin(t * 2.6)) * 0.18);
      pin.rotation.y = t;
      const pr = 1 + (reduced ? 0 : (Math.sin(t * 3) + 1) * 0.08);
      ring.scale.setScalar(pr);
    }
    if (route) {
      route.t = (route.t + dt * (5.5 / route.L)) % 1;
      const p = route.curve.getPointAt(route.t);
      const tan = route.curve.getTangentAt(route.t);
      plane.position.copy(p);
      plane.lookAt(_v.copy(p).add(tan));
    }
    for (let i = bounces.length - 1; i >= 0; i--) {
      const b = bounces[i];
      b.t += dt;
      const k = b.t / 0.6;
      if (k >= 1) { b.m.scale.setScalar(1); bounces.splice(i, 1); continue; }
      b.m.scale.set(1 + Math.sin(k * Math.PI) * 0.12, 1 + Math.sin(k * Math.PI) * 0.22, 1 + Math.sin(k * Math.PI) * 0.12);
    }
    if (hoverDirty) doHover();
    updateLabels();
    renderer.render(scene, camera);
    requestAnimationFrame(tick);
  }
  tick();
}

start().catch((e) => {
  console.error(e);
  const m = document.querySelector('#loadmsg');
  if (m) m.textContent = `出了點問題：${e.message}`;
});
