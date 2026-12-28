// AI研究者のアバター。姿勢は Game.activity() の結果だけで決まる。
import * as THREE from 'three';
import { Builder, PLOT, PITCH } from './lab.js';
import { RoundedBoxGeometry } from '../../vendor/addons/geometries/RoundedBoxGeometry.js';
import { TYPES, RAR } from '../core/data.js';
const cache = {}, W = '#fafbf8', D = '#1b2726';
const merged = (key, f, mats) => { if (!cache[key]) { const b = new Builder(); b.auto = () => {}; f(b); const g = new THREE.Group(); b.build(mats, g); cache[key] = g; } const g = cache[key].clone(); g.children.forEach(m => { m.userData.keep = true; }); return g; };
const box = (b, m, c, x, y, z, w, h, d, r, ry = 0, rx = 0, rz = 0) => b.add(m, c, new RoundedBoxGeometry(w, h, d, 3, r), x, y, z, ry, rx, rz);

export function makeAvatar(r, mats) {
  const T = TYPES[r.type], c = T.c, g = new THREE.Group(), A = { g, r, ver: r.ver };
  const body = A.body = new THREE.Group(); g.add(body);
  const pts = [[.2, 0], [.33, .02], [.34, .12], [.27, .38], [.235, .56], [.16, .62], [0, .64]].map(p => new THREE.Vector2(...p));
  body.add(merged(`b${r.type}${r.ver}`, b => {
    b.add('solid', W, new THREE.LatheGeometry(pts, 24), 0, .34, 0); b.tor('solid', c, 0, .42, 0, .335, .035); b.box('solid', c, 0, .52, .245, .09, .34, .1); b.ball('solid', c, 0, .985, 0, .13, 14);
    for (let i = 0; i < r.ver; i++) b.box('glow', '#ffd9a0', .1 - 0, .6 + i * .055, .262 - i * .008, .07, .025, .05);
    if (r.type === 'tech') { box(b, 'metal', '#5a6a67', 0, .72, -.3, .42, .42, .2, .05); b.cyl('metal', '#ffb25a', .2, .8, -.32, .04, .4); b.ball('glow', '#ffb25a', .2, 1.22, -.32, .05, 8); }
    if (r.type === 'exper') { box(b, 'solid', '#2d6d56', -.2, .5, .24, .16, .16, .07, .02); b.cyl('glow', '#8ff0cf', -.22, .55, .26, .02, .12); b.cyl('glow', '#ffd27a', -.16, .55, .26, .02, .1); }
  }, mats));
  const head = A.head = new THREE.Group(); head.position.y = 1.07; body.add(head);
  head.add(merged(`h${r.type}`, b => {
    if (r.type === 'creat') b.add('solid', W, new THREE.SphereGeometry(.33, 24, 16), 0, .25, 0); else if (r.type === 'theory') b.add('solid', W, new THREE.CapsuleGeometry(.29, .1, 8, 24), 0, .27, 0); else box(b, 'solid', W, 0, .25, 0, r.type === 'data' ? .74 : .64, .52, .54, .19);
    box(b, 'metal', D, 0, .24, .235, r.type === 'data' ? .62 : .5, .3, .14, .1); for (const s of [-1, 1]) b.add('solid', c, new THREE.CylinderGeometry(.09, .09, .07, 16), s * (r.type === 'data' ? .38 : r.type === 'theory' ? .3 : .33), .24, 0, 0, 0, Math.PI / 2);
    if (r.type === 'theory') b.tor('glow', '#a9c6ff', 0, .72, 0, .25, .022); if (r.type === 'exper') { for (const s of [-1, 1]) b.tor('solid', c, s * .13, .43, .2, .09, .025, .5); box(b, 'solid', c, 0, .4, -.02, .67, .05, .56, .02); }
    if (r.type === 'data') for (const s of [-1, 1]) { b.cyl('metal', '#8b9a97', s * .2, .48, 0, .015, .24); b.ball('glow', '#8fecf9', s * .2, .75, 0, .05, 10); } if (r.type === 'tech') { box(b, 'solid', c, 0, .5, .02, .5, .1, .42, .05); box(b, 'solid', c, 0, .47, .28, .42, .04, .2, .015); }
    if (r.type === 'creat') { b.add('solid', c, new THREE.ConeGeometry(.1, .28, 14), .06, .66, 0, 0, 0, -.25); b.ball('glow', '#ffb0c4', .1, .82, 0, .055, 10); } if (r.type === 'critic') { b.tor('metal', '#ffd27a', .13, .25, .315, .115, .018, 0); box(b, 'solid', '#3c2d63', 0, .53, 0, .62, .035, .56, .01); box(b, 'solid', '#3c2d63', 0, .49, 0, .4, .08, .38, .03); }
  }, mats));
  const em = A.eye = new THREE.MeshBasicMaterial({ color: '#8ff5e2', toneMapped: false }); A.eyes = [-1, 1].map(s => { const e = new THREE.Mesh(new THREE.CapsuleGeometry(.035, .05, 4, 10), em); e.position.set(s * .12, .25, .308); head.add(e); return e; });
  const limb = (x, y, len, rad, col, foot) => { const p = new THREE.Group(); p.position.set(x, y, 0); body.add(p); p.add(merged(`l${len}${col}${foot}`, b => { b.add('solid', foot ? '#4c5b58' : W, new THREE.CapsuleGeometry(rad, len, 4, 12), 0, -len / 2 - .02, 0); foot ? box(b, 'solid', col, 0, -len - .06, .05, .17, .11, .27, .05) : b.ball('solid', col, 0, -len - .07, 0, rad * 1.35, 12); }, mats)); return p; };
  A.aL = limb(-.3, .9, .3, .062, c); A.aR = limb(.3, .9, .3, .062, c); A.lL = limb(-.12, .38, .22, .07, c, 1); A.lR = limb(.12, .38, .22, .07, c, 1);
  if (r.type === 'creat') { A.orbs = ['#ffd27a', '#ff8fb0', '#8fe3cf'].map(col => { const o = new THREE.Mesh(new THREE.SphereGeometry(.055, 10, 8), new THREE.MeshBasicMaterial({ color: col, toneMapped: false })); body.add(o); return o; }); }
  if (r.rar >= 2) { const k = A.ring = new THREE.Mesh(new THREE.TorusGeometry(.52, r.rar > 2 ? .035 : .022, 6, 40), new THREE.MeshBasicMaterial({ color: RAR[r.rar].c, toneMapped: false })); k.rotation.x = Math.PI / 2; k.position.y = .06; g.add(k); }
  g.traverse(o => { o.castShadow = false; }); const sh = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15).rotateX(-Math.PI / 2), mats.foot); sh.position.y = .022; sh.renderOrder = 1; g.add(sh); // 足元の影は軽い一枚絵
  g.scale.setScalar(1.12 + r.ver * .025); A.ph = Math.random() * 9; A.path = []; A.mats = mats; A.pose = 'idle'; A.act = null; return A;
}

