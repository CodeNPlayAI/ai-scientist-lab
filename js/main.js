// 起動と進行。ゲーム本体(core)、3D(world)、画面(ui)、音(audio)をつなぐ。
import { Game, PROJ_EVENTS, LAB_EVENTS } from './core/sim.js';
import { TYPES, TK, SN, RANKS, FAC, COURSES, FIELDS, LINES, TEMPO } from './core/data.js';
import * as Save from './core/save.js';
import * as providers from './core/providers.js';
import { World } from './world/world.js';
import * as A from './audio.js';
import { $, esc, ic, face, yen, date } from './ui/dom.js';
import { hud, toast, banner, reset } from './ui/hud.js';
import { sheet, guide, V, bestTeam } from './ui/sheets.js';
import { bondTalk } from './core/bonds.js';
import * as Stage from './ui/stage.js';
import * as Media from './ui/media.js';
import * as Director from './core/director.js';
import * as Saver from './ui/saver.js';

let g = null, world = null, ui = { speed: 1, sheet: null, busy: false, title: true, sure: null, saver: false, slot: 'auto', touch: 0, sound: true }, acc = 0, saved = true, dl = null, lastSave = 0, last = 0;
const RATE = [0, 1, 2.8, 8], now = () => performance.now();
const menuStop = () => ui.modal || ui.sheet && ui.sheet !== 'proj' && g.s.settings.pauseMenu; // 「研究の様子」は見ている間も時間が進む
const paused = () => ui.title || ui.busy || ui.speed === 0 || menuStop();

