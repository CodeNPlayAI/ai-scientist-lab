// ゲーム内の3Dモデルをそのまま撮影して、一覧用の画像にする。1フレームに1枚だけ、本番の描画の直前に撮る。
import * as THREE from 'three';
import { Lab, Builder, PLOT, PITCH, RC } from './lab.js';
import { DRESS } from './dress.js';
import { makeAvatar, stepAvatar } from './robots.js';
import { nextGL, put } from '../ui/media.js';
import { TYPES } from '../core/data.js';
export class Thumbs {
  constructor(w) { this.w = w; const S = this.s = new THREE.Scene(); S.environment = w.scene.environment; S.environmentIntensity = .55; S.background = new THREE.Color(); const k = new THREE.DirectionalLight('#fff4e2', 2.6); k.position.set(4, 7, 8); S.add(k, new THREE.HemisphereLight('#eef8ff', '#a8b5a4', 1.1)); this.cam = new THREE.PerspectiveCamera(30, 1, .1, 120); }
  step() { const q = nextGL(); if (!q) return; try { q.room ? this.room(q) : this.avatar(q); } catch (e) { console.warn('thumb', e); } }
  snap(key, w, h) { const R = this.w.R, C = R.domElement, pr = R.getPixelRatio(), k = Math.min(1, this.w.w / w, this.w.h / h); w = Math.floor(w * k); h = Math.floor(h * k); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); R.setRenderTarget(null); R.setViewport(0, 0, w, h); R.setScissor(0, 0, w, h); R.setScissorTest(true); R.render(this.s, this.cam); const c = document.createElement('canvas'); c.width = w * pr; c.height = h * pr; c.getContext('2d').drawImage(C, 0, C.height - h * pr, w * pr, h * pr, 0, 0, w * pr, h * pr); R.setScissorTest(false); R.setViewport(0, 0, this.w.w, this.w.h); put(key, c); }
  avatar({ key, r, body }) {
    const A = makeAvatar({ ...r, lv: 1 }, this.w.lab.mats); A.ph = 1.2; A.pose = body ? 'cheerful' : 'idle'; for (let i = 0; i < 50; i++) stepAvatar(A, 2 + i * .02, .05, 1); A.eyes.forEach(e => { e.scale.y = 1; }); if (body) { A.aR.rotation.set(-2.5, 0, .35); A.aL.rotation.set(-.35, 0, -.5); A.head.rotation.set(-.04, .1, .06); } A.g.rotation.y = body ? .28 : .3; this.s.add(A.g); this.s.background.set(TYPES[r.type].c).lerp(new THREE.Color('#ffffff'), body ? .74 : .66);
    if (body) { this.cam.position.set(0, 1.25, 6.1); this.cam.lookAt(0, 1.02, 0); this.snap(key, 200, 230); } else { this.cam.position.set(0, 1.66, 2.75); this.cam.lookAt(0, 1.58, 0); this.snap(key, 150, 150); } this.s.remove(A.g);
  }
  room({ key, k, l }) {
    const L = this.lab ||= new Lab(this.s, this.w.lab.tx), [i, j] = PLOT[k], X = i * PITCH, Z = j * PITCH; L.root.visible = true; L.anim = []; L.walls = []; L.monitors = []; L.trainBusy = [true, false, true]; L.busy = { [k]: 1 }; L.season = this.w.lab.season; L.root.traverse(o => { if (o.geometry) o.geometry.dispose(); }); L.root.clear(); L.mats.hung.length = 0;
    const b = new Builder(X, Z, .13); L.shell(b, k, l, X, Z); L[k](b, l, X, Z, 5); DRESS[k](b, l, L, 5); b.build(L.mats, L.root); L.mats.hung.forEach(m => { m.visible = false; }); L.update(1.7, .3); this.s.background.set(RC[k]).lerp(new THREE.Color('#ffffff'), .7); this.cam.position.set(X + 12.5, 13.5, Z + 15); this.cam.lookAt(X, .6, Z + .2); this.cam.fov = 38; this.snap(key, 330, 190); this.cam.fov = 30; L.root.visible = false;
  }
}