// 手に持つ道具
const PROP = {
  flask: b => { b.cyl('glass', '#ffffff', 0, -.05, 0, .085, .16, .05, 12); b.cyl('glow', '#8fe3cf', 0, -.045, 0, .075, .08, .06, 12); b.cyl('glass', '#ffffff', 0, .11, 0, .032, .12, .032, 10); },
  tablet: b => { box(b, 'metal', '#22302e', 0, .02, .05, .34, .24, .025, .02, 0, -.7); b.add('glow', '#a9f0e2', new THREE.BoxGeometry(.29, .19, .006), 0, .03, .064, 0, -.7); },
  wrench: b => { b.add('metal', '#c3cdca', new THREE.BoxGeometry(.045, .36, .03), 0, .08, 0); b.tor('metal', '#c3cdca', 0, .29, 0, .06, .022, 0, 0, 14, 4.700); },
  book: b => { box(b, 'solid', '#3d6fd6', 0, .02, .05, .3, .03, .24, .01, 0, .5); b.add('solid', '#fbfaf4', new THREE.BoxGeometry(.26, .03, .2), 0, .045, .05, 0, .5); },
  cup: b => { b.cyl('solid', '#ff5a3c', 0, -.03, .03, .055, .13, .065, 12); b.cyl('solid', '#4a2f20', 0, .092, .03, .055, .01); },
  box: b => { box(b, 'solid', '#c99a63', 0, .02, .16, .5, .34, .36, .02); b.add('solid', '#f3e6cc', new THREE.BoxGeometry(.51, .06, .37), 0, .02, .16); },
};
export function hold(A, k) {
  if (A.prop === k) return; A.prop = k; if (A.pm) { A.pm.parent.remove(A.pm); A.pm = null; } if (!k || !PROP[k]) return;
  const m = A.pm = merged('p' + k, PROP[k], A.mats); if (k === 'box') { m.position.set(0, .72, .28); A.body.add(m); } else { m.position.set(0, -.4, .04); m.rotation.x = 1.25; A.aR.add(m); }
}