// ---- 起動 ----
function demo() { const d = Game.create({ seed: 20311, name: 'demo' }), s = d.s; Object.assign(s, { rank: 5, money: 1e7, rep: 6000 }); for (const k in s.fac) s.fac[k] = 4; const T = [...TK, ...TK]; T.forEach((t, i) => { const r = d.birth({ type: t, base: 300, rar: i % 4 }); r.ver = 1 + i % 4; }); s.topics = ['robo', 'med', 'space', 'ai', 'quant'].map(f => d.makeTopic({ f, d: 3 })); [[0, 1], [2, 3], [4, 5], [6], [7, 8]].forEach((t, i) => { const p = d.start(s.topics[0], t.map(n => s.rs[n].id)); if (p) p.prog = p.weeks * [.4, .4, .1, .4, .8][i]; }); s.rs[9].job = { k: 'train', c: 'know', t: 0, w: 9 }; s.rs[10].job = { k: 'train', c: 'know', t: 0, w: 9 }; s.rs[11].present = 9; return d; }
function boot(hot) {
  ui.aq = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 1 ? 'mid' : 'high'; world = new World($('#view'), $('#tags'), demo(), ui.aq); Stage.init(world); world.icon = k => ic(k === 'walk' ? 'walk' : k, 15); world.cb.pick = i => { if (!ui.title) { act.open('train:' + i); } }; world.cb.tour = setTour; world.cb.room = k => { if (ui.title || ui.sheet) return; k === 'main' ? act.open('research') : (V.facK = k, act.open('fac')); };
  world.home(true); layout(); if (hot?.s) { try { attach(new Game(Save.decode(JSON.stringify({ app: 'ai-scientist-lab', state: hot.s })))); ui.slot = hot.slot || 'auto'; begin(); if (hot.saver) saverOn(); } catch (e) { console.warn(e); } } if (ui.title) title(); $('#boot').remove(); last = now(); requestAnimationFrame(loop);
}
/** 目的と遊び方の窓。タイトルでも、遊んでいる途中でも開ける */
function modal(h) { const e = $('#modal'); e.innerHTML = h ? `<div class="mb" role="dialog" aria-modal="true" aria-label="目的と遊び方" tabindex="-1">${h}</div>` : ''; e.classList.toggle('on', !!h); ui.modal = !!h; if (h) e.firstChild.focus({ preventScroll: true }); }
function title() {
  ui.title = true; document.body.classList.add('title'); const p = Save.peek('auto'), b = (a, n, c = '') => `<button class="${c}" data-a="${a}">${n}</button>`;
  $('#title').innerHTML = `<div class="tt top"><h1>AI SCIENTIST LAB</h1><span class="jp">日本語版</span><p>AI研究者を育て、チームを組み、発見を世に送り出す。<br>小さな研究室から、世界一の研究所へ</p><div class="tb">${p ? b('resume', '続きから', 'pri') : ''}${b('fresh', '自分で研究所をひらく', p ? '' : 'pri')}${b('autoMenu', '研究所長AIに任せて眺める')}${b('demo', '育った研究所を見学する')}${b('help', '目的と遊び方')}</div></div>`;
}
const act = {
  autoMenu() {
    const a = Save.peek('auto'), v = Save.peek('view'); if (!a && !v) return act.auto('new'); const b = (k, n, d, c = '') => `<button data-a="auto" data-v="${k}" class="${c}"><b>${n}</b><small>${d}</small></button>`, of = p => `${esc(p.name)}、${date(Math.floor(p.day / 7))}、評判${p.rep}`;
    $('#title').innerHTML = `<div class="tt nw am"><h2>研究所長AIに任せて眺める</h2><p>研究所長AIが、研究も育成も経営もすべて引き受けます。スクリーンセーバーのように、つけたままにできます。いつでも画面に触れて、自分の操作に戻せます。</p><div class="ab">${a ? b('now', 'いまの研究所を任せる', of(a), 'pri') : ''}${v ? b('view', '観賞用の研究所の続き', of(v), a ? '' : 'pri') : ''}${b('new', v ? '観賞用の研究所を作り直す' : '観賞用に、最初から始める', a ? '遊んでいる研究所のデータには影響しません' : '小さな研究室から、自動で育っていきます', a || v ? '' : 'pri')}</div><div class="tb"><button data-a="toTitle">戻る</button></div></div>`;
  },
  auto(v) {
    if (v === 'game') { if (!g || ui.saver) return; act.close(); if (ui.slot === 'auto') { save(); Save.put('pre', g.s); } return saverOn(); }
    if (v === 'new') { const n = ['ほしぞら', 'みなも', 'こもれび', 'あさなぎ', 'ゆうばえ', 'かざはな', 'しおさい', 'ひだまり']; ui.slot = 'view'; attach(Game.create({ name: n[Math.floor(Math.random() * n.length)] + '研究所', type: TK[Math.floor(Math.random() * 6)] })); g.s.rs[0].byDir = 1; }
    else { const k = v === 'view' ? 'view' : 'auto', s = Save.load(k); if (!s) return act.autoMenu(); ui.slot = k; attach(new Game(s)); if (k === 'auto') Save.put('pre', g.s); }
    begin(); save(); saverOn();
  },
  autoOff() { saverOff(); if (ui.slot === 'visit') return toast('<b>見学中の研究所です</b>自由にさわれます。変更は保存されません', 'good'); toast('<b>操作を引き継ぎました</b>ここから先は、所長のあなたが決められます', 'good'); }, autoSpeed(v) { ui.speed = +v; Saver.bar(svOpt()); Saver.show(); }, autoSound() { ui.sound = !ui.sound; svVol(); Saver.bar(svOpt()); Saver.show(); },
  async autoFull() { try { await (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()); } catch {} Saver.bar(svOpt()); }, idle(v) { g.s.settings.idle = +v; A.sfx('tap'); save(); draw(); },
  loadPre() { const s = Save.load('pre'); if (s) { ui.slot = 'auto'; attach(new Game(s)); act.close(); save(); toast('<b>おまかせの前に戻しました</b>' + esc(s.name)); } },
  async sound() { const m = $('#sndmsg'); if (m) m.textContent = '鳴らしています'; const t = await A.check(), e = $('#sndmsg'); if (e) e.textContent = t; },
  noop() {}, resume() { const s = Save.load('auto'); if (!s) return act.fresh(); ui.slot = 'auto'; attach(new Game(s)); begin(); },
  fresh() { V.first ||= 'data'; const nm = $('#nm')?.value || ''; $('#title').innerHTML = `<div class="tt nw"><h2>研究所をひらく</h2><label>研究所の名前<input id="nm" maxlength="16" placeholder="あおぞら研究所" autocomplete="off"></label><p>最初のAI研究者を選んでください</p><div class="types">${TK.map(k => `<button data-a="first" data-v="${k}" class="${V.first === k ? 'on' : ''}" aria-pressed="${V.first === k}">${face({ type: k, rar: 0 }, 48)}<span><b>${TYPES[k].n}</b><small>得意:${TYPES[k].main.map(x => SN[x]).join('、')}</small></span></button>`).join('')}</div><div class="tb"><button data-a="toTitle">戻る</button><button class="pri" data-a="open1"><b>開所する</b></button></div>${Save.peek('auto') ? '<p class="mut">いまの自動保存は上書きされます。残したい場合は、続きから始めて設定でスロットに保存してください。</p>' : ''}</div>`; $('#nm').value = nm; },
  first(v) { V.first = v; act.fresh(); }, open1() { const n = ($('#nm').value.trim() || 'あおぞら研究所').replace(/[<>&"'`]/g, ''); ui.slot = 'auto'; attach(Game.create({ name: n, type: V.first })); begin(); save(); banner(esc(n), '小さな研究室から、始まります'); },
  toTitle() { if (ui.saver) { if (ui.busy) return Saver.tell('この場面のあとで、もう一度押してください'); saverOff(); } if (g && !ui.title) save(); act.close(); if (g) world.setGame(demo()); g = null; title(); },
  open(v) { if (!g || ui.busy) return; const [k, a] = v.split(':'); if (k === 'train') { V.rid = a ? +a : V.rid === 'new' ? null : V.rid; V.compare = false; if (a && world.mode === 'orbit') world.focusOn(+a); } if (k === 'out') { V.tab = a || V.tab; V.diary = null; } if (k === 'research') V.plan = null; if (k === 'proj') { V.pid = +a; if (!g.s.projects.some(p => p.id === V.pid)) return; } if (k !== 'fac') { } else if (V.facK && world.mode === 'orbit') world.focusRoom(V.facK); if (!ui.sheet) A.sfx('open'); ui.sheet = k; ui.sure = V.sure = null; draw(true); layout(); },
  close() { if (!ui.sheet) return; ui.sheet = null; V.facK = null; V.sure = null; $('#sheet').className = ''; $('#sheet').innerHTML = ''; document.body.classList.remove('open'); if (world.follow) world.home(); A.sfx('back'); layout(); },
  speed(v) { ui.speed = +v; A.sfx('tap'); }, decide() { next(true); },
  topic(v) { const t = g.s.topics.find(t => t.id === +v); if (!t) return; V.plan = { tid: t.id, ids: bestTeam(g, t, {}), style: 'norm', pace: 'norm', cm: Math.ceil(t.cp) > g.compute() - g.used() ? 0 : 1 }; A.sfx('tap'); draw(true); },
  unplan() { V.plan = null; draw(true); }, member(v) { const P = V.plan, i = +v; if (P.ids.includes(i)) P.ids = P.ids.filter(x => x !== i); else { if (P.ids.length >= g.teamMax()) P.ids.shift(); P.ids.push(i); } P.roles = null; A.sfx('tap'); draw(); },
  role(k) { const P = V.plan, t = g.s.topics.find(t => t.id === P.tid), R = { ...g.evalPlan(t, P.ids, P).roles }; R[k] = P.ids[(P.ids.indexOf(R[k]) + 1) % P.ids.length]; P.roles = R; A.sfx('tap'); draw(); }, autoRole() { V.plan.roles = null; draw(); },
  tempo(v) { g.s.settings.tempo = v; A.sfx('tap'); save(); draw(); },
  best() { const P = V.plan; P.roles = null; P.ids = bestTeam(g, g.s.topics.find(t => t.id === P.tid), P); A.sfx('tap'); draw(); }, opt(v) { const [k, x] = v.split(':'); V.plan[k] = k === 'cm' ? +x : x; A.sfx('tap'); draw(); },
  start() { const P = V.plan, t = g.s.topics.find(t => t.id === P.tid), p = g.start(t, P.ids, P); if (!p) return A.sfx('deny'); A.sfx('start'); V.plan = null; if (g.s.projects.length < g.slots() && g.s.rs.some(r => !r.job && r.en > 40)) draw(true); else act.close(); if (ui.speed === 0) ui.speed = 1; toast(`<b>研究開始</b>${esc(p.title)}`, 'good'); },
  reroll() { if (g.reroll()) A.sfx('open'); else A.sfx('deny'); draw(true); }, who(v) { V.rid = v === 'new' ? 'new' : v ? +v : null; V.sure = null; if (+v && world.mode === 'orbit') world.focusOn(+v); A.sfx('tap'); draw(true); },
  guard(v) { const r = g.rs(V.rid); if (r.guard.includes(v)) r.guard = r.guard.filter(k => k !== v); else { if (r.guard.length >= 3) r.guard.shift(); r.guard.push(v); } A.sfx('tap'); draw(); },
  course(v) { const r = g.rs(V.rid); if (g.train(r, v)) { A.sfx('start'); g.s.tut = 1; toast(`<b>訓練開始</b>${esc(r.name)}、${COURSES[v].n}`); } else A.sfx('deny'); draw(); }, upg(v) { if (g.upgrade(g.rs(V.rid), v)) A.sfx('start'); draw(); },
  sure(v) { V.sure = +v; draw(); }, retire(v) { if (g.retire(g.rs(+v))) { V.rid = null; V.sure = null; A.sfx('ach'); draw(true); } }, watch(v) { act.close(); world.setMode('orbit'); world.focusOn(+v); view(); talkT = 8; },
  cmpOn() { V.compare = true; V.cmp = [g.rs(V.rid)?.id, g.s.rs.find(r => r.id !== V.rid)?.id].filter(Boolean); draw(true); }, cmpOff() { V.compare = false; draw(true); }, cmp(v) { const i = +v; if (V.cmp.includes(i)) { if (V.cmp.length > 1) V.cmp = V.cmp.filter(x => x !== i); } else { V.cmp.push(i); if (V.cmp.length > 3) V.cmp.shift(); } draw(); },
  dtype(v) { V.dev.type = v; draw(); }, dtier(v) { V.dev.t = +v; draw(); }, dte(v) { V.dev.te = v ? +v : null; draw(); }, develop() { if (g.develop(V.dev.type, V.dev.t, V.dev.te)) { A.sfx('start'); V.dev.te = null; toast('<b>開発開始</b>新しいAIの学習が始まりました', 'good'); act.close(); } else A.sfx('deny'); },
  build(v) { if (g.build(v)) { A.sfx('build'); banner(FAC[v].n, `Lv${g.s.fac[v]}になりました`); act.close(); world.setMode('orbit'); world.focusRoom(v); view(); setTimeout(() => !ui.sheet && !world.follow && world.home(), 3200); } else A.sfx('deny'); },
  expand() { if (g.expand()) { A.sfx('ach'); A.sfx('build'); act.close(); world.setMode('orbit'); world.home(); view(); banner(RANKS[g.s.rank].n, '研究所が生まれ変わりました', '#e0a100'); } },
  pickNode(v) { const i = +v; V.mix = V.mix.includes(i) ? V.mix.filter(x => x !== i) : [...V.mix, i].slice(-2); A.sfx('tap'); draw(); },
  fuse() { const [a, b] = V.mix.map(i => g.node(i)); born(g.fuse(a, b)); }, deepen() { born(g.deepen(g.node(V.mix[0]))); }, diary(v) { if (v) { if (ui.sheet !== 'out') act.open('out:ais'); V.tab = 'ais'; } V.diary = v ? +v : null; A.sfx('open'); draw(true); },
  tab(v) { V.diary = null; V.tab = v; A.sfx('tap'); draw(true); }, useOpen(v) { const o = g.s.outputs.find(o => o.id === +v); if (o) busy(async () => { await use(o); }); }, revise(v) { g.revise(g.s.papers.find(p => p.id === +v)); g.s.decisions = g.s.decisions.filter(d => d.pid !== +v); draw(); }, withdraw(v) { g.withdraw(g.s.papers.find(p => p.id === +v)); g.s.decisions = g.s.decisions.filter(d => d.pid !== +v); draw(); },
  replay(v) { const d = g.s.disc.find(d => d.id === +v); if (d) busy(async () => { act.close(); await Stage.discovery(d, world, true); }).then(() => act.open('out:disc')); },
  focus(v) { g.s.focus = g.s.focus === v ? null : v; A.sfx('tap'); draw(); }, goal(v) { g.s.goal = v; A.sfx('tap'); draw(); }, policy(v) { g.s.policy = v; A.sfx('tap'); draw(); },
cancel(v) { if (ui.sure !== +v) { ui.sure = V.stop = +v; setTimeout(() => { ui.sure = V.stop = null; }, 4000); draw(); } else { ui.sure = V.stop = null; const p = g.s.projects.find(p => p.id === +v); if (ui.sheet === 'proj') act.close(); if (p) g.cancel(p); } },
  helpOn(v) { const p = g.s.projects.find(p => p.id === V.pid); if (p && g.callHelp(g.rs(+v), p)) A.sfx('start'); draw(); }, helpOff(v) { g.sendBack(g.rs(+v)); A.sfx('tap'); draw(); },
  tip(v) { const p = g.s.projects.find(p => p.id === V.pid); if (p && g.advise(p, +v)) { A.sfx('ok'); draw(); } }, diff(v) { g.s.settings.diff = v; A.sfx('tap'); save(); draw(); },
  tour() { const on = !world.tour; setTour(on); if (on) { act.close(); world.setMode('orbit'); world.tour = true; world.tourT = 0; view(); } A.sfx('open'); },
  gfx(v) { g.s.settings.gfx = v; gfx(); draw(); }, saveTo(v) { msg(Save.put(v, g.s) ? `スロット${v}に保存しました` : '保存できませんでした。書き出しを使ってください'); }, loadFrom(v) { const s = Save.load(v); if (s) { ui.slot = 'auto'; attach(new Game(s)); act.close(); toast('<b>読み込みました</b>' + esc(s.name)); } },
  async export() { const t = Save.encode(g.s), n = `ai-scientist-lab_${g.week}w.json`; if (dl) { try { await dl.save({ filename: n, data: t }); return msg('書き出しました'); } catch { return msg('書き出しは中止されました。文字列のコピーも使えます'); } } if (window.claude) return msg('この画面ではファイルを保存できません。文字列をコピーしてください'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'application/json' })); a.download = n; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5e3); msg('書き出しました'); },
  async copy() { const t = Save.encode(g.s); try { await navigator.clipboard.writeText(t); msg('コピーしました'); } catch { const p = $('#paste'); p.value = t; p.select(); msg('下の欄に表示しました。選択してコピーしてください'); } },
  paste() { imp($('#paste').value); }, help() { modal(guide(g)); A.sfx('open'); }, modalx() { modal(''); A.sfx('close'); },
  async demo() { if (ui.wait) return; ui.wait = 1; try { const { default: d } = await import('./demo.js'); const G = new Game(Save.decode(JSON.stringify({ app: 'ai-scientist-lab', state: d }))); G.s.settings = { ...G.s.settings, ...(Save.load('auto')?.settings || {}), idle: 0 }; ui.slot = 'visit'; attach(G); begin(); saverOn(); Saver.tell(`${G.s.name}を見学しています`); } catch (e) { console.warn(e); toast('<b>見学用のデータを読み込めませんでした</b>通信の状態を確かめて、もう一度お試しください'); } ui.wait = 0; }, home() { setTour(false); world.setMode('orbit'); world.home(); view(); }, fp() { setTour(false); world.setMode(world.mode === 'fp' ? 'orbit' : 'fp'); view(); A.sfx('open'); },
  tags() { world.hideTags = !world.hideTags; $('#tagbtn').setAttribute('aria-pressed', String(!world.hideTags)); },
};
function setTour(on) { world.tour = on; if (!on) world.follow = null; $('#tourbtn').setAttribute('aria-pressed', String(on)); }
function born(t) { if (!t) return A.sfx('deny'); V.mix = []; A.sfx('big'); act.open('research'); act.topic(t.id); }
function msg(t) { draw(); const e = $('#iomsg'); if (e) e.textContent = t; }
function imp(t) { try { const G = new Game(Save.decode(t)); ui.slot = 'auto'; attach(G); save(); act.close(); toast('<b>読み込みました</b>' + esc(g.s.name), 'good'); } catch (e) { const m = $('#iomsg'); if (m) m.textContent = e.message; A.sfx('deny'); } }
function gfx() { const q = g.s.settings.gfx; ui.auto = q === 'auto'; ui.fr = []; const to = q === 'auto' ? ui.aq : q; if (world.q !== to) world.setGfx(to); }
function view() { document.body.classList.toggle('fp', world.mode === 'fp'); }

