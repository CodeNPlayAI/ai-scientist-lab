// おまかせ観賞モードの画面。普段の操作欄を消し、時計と研究所の様子だけを薄く重ねる。触れると操作が出る。
import { $,  yen } from './dom.js';
import { day, ACT } from './hud.js';
let lock = null, wake = '', t0 = 0, news = ['', 0], drift = 0; const E = () => $('#saver');
const NOTE = { ok: '画面は点いたままになります', no: '画面が自動で消えるときは、端末の自動ロックを「なし」にしてください' };
async function keep() { try { lock = await navigator.wakeLock.request('screen'); wake = 'ok'; } catch { lock = null; wake = 'no'; } const n = $('#sv-wake'); if (n) n.textContent = NOTE[wake]; }
export function open(o) {
  E().innerHTML = `<div class="sv-a"><b id="sv-time"></b><span id="sv-day"></span></div><div class="sv-b"><p id="sv-who"></p><p id="sv-news"></p></div><div class="sv-c"><b id="sv-lab"></b><span id="sv-st"></span></div><div class="sv-bar" role="group" aria-label="おまかせの操作"></div>`;
  bar(o); E().className = 'on show'; document.body.classList.add('saver'); t0 = performance.now(); news = ['', 0]; keep();
}
export function bar(o) { const e = $('.sv-bar'); if (!e) return; const b = (a, v, h, c = '') => `<button data-a="${a}" data-v="${v}" class="${c}">${h}</button>`; e.innerHTML = `${b('autoOff', '', '自分で操作する', 'pri')}<div class="seg" role="group" aria-label="時間の速さ">${[[1, 'ゆっくり'], [2, 'ふつう'], [3, 'はやい']].map(([v, n]) => b('autoSpeed', v, n, o.speed === v ? 'on' : '')).join('')}</div>${b('autoSound', '', o.sound ? '音を消す' : '音を出す')}${document.fullscreenEnabled ? b('autoFull', '', document.fullscreenElement ? '全画面をやめる' : '全画面') : ''}${b('toTitle', '', 'タイトルへ')}<p id="sv-wake">${NOTE[wake] || ''}</p>`; }
export function show() { if (E().classList.contains('on')) { t0 = performance.now(); E().classList.add('show'); } }
export function close() { E().className = ''; E().innerHTML = ''; document.body.classList.remove('saver'); lock?.release?.().catch(() => {}); lock = null; if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {}); }
export function tell(m) { if (m) news = [m, performance.now()]; }
const put = (id, v) => { const e = $(id); if (e && e.textContent !== v) e.textContent = v; };
export function frame(g, world) {
  const n = performance.now(), d = new Date(), r = world.follow && g.rs(world.follow), a = r && g.activity(r), s = g.s; if (n - t0 > 5000) E().classList.remove('show');
  put('#sv-time', `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`); put('#sv-day', `${d.getMonth() + 1}月${d.getDate()}日(${'日月火水木金土'[d.getDay()]})`); put('#sv-lab', s.name); put('#sv-st', `${day(s.day)}、世界${g.ranking()}位、AI ${s.rs.length}体、大発見${s.disc.length}件`);
  put('#sv-who', r ? `${r.name}、${a.t ? (a.help ? '手伝い:' : a.t.s === 'again' ? 'やり直し:' : '') + a.t.n : ACT[a.k]}` : ''); put('#sv-news', n - news[1] < 14000 ? news[0] : '');
  const k = Math.floor(n / 20000); if (k !== drift) { drift = k; E().style.setProperty('--dx', Math.round(Math.sin(k * 1.3) * 16) + 'px'); E().style.setProperty('--dy', Math.round(Math.cos(k * .9) * 12) + 'px'); } // 焼き付きを避けて、文字の位置を少しずつずらす
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && E()?.classList.contains('on') && (!lock || lock.released)) keep(); });
