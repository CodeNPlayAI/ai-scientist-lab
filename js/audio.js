// 効果音とBGM。すべてその場で合成するオリジナル音(音源ファイルは使わない)
let ac, master, bgmG, sfxG, rev, timer, vol = { bgm: .5, sfx: .7 }, step = 0, nextT = 0, duck = 1;
const hz = m => 440 * 2 ** ((m - 69) / 12);
// iPadとiPhoneのSafariへの対応:
//  1. 合成音は「環境音」扱いで、消音モードだと鳴らない → 種類を「再生」にし、無音の<audio>も流して音楽と同じ扱いにする
//  2. ほかのアプリや画面ロックのあと「interrupted」で止まる → 触れるたびに確かめて再開する
//  3. 「running」のまま無音で固まる → 時計が進んでいなければ作り直す
let quiet = null, clock = null;
function mediaChannel() {
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
  if (!(/iP(ad|hone|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))) return;
  if (!quiet) { const n = 8000, b = new Uint8Array(44 + n), v = new DataView(b.buffer), w = (o, t) => { for (let i = 0; i < t.length; i++) b[o + i] = t.charCodeAt(i); }; w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true); b.fill(128, 44);
    quiet = document.createElement('audio'); quiet.loop = true; quiet.disableRemotePlayback = true; quiet.setAttribute('playsinline', ''); quiet.src = URL.createObjectURL(new Blob([b], { type: 'audio/wav' })); }
  if (quiet.paused) quiet.play().catch(() => {});
}
function build() {
  clearInterval(timer); try { ac?.close?.().catch?.(() => {}); } catch {} ac = null;
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  master = ac.createDynamicsCompressor(); master.threshold.value = -14; master.ratio.value = 6; master.connect(ac.destination);
  bgmG = ac.createGain(); sfxG = ac.createGain(); bgmG.connect(master); sfxG.connect(master);
  rev = ac.createConvolver(); const n = ac.sampleRate * 2.6 | 0, b = ac.createBuffer(2, n, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2; } rev.buffer = b;
  const rg = ac.createGain(); rg.gain.value = .5; rev.connect(rg); rg.connect(master); setVol(vol); nextT = ac.currentTime + .3; timer = setInterval(sched, 200); clock = null;
}
/** 指やマウスの操作の中から呼ぶ。止まっていれば再開し、固まっていれば作り直す */
export function unlock() {
  if (document.hidden) return; mediaChannel(); const now = performance.now(); if (!ac || ac.state === 'closed') build(); if (!ac) return;
  if (ac.state === 'running') { if (clock && now - clock[0] > 600 && ac.currentTime - clock[1] < .02) build(); else if (!clock || now - clock[0] > 600) clock = [now, ac.currentTime]; }
  if (ac.state !== 'running') { const A = ac; if (A.wait && now - A.wait > 1500) { build(); } else A.wait ||= now; ac.resume().then(() => { ac.wait = 0; }).catch(() => {}); }
}
/** 設定の「音を確かめる」。はっきりした音を鳴らし、いまの状態を文章で返す */
export async function check() { unlock(); await new Promise(r => setTimeout(r, 350)); if (!ac) return 'このブラウザでは音を使えません'; if (ac.state !== 'running') return `音が止められています(${ac.state})。もう一度押してみてください`; const t = ac.currentTime + .05, a = ac.currentTime; [69, 74, 78, 81].forEach((m, i) => tone(m, t + i * .22, .5, { type: 'triangle', g: .5, to: master, wet: 0 })); await new Promise(r => setTimeout(r, 1200)); return ac.currentTime - a > .5 ? '4つの音を鳴らしました。聞こえなければ、端末の音量と出力先(イヤホンなど)を確かめてください' : '音の再生が固まっています。もう一度押すと作り直します'; }
export function setVol(v) { vol = { ...vol, ...v }; if (!ac) return; bgmG.gain.setTargetAtTime(vol.bgm * .8 * duck, ac.currentTime, .4); sfxG.gain.setTargetAtTime(vol.sfx * 1.5, ac.currentTime, .05); }
export const setDuck = d => { duck = d; setVol({}); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { quiet?.pause(); ac?.suspend?.().catch(() => {}); } else if (ac) { clock = null; ac.resume().catch(() => {}); } });