// ---- ゲームの接続 ----
function attach(n) {
  g = n; ui.sure = null; Object.assign(V, { mix: [], diary: null, plan: null, rid: null, cmp: [], compare: false }); reset(); world.setGame(g); A.setVol(g.s.settings); gfx(); acc = 0; const latest = g.s.outputs.find(o => o.grade > 1); if (latest) world.slideFor(latest); else world.lab.setSlide('ようこそ ' + g.s.name + 'へ', '次の発表をお待ちください', '#e84a29');
  g.on('change', () => { world.refresh(); if (ui.sheet && !ui.typing) draw(); }).on('week', () => { if (now() - lastSave > 2500) save(); if (ui.sheet && !ui.typing) draw(); }).on('resolved', o => { if (o.grade > 1) world.slideFor(o); })
    .on('say', ({ m, c }) => { if (ui.saver) { if (c) Saver.tell(m); return; } if (c && !(c === 'good' && (ui.speed === 3 || ui.busy)) && !ui.busy) toast(esc(m), c); }).on('trained', ({ r, c, big, d }) => { A.sfx(big ? 'big' : 'train'); if (big && !ui.sheet && !ui.busy) banner(`${esc(r.name)}、大成長`, COURSES[c].n, TYPES[r.type].c); toast(`<b>${esc(r.name)}${big ? 'の訓練が大成功' : 'の訓練が完了'}</b>${Object.entries(d).map(([k, v]) => `${SN[k]}${v > 0 ? '+' : ''}${v}`).join('、') || '次の一段が近づいています'}`, big ? 'gold' : ''); })
    .on('task', ({ r, res }) => { world.react(r.id, res); if (ui.speed < 3 && !ui.busy) A.sfx(res === 'great' ? 'train' : res === 'ok' ? 'good' : 'bad'); })
    .on('levelup', () => A.sfx('level')).on('ach', a => { A.sfx('ach'); toast(`<b>実績:${a.n}</b>${a.d}`, 'gold'); }).on('money', ({ c }) => { if (c > 150 && !ui.busy) A.sfx('coin'); }).on('upgraded', ({ r }) => { if (!ui.busy) banner(`${esc(r.name)} 第${r.ver}世代`, 'モデル更新が完了しました', TYPES[r.type].c); A.sfx('big'); }).on('grandOpen', t => { A.sfx('ach'); banner(t.title, `世紀の難問(${FIELDS[t.f].n})に挑めます`, '#e0a100'); });
}
function begin() { ui.title = false; ui.touch = now(); ui.speed = 1; document.body.classList.remove('title'); $('#title').innerHTML = ''; layout(); world.home(true); hud(g, ui); }
// ---- おまかせ観賞モード: 研究所長AI(core/director.js)が進め、場面も自動で送る ----
const svOpt = () => ({ speed: ui.speed, sound: ui.sound }), svVol = () => A.setVol(ui.sound ? g.s.settings : { bgm: 0, sfx: 0 });
function saverOn() { ui.saver = true; ui.sv = { wk: g.week, scene: now() }; ui.sheet = null; ui.speed = 2; view(); setTour(false); if (world.mode !== 'orbit') { world.setMode('orbit'); view(); } world.saver = true; world.tourT = 5; world.home(); svVol(); Saver.open(svOpt()); Stage.setAuto({ event: (k, p) => Director.event(g, k, p), use: o => Director.use(g, o) }); layout(); Director.weekly(g); }
function saverOff() { if (!ui.saver) return; ui.saver = false; ui.touch = now(); ui.speed = 1; world.saver = false; world.follow = null; Stage.setAuto(null); Saver.close(); A.setVol(g.s.settings); if (!ui.busy) world.home(); layout(); hud(g, ui); save(); }
function saverTick() { Director.daily(g); if (g.week === ui.sv.wk) return; ui.sv.wk = g.week; const w = Director.weekly(g); if (!w || ui.busy) return;
  if (w.k === 'expand') { world.home(); world.tourT = 12; banner(RANKS[g.s.rank].n, '研究所が生まれ変わりました', '#e0a100'); A.sfx('ach'); } if (w.k === 'build') { world.focusRoom(w.f); world.tourT = 11; banner(FAC[w.f].n, `Lv${g.s.fac[w.f]}になりました`); A.sfx('build'); } if (w.k === 'retire') Saver.tell(`${w.n}が殿堂入りしました`); }
