// 3D表示の統括: カメラ、光、昼夜、アバターの配置。ゲーム状態は読むだけで、変更はしない。
import * as THREE from 'three';
import { RoomEnvironment } from '../../vendor/addons/environments/RoomEnvironment.js';
import { EffectComposer } from '../../vendor/addons/postprocessing/EffectComposer.js';
import { RenderPass } from '../../vendor/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../../vendor/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../../vendor/addons/postprocessing/OutputPass.js';
import { Lab, PLOT, PITCH } from './lab.js';
import { makeAvatar, stepAvatar, route, hold } from './robots.js';
import { Drift, SEASONS, seasonOf } from './outdoors.js';
import { Cinema } from './cinema.js';
import { Theater } from './theater.js';
import { Thumbs } from './thumbs.js';
import { RANKS, FIELDS, GRADES } from '../core/data.js';
const V3 = THREE.Vector3, cl = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, k) => a + (b - a) * k;
const SKY = [ // 時刻, 天頂, 地平, 太陽色, 太陽の強さ, 環境光
  [0, '#4f9fae', '#f3d9bb', '#ffd9a8', 2.4, .75], [.22, '#4aa3b5', '#d3ebe2', '#fff3dc', 2.6, .95], [.5, '#4e9db3', '#e4e9d6', '#ffedcc', 2.5, .9], [.64, '#3c6f8c', '#f5a877', '#ff9c5e', 2.3, .62], [.74, '#142f45', '#5c5a78', '#8fa7ff', .75, .3], [.9, '#0d2438', '#33506a', '#9db8ff', .7, .28], [1, '#4f9fae', '#f3d9bb', '#ffd9a8', 2.4, .75]];
const ICON_POSE = { desk: 'sit', sim: 'control', lab: 'work', robot: 'control', analyze: 'study', discuss: 'seatTalk', present: 'present', train: 'train', charge: 'charge', idle: 'idle', theory: 'study', idea: 'ponder', review: 'study', operate: 'control', assist: 'sit', selfstudy: 'study' };