function tone(m, t, len, { type = 'sine', g = .2, a = .01, to = sfxG, wet = .4, cut, bend = 0, det = 0 } = {}) {
  const o = ac.createOscillator(), e = ac.createGain(); o.type = type; o.frequency.setValueAtTime(hz(m), t); o.detune.value = det; if (bend) o.frequency.exponentialRampToValueAtTime(hz(m + bend), t + len);
  e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + a); e.gain.exponentialRampToValueAtTime(.0005, t + len);
  let x = o; if (cut) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; o.connect(f); x = f; } x.connect(e); e.connect(to); if (wet && vol[to === bgmG ? 'bgm' : 'sfx'] > 0) { const w = ac.createGain(); w.gain.value = wet * (to === bgmG ? vol.bgm * .8 * duck : vol.sfx * 1.5); e.connect(w); w.connect(rev); }
  o.start(t); o.stop(t + len + .05);
}
function bell(m, t, g = .16, to = sfxG) { tone(m, t, 1.8, { g, to, wet: .6 }); tone(m + 12, t, .9, { g: g * .35, to }); tone(m + 19.02, t, .5, { g: g * .2, to }); }
function noise(t, len, f0, f1, g = .2) { const n = ac.sampleRate * len | 0, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; const s = ac.createBufferSource(), f = ac.createBiquadFilter(), e = ac.createGain(); s.buffer = b; f.type = 'bandpass'; f.Q.value = .8; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); e.gain.setValueAtTime(.0001, t); e.gain.exponentialRampToValueAtTime(g, t + len * .4); e.gain.exponentialRampToValueAtTime(.0005, t + len); s.connect(f); f.connect(e); e.connect(sfxG); e.connect(rev); s.start(t); }