/** 大きな出来事は必ず見せ、ほかは間隔をあけて見せる。残りは一言だけ流す */
function saverNext() { for (let n = 0; n < 8 && !ui.busy && g.s.decisions.length; n++) { const d = g.s.decisions[0], o = d.t === 'result' && g.s.outputs.find(x => x.id === d.oid); if ((o && o.grade >= 4) || d.t === 'birth' || now() - ui.sv.scene > 45e3) { next(true, d); return; } Saver.tell(Director.settle(g, d)); } }
function save() { if (!g || ui.slot === 'visit') return; lastSave = now(); saved = Save.put(ui.slot, g.s); }
const slots = () => ({ ok: saved, pre: Save.peek('pre'), slots: { 1: Save.peek(1), 2: Save.peek(2), 3: Save.peek(3) } });
function draw(top) { if (!ui.sheet) return; if (ui.sheet === 'proj' && !g.s.projects.some(p => p.id === V.pid)) return act.close(); const e = $('#sheet'), y = e.scrollTop, k = ui.sheet, fid = document.activeElement?.closest?.('#sheet [data-a],#sheet [data-c]'), key = fid && `[data-${fid.dataset.a ? 'a' : 'c'}="${fid.dataset.a || fid.dataset.c}"]${fid.dataset.v ? `[data-v="${fid.dataset.v}"]` : ''}${fid.dataset.k ? `[data-k="${fid.dataset.k}"]` : ''}`, sy = [...e.querySelectorAll('.who,.tbox')].map(x => x.scrollLeft), pv = $('#paste')?.value; e.innerHTML = sheet(k, g, k === 'set' ? slots() : null); e.className = 'on s-' + k; document.body.classList.add('open'); e.scrollTop = top ? 0 : y; e.querySelectorAll('.who,.tbox').forEach((x, i) => { x.scrollLeft = top && x.className === 'tbox' ? 1e6 : sy[i] || 0; }); if (pv && $('#paste')) $('#paste').value = pv; document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.v === k)); if (top) e.focus({ preventScroll: true }); else if (key) e.querySelector(key)?.focus({ preventScroll: true }); }

