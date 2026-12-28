// 研究所の建物。設備Lvとランクから毎回組み立て、材質ごとに1メッシュへまとめて軽くする。
import * as THREE from 'three';
import { mergeGeometries } from '../../vendor/addons/utils/BufferGeometryUtils.js';
import { textures, DRESS, floorOf } from './dress.js';
import { outdoors, SEASONS, tree, flowers } from './outdoors.js';
import { RoundedBoxGeometry } from '../../vendor/addons/geometries/RoundedBoxGeometry.js';
export const PITCH = 17, HALF = 7;
export const PLOT = { super: [-1, -1], data: [0, -1], robot: [1, -1], gpu: [-1, 0], main: [0, 0], lab: [1, 0], train: [-1, 1], disc: [0, 1], hall: [1, 1] };
export const RC = { super: '#2f6fe0', data: '#0c9fb8', robot: '#e0702a', gpu: '#1f9d72', main: '#ff5a3c', lab: '#c2438c', train: '#7a56c9', disc: '#e0a100', hall: '#d8433f' };
const V = (x, y, z) => new THREE.Vector3(x, y, z), C = new THREE.Color(), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler();

export class Builder {
  constructor(ox = 0, oz = 0, fy = .058) { this.o = [ox, oz]; this.g = {}; this.fy = fy; this.Q = []; }
  /** 接地の影(ao)と光だまり(pool)。描画の軽い一枚絵で、家具を床に落ち着かせる */
  quad(k, x, z, w, d, a = 1, ry = 0) { const g = new THREE.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2); g.rotateY(ry); g.translate(x + this.o[0], this.fy + (k === 'pool' ? .012 : .004), z + this.o[1]); const c = new Float32Array(16).fill(1); for (let i = 0; i < 4; i++) c[i * 4 + 3] = a; g.setAttribute('color', new THREE.BufferAttribute(c, 4)); (this.g[k] ||= []).push(g); }
  shade(x, z, w, d, ry = 0) { this.quad('ao', x, z, w, d, .55, ry); }
  pool(x, z, w, d) { this.quad('pool', x, z, w, d, 1); }
  roof(m, c, x, y, z, w, h, d) { return this.add(m === 'glow' ? 'hangG' : 'hang', c, new THREE.BoxGeometry(w, h, d), x, y, z); }
  auto(m, x, y, z, w, h, d, ry) { if (y <= .14 && h > .22 && w < 9 && d < 9 && w * d > .05 && (m === 'solid' || m === 'metal')) this.quad('ao', x, z, w * 1.12 + .42, d * 1.12 + .42, Math.min(.75, .35 + h * .25), ry); }
  add(mat, color, geo, x, y, z, ry = 0, rx = 0, rz = 0) {
    geo = geo.index ? geo.toNonIndexed() : geo.clone(); geo.deleteAttribute('uv'); if (geo.attributes.uv1) geo.deleteAttribute('uv1');
    M4.compose(V(x + this.o[0], y, z + this.o[1]), Q.setFromEuler(EU.set(rx, ry, rz, 'YXZ')), V(1, 1, 1)); geo.applyMatrix4(M4);
    C.set(color); const n = geo.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = C.r; a[i * 3 + 1] = C.g; a[i * 3 + 2] = C.b; } geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
    (this.g[mat] ||= []).push(geo); return this;
  }
  box(m, c, x, y, z, w, h, d, ry = 0) { this.auto(m, x, y, z, w, h, d, ry); return this.add(m, c, new THREE.BoxGeometry(w, h, d), x, y + h / 2, z, ry); }
  rbox(m, c, x, y, z, w, h, d, r = .08, ry = 0) { this.auto(m, x, y, z, w, h, d, ry); return this.add(m, c, new RoundedBoxGeometry(w, h, d, 1, r), x, y + h / 2, z, ry); }
  cyl(m, c, x, y, z, r, h, r2 = r, s = 20) { this.auto(m, x, y, z, r * 2, h, r * 2, 0); return this.add(m, c, new THREE.CylinderGeometry(r2, r, h, s), x, y + h / 2, z); }
  ball(m, c, x, y, z, r, s = 14) { return this.add(m, c, new THREE.SphereGeometry(r, s, s * .7 | 0), x, y, z); }
  tor(m, c, x, y, z, R, r, rx = Math.PI / 2, ry = 0, s = 40, arc = Math.PI * 2) { return this.add(m, c, new THREE.TorusGeometry(R, r, 8, s, arc), x, y, z, ry, rx); }
  build(mats, parent) { for (const k in this.g) { const m = new THREE.Mesh(mergeGeometries(this.g[k]), mats[k]); m.castShadow = k === 'solid' || k === 'metal'; m.receiveShadow = k === 'solid' || k === 'metal'; if (k === 'ao' || k === 'pool') m.renderOrder = 1; if (k === 'glass') m.renderOrder = 2; if (k === 'hang' || k === 'hangG') { m.castShadow = m.receiveShadow = false; mats.hung.push(m); } parent.add(m); } }
}
export function makeMats(tx) {
  const M = {
    hung: [], // 天井から吊る照明など。近くで見るときは隠す
    solid: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, metalness: 0 }),
    metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, metalness: .35 }),
    glass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .08, metalness: .1, transparent: true, opacity: .2, depthWrite: false, side: THREE.DoubleSide }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    ao: new THREE.MeshBasicMaterial({ vertexColors: true, color: '#1a2c28', transparent: true, opacity: .62, depthWrite: false, map: tx.blob, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    pool: new THREE.MeshBasicMaterial({ vertexColors: true, color: '#ffd9a0', transparent: true, opacity: 0, depthWrite: false, map: tx.halo, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
    foot: new THREE.MeshBasicMaterial({ color: '#14241f', transparent: true, opacity: .42, depthWrite: false, map: tx.halo, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
  }; M.hang = M.solid; M.hangG = M.glow; return M;
}
function tex(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const screenTex = {
  off: x => { x.fillStyle = '#122423'; x.fillRect(0, 0, 256, 160); },
  code: (x) => { x.fillStyle = '#0c2b2a'; x.fillRect(0, 0, 256, 160); for (let i = 0; i < 12; i++) { x.fillStyle = ['#8fe3cf', '#ffd27a', '#ff8d76', '#cdeee6'][i * 7 % 4]; x.fillRect(12 + (i % 4) * 14, 12 + i * 12, 40 + (i * 53) % 130, 5); } },
  chart: x => { x.fillStyle = '#f4faf8'; x.fillRect(0, 0, 256, 160); x.strokeStyle = '#ff5a3c'; x.lineWidth = 5; x.beginPath(); for (let i = 0; i < 60; i++) x.lineTo(14 + i * 3.9, 100 - Math.exp(-(((i - 34) / 7) ** 2)) * 72 + Math.sin(i * 2.3) * 7); x.stroke(); x.fillStyle = '#0c9fb8'; for (let i = 0; i < 12; i++) x.fillRect(16 + i * 19, 150 - (i * 37 % 34), 11, i * 37 % 34); },
  doc: x => { x.fillStyle = '#fbfaf4'; x.fillRect(0, 0, 256, 160); x.fillStyle = '#5a4a8a'; x.fillRect(20, 14, 130, 9); for (let i = 0; i < 9; i++) { x.fillStyle = i % 4 === 2 ? '#ffb3a0' : '#b9c4bf'; x.fillRect(20, 36 + i * 13, 150 + (i * 47) % 62, 5); } },
  sim: x => { x.fillStyle = '#0d1f33'; x.fillRect(0, 0, 256, 160); for (let i = 0; i < 260; i++) { const a = i * .24, r = i * .28; x.fillStyle = ['#8fd3ff', '#ffd27a', '#ff8fa3'][i % 3]; x.fillRect(128 + Math.cos(a) * r * 1.5, 80 + Math.sin(a) * r, 3, 3); } },
};

export class Lab {
  constructor(scene, tx) {
    this.scene = scene; this.root = new THREE.Group(); scene.add(this.root); this.tx = tx || textures(); this.mats = makeMats(this.tx); this.season = 'spring'; this.anim = []; this.busy = {}; this.walls = []; this.rank = 1; this.fac = {};
    this.scr = Object.fromEntries(Object.entries(screenTex).map(([k, f]) => [k, new THREE.MeshBasicMaterial({ map: tex(256, 160, f), toneMapped: false })]));
    this.slide = tex(512, 288, x => { x.fillStyle = '#14302f'; x.fillRect(0, 0, 512, 288); }); this.buildSpots();
  }
  /** 動く小物を組み立てるための部品箱 */
  sub() { const b = new Builder(); b.auto = () => {}; return b; }
  /** 立ち位置。活動場所ごとに [x, z, 向き, 座るか] */
  buildSpots() {
    const S = this.spots = {}; const at = (k, l) => { const [i, j] = PLOT[k]; S[k] = l.map(([x, z, r, sit]) => ({ x: x + i * PITCH, z: z + j * PITCH, r, sit: !!sit, lx: x, lz: z })); };
    const desks = []; for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) for (const x of [2.55, 4.55]) for (const z of sz > 0 ? [2.9, 5.3] : [-2.9, -5.2]) desks.push([sx * x, z + .82, Math.PI, 1]);
    desks.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1])); at('main', desks); this.desks = desks;
    const docks = []; for (const z of [2.2, -2.2, 3.7, -3.7, 5.2, -5.2]) docks.push([-6.35, z, Math.PI / 2], [6.35, z, -Math.PI / 2]); for (const x of [2.2, -2.2, 3.8]) docks.push([x, -6.45, 0]);
    S.dock = docks.map(([x, z, r]) => ({ x, z, r, lx: x, lz: z })); this.docks = docks;
    const ring = (n, R, off = 0) => Array.from({ length: n }, (_, i) => { const a = i / n * 6.283 + off; return [Math.sin(a) * R, Math.cos(a) * R, a + Math.PI]; });
    S.table = ring(8, 1.95, .4).map(([x, z, r]) => ({ x, z, r, lx: x, lz: z }));
    at('disc', ring(10, 2.75, .3).map(s => [...s, 1])); at('lab', [[-3.4, -2.2, Math.PI], [0, -2.2, Math.PI], [3.4, -2.2, Math.PI], [-3.4, 3, Math.PI], [3.4, 3, Math.PI], [-1.7, 5.6, Math.PI], [1.7, 5.6, Math.PI], [5.4, 0, 1.57]]);
    S.walk = [[8.5, 8.5], [-8.5, 8.5], [8.5, -8.5], [-8.5, -8.5], [0, 8.5], [8.5, 0], [-8.5, 0], [0, 25.5], [8.5, 25.5], [25.5, 8.5]].map(([x, z]) => ({ x, z, r: x + z, lx: x, lz: z }));
    S.board = [[2.7, -5.9], [4.9, -5.9], [3.8, -5.5], [2.2, -5.2], [5.4, -5.2]].map(([x, z]) => ({ x: x + PLOT.disc[0] * PITCH, z: z + PLOT.disc[1] * PITCH, r: Math.PI, lx: x, lz: z }));
    at('robot', [[-3.6, 1.4, Math.PI], [3.6, 1.4, Math.PI], [0, 1.8, Math.PI], [-3.6, 5, Math.PI], [3.6, 5, Math.PI], [0, 5, Math.PI], [-5.8, 3, 1.57], [5.8, 3, -1.57]]);
    at('data', [[-2.4, .2, Math.PI], [0, .4, Math.PI], [2.4, .2, Math.PI], [-4, 1.4, Math.PI], [4, 1.4, Math.PI], [-1.4, 3, Math.PI], [1.4, 3, Math.PI], [0, 5, Math.PI]]);
    at('gpu', [[1.8, -3, -1.57], [1.8, 0, -1.57], [1.8, 3, -1.57], [4, -3, -1.57], [4, 3, -1.57], [4.6, 0, -1.57], [1.8, -5, -1.57], [1.8, 5, -1.57]]);
    at('super', ring(8, 4.9, .785)); at('train', [[-4.4, -3.6, 0], [0, -3.6, 0], [4.4, -3.6, 0], [-4.4, 1, 0], [4.4, 1, 0], [-4.4, 4.9, 0], [0, 4.9, 0], [4.4, 4.9, 0]]); at('hall', [[-1.5, -4.2, .15], [1.5, -4.2, -.15], [-3, -4, .2], [3, -4, -.2], [-1.2, .6, Math.PI], [1.2, .6, Math.PI], [3.2, .6, Math.PI], [-3.2, .6, Math.PI]]);
  }
  setSlide(title, sub, color) { const c = this.slide.image, x = c.getContext('2d'); x.fillStyle = '#fbfdfc'; x.fillRect(0, 0, 512, 288); x.fillStyle = color; x.fillRect(0, 0, 512, 16); x.fillStyle = '#14211f'; x.font = '700 30px "Zen Kaku Gothic New","Hiragino Sans",sans-serif'; let l = '', y = 70; for (const ch of title) { if (x.measureText(l + ch).width > 450) { x.fillText(l, 30, y); l = ''; y += 40; if (y > 160) break; } l += ch; } x.fillText(l, 30, y); x.fillStyle = color; x.font = '700 24px "Zen Kaku Gothic New","Hiragino Sans",sans-serif'; x.fillText(sub, 30, 262); x.strokeStyle = color; x.lineWidth = 5; x.beginPath(); for (let i = 0; i < 50; i++) x.lineTo(300 + i * 3.8, 250 - Math.exp(-(((i - 30) / 6) ** 2)) * 70); x.stroke(); this.slide.needsUpdate = true; }
  rebuild(fac, rank, cap, season = 'spring') {
    this.season = season;
    this.root.traverse(o => { if (o.geometry && !o.userData.keep) o.geometry.dispose(); }); this.root.clear(); this.mats.hung.length = 0; this.anim = []; this.walls = []; this.fac = { ...fac }; this.rank = rank; this.monitors = [];
    const g = new Builder(0, 0, .062); g.lite = this.lite; this.grounds(g, rank); g.build(this.mats, this.root);
    for (const k in PLOT) { const [i, j] = PLOT[k], b = new Builder(i * PITCH, j * PITCH, (k === 'main' ? rank : fac[k]) ? .13 : .012), l = k === 'main' ? rank : fac[k]; if (l) { this.shell(b, k, l, i * PITCH, j * PITCH); this[k](b, l, i * PITCH, j * PITCH, cap); DRESS[k](b, l, this, cap); } else this.empty(b, k); b.build(this.mats, this.root); }
  }
  grounds(b, rank) {
    const P = PITCH, pv = (x, z, w, d) => { const g = new THREE.PlaneGeometry(w, d); const u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, u.getX(i) * w / 2, u.getY(i) * d / 2); const m = new THREE.Mesh(g, this.tx.pave); m.rotation.x = -Math.PI / 2; m.position.set(x, .05, z); m.receiveShadow = true; this.root.add(m); };
    for (const s of [-1, 1]) { pv(s * P / 2, 0, 3, 48); for (const j of [-1, 0, 1]) pv(j * P, s * P / 2, 14, 3); pv(s * P * 1.5, 0, 3, P * 3 + 3); for (const j of [-1, 0, 1]) pv(j * P, s * P * 1.5, 14, 3); pv(s * P / 2, P * 1.5, 3, 3); pv(s * P / 2, -P * 1.5, 3, 3); }
    outdoors(this, b, rank, SEASONS[this.season]);
    if (rank >= 2) { b.cyl('solid', '#cfd4cb', 14, 0, 33, 4.6, .3, 4.6, 40); b.cyl('metal', '#5fb3b0', 14, .2, 33, 4.2, .14, 4.2, 40); b.rbox('solid', '#f5f6f2', -14, 0, 34, 9, .9, .6, .1); b.box('glow', '#ff5a3c', -14, .95, 34, 9, .06, .5); }
    if (rank >= 3) { for (const [x, z, w, h, d] of [[-37, -12, 10, 6, 14], [-39, 10, 12, 4.2, 12]]) { b.rbox('solid', '#eef0eb', x, 0, z, w, h, d, .25); for (let f = 0; f < h / 1.5 - .5; f++) b.box('glow', '#ffe9c2', x, .7 + f * 1.5, z, w + .06, .45, d * .92); b.box('metal', '#3c4c4a', x, h, z, w * .9, .25, d * .9); for (let q = 0; q < 6; q++) b.add('metal', '#1d3f66', new THREE.BoxGeometry(w * .8, .08, 1.5), x, h + .7, z - d * .36 + q * d * .145, 0, .4); } }
    if (rank >= 4) { b.tor('metal', '#e8ebe6', 0, .9, 0, 40, 1.25, Math.PI / 2, 0, 140); for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; b.add('solid', '#ff5a3c', new THREE.BoxGeometry(3.4, 3.2, 1.6), Math.sin(a) * 40, 1.1, Math.cos(a) * 40, a + Math.PI / 2 * 0); } b.tor('glow', '#7fe6ff', 0, 2.2, 0, 40, .07, Math.PI / 2, 0, 160);
      const m = new THREE.Mesh(new THREE.SphereGeometry(.55, 12, 8), new THREE.MeshBasicMaterial({ color: '#d8fbff', toneMapped: false })), m2 = m.clone(); this.root.add(m, m2); this.anim.push(t => { const a = t * 1.9; m.position.set(Math.sin(a) * 40, 2.2, Math.cos(a) * 40); m2.position.set(Math.sin(-a + 1) * 40, 2.2, Math.cos(-a + 1) * 40); }); }
    if (rank >= 5) { const tx = -40, tz = -40; for (let i = 0; i < 26; i++) { const s = 10 - i * .23; b.add(i % 2 ? 'glow' : 'solid', i % 2 ? '#ffe3b0' : '#f3f5f1', new THREE.BoxGeometry(s * (i % 2 ? .93 : 1), i % 2 ? .75 : .9, s * (i % 2 ? .93 : 1)), tx, .5 + i * 1.65, tz, i * .075); if (i % 2 === 0) b.add('metal', '#7d918e', new THREE.BoxGeometry(s * .9, .8, s * .9), tx, 1.3 + i * 1.65, tz, i * .075); } b.cyl('metal', '#dfe5e2', tx, 43, tz, .3, 12, .05);
      for (const [x, z, r] of [[42, -36, 8], [38, 42, 6]]) { b.add('glass', '#bfeee4', new THREE.SphereGeometry(r, 24, 12, 0, 6.283, 0, 1.571), x, 0, z); for (let i = 0; i < 6; i++) b.tor('metal', '#f3f5f1', x, 0, z, r, .09, 0, i * Math.PI / 6, 40, Math.PI); b.tor('metal', '#f3f5f1', x, r * .5, z, r * .866, .08); for (let i = 0; i < 7; i++) b.ball('solid', '#5f9f6a', x + Math.sin(i * 2) * r * .5, 1.2, z + Math.cos(i * 2) * r * .5, 1.3, 8); }
      const halo = new THREE.Mesh(new THREE.TorusGeometry(9, .16, 8, 80), new THREE.MeshBasicMaterial({ color: '#ffb199', toneMapped: false })); halo.position.set(tx, 48, tz); halo.rotation.x = 1.3; this.root.add(halo); this.anim.push((t) => { halo.rotation.z = t * .3; halo.rotation.x = 1.4 + Math.sin(t * .4) * .15; }); }
  }
  empty(b, k) { // 建設予定地。季節の草花と、測量の杭
    const S = SEASONS[this.season], q = PLOT[k][0] * 31 + PLOT[k][1] * 17 + 60; for (const s of [-1, 1]) for (let i = -3; i <= 3; i++) { b.box('solid', '#f3f0e2', i * 1.9, 0, s * 6.4, 1, .05, .1); b.box('solid', '#f3f0e2', s * 6.4, 0, i * 1.9, .1, .05, 1); } for (const x of [-6.4, 6.4]) for (const z of [-6.4, 6.4]) b.cyl('solid', '#ff5a3c', x, 0, z, .07, .8, .05, 8);
    flowers(b, -3.4, 2, 5, 6, S, 70, q); flowers(b, 3, -2.6, 6, 6, S, 60, q + 200); tree(b, -4.4, -4.2, 2.6, S, q % 7); tree(b, 4.9, 3.6, 2.1, S, q % 5 + 1); for (let i = 0; i < 5; i++) b.add('solid', i % 2 ? '#b9beb6' : '#a3aba5', new THREE.DodecahedronGeometry(.3 + i * .05, 0), 1.5 + Math.sin(i * 2.1) * 1.6, .15, 3.6 + Math.cos(i * 2.1) * 1.4, i); b.box('solid', '#a9794f', 0, 0, 5.4, .1, 1, .1); b.rbox('solid', '#fbfcfa', 0, .8, 5.42, 1.7, .9, .1, .04); b.box('solid', RC[k], 0, 1.45, 5.5, 1.4, .12, .04); }
  shell(b, k, l, X, Z) {
    const c = RC[k]; b.box('solid', '#dfe3dd', 0, 0, 0, 14, .1, 14); const f = new THREE.Mesh(new THREE.PlaneGeometry(13.9, 13.9), this.tx[floorOf(k, l)]); f.rotation.x = -Math.PI / 2; f.position.set(X, .123, Z); f.receiveShadow = true; this.root.add(f);
    for (const s of [-1, 1]) { b.quad('ao', s * 6.6, 0, .9, 14, .8); b.quad('ao', 0, s * 6.6, 14, .9, .8); }
    const H = 2.3 + l * .22, w = (x, z, ww, d) => this.walls.push([X + x - ww / 2 - .3, Z + z - d / 2 - .3, X + x + ww / 2 + .3, Z + z + d / 2 + .3]);
    for (const s of [-1, 1]) for (const q of [-1, 1]) {
      const back = s < 0, o = q * 4.17, L = 5.66;
      if (back) { b.box('solid', '#f6f7f4', o, 0, -7, L, H, .2); b.box('solid', '#eef0ec', -7, 0, o, .2, H, L); b.box('glow', c, o, H, -7, L, .07, .22); b.box('glow', c, -7, H, o, .22, .07, L); b.box('solid', c, o, 0, -6.88, L, .2, .06); b.box('solid', c, -6.88, 0, o, .06, .2, L);  b.box('solid', '#a9794f', o, H - .28, -6.88, L, .1, .05); b.box('solid', '#a9794f', -6.88, H - .28, o, .05, .1, L); }
      else { b.box('solid', '#f6f7f4', o, 0, 7, L, .32, .16); b.box('solid', '#f6f7f4', 7, 0, o, .16, .32, L); b.box('glass', '#bfeee4', o, .32, 7, L, 1, .06); b.box('glass', '#bfeee4', 7, .32, o, .06, 1, L); b.box('metal', '#aab8b5', o, 1.32, 7, L, .05, .1); b.box('metal', '#aab8b5', 7, 1.32, o, .1, .05, L); }
      w(o, s * 7, L, .2); w(s * 7, o, .2, L);
    }
  }
  screen(parent, w, h, x, y, z, ry = 0, m = 'off', rx = 0) { const s = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.scr[m]); s.position.set(x, y, z); s.rotation.set(rx, ry, 0, 'YXZ'); parent.add(s); return s; }
  plant(b, x, z, s = 1, y = .1) { b.cyl('solid', '#f2f3ef', x, y, z, .2 * s, .42 * s, .28 * s, 14); b.cyl('solid', '#5a4636', x, y + .4 * s, z, .25 * s, .03 * s); for (let i = 0; i < 13; i++) { const a = i * 2.4, t = .35 + (i % 4) * .2; b.add('solid', ['#3f8a5c', '#5f9f6a', '#4f9460', '#77b06a'][i % 4], new THREE.SphereGeometry(.2 * s, 7, 5).scale(.42, .1, 1.5), x + Math.sin(a) * .2 * s, y + (.62 + (i % 5) * .13) * s, z + Math.cos(a) * .2 * s, a, -t); } }
  main(b, l, X, Z, cap) {
    const n = Math.min(16, cap + (l > 1 ? 1 : 1)); // 所属枠の分だけ机と充電台を置く
    this.desks.forEach(([x, z], i) => { if (i >= n) { this.monitors.push(null); return; } const dz = z - .82; b.rbox('solid', l > 2 ? '#fbfcfa' : '#d8b98c', x, .66, dz, 1.7, .08, .8, .03); b.box('metal', '#9aa8a5', x - .75, 0, dz, .06, .68, .6); b.box('metal', '#9aa8a5', x + .75, 0, dz, .06, .68, .6); b.box('metal', '#33413f', x, .74, dz - .18, .1, .25, .06); b.rbox('metal', '#33413f', x, .92, dz - .2, 1.1, .68, .05, .02); b.box('solid', '#e4e8e4', x, .745, dz + .18, .55, .02, .18); b.cyl('metal', '#8b9a97', x, 0, z, .05, .36); b.rbox('solid', '#ff5a3c', x, .36, z, .5, .08, .46, .04); b.rbox('solid', '#ff5a3c', x, .5, z + .27, .46, .42, .07, .03);
      this.monitors.push(this.screen(this.root, 1.02, .6, x, 1.26, dz - .165)); });
    this.docks.slice(0, cap).forEach(([x, z, r]) => { const dx = Math.sin(r) * -.4, dz = Math.cos(r) * -.4; b.cyl('metal', '#c3cdca', x, .12, z, .42, .07, .42, 20); b.add('solid', '#f3f5f1', new RoundedBoxGeometry(.7, 1.5, .16, 2, .07), x + dx, .87, z + dz, r); b.add('glow', '#58d6a2', new THREE.BoxGeometry(.08, .9, .02), x + dx * .75, 1, z + dz * .75, r); });
    b.cyl('metal', '#33413f', 0, .12, 0, .55, .7, .9, 28); b.cyl('solid', '#fbfcfa', 0, .8, 0, 1.15, .1, 1.15, 36); b.tor('glow', '#ff5a3c', 0, .91, 0, 1.05, .03);
    const holo = new THREE.Points(this.holoGeo(), new THREE.PointsMaterial({ size: .055, color: '#ff8b6e', transparent: true, opacity: .9, depthWrite: false, toneMapped: false })); holo.position.y = 2; this.root.add(holo); this.anim.push(t => { holo.rotation.y = t * .35; holo.position.y = 1.95 + Math.sin(t) * .06; });
    this.plant(b, 6.2, 6.3, 1.1); this.plant(b, -6.2, 6.3, 1.1); if (l === 1) { b.rbox('solid', '#c8a77c', -1.6, .12, 6.1, 1, .5, .5); b.rbox('solid', '#b8946a', -1.5, .62, 6.1, .7, .4, .45); }
    { const R = this.roof = new THREE.Group(); this.root.add(R); b = new Builder(); b.done = () => b.build(this.mats, R); }
    if (l >= 2) { for (const s of [-1, 1]) for (const q of [-1, 1]) b.cyl('metal', '#c9d2cf', s * 6.8, 0, q * 6.8, .1, 4.6); b.tor('metal', '#f3f5f1', 0, 4.6, 0, 5, .14); b.tor('glow', '#ffeccb', 0, 4.48, 0, 5, .06); for (const [r, L] of [[.785, 9.6], [-.785, 9.6]]) { for (const s of [-1, 1]) b.add('metal', '#dfe5e2', new THREE.BoxGeometry(4.7, .1, .1), Math.cos(r) * s * 7.3, 4.6, -Math.sin(r) * s * 7.3, r); } }
    if (l >= 3) { b.tor('metal', '#f3f5f1', 0, 5.6, 0, 7.4, .12, Math.PI / 2, 0, 60); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; b.add('metal', '#dfe5e2', new THREE.CylinderGeometry(.1, .1, 2.7), Math.sin(a) * 6.2, 5.1, Math.cos(a) * 6.2, a, .98); } }
    if (l >= 4) for (let i = 0; i < 6; i++) b.tor('metal', '#f3f5f1', 0, 5.6, 0, 7.4, .12, 0, i * Math.PI / 6, 48, Math.PI);
    if (l >= 5) { b.tor('glow', '#ffb199', 0, 13.1, 0, 1, .1); b.cyl('metal', '#f3f5f1', 0, 13, 0, .16, 5, .03); const r = new THREE.Mesh(new THREE.TorusGeometry(9.6, .07, 6, 90), new THREE.MeshBasicMaterial({ color: '#7fe6ff', toneMapped: false })); r.position.y = 8; this.roof.add(r); this.anim.push(t => { r.rotation.x = 1.57 + Math.sin(t * .5) * .2; r.rotation.y = Math.cos(t * .5) * .2; }); }
    b.done();
  }
  holoGeo() { const n = 420, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, r = Math.sqrt(1 - y * y), p = i * 2.39996; a.set([Math.cos(p) * r * .72, y * .72, Math.sin(p) * r * .72], i * 3); } return new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(a, 3)); }
  rack(b, x, z, h, ry, c) { b.add('metal', '#26312f', new RoundedBoxGeometry(1.05, h, .8, 1, .04), x, h / 2 + .12, z, ry); const s = Math.sin(ry), q = Math.cos(ry); for (let i = 0; i < h / .28 - 1; i += 2) { b.add('glow', i % 4 === 2 ? '#ffd27a' : c, new THREE.BoxGeometry(.3 + (i * 7 % 5) * .1, .09, .02), x + s * .41 - q * (.22 - (i * 3 % 4) * .06), .42 + i * .28, z + q * .41 + s * (.22 - (i * 3 % 4) * .06), ry); } }
  gpu(b, l) { for (let i = 0; i < l * 2; i++) for (const s of [-1, 1]) { const col = Math.floor(i / 4), z = (i % 4) * 1.15 + 1.9; this.rack(b, -5.6 + col * 2.3, s * z, 2.1 + l * .1, 1.571, '#58e0a8'); } for (const z of [-3, 0, 3]) { b.rbox('solid', '#fbfcfa', .8, .12, z, .5, .95, 1.4, .05); b.add('glow', '#8ff0cf', new THREE.BoxGeometry(.03, .45, 1), .74, 1.35, z, 0, 0, -.2); } }
  super(b, l, X, Z) { const n = 6 + l * 2; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + .39, h = 2.6 + l * .7; b.add('metal', '#1c2a35', new RoundedBoxGeometry(1.1, h, .7, 1, .05), Math.sin(a) * 3, h / 2 + .12, Math.cos(a) * 3, a); for (let j = 0; j < h * 2 - 1; j++) b.add('glow', j % 3 ? '#6fb4ff' : '#cfe6ff', new THREE.BoxGeometry(.8, .05, .02), Math.sin(a) * 3.37, .5 + j * .5, Math.cos(a) * 3.37, a); } const H = 3.5 + l * 1.3; b.cyl('glass', '#9fd0ff', 0, .12, 0, 1.2, H, 1.2, 28); b.cyl('metal', '#e8ebe6', 0, H, 0, 1.5, .4, 1.5, 28); b.tor('glow', '#6fb4ff', 0, .3, 0, 1.4, .06); b.tor('glow', '#6fb4ff', 0, .14, 0, 4.1, .05);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, H - .4, 16), new THREE.MeshBasicMaterial({ color: '#8cc6ff', transparent: true, opacity: .8, toneMapped: false })); c.position.set(X, H / 2, Z); this.root.add(c); this.anim.push(t => { const k = this.busy.super ? 5 : 1; c.scale.x = c.scale.z = .75 + Math.sin(t * k) * .22; c.material.opacity = .35 + (this.busy.super ? .45 : .1); }); }
  lab(b, l, X, Z) {
    const bench = (x, z) => { b.rbox('solid', '#fbfcfa', x, .12, z, 2.5, .82, .9, .04); b.box('metal', '#aab8b5', x, .94, z, 2.6, .05, 1); for (let i = 0; i < 4; i++) { b.cyl('glass', '#ffffff', x - .9 + i * .28, .99, z - .15, .09, .34, .06, 10); b.cyl('glow', ['#ff8fc0', '#8fe3cf', '#ffd27a', '#9fc6ff'][i], x - .9 + i * .28, .99, z - .15, .075, .16, .07, 10); } b.cyl('metal', '#26312f', x + .7, .99, z, .16, .08); b.add('metal', '#26312f', new THREE.BoxGeometry(.1, .5, .1), x + .7, 1.28, z - .1, 0, .2); b.add('metal', '#f3f5f1', new THREE.CylinderGeometry(.06, .06, .34), x + .7, 1.45, z + .02, 0, .5); };
    bench(-3.4, -3.2); bench(0, -3.2); if (l >= 2) { bench(3.4, -3.2); bench(-3.4, 2); } if (l >= 3) { bench(3.4, 2); }
    b.rbox('solid', '#f3f5f1', -5, .12, -6.1, 2.6, 1.9, 1, .06); b.box('glass', '#ffd3ea', -5, 1.1, -5.55, 2.2, .8, .06); b.box('glow', '#ff9fd0', -5, 1.9, -5.6, 2.2, .06, .06);
    if (l >= 3) { b.tor('solid', '#fbfcfa', 4.2, 1.6, -5.4, 1.05, .45, 0, 0, 30); b.tor('glow', '#ff9fd0', 4.2, 1.6, -4.98, .95, .05, 0); b.rbox('solid', '#e6e9e5', 4.2, .7, -4.4, .7, .15, 1.6, .05); }
    if (l >= 4) { b.rbox('solid', '#fbfcfa', -1.7, .12, 4.7, 1.8, .85, .7, .05); b.rbox('solid', '#fbfcfa', 1.7, .12, 4.7, 1.8, .85, .7, .05); }
    const vat = []; for (let i = 0; i < Math.min(4, l); i++) { const x = 1.2 - i * 1.5 + .6; b.cyl('metal', '#c3cdca', x - .3, .12, -6.1, .45, .3); b.cyl('glass', '#ffd3ea', x - .3, .42, -6.1, .4, 1.7, .4, 18); b.cyl('metal', '#c3cdca', x - .3, 2.1, -6.1, .45, .2); const m = new THREE.Mesh(new THREE.IcosahedronGeometry(.22, 1), new THREE.MeshBasicMaterial({ color: ['#ff8fc0', '#8fe3cf', '#ffd27a', '#9fc6ff'][i], toneMapped: false })); m.position.set(X + x - .3, 1.2, Z - 6.1); this.root.add(m); vat.push(m); } this.anim.push(t => vat.forEach((m, i) => { m.position.y = 1.25 + Math.sin(t * .8 + i) * .4; m.rotation.y = t; }));
  }
  robot(b, l, X, Z) {
    b.box('solid', '#3b4947', 0, .12, -.6, 11, .03, 3.4); for (let i = 0; i < 11; i++) b.add('solid', '#ffc24a', new THREE.BoxGeometry(.5, .012, .18), -5 + i, .155, 1.05, .6); b.rbox('metal', '#aab8b5', 0, .3, -.4, 10.5, .5, .9, .1); b.box('solid', '#26312f', 0, .8, -.4, 10.4, .04, .8);
    const cubes = Array.from({ length: 6 }, (_, i) => { const m = new THREE.Mesh(new RoundedBoxGeometry(.42, .42, .42, 1, .05), new THREE.MeshStandardMaterial({ color: ['#ff5a3c', '#f3f5f1', '#0c9fb8'][i % 3] })); m.position.set(0, 1.05, Z - .4); this.root.add(m); return m; }); let cv = 0;
    const arms = []; const xs = [-3.6, 3.6, 0, -5.6, 5.6].slice(0, l); for (const x of xs) { const g = new THREE.Group(), p = (c, geo, y, par, m = 'metal') => { const q = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: c, roughness: .4, metalness: .2 })); q.position.y = y; par.add(q); return q; }; g.position.set(X + x, .12, Z - 2.2); p('#33413f', new THREE.CylinderGeometry(.5, .6, .4, 20), .2, g); const a1 = new THREE.Group(); a1.position.y = .5; g.add(a1); p('#ff7a3c', new RoundedBoxGeometry(.42, 1.6, .42, 2, .15), .7, a1); const a2 = new THREE.Group(); a2.position.y = 1.5; a1.add(a2); p('#f3f5f1', new THREE.SphereGeometry(.3, 14, 10), 0, a2); p('#ff7a3c', new RoundedBoxGeometry(.3, 1.3, .3, 2, .12), .65, a2); const a3 = new THREE.Group(); a3.position.y = 1.3; a2.add(a3); p('#33413f', new THREE.BoxGeometry(.34, .2, .2), .05, a3); p('#33413f', new THREE.BoxGeometry(.07, .3, .1), .28, a3).position.x = .13; p('#33413f', new THREE.BoxGeometry(.07, .3, .1), .28, a3).position.x = -.13; this.root.add(g); arms.push([g, a1, a2, a3]); }
    let ph = 0; this.anim.push((t, dt) => { if (this.busy.robot) { ph += dt; cv += dt * .8; } arms.forEach(([g, a, c, d], i) => { const q = ph * 1.5 + i * 1.7; a.rotation.set(.25 + Math.sin(q) * .3, 0, 0); g.rotation.y = Math.sin(q * .5) * .8; c.rotation.x = 1.45 + Math.cos(q) * .35; d.rotation.x = .9 - Math.sin(q) * .3; }); cubes.forEach((m, i) => { m.position.x = X - 5 + (cv + i * 1.7) % 10; }); });
    for (const x of [-3.6, 3.6, 0].slice(0, Math.max(1, Math.min(3, l)))) { b.rbox('solid', '#fbfcfa', x, .12, .75 + (x ? 0 : .4), 1.3, .85, .4, .05); b.add('glow', '#ffb27a', new THREE.BoxGeometry(1, .02, .24), x, 1, .75 + (x ? 0 : .4), 0, .3); }
    if (l >= 3) { b.rbox('solid', '#e6e9e5', -4, .12, -5.8, 4, 1.4, 1, .06); b.rbox('metal', '#33413f', 3.6, .7, -5.4, 2.2, .7, 1, .2); for (const x of [2.7, 4.5]) for (const z of [-5.8, -5]) b.cyl('metal', '#ff7a3c', x, .12, z, .1, .7, .14); b.ball('glow', '#8fe3ff', 4.8, 1.1, -5.4, .14); }
  }
  data(b, l, X, Z) { for (let i = 0; i < 6; i++) this.rack(b, -5.4 + i * 1.2 + (i > 2 ? 4.8 - 1.2 : 0), -6.2, 2.3 + l * .15, 0, '#6fe3f5'); for (let i = 0; i < l; i++) for (const s of [-1, 1]) this.rack(b, s * 6, -4 + i * 1.15, 2.2, -s * 1.571, '#6fe3f5'); b.cyl('metal', '#33413f', 0, .12, -2.3, .8, .3, 1.1, 28); b.tor('glow', '#6fe3f5', 0, .44, -2.3, 1, .04); for (const x of [-2.4, 0, 2.4]) { b.rbox('solid', '#fbfcfa', x, .12, -.62, 1.4, .8, .35, .05); }
    const m = new THREE.Points(this.holoGeo(), new THREE.PointsMaterial({ size: .08, color: '#6fe3f5', transparent: true, opacity: .95, depthWrite: false, toneMapped: false })); m.scale.setScalar(1.6); m.position.set(X, 2.2, Z - 2.3); this.root.add(m); this.anim.push(t => { m.rotation.y = -t * (this.busy.data ? .9 : .15); }); }
  train(b, l, X, Z) {
    const sp = this.spots.train.slice(0, 1 + l + (l > 3 ? 2 : 1)); sp.forEach(({ lx: x, lz: z }) => { b.cyl('metal', '#33413f', x, .12, z, .95, .12, .95, 28); b.tor('glow', '#b79cff', x, .26, z, .82, .035); b.cyl('metal', '#f3f5f1', x, 2.45, z, .8, .16, .8, 28); b.tor('glow', '#b79cff', x, 2.43, z, .6, .03); for (const s of [-1, 1]) b.cyl('metal', '#c3cdca', x + s * .8, .2, z - .35, .05, 2.3); });
    b.rbox('solid', '#fbfcfa', 0, .12, 1, 2.2, .85, .9, .08); b.add('glow', '#cdbcff', new THREE.BoxGeometry(1.8, .02, .5), 0, 1.02, 1, 0, .2); for (let i = 0; i < l; i++) b.box('glow', '#b79cff', -5.5 + i * 2.6, 1.6, -6.85, 1.8, .9, .04);
    const rings = sp.map(s => { const r = new THREE.Mesh(new THREE.TorusGeometry(.72, .025, 6, 36), new THREE.MeshBasicMaterial({ color: '#d5c6ff', toneMapped: false })); r.rotation.x = 1.571; r.position.set(s.x, 1, s.z); this.root.add(r); return r; }); this.trainRings = rings; this.anim.push(t => rings.forEach((r, i) => { r.visible = !!this.trainBusy?.[i]; r.position.y = 1.35 + Math.sin(t * 2.4 + i) * .9; }));
  }
  disc(b, l) {
    b.cyl('solid', '#7a5a42', 0, .72, 0, 1.75, .1, 1.75, 40); b.cyl('metal', '#33413f', 0, .12, 0, .5, .62, .25); b.cyl('glow', '#ffe2a0', 0, .83, 0, .45, .02, .45, 30); this.spots.disc.forEach(({ lx: x, lz: z, r }) => { b.cyl('metal', '#8b9a97', x, .12, z, .05, .28); b.cyl('solid', '#e0a100', x, .38, z, .27, .08, .27, 18); b.add('solid', '#e0a100', new RoundedBoxGeometry(.5, .4, .07, 1, .03), x - Math.sin(r) * .27, .72, z - Math.cos(r) * .27, r); });
    b.add('solid', '#e7d3a8', new THREE.CylinderGeometry(4, 4, .012, 48), 0, .131, 0); b.add('solid', '#d9b65c', new THREE.TorusGeometry(3.7, .05, 6, 60).rotateX(Math.PI / 2), 0, .125, 0); b.rbox('solid', '#fbfcfa', 3.9, .8, -6.7, 4, 1.4, .08, .03); for (let i = 0; i < 5; i++) b.add('solid', ['#ff5a3c', '#3d6fd6', '#14211f'][i % 3], new THREE.BoxGeometry(.5 + i % 3 * .3, .05, .02), 2.7 + i * .55, 1.3 + (i * 7 % 5) * .15, -6.64, 0, 0, i * .7); this.plant(b, -6, -6, 1.6); if (l >= 2) this.plant(b, 6, 6, 1.4);
    if (l >= 2) { b.rbox('solid', '#3f7d78', -5.6, .12, 4, 1, .45, 3.4, .12); b.rbox('solid', '#3f7d78', -6.1, .5, 4, .3, .6, 3.4, .1); } if (l >= 3) { b.tor('metal', '#f3f5f1', 0, 3.6, 0, 2.2, .1); b.tor('glow', '#ffe2a0', 0, 3.5, 0, 2.2, .06); } if (l >= 4) for (let i = 0; i < 4; i++) { b.rbox('solid', '#8a6a4e', -6.6, .12, -5 + i * 1.1, .5, 2.4, 1, .03); for (let j = 0; j < 5; j++) b.box('solid', ['#d6486f', '#3d6fd6', '#1f9d72', '#e0a100', '#f3f5f1'][(i + j) % 5], -6.42, .4 + j * .43, -5 + i * 1.1, .3, .32, .8); }
  }
  hall(b, l, X, Z) {
    b.rbox('solid', '#8a6a4e', 0, .12, -4.6, 11, .35, 3.4, .06); b.box('glow', '#ffb199', 0, .3, -2.88, 10.6, .05, .04); b.rbox('solid', '#fbfcfa', -4.2, .47, -3.9, .9, 1, .6, .06); b.rbox('metal', '#26312f', 0, 1.2, -6.75, 8.4, 3.2 + l * .25, .14, .05); for (let r = 0; r < Math.min(4, 1 + l); r++) for (let i = -4; i <= 4; i++) if (i) { b.box('solid', '#cdd2ca', i * 1.25, .12, 2 + r * 1.25, 1.24, r * .28 + .02, 1.24); b.rbox('solid', '#c23a37', i * 1.25, .3 + r * .28, 2 + r * 1.25, .85, .25, .6, .06); b.rbox('solid', '#c23a37', i * 1.25, .5 + r * .28, 2.35 + r * 1.25, .85, .5, .15, .05); }
    const s = new THREE.Mesh(new THREE.PlaneGeometry(8, 2.9 + l * .25), new THREE.MeshBasicMaterial({ map: this.slide, toneMapped: false })); s.position.set(X, 1.2 + (3.2 + l * .25) / 2, Z - 6.66); this.root.add(s); if (l >= 3) for (const x of [-4.5, 4.5]) { b.cyl('metal', '#33413f', x, 0, -1.6, .07, 4.6); b.ball('glow', '#fff0d2', x, 4.6, -1.7, .22); }
  }
  update(t, dt) { for (const f of this.anim) f(t, dt); }
}