// BGM: 6小節の和声をゆっくり巡り、旋律は毎回ゆらぐ
const CH = [[50, 57, 62, 66, 69], [47, 54, 62, 66, 71], [43, 55, 59, 62, 69], [45, 57, 61, 64, 71], [52, 55, 62, 67, 71], [45, 52, 61, 64, 69]];
const SC = [62, 64, 66, 69, 71, 74, 76, 78, 81]; let mel = 4;
function sched() {
  if (!ac || ac.state !== 'running') return; if (nextT < ac.currentTime) nextT = ac.currentTime + .1;
  while (nextT < ac.currentTime + .6) { const b = .36, t = nextT, c = CH[Math.floor(step / 16) % 6];
    if (vol.bgm > 0) { if (step % 16 === 0) { c.slice(0, 4).forEach((m, i) => tone(m, t, 6.4, { type: 'triangle', g: .1, a: 1.4, to: bgmG, cut: 900, det: i * 3 - 4 })); tone(c[0] - 12, t, 5, { g: .2, a: .1, to: bgmG }); }
      if (step % 4 === 2) tone(c[1 + step % 3] + 12, t, .8, { type: 'triangle', g: .05, to: bgmG, cut: 1800 });
      if (Math.random() < (step % 2 ? .13 : .34)) { mel = Math.max(0, Math.min(8, mel + Math.floor(Math.random() * 5) - 2)); bell(SC[mel], t, .06, bgmG); } }
    step++; nextT += b; }
}
const S = {
  tap: t => tone(84, t, .07, { g: .06, wet: 0 }), open: t => { tone(74, t, .15, { g: .06 }); tone(81, t + .05, .2, { g: .05 }); }, close: t => tone(69, t, .12, { g: .05, wet: 0 }), back: t => tone(69, t, .12, { g: .05, wet: 0 }),
  start: t => { [62, 69, 74].forEach((m, i) => tone(m, t + i * .07, .4, { type: 'triangle', g: .12 })); noise(t, .5, 400, 3000, .05); },
  deny: t => { tone(52, t, .16, { type: 'triangle', g: .14, wet: 0 }); tone(49, t + .09, .2, { type: 'triangle', g: .14, wet: 0 }); },
  coin: t => { bell(86, t, .06); bell(90, t + .06, .06); }, build: t => { noise(t, .5, 200, 90, .4); [50, 57, 62, 66].forEach((m, i) => tone(m, t + .25 + i * .06, .9, { type: 'triangle', g: .1 })); },
  train: t => [74, 78, 81].forEach((m, i) => bell(m, t + i * .08, .08)), big: t => [74, 78, 81, 86, 90].forEach((m, i) => bell(m, t + i * .07, .11)), level: t => [69, 74, 78, 81].forEach((m, i) => tone(m, t + i * .06, .35, { type: 'triangle', g: .1 })),
  scan: t => tone(60 + Math.random() * 24, t, .05, { type: 'square', g: .018, wet: .2, cut: 2400 }), ask: t => { bell(76, t, .1); bell(71, t + .16, .1); },
  ok: t => { [66, 69, 74, 81].forEach((m, i) => bell(m, t + i * .09, .12)); }, no: t => { tone(57, t, .7, { type: 'triangle', g: .14, bend: -5 }); tone(50, t + .2, 1, { type: 'triangle', g: .14, bend: -3 }); }, rev: t => { bell(69, t, .1); bell(70, t + .18, .1); },
  good: t => tone(81, t, .5, { g: .035, wet: .7 }), bad: t => tone(55, t, .35, { type: 'triangle', g: .05, bend: -3, wet: .4 }),
  ach: t => { [69, 73, 76, 81, 85].forEach((m, i) => bell(m, t + i * .06, .09)); },
};
export function sfx(k) { if (ac && ac.state === 'running' && vol.sfx > 0 && S[k]) S[k](ac.currentTime + .005); }
/** 段階が上がるごとに高く、厚くなる */
export function rung(i) { if (!ac || !vol.sfx) return; const t = ac.currentTime, m = [50, 57, 62, 66, 69, 74][i]; for (let k = 0; k <= i; k++) tone(m + [0, 7, 12, 16, 19, 24][k], t, .5 + i * .15, { type: 'triangle', g: .13 / (1 + k * .3) }); noise(t, .2, 800 + i * 500, 2400 + i * 900, .06); }
export function verdict(g) { if (!ac || !vol.sfx) return; const t = ac.currentTime; if (g === 0) return S.no(t); if (g === 1) { bell(64, t, .12); bell(62, t + .2, .12); return; } const c = [[62, 66, 69], [62, 66, 69, 74], [62, 66, 69, 74, 78]][Math.min(2, g - 2)]; c.forEach((m, i) => bell(m, t + i * .07, .13)); c.forEach(m => tone(m - 12, t + .3, 1.6, { type: 'sawtooth', g: .035, cut: 1400, a: .05 })); }
/** 大発見の楽曲。調と旋律は発見ごとに変わる。big=歴史的 */
export function fanfare(seed, big) {
  if (!ac || !vol.sfx) return; const t = ac.currentTime + .05, k = seed % 7 - 3, r = i => ((seed * (i + 3) * 7919) >>> 3) % 97 / 97;
  noise(t, 2.1, 90, big ? 5200 : 3000, .32); for (let i = 0; i < 14; i++) tone(50 + k + i * 1.7, t + i * .14, .3, { type: 'triangle', g: .03 + i * .006 });
  const h = t + 2.1; noise(h, 1.2, 160, 40, .7); tone(26 + k, h, 3.4, { g: .5, a: .005 });
  const P = big ? [[0, 4, 7, 11], [5, 9, 12, 16], [-3, 0, 4, 7], [2, 7, 11, 14], [0, 7, 12, 16]] : [[0, 4, 7, 11], [5, 9, 12, 16], [0, 7, 12, 16]], bl = 1.9;
  P.forEach((c, i) => { const q = h + i * bl, L = i === P.length - 1 ? 5.5 : bl * 1.25; c.forEach((n, j) => { [0, 7].forEach(d => tone(50 + k + n, q, L, { type: 'sawtooth', g: .05, a: .09, cut: 1500 + i * 420, det: d - 3 })); tone(62 + k + n, q, L, { type: 'triangle', g: .04, a: .2 }); }); tone(38 + k + c[0], q, L, { g: .26, a: .02 }); noise(q, .35, 220, 70, .28);
    for (let j = 0; j < 8; j++) bell(74 + k + c[Math.floor(r(i * 9 + j) * 4)] + (r(j + i) > .6 ? 12 : 0), q + j * bl / 8, .055); });
  const M = [7, 12, 14, 16, 19, 16, 21, 19, 24]; M.slice(0, big ? 9 : 5).forEach((n, i) => { const m = 62 + k + n + (r(i) > .8 ? 2 : 0), q = h + i * bl / 2; tone(m, q, 1.1, { type: 'sawtooth', g: .085, a: .03, cut: 3200, wet: .6 }); tone(m + 12, q, .9, { g: .06 }); });
}
export function birthSound(rar) { if (!ac || !vol.sfx) return; const t = ac.currentTime; [62, 64, 69, 74, 78, 81, 86, 90, 93].slice(0, 4 + rar * 1.7).forEach((m, i) => bell(m, t + i * .11, .1)); if (rar >= 2) [50, 57, 62, 66, 69].forEach(m => tone(m, t + .6, 3, { type: 'sawtooth', g: .05, cut: 1800, a: .15 })); }