// ---- 判断と演出 ----
async function busy(f) { if (ui.busy) return; ui.busy = true; document.body.classList.add('busy'); try { await f(); } catch (e) { console.error(e); Stage.hide(); document.body.classList.remove('cine'); } ui.busy = false; document.body.classList.remove('busy'); if (g) { draw(); save(); } if (ui.saver) { ui.sv.scene = now(); world.tourT = 5; } }
async function use(o) { const [how, j] = await Stage.useChoice(o, g); if (how === 'later') return; const m = g.use(o, how, j); if (m) { A.sfx(how === 'patent' ? 'coin' : 'ok'); toast(esc(m), 'good'); } }
const autoOpen = d => { if (ui.saver) return true; const s = g.s.settings; return d.t === 'result' || d.t === 'birth' ? s.pauseResult : d.t === 'paper' ? s.pausePaper : s.pauseEvent; };
function next(all, one) {
  if (ui.busy || !g) return; const d = one || g.s.decisions.find(d => all || autoOpen(d)); if (!d) return; if (ui.sheet) act.close();
  busy(async () => { const s = g.s, G = g;
    if (d.t === 'result') { const o = s.outputs.find(o => o.id === d.oid); if (o) { await Stage.result(o); const q = s.disc.find(x => x.id === o.id); if (q) await Stage.discovery(q, world); if (G !== g) return; G.done(d); if (!o.used) await use(o); } }
    if (d.t === 'event') { const p = d.pid && s.projects.find(p => p.id === d.pid), E = [...PROJ_EVENTS, ...LAB_EVENTS].find(e => e.k === d.k); if (E && (!d.pid || p)) { G.done(d); await Stage.event(E, G, p); G.emit('change'); } }
    if (d.t === 'paper') { const r = await Stage.paper(d, G), p = s.papers.find(p => p.id === d.pid), o = s.outputs.find(o => o.id === d.oid); G.done(d); if (r === 'revise' && p) G.revise(p); if (r === 'withdraw' && p) { G.withdraw(p); if (o) await use(o); } if (r === 'reuse' && o && !o.used) await use(o); }
    if (d.t === 'bond') { const a = G.rs(d.a), b = G.rs(d.b); if (a && b) await Stage.bond(d, a, b); }
    if (d.t === 'birth') { const r = G.rs(d.rid); if (r) await Stage.birth(r); } if (d.t === 'year') await Stage.year(d.rep, s.name, G); G.done(d); });
}