export class World {
  constructor(canvas, labels, game, q = 'high') {
    this.canvas = canvas; this.labels = labels; this.game = game; this.av = new Map(); this.t = 0; this.day = .16; this.night = 0; this.nightT = 0; this.mode = 'orbit'; this.cb = {}; this.speed = 1;
    const R = this.R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); R.toneMapping = THREE.NeutralToneMapping; R.toneMappingExposure = .86; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.shadowMap.autoUpdate = false; // 影は建物が変わったときだけ描き直す
    const S = this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(38, 1, .1, 600); S.fog = new THREE.Fog('#cfe3dc', 70, 210);
    const pm = new THREE.PMREMGenerator(R); S.environment = pm.fromScene(new RoomEnvironment(), .04).texture; this.sun = new THREE.DirectionalLight('#fff', 3); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.position.set(-26, 62, 36); Object.assign(this.sun.shadow.camera, { left: -44, right: 44, top: 44, bottom: -44, near: 1, far: 190 }); this.sun.shadow.bias = -.0004; this.sun.shadow.normalBias = .05; S.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight('#e8f6ff', '#8fa77c', 1); S.add(this.hemi);
    this.skyU = { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, s: { value: new V3() }, sc: { value: new THREE.Color() }, n: { value: 0 } };
    const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.skyU, vertexShader: 'varying vec3 p; void main(){p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform vec3 a,b,s,sc; uniform float n; varying vec3 p; float h(vec3 q){return fract(sin(dot(q,vec3(12.9,78.2,37.7)))*43758.5);} void main(){ vec3 d=normalize(p); vec3 c=mix(b,a,pow(clamp(d.y*1.25,0.,1.),.6)); float g=max(0.,dot(d,normalize(s))); c+=sc*(pow(g,240.)*.8+pow(g,9.)*.14)*(1.-n*.7); vec3 q=floor(d*70.); float st=step(.9955,h(q))*smoothstep(.34,.05,length(fract(d*70.)-.5)); c+=st*n*smoothstep(.02,.3,d.y); gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}` })); S.add(sky); this.sky = sky;
    const gr = this.ground = new THREE.Mesh(new THREE.CircleGeometry(230, 64), new THREE.MeshStandardMaterial({ color: '#6f9f72', roughness: 1 })); gr.rotation.x = -Math.PI / 2; gr.position.y = -.06; gr.receiveShadow = true; S.add(gr);
    this.lab = new Lab(S); gr.material.map = this.lab.tx.grass; this.drift = new Drift(S, this.lab.tx.halo); this.sun.shadow.radius = 3; const fn = 160, fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(fn * 3).fill(-9), 3)); fg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(fn * 3), 3)); this.fx = { n: fn, i: 0, v: [], l: new Float32Array(fn), p: fg.attributes.position, c: fg.attributes.color, m: new THREE.Points(fg, new THREE.PointsMaterial({ size: .2, vertexColors: true, map: this.lab.tx.halo, transparent: true, depthWrite: false })) }; this.fx.m.frustumCulled = false; S.add(this.fx.m); this.cin = new Cinema(S); this.th = new Theater(this); this.thumbs = new Thumbs(this); this.o = { th: .72, ph: .92, d: 34, x: 0, y: .6, z: 0, tth: .72, tph: .92, td: 34, tx: 0, tz: 0 }; this.look = new V3(); this.fp = { x: 0, z: 11, yaw: 0, pitch: -.05, mv: [0, 0] }; this.keys = {};
    this.comp = new EffectComposer(R, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })); this.comp.addPass(new RenderPass(S, this.cam)); this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .3, .55, .92); this.comp.addPass(this.bloom); this.comp.addPass(new OutputPass());
    this.setGfx(q); this.refresh(true); this.input(); this.fps = []; this.resize();
  }
  setGfx(q) {
    const ch = this.q !== q; this.q = q; const pr = Math.min(devicePixelRatio || 1, q === 'high' ? 2 : q === 'mid' ? 1.5 : 1); this.R.setPixelRatio(pr); this.comp.setPixelRatio(pr); this.R.shadowMap.enabled = this.sun.castShadow = q !== 'low'; this.lab.lite = this.drift.lite = q !== 'high';
    if (ch && this.key) this.refresh(true); this.scene.traverse(o => { if (o.material) o.material.needsUpdate = true; }); this.R.shadowMap.needsUpdate = true; this.w = 0; this.resize();
  }
  resize() { const w = this.canvas.clientWidth || 300, h = this.canvas.clientHeight || 300; if (w === this.w && h === this.h) return; // 同じ大きさなら何もしない(作り直すと一瞬消える)
    this.w = w; this.h = h; this.R.setSize(w, h, false); this.comp.setSize(w, h); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); if (this.ready) this.paint(); }
  /** 光のにじみは高画質のときだけ */
  paint() { this.q === 'high' ? this.comp.render() : this.R.render(this.scene, this.cam); }
  setGame(g) { this.game = g; for (const A of this.av.values()) this.drop(A); this.av.clear(); this.refresh(true); this.home(true); }
  drop(A) { this.scene.remove(A.g); A.el.remove(); }
  refresh(force) {
    const s = this.game.s, season = seasonOf(Math.floor(s.day / 7)), key = JSON.stringify([s.fac, s.rank, season]); if (force || key !== this.key) { this.key = key; this.lab.rebuild(s.fac, s.rank, RANKS[s.rank].cap, season); this.drift.set(season); this.gcol = new THREE.Color(SEASONS[season].g); const e = [0, 30, 30, 36, 46, 52][s.rank], c = this.sun.shadow.camera; Object.assign(c, { left: -e, right: e, top: e, bottom: -e }); c.updateProjectionMatrix(); this.R.shadowMap.needsUpdate = true; }
    for (const [i, A] of this.av) if (!s.rs.some(r => r.id === i)) { this.drop(A); this.av.delete(i); }
    s.rs.forEach((r, n) => { let A = this.av.get(r.id); if (A && A.ver !== r.ver) { const p = A.g.position.clone(); this.drop(A); this.av.delete(r.id); A = null; this.spawn(r, n).g.position.copy(p); } else if (!A) this.spawn(r, n); }); this.assign(true);
  }
  spawn(r, n) { const A = makeAvatar(r, this.lab.mats), d = this.lab.spots.dock[n % 15]; A.g.position.set(d.x * .9, .12, d.z * .9); A.g.rotation.y = d.r; this.scene.add(A.g); const el = document.createElement('button'); el.className = 'tag3d'; el.innerHTML = '<i></i><span></span><small></small>'; el.onclick = () => this.cb.pick?.(r.id); this.labels.append(el); A.el = el; this.av.set(r.id, A); return A; }
  /** 実際の作業から、立つ場所・姿勢・道具を決める */
  assign() {
    const g = this.game, s = g.s, L = this.lab, use = {}, busy = {}, mon = {}; L.trainBusy = []; const acts = s.rs.map(r => g.activity(r));
    const room = a => a.k === 'theory' && a.at === 'disc' ? 'board' : a.at === 'main' && /discuss|present/.test(a.k) ? 'table' : a.at;
    s.rs.forEach((r, n) => { const A = this.av.get(r.id), at = room(acts[n]); if (A && A.at === at && A.si != null && !/main|visit|walk/.test(at)) { const S = use[at] ||= new Set(); if (S.has(A.si)) A.si = null; else S.add(A.si); } else if (A) A.si = null; }); // いまの持ち場にいる者を優先して席を守る
    s.rs.forEach((r, n) => {
      const A = this.av.get(r.id); if (!A) return; A.r = r; if (A.force) { A.pose = A.force; A.path = []; return; } const a = acts[n], t = a.t; let key, spot, pose = ICON_POSE[a.k] || 'idle', prop = t ? t.pr : a.k === 'discuss' ? 'tablet' : '';
      if (a.k === 'charge') { spot = L.spots.dock[n % 15]; key = 'd'; A.at = null; } else if (a.k === 'idle') { A.at = null; key = 'idle'; prop = r.id % 3 === 0 ? 'cup' : ''; if (A.key !== 'idle' || (!A.path.length && this.t > (A.next || 0))) { const w = L.spots.walk, o = Math.random() < .45 ? L.spots.table[Math.floor(Math.random() * 8)] : w[Math.floor(Math.random() * w.length)]; spot = { x: o.x + (Math.random() - .5) * 1.1, z: o.z + (Math.random() - .5) * 1.1, r: Math.random() * 6 }; A.next = this.t + 9 + Math.random() * 12; A.pal = 0;
          const f = g.friend(r.id), B = f && this.av.get(f); if (B && B.key === 'idle' && B.act === 'idle' && !B.path.length && !B.pal && Math.random() < .65) { const q = Math.random() * 6.28, p = B.g.position; spot = { x: p.x + Math.sin(q) * 1.05, z: p.z + Math.cos(q) * 1.05, r: q + Math.PI }; A.next = B.next = this.t + 18; A.pal = f; B.pal = r.id; B.want = q; } } } // 待機中は、仲のよい相手のそばへ行く
      else {
        const at = room(a); if (t) pose = t.po;
        if (at === 'visit') { const P = s.projects.find(p => p.id === a.pid), o = P.team.filter(i => i !== r.id), B = o.length && this.av.get(o[Math.floor(t.e * 97) % o.length]), S = B && B.spot; if (S && !B.visit) { const q = S.r + 1.9; spot = { x: S.x + Math.sin(q) * .95, z: S.z + Math.cos(q) * .95, r: q + Math.PI }; key = 'v' + S.x + S.z; } else { spot = L.spots.table[n % 8]; key = 'vt' + n; } A.visit = 1; }
        else if (at === 'walk') { const w = L.spots.walk, i = (r.id + Math.floor((this.t + r.id * 3) / 13)) % w.length; spot = w[i]; key = 'w' + i; }
        else if (at === 'main') { if (a.k === 'train') { spot = L.spots.dock[n % 15]; pose = 'train'; } else { spot = L.spots.main[n % 16]; mon[n % 16] = { analyze: 'chart', review: 'doc', selfstudy: 'doc', theory: 'doc', sim: 'sim', operate: 'sim' }[a.k] || 'code'; pose = /study|board|ponder/.test(pose) ? 'study' : 'sit'; prop = ''; } key = at + spot.x + spot.z; }
        else { const S = use[at] ||= new Set(), W = L.spots[at]; if (A.si == null || A.at !== at) { let i = at === 'table' && a.k === 'present' ? 5 : 0; while (S.has(i) && i < 40) i++; S.add(i); A.si = i; } const b = W[A.si % W.length], m = Math.floor(A.si / W.length) * .7; spot = m ? { ...b, x: b.x + m, z: b.z + m } : b; if (at === 'train') L.trainBusy[A.si] = true; if (at === 'hall') pose = 'present'; if (a.k === 'discuss') pose = at === 'disc' ? 'seatTalk' : 'talk'; key = at + spot.x + spot.z; }
        A.at = at; const bz = at === 'board' ? 'disc' : at; busy[bz] = (busy[bz] || 0) + 1; if (at !== 'visit') A.visit = 0; if (spot && at !== 'visit') A.spot = spot;
      }
      if (spot && (A.key !== key || a.k === 'idle')) { A.key = key; A.path = route(A.g.position, spot); A.goalR = spot.r; } if (a.k === 'discuss') { // 話す人は交代し、ほかは聞き役になる
        const T = s.projects.find(p => p.id === a.pid)?.team || [r.id]; A.seat = a.at === 'disc'; if (T[Math.floor(this.t / 3.4) % T.length] !== r.id) pose = 'listen'; } else if (pose === 'listen') A.seat = false;
      if (pose === 'talk' && t && Math.floor((this.t + r.id) / 3) % 2) { A.seat = false; pose = 'listen'; }
      if (a.k === 'idle' && A.pal && this.t < A.next && !A.path.length) { A.seat = false; pose = (Math.floor(this.t / 3.2) + (r.id < A.pal ? 0 : 1)) % 2 ? 'talk' : 'listen'; } else if (a.k === 'idle') pose = ['idle', 'stretch', 'ponder'][(r.id + Math.floor(this.t / 9)) % 3];
      A.pose = pose; A.act = a.k; hold(A, prop); A.desk = a.at === 'main' && A.at === 'main' && a.k !== 'train';
      const w = A.path.length ? 'walk' : a.k, k2 = w + r.name + (t ? t.n + t.s : ''); if (A.lab !== k2) { A.lab = k2; A.el.dataset.a = w; A.el.children[1].textContent = r.name; A.el.children[2].textContent = t ? (t.s === 'again' ? 'やり直し:' : '') + t.n : ''; A.el.firstChild.innerHTML = this.icon?.(w) || ''; }
    });
    L.busy = busy; L.monitors.forEach((m, i) => { if (m) m.material = L.scr[mon[i] && !this.walkingTo(i) ? mon[i] : 'off']; });
  }
  /** 作業の結果に合わせた反応。成功は万歳、失敗は頭を抱えて煙が上がる */
  react(id, res) {
    const A = this.av.get(id); if (!A) return; const good = res === 'ok' || res === 'great'; if (res !== 'ok' || this.o.d < 45) A.rx = { k: good ? 'cheer' : 'oops', until: this.t + (good ? 1.6 : 2.8) };
    const e = document.createElement('b'); e.className = 'rx ' + res; e.textContent = { ok: '成功', great: '大成功', again: '失敗', ng: '断念' }[res]; A.el.append(e); setTimeout(() => e.remove(), 2200); if (this.speed < 3) this.puff(A.g.position, good ? (res === 'great' ? '#ffd45e' : '#8ff5c8') : '#6f7a78', res === 'great' ? 26 : good ? 9 : 16, good);
  }
  puff(p, c, n, up) { const F = this.fx; for (let i = 0; i < n; i++) { const q = F.i = (F.i + 1) % F.n, a = Math.random() * 6.28; F.v[q] = [Math.sin(a) * (up ? 1.1 : .5), up ? 1.8 + Math.random() * 1.6 : .7 + Math.random() * .6, Math.cos(a) * (up ? 1.1 : .5), up ? 3.2 : -.1]; F.l[q] = 1; F.p.setXYZ(q, p.x + Math.sin(a) * .3, 1 + Math.random() * .5, p.z + Math.cos(a) * .3); const k = new THREE.Color(c); F.c.setXYZ(q, k.r, k.g, k.b); } F.c.needsUpdate = true; }
  fxStep(dt) { const F = this.fx; let on = false; for (let i = 0; i < F.n; i++) if (F.l[i] > 0) { on = true; F.l[i] -= dt / 1.7; const v = F.v[i]; v[1] -= v[3] * dt; F.p.setXYZ(i, F.p.getX(i) + v[0] * dt, F.l[i] > 0 ? F.p.getY(i) + v[1] * dt : -9, F.p.getZ(i) + v[2] * dt); } if (on) F.p.needsUpdate = true; F.m.visible = on; }
  walkingTo(i) { const r = this.game.s.rs.find((_, n) => n % 16 === i && this.av.get(_.id)?.desk); return r && this.av.get(r.id).path.length > 0; }
  home(now) { const s = this.game.s, d = [0, 33, 40, 58, 74, 84][s.rank] * Math.max(1, 1.25 / this.cam.aspect) * (Object.values(s.fac).some(Boolean) && s.rank < 3 ? 1.35 : 1); Object.assign(this.o, { tx: 0, tz: 0, td: d, tph: .92, tth: .72 }); this.follow = null; if (now) Object.assign(this.o, { x: 0, z: 0, d: d * 1.5, ph: .75, th: .3 }); }
  /** おまかせ観察: 作業中のAIを順に追いかける */
  /** 観賞用のカメラ: 引き、手元、部屋、低い目線、真上を順にめぐる */
  saverStep(dt) {
    this.o.tth += dt * .045; if ((this.tourT = (this.tourT ?? 0) - dt) > 0) return; const s = this.game.s, n = this.shotN = (this.shotN ?? -1) + 1, wide = Math.max(1, 1 / this.cam.aspect), W = s.rs.filter(r => r.job && r.id !== this.follow), who = W.length ? W : s.rs, pick = a => a[Math.floor(Math.random() * a.length)], F = Object.keys(s.fac).filter(k => s.fac[k]); let k = ['wide', 'close', 'room', 'low', 'close', 'top', 'room', 'low'][n % 8]; if (k === 'room' && !F.length) k = 'low';
    if (k === 'wide' || k === 'top') { const th = this.o.tth; this.home(); this.o.tth = th + .5; this.o.td *= k === 'top' ? .8 : .95; this.o.tph = k === 'top' ? .42 : 1.02; } else if (k === 'room') { const th = this.o.tth; this.focusRoom(pick(F)); this.o.tth = th; } else { this.follow = pick(who).id; this.o.td = (k === 'low' ? 7.5 : 11) * wide; this.o.tph = k === 'low' ? 1.27 : 1.05; } this.tourT = 17;
  }
  tourStep(dt) { this.o.tth += dt * .07; if ((this.tourT = (this.tourT ?? 0) - dt) > 0) return; const L = this.game.s.rs.filter(r => r.job && r.id !== this.follow), P = L.length ? L : this.game.s.rs; if (P.length) { this.follow = P[Math.floor(Math.random() * P.length)].id; this.o.td = (8.5 + Math.random() * 6) * Math.max(1, 1 / this.cam.aspect); this.o.tph = .95 + Math.random() * .28; } this.tourT = 13; }
  focusRoom(k) { const [i, j] = PLOT[k]; Object.assign(this.o, { tx: i * PITCH, tz: j * PITCH, td: 27 * Math.max(1, 1 / this.cam.aspect), tph: .85 }); this.follow = null; }
  focusOn(id) { this.follow = id; this.o.td = 11 * Math.max(1, 1 / this.cam.aspect); this.o.tph = 1.12; }
  setMode(m) { this.mode = m; if (m === 'fp') { this.fp = { x: 0, z: 10.5, yaw: 0, pitch: -.04, mv: [0, 0] }; this.follow = null; } else this.home(); }
  input() {
    const c = this.canvas, P = new Map(); let moved = 0, last = null; c.addEventListener('contextmenu', e => e.preventDefault());
    c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); moved = P.size > 1 ? 99 : 0; last = null; if (this.tour) this.cb.tour?.(false); });
    c.addEventListener('pointermove', e => { const p = P.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; moved += Math.abs(dx) + Math.abs(dy); p[0] = e.clientX; p[1] = e.clientY; const o = this.o;
      if (this.mode === 'fp') { this.fp.yaw += dx * .005; this.fp.pitch = cl(this.fp.pitch + dy * .004, -1.2, 1.1); return; }
      if (P.size === 1) { if (e.buttons & 2 || e.shiftKey) this.pan(dx, dy); else { o.tth -= dx * .006; o.tph = cl(o.tph - dy * .005, .12, 1.48); } }
      else { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (last) { o.td = cl(o.td * last.d / d, 6, 150); this.pan(m[0] - last.m[0], m[1] - last.m[1]); } last = { d, m }; } });
    const up = e => { if (P.has(e.pointerId) && moved < 7 && e.type === 'pointerup') this.tap(e); P.delete(e.pointerId); last = null; }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', e => { e.preventDefault(); this.o.td = cl(this.o.td * Math.exp(e.deltaY * (e.ctrlKey ? .01 : .0012)), 4.5, 150); }, { passive: false });
  }
  pan(dx, dy) { const o = this.o, k = o.d * .0013, s = Math.sin(o.th), c = Math.cos(o.th); this.follow = null; o.tx = cl(o.tx - (dx * c + dy * s) * k, -50, 50); o.tz = cl(o.tz - (-dx * s + dy * c) * k, -50, 50); }
  tap(e) {
    const b = this.canvas.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; let hit, hd = 34; for (const [i, A] of this.av) { const p = this.proj(A.g.position, .8), d = p && Math.hypot(p.x - x, p.y - y); if (p && d < hd) { hd = d; hit = i; } } if (hit) return this.cb.pick?.(hit);
    if (this.mode === 'fp') return; const r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(x / this.w * 2 - 1, 1 - y / this.h * 2), this.cam); const q = r.ray.intersectPlane(new THREE.Plane(new V3(0, 1, 0), -.1), new V3()); if (!q) return; for (const k in PLOT) if (Math.abs(q.x - PLOT[k][0] * PITCH) < 7.2 && Math.abs(q.z - PLOT[k][1] * PITCH) < 7.2) return this.cb.room?.(k);
  }
  proj(p, y) { const v = new V3(p.x, p.y + y, p.z).project(this.cam); return v.z > 1 ? null : { x: (v.x + 1) / 2 * this.w, y: (1 - v.y) / 2 * this.h, z: v.z }; }
  celebrate(d) { this.setMode('orbit'); this.nightT = d.grade === 5 ? 1 : .8; this.cin.play({ f: d.f, f2: d.f2, seed: d.id * 7919 % 99991 + 11, big: d.grade === 5, px: this.R.getPixelRatio() * this.h / 800 }); }
  endCelebrate() { this.nightT = 0; this.cin.stop(); this.home(); }
  slideFor(o) { this.lab.setSlide(o.name || o.title, GRADES[o.grade].n, FIELDS[o.f].c); }
  sky3(dt) {
    if (!this.paused && !this.th.on) this.day = (this.day + dt / 260) % 1; this.night += (this.nightT - this.night) * (1 - Math.exp(-2.2 * dt)); let i = 0; while (SKY[i + 1][0] < this.day) i++; const a = SKY[i], b = SKY[i + 1], k = (this.day - a[0]) / (b[0] - a[0]), n = this.night, N = SKY[5], C = j => new THREE.Color(a[j]).lerp(new THREE.Color(b[j]), k).lerp(new THREE.Color(N[j]), n);
    const u = this.skyU, za = lerp(lerp(a[4], b[4], k), .28, n), am = lerp(lerp(a[5], b[5], k), .15, n), dark = cl((.95 - am) / .6, 0, 1); u.a.value.copy(C(1)); u.b.value.copy(C(2)); u.sc.value.copy(C(3)); u.n.value = Math.max(n, cl((.5 - am) / .2, 0, 1)); this.scene.fog.color.copy(u.b.value); u.s.value.copy(this.sun.position); this.sun.color.copy(C(3)); this.sun.intensity = za; this.hemi.intensity = am * .95; this.scene.environmentIntensity = am * .5; this.ground.material.color.copy(this.gcol || new THREE.Color('#7fae6c')).lerp(new THREE.Color('#40695a'), dark * .35); this.lab.mats.pool.opacity = dark * .85; this.lab.mats.ao.opacity = .62 - dark * .2; this.lab.mats.glow.color.setScalar(.95 + dark * .75); this.bloom.strength = .1 + dark * .34 + n * .1; this.dark = dark;
  }
  frame(dt) {
    dt = Math.min(dt, .1); const th = this.th.on, run = this.paused && !th ? 0 : 1; this.t += dt; this.sky3(dt); this.lab.update(this.t * (run ? 1 : .25), dt * run); this.drift.update(this.t, dt, this.dark || 0); this.fxStep(dt); const far = !th && (this.cin.on || this.mode === 'fp' || this.o.d > 36); if (this.lab.roof) this.lab.roof.visible = far; for (const m of this.lab.mats.hung) m.visible = far; if (this.saver) { if (!th && !this.cin.on) this.saverStep(dt); } else if (this.tour) this.tourStep(dt); this.asT = (this.asT || 0) + dt; if (this.asT > .25) { this.asT = 0; this.assign(); }
    const sp = [2.6, 2.6, 5.5, 11][this.speed] || 2.6; for (const A of this.av.values()) stepAvatar(A, this.t, run ? dt : dt * .12, sp);
    const cam = this.cam, o = this.o, k = 1 - Math.exp(-7 * dt);
    if (this.cin.on) { this.cin.update(dt, cam, this.look); cam.fov = 46; cam.updateProjectionMatrix(); cam.lookAt(this.look); }
    else if (this.th.update(dt, cam)) { /* 舞台のカメラ */ }
    else if (this.mode === 'fp') { const f = this.fp, K = this.keys; let mx = f.mv[0] + (K.d ? 1 : 0) - (K.a ? 1 : 0), mz = f.mv[1] + (K.w ? 1 : 0) - (K.s ? 1 : 0); const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; } const v = 5.2 * dt; const s = Math.sin(f.yaw), c = Math.cos(f.yaw); f.x += (mx * c - mz * s) * v; f.z += (-mx * s - mz * c) * v; f.x = cl(f.x, -34, 34); f.z = cl(f.z, -34, 40); for (const [x0, z0, x1, z1] of this.lab.walls) if (f.x > x0 && f.x < x1 && f.z > z0 && f.z < z1) { const d = [f.x - x0, x1 - f.x, f.z - z0, z1 - f.z], m = Math.min(...d); if (m === d[0]) f.x = x0; else if (m === d[1]) f.x = x1; else if (m === d[2]) f.z = z0; else f.z = z1; } cam.fov = 62; cam.updateProjectionMatrix(); cam.position.set(f.x, 1.65, f.z); cam.rotation.set(f.pitch, f.yaw, 0, 'YXZ'); }
    else { if (this.follow) { const A = this.av.get(this.follow); if (A) { o.tx = A.g.position.x; o.tz = A.g.position.z; } } o.th += (o.tth - o.th) * k; o.ph += (o.tph - o.ph) * k; o.d += (o.td - o.d) * k; o.x += (o.tx - o.x) * k; o.z += (o.tz - o.z) * k; const r = Math.sin(o.ph) * o.d; cam.fov = 38; const ins = this.inset || [0, 0, 0, 0], W = this.w, H = this.h; cam.setViewOffset(W, H, (ins[1] - ins[3]) / 2, (ins[2] - ins[0]) / 2, W, H); cam.position.set(o.x + Math.sin(o.th) * r, o.y + Math.cos(o.ph) * o.d, o.z + Math.cos(o.th) * r); cam.lookAt(o.x, o.y, o.z); }
    if ((this.cin.on || this.mode === 'fp') && cam.view?.enabled) cam.clearViewOffset(); const fd = this.mode === 'fp' || this.cin.on ? 40 : o.d; this.scene.fog.near = 40 + fd * 1.1; this.scene.fog.far = 150 + fd * 2.4; this.sky.position.copy(cam.position); const nr = this.cin.on ? 1 : th ? .4 : this.mode === 'fp' ? .15 : Math.max(.6, o.d * .09); if (Math.abs(cam.near - nr) > nr * .04) { cam.near = nr; cam.updateProjectionMatrix(); } cam.updateMatrixWorld(); // 手前の限界を距離に合わせ、重なった面のちらつきを防ぐ
    const show = !this.cin.on && !th && !this.hideTags; for (const A of this.av.values()) { const p = show && this.proj(A.g.position, 2.05); const far = this.mode === 'fp' ? A.g.position.distanceTo(cam.position) > 22 : false; if (!p || far || p.x < -40 || p.x > this.w + 40 || p.y < 0 || p.y > this.h) A.el.style.display = 'none'; else { A.el.style.display = ''; A.el.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-100%)`; A.el.classList.toggle('min', this.mode !== 'fp' && o.d > 48); A.el.classList.toggle('near', this.mode === 'fp' || o.d < 27); } }
    this.ready = true; if (!this.cin.on) this.thumbs.step(); this.paint();
  }
}

