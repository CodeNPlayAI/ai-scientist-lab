// 画面で使う絵の置き場。3Dモデルを撮った写真と、分野ごとの光の絵を、必要になったときに一度だけ作る。
import { FIELDS } from '../core/data.js';
import { shape } from '../world/cinema.js';
const U = new Map(), wait = new Set(), glq = [], artq = [];
/** data-th を持つ要素に貼る属性。まだ無い絵は順番に作り、できしだい差し替わる */
export function pic(key, spec) { const u = U.get(key); if (u) return `data-th="${key}" style="background-image:url(${u})`; if (!wait.has(key)) { wait.add(key); (spec.art ? artq : glq).push({ key, ...spec }); } return `data-th="${key}" style="`; }
export const has = key => U.has(key);
export function put(key, canvas) { canvas.toBlob(b => { if (!b) return; if (U.size > 400) for (const [k, o] of U) if (k[0] === 'a') { URL.revokeObjectURL(o); U.delete(k); wait.delete(k); break; } const u = URL.createObjectURL(b); U.set(key, u); document.querySelectorAll(`[data-th="${key}"]`).forEach(e => { e.style.backgroundImage = `url(${u})`; if (e.classList.contains('face')) e.innerHTML = ''; e.classList.add('in'); }); }, 'image/jpeg', .9); }
export const nextGL = () => glq.shift();
export function step() { const a = artq.shift(); if (a) put(a.key, paint(a)); }
/** 分野の立体を、光の粒で描く。seed で角度と配置が変わる */
function paint({ f, f2, seed, w = 420, h = 170, big }) {
  let s = seed * 7919 % 99991 + 11; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 6; i++) rnd();
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), A = FIELDS[f].c, B = FIELDS[f2 || f].c, g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, mix(A, '#061716', .62)); g.addColorStop(1, mix(B, '#061716', .8)); x.fillStyle = g; x.fillRect(0, 0, w, h);
  const hx = w * (big ? .5 : .5 + rnd() * .16), hy = h * .5, R = h * (big ? .4 : .5), a = rnd() * 6.28, t = -.5 + rnd() * .5; let q = x.createRadialGradient(hx, hy, 0, hx, hy, R * 2); q.addColorStop(0, mix(A, '#ffffff', .1) + '88'); q.addColorStop(1, '#00000000'); x.fillStyle = q; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(255,255,255,${rnd() * .35})`; x.fillRect(rnd() * w, rnd() * h, 1.500, 1.500); }
  const draw = (k, n, sc, col, col2) => { const p = shape(k, rnd, n), ca = Math.cos(a), sa = Math.sin(a), ct = Math.cos(t), st = Math.sin(t); for (let i = 0; i < n; i++) { let X = p[i * 3], Y = p[i * 3 + 1], Z = p[i * 3 + 2]; const x1 = X * ca - Z * sa, z1 = X * sa + Z * ca, y1 = Y * ct - z1 * st, z2 = Y * st + z1 * ct, d = 1 / (1.9 - z2 * .55) * 1.9, r = (.55 + rnd() * .9) * d * h / 170; x.fillStyle = i % 4 ? col : col2; x.globalAlpha = .28 + d * .3; x.beginPath(); x.arc(hx + x1 * R * sc * d, hy - y1 * R * sc * d, r, 0, 6.3); x.fill(); } };
  draw(f, 2600, .92, mix(A, '#ffffff', .42), '#ffffff'); if (f2) draw(f2, 1500, .5, mix(B, '#ffffff', .5), '#ffffff'); return c;
}
function mix(a, b, k) { const p = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), A = p(a), B = p(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join(''); }
export const art = (t, seed = t.id, o = {}) => pic(`a${t.f}${t.f2 || ''}${seed}${o.big ? 'b' : ''}`, { art: 1, f: t.f, f2: t.f2, seed, ...o });