// ---- 入力 ----
document.addEventListener('click', e => { A.unlock(); const b = e.target.closest('[data-a]'); if (b && !b.disabled) act[b.dataset.a]?.(b.dataset.v || '', b); });
document.addEventListener('pointerdown', () => { ui.down = true; }, { capture: true }); for (const k of ['touchend', 'mousedown', 'keydown']) document.addEventListener(k, () => A.unlock(), { capture: true, passive: true }); for (const k of ['pointerup', 'pointercancel']) document.addEventListener(k, () => { setTimeout(() => { ui.down = false; }, 60); }, { capture: true });
document.addEventListener('change', e => { const c = e.target.dataset?.c; if (!c || !g) return; if (c === 'auto') { g.rs(V.rid).auto = e.target.checked; A.sfx('tap'); } if (c === 'set') { g.s.settings[e.target.dataset.k] = e.target.checked; A.sfx('tap'); save(); } if (c === 'vol') { A.sfx('train'); save(); } if (c === 'import' && e.target.files[0]) e.target.files[0].text().then(imp).catch(() => imp('')); });
document.addEventListener('input', e => { if (e.target.dataset?.c === 'vol' && g) { g.s.settings[e.target.dataset.k] = +e.target.value; A.setVol({ [e.target.dataset.k]: +e.target.value }); } });
document.addEventListener('focusin', e => { ui.typing = /textarea|text|range/.test(e.target.type || ''); }); document.addEventListener('focusout', () => { ui.typing = false; });
const KM = { KeyW: 'w', ArrowUp: 'w', KeyS: 's', ArrowDown: 's', KeyA: 'a', ArrowLeft: 'a', KeyD: 'd', ArrowRight: 'd' };
for (const k of ['pointerdown', 'pointermove', 'keydown', 'wheel']) document.addEventListener(k, e => { ui.touch = now(); if (ui.saver && (k !== 'pointermove' || Math.hypot(e.movementX, e.movementY) > 3)) Saver.show(); }, { capture: true, passive: true });
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') act.modalx(); });
addEventListener('keydown', e => { if (ui.modal) { if (e.code === 'Escape') act.modalx(); return; } if (ui.saver) { if (e.code === 'Escape') act.autoOff(); return; } if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('.nd')) { e.preventDefault(); act.pickNode(e.target.dataset.v); return; } if (/input|textarea/i.test(e.target.tagName) || ui.title || !g || e.metaKey || e.ctrlKey || e.altKey) return; if (world.mode === 'fp' && KM[e.code]) { world.keys[KM[e.code]] = true; e.preventDefault(); return; } if (e.code === 'Escape') { ui.sheet ? act.close() : world.mode === 'fp' && act.fp(); } if (ui.busy) return; if (e.code === 'Space' && e.target.tagName !== 'BUTTON') { e.preventDefault(); ui.speed = ui.speed ? 0 : ui.ls || 1; if (ui.speed) ui.ls = ui.speed; } if (/^Digit[1-3]$/.test(e.code)) act.speed(e.code[5]); });
addEventListener('keyup', e => { if (KM[e.code]) world.keys[KM[e.code]] = false; }); addEventListener('blur', () => { if (world) world.keys = {}; });
{ const s = $('#stick'); let id = null; const mv = e => { const b = s.getBoundingClientRect(); let x = (e.clientX - b.left) / b.width * 2 - 1, y = (e.clientY - b.top) / b.height * 2 - 1; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } world.fp.mv = [x, -y]; s.firstElementChild.style.transform = `translate(${x * 34}px,${y * 34}px)`; }, up = () => { id = null; world.fp.mv = [0, 0]; s.firstElementChild.style.transform = ''; }; s.addEventListener('pointerdown', e => { id = e.pointerId; s.setPointerCapture(id); mv(e); }); s.addEventListener('pointermove', e => { if (e.pointerId === id) mv(e); }); s.addEventListener('pointerup', up); s.addEventListener('pointercancel', up); }
/** 縦向きでは、AI一覧の高さに合わせて研究一覧をその上に積む */
function stack() { const a = $('#left').offsetHeight, b = $('#right').offsetHeight; document.documentElement.style.setProperty('--lh', a + 'px'); return innerHeight < 500 ? Math.max(a, b) : a + b; }
new ResizeObserver(() => { const h = stack(); if (world && !ui.title && !ui.saver && innerWidth < 1000 && !(world.follow && ui.sheet)) world.inset = [70, 0, 80 + h, 0]; }).observe($('#left'));
new ResizeObserver(() => { const h = stack(); if (world && !ui.title && !ui.saver && innerWidth < 1000 && !(world.follow && ui.sheet)) world.inset = [70, 0, 80 + h, 0]; }).observe($('#right'));
function layout() { if (!world) return; const w = innerWidth, wide = w >= 1000 && !ui.title; world.inset = ui.saver ? [0, 0, 0, 0] : ui.title ? [0, 0, w > 800 ? 0 : innerHeight * .1, 0] : wide ? [60, 270, 76, 250] : [70, 0, 80 + stack(), 0]; if (world.follow && ui.sheet && w >= 1000) world.inset = [0, 0, 0, 0]; world.resize(); }
new ResizeObserver(layout).observe($('#view')); addEventListener('pagehide', save); document.addEventListener('fullscreenchange', () => document.body.classList.toggle('fs', !!document.fullscreenElement)); document.addEventListener('visibilitychange', () => { if (document.hidden) save(); last = now(); });