// 廊下の格子点を使った経路。部屋へは各辺中央の出入口から入る
const N = {}, E = {}; const nk = (x, z) => x + ',' + z, H = PITCH / 2;
const link = (a, b) => { const ka = nk(...a), kb = nk(...b); N[ka] = a; N[kb] = b; (E[ka] ||= new Set()).add(kb); (E[kb] ||= new Set()).add(ka); };
for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const x = i * PITCH, z = j * PITCH; for (const [a, b] of [[H, 0], [-H, 0], [0, H], [0, -H]]) { link([x, z], [x + a, z + b]); for (const s of [-H, H]) link([x + a, z + b], a ? [x + a, z + s] : [x + s, z + b]); } }
export function route(from, to) {
  const near = p => { const i = Math.max(-1, Math.min(1, Math.round(p.x / PITCH))), j = Math.max(-1, Math.min(1, Math.round(p.z / PITCH))); const lx = p.x - i * PITCH, lz = p.z - j * PITCH; if (Math.abs(lx) < 7.2 && Math.abs(lz) < 7.2) return [i * PITCH, j * PITCH, i, j]; let b, d = 1e9; for (const k in N) { const q = Math.hypot(N[k][0] - p.x, N[k][1] - p.z); if (q < d) { d = q; b = N[k]; } } return [...b, 9, 9]; };
  const a = near(from), b = near(to), out = [], C = (p, n) => { if (n[2] === 9) return []; return [[n[0], p.z]]; };
  if (a[2] === b[2] && a[3] === b[3] && a[2] !== 9) return [...C(from, a), ...C(to, b), [to.x, to.z]];
  const prev = { [nk(a[0], a[1])]: null }, q = [[0, nk(a[0], a[1])]], cost = { [nk(a[0], a[1])]: 0 }, goal = nk(b[0], b[1]);
  while (q.length) { q.sort((x, y) => x[0] - y[0]); const [d, k] = q.shift(); if (k === goal) break; for (const m of E[k]) { const c = d + Math.abs(N[m][0] - N[k][0]) + Math.abs(N[m][1] - N[k][1]); if (c < (cost[m] ?? 1e9)) { cost[m] = c; prev[m] = k; q.push([c, m]); } } }
  for (let k = goal; k; k = prev[k]) out.unshift(N[k]); return [...C(from, a), ...out, ...C(to, b), [to.x, to.z]];
}
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export function stepAvatar(A, t, dt, speed) {
  const p = A.g.position; let walking = false;
  if (A.path.length) { const [x, z] = A.path[0], dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), v = speed * dt; if (d <= v + .02) { p.x = x; p.z = z; A.path.shift(); } else { p.x += dx / d * v; p.z += dz / d * v; walking = true; } if (d > .05) A.want = Math.atan2(dx, dz); if (!A.path.length) A.want = A.goalR; }
  let df = ((A.want ?? 0) - A.g.rotation.y) % 6.28318; if (df > Math.PI) df -= 6.28318; if (df < -Math.PI) df += 6.28318; A.g.rotation.y += df * (1 - Math.exp(-9 * dt));
  const rx = A.rx && t < A.rx.until && !A.path.length ? A.rx.k : ''; const pose = walking || A.path.length ? 'walk' : rx || A.pose; A.shown = pose; const u = t + A.ph, s = Math.sin; let T = { y: 0, lean: 0, aL: .08, aR: .08, aLz: -.18, aRz: .18, l: 0, hx: 0, hy: s(u * .4) * .25, lL: 0, lR: 0 }, eye = 1, ey = 0;
  if (pose === 'walk') { const w = s(t * speed * 2.6 + A.ph); T = { ...T, y: Math.abs(w) * .04, lean: .06, aL: w * .6, aR: -w * .6, lL: -w * .7, lR: w * .7, hy: 0 }; }
  else if (pose === 'sit') T = { ...T, y: .06, lL: -1.45, lR: -1.45, aL: -1.15 + s(u * 13) * .09, aR: -1.15 + s(u * 11 + 2) * .09, aLz: .1, aRz: -.1, hx: .1, hy: s(u * .7) * .18 };
  else if (pose === 'study') T = { ...T, y: .06, lL: -1.45, lR: -1.45, aL: -1.7, aLz: .55, aR: -1.1 + s(u * 7) * .06, aRz: -.1, hx: .12 + s(u * .5) * .06 };
  else if (pose === 'seatTalk') { const q = s(u * .9) > 0; T = { ...T, y: .06, lL: -1.45, lR: -1.45, aL: q ? -1.2 + s(u * 5) * .3 : -.5, aR: q ? -1 + s(u * 4 + 1) * .3 : -.5, hy: s(u * .8) * .5, hx: s(u * 2.2) * .07 }; }
  else if (pose === 'talk') { const q = s(u * .9) > 0; T = { ...T, aL: q ? -1.1 + s(u * 5) * .35 : -.1, aR: q ? -.9 + s(u * 4) * .35 : -.1, hy: s(u * .8) * .5, hx: s(u * 2.4) * .08 }; }
  else if (pose === 'work') T = { ...T, lean: .12, aL: -1.1 + s(u * 3) * .25, aR: -1.2 + s(u * 2.3 + 1) * .25, aLz: .05, aRz: -.05, hx: .22 };
  else if (pose === 'watch') T = { ...T, hx: -.38 + s(u * .7) * .06, hy: s(u * .5) * .12, aL: -.5, aR: -.5, aLz: .3, aRz: -.3 };
  else if (pose === 'cheer') { const j = Math.abs(s(t * 9)); T = { ...T, y: (A.seated ? .06 : j * .14), lL: A.seated ? -1.45 : 0, lR: A.seated ? -1.45 : 0, aL: -2.8 + s(t * 14) * .2, aR: -2.8 - s(t * 14) * .2, aLz: -.35, aRz: .35, hx: -.22, hy: 0 }; }
  else if (pose === 'oops') T = { ...T, y: A.seated ? .06 : 0, lL: A.seated ? -1.45 : 0, lR: A.seated ? -1.45 : 0, lean: .16, aL: -2.35, aR: -2.35, aLz: .6, aRz: -.6, hx: .42, hy: s(t * 7) * .22 };
  else if (pose === 'listen') { const n = Math.max(0, s(u * 3.1)) * (s(u * .6) > 0 ? 1 : 0); T = { ...T, y: A.seat ? .06 : 0, lL: A.seat ? -1.45 : 0, lR: A.seat ? -1.45 : 0, aL: -.95, aR: -.95, aLz: .35, aRz: -.35, hx: n * .2, hy: s(u * .35) * .3 }; }
  else if (pose === 'board') T = { ...T, lean: .04, aR: -2.1 + s(u * 4.3) * .22, aRz: s(u * 1.4) * .45, aL: -.15, hx: -.12, hy: s(u * 1.4) * .2 };
  else if (pose === 'ponder') T = { ...T, aR: -1.95, aRz: -.55, aL: -.75, aLz: .6, hx: s(u * .5) * .18 - .04, hy: s(u * .33) * .5, lean: s(u * .4) * .04 };
  else if (pose === 'stretch') { const k = Math.max(0, s(u * .7)); T = { ...T, aL: -k * 2.9, aR: -k * 2.9, y: k * .03, hx: -k * .25 }; }
  else if (pose === 'control') T = { ...T, aL: -1.3 + s(u * 2) * .2, aR: -1.3 + s(u * 2.6 + 2) * .2, hy: s(u * .9) * .3 };
  else if (pose === 'present') T = { ...T, aR: -2.3 + s(u * 2) * .25, aRz: .5, aL: -.5 + s(u * 3) * .3, hy: s(u * .7) * .4, y: Math.abs(s(u * 2)) * .02 };
  else if (pose === 'charge') { T = { ...T, hx: .22, hy: 0, y: s(u * 1.3) * .008 }; eye = .12; }
  else if (pose === 'train') { T = { ...T, y: .32 + s(u * 1.6) * .07, aL: -.3, aR: -.3, aLz: -.7, aRz: .7, hx: -.12, hy: 0 }; ey = s(u * 9) * .03; }
  if (pose !== 'charge' && (u % 3.7) < .12) eye = .1; const k = pose === 'walk' ? 18 : 8;
  A.body.position.y = damp(A.body.position.y, T.y, k, dt); A.body.rotation.x = damp(A.body.rotation.x, T.lean, k, dt); A.aL.rotation.x = damp(A.aL.rotation.x, T.aL, k, dt); A.aR.rotation.x = damp(A.aR.rotation.x, T.aR, k, dt); A.aL.rotation.z = damp(A.aL.rotation.z, T.aLz, k, dt); A.aR.rotation.z = damp(A.aR.rotation.z, T.aRz, k, dt); A.lL.rotation.x = damp(A.lL.rotation.x, T.lL, k, dt); A.lR.rotation.x = damp(A.lR.rotation.x, T.lR, k, dt); A.head.rotation.x = damp(A.head.rotation.x, T.hx, 6, dt); A.head.rotation.y = damp(A.head.rotation.y, T.hy, 6, dt);
  A.seated = /sit|study|seatTalk/.test(A.pose); if (A.pm && A.prop === 'box' && pose !== 'cheer') { T.aL = T.aR = -.95; A.aL.rotation.x = A.aR.rotation.x = -.95; }
  A.eyes.forEach((e, i) => { e.rotation.z = damp(e.rotation.z, pose === 'oops' ? (i ? .75 : -.75) : pose === 'cheer' ? 1.57 : 0, 12, dt); e.scale.y = damp(e.scale.y, eye, 25, dt); e.position.y = .25 + ey; }); if (A.orbs) A.orbs.forEach((o, i) => { const a = t * 1.3 + i * 2.094; o.position.set(Math.cos(a) * .55, 1.35 + s(t * 2 + i) * .12, Math.sin(a) * .55); }); if (A.ring) A.ring.rotation.z = t;
}