// ---- 研究者のひとこと(providers の dialogue / speak で差し替えられる) ----
function bubble(r, text) { const av = world.av.get(r.id); if (!av) return; document.querySelectorAll('.sayb').forEach(e => e.remove()); const e = document.createElement('p'); e.className = 'sayb'; e.textContent = String(text).slice(0, 80); av.el.append(e); setTimeout(() => e.remove(), 4200); providers.ask('speak', { text, researcher: r }, () => null); }
async function talk(id) {
  const G = g, r = g?.rs(id) || (g && g.s.rs[Math.floor(Math.random() * g.s.rs.length)]); if (!r) return; const k = r.en < 28 ? 'tired' : g.activity(r).k, f = g.friend(r.id), o = f && g.rs(f);
  if (o && Math.random() < .6 && ['idle', 'discuss'].includes(k) && g.activity(o).k === k) { const b = g.bond(r.id, o.id), L = bondTalk(r, o, b.t, b.lv); bubble(r, L[0]); setTimeout(() => { if (G === g && !ui.busy && g.rs(o.id)) bubble(o, L[1]); }, 3000); return; } // 関係のあるふたりは掛け合いをする
  const pool = LINES[k] || LINES.idle; bubble(r, await providers.ask('dialogue', { researcher: r, activity: k, state: g.s }, () => pool[Math.floor(Math.random() * pool.length)]));
}

// ---- 毎フレーム ----
let liveT = 0, talkT = 0, hudT = 0, skip = 0, sn = 0; // 全画面の発表中は背景の3Dを間引く
function loop(t) {
  requestAnimationFrame(loop); let dt = Math.min(.25, (t - last) / 1000 || 0); last = t; const p = !g || paused(); if (!p) { acc += dt * RATE[ui.speed] * TEMPO[g.s.settings.tempo || 'slow'].r; let n = 0; while (acc >= 1 && n++ < 6) { acc -= 1; g.tickDay(); if (ui.saver) saverTick(); if (g.s.decisions.some(autoOpen)) { acc = 0; break; } } if (acc > 3) acc = 0; }
  if (g && !ui.busy && !ui.title && !menuStop() && g.s.decisions.some(autoOpen)) ui.saver ? saverNext() : next();
  if (g && !ui.title && !ui.saver && !document.hidden && g.s.settings.idle && t - ui.touch > g.s.settings.idle * 6e4) { act.close(); if (ui.slot === 'auto') Save.put('pre', g.s); saverOn(); }
  world.paused = ui.title ? false : p; world.speed = ui.speed || 1; if (ui.title) world.o.tth += dt * .045; Media.step(); skip += dt; if (ui.saver && !ui.busy ? skip > .03 : !(ui.busy && !world.cin.on && !world.th.on) || ++sn % 8 === 0) { // 観賞中は毎秒30コマに抑え、発熱と電池の減りを防ぐ
    world.frame(skip); skip = 0; }
  if (g && !p && !ui.sheet && (talkT += dt) > 9) { talkT = 0; talk(world.follow); }
  if (ui.sheet === 'proj' && !p && !ui.down && (liveT += dt) > .1) { liveT = 0; const p = g.s.projects.find(p => p.id === V.pid); if (!p) act.close(); else { const q = (p.prog + Math.min(1, acc) / 7) / p.weeks, k = p.work.map(l => l.T.map(t => t.s).join()).join() + p.log.length + g.week + g.helpers(p).map(r => r.id).join(); document.querySelectorAll('[data-cb]').forEach(e => { const [, a, z] = e.dataset.cb.split(':'); e.style.width = Math.max(0, Math.min(100, (q - a) / (z - a) * 100)) + '%'; }); if (k !== ui.pk) { ui.pk = k; draw(); } } }
  if (g && (hudT += dt) > .15) { hudT = 0; ui.frac = p ? 0 : Math.min(1, acc); if (ui.saver) Saver.frame(g, world); else hud(g, ui); }
  if (ui.auto && !document.hidden && !ui.busy && !ui.saver && dt < .25) { (ui.fr ||= []).push(dt); if (ui.fr.length > 90) { const a = ui.fr.reduce((x, y) => x + y) / ui.fr.length; ui.fr = []; if (a > 1 / 27 && world.q !== 'low') { ui.aq = world.q === 'high' ? 'mid' : 'low'; world.setGfx(ui.aq); } } }
}
// 開発・拡張用の入口: window.ASL.providers.setProvider(...) でLLM等を接続できる
window.ASL = { get game() { return g; }, get world() { return world; }, ui, act, providers, Game };
(async () => { try { window.claude?.use?.('downloads').then(d => { dl = d; }).catch(() => {}); const h = window.claude?.hot; h?.snapshot?.(() => (g ? { s: g.s, slot: ui.slot, saver: ui.saver } : {})); const go = d => { try { boot(d); } catch (e) { console.error(e); $('#boot').innerHTML = `<p>3D表示を開始できませんでした。<br>ブラウザのWebGL(ハードウェアアクセラレーション)が有効か確認してください。</p>`; } }; h?.ready ? h.ready(go) : go(h?.data || {}); } catch (e) { console.error(e); } })();
