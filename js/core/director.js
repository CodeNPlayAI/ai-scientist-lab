// 研究所長AI。所長の仕事(研究の選択、育成、投資、判断)をすべて引き受ける。DOMにも3Dにも依存しない。
import { FK, FACK, GRADES, TK, SK, RANKS } from './data.js';
import { PROJ_EVENTS, LAB_EVENTS } from './events.js';
import { xkey } from './lineage.js';
const R = Math.random, rnd = a => a[Math.floor(R() * a.length)];
const evOf = k => [...PROJ_EVENTS, ...LAB_EVENTS].find(e => e.k === k);

/** できごとの選択: 0 か 1 を返す */
export function event(g, k, p) {
  const s = g.s, ok = p ? g.live(p).ok : 0, crea = p ? Math.max(...p.team.map(i => g.rs(i).st.crea)) : 0, idle = s.rs.filter(r => !r.job).length;
  switch (k) {
    case 'anomaly': return p.d >= 5 && ok > .4 ? 0 : 1; case 'split': return ok < .4 ? 1 : 0; case 'hot': return s.money > 400 + p.d * p.d * 30 ? 0 : 1; case 'rival': return ok > .5 ? 0 : 1;
    case 'insight': return p.d >= 5 && ok > .4 ? 0 : 1; case 'stuck': return p.team.some(i => g.rs(i).en < 40) || crea < 25 ? 0 : 1; case 'donor': return s.money < 3000 ? 0 : 1; case 'black': return s.projects.length > 1 && s.money > 2000 ? 0 : 1; case 'data': return idle > 1 ? 1 : 0; default: return 0;
  }
}
/** 成果の出し方: [方法, 投稿先] */
export function use(g, o) {
  const s = g.s, j = Math.max(0, g.bestJournal(o) - (o.rej || 0)); if ((o.rej || 0) >= 2) return ['oss', j]; if (s.rep < 25) return [o.nov > 45 ? 'paper' : 'oss', j];
  if (s.money < 300 * s.rank ** 2 || o.kd === 'dev' || o.corp) return ['patent', j]; return [s.link < 25 && o.grade < 3 ? 'oss' : 'paper', j];
}
/** 演出なしで判断を片づける。画面に流す一言を返す */
export function settle(g, d) {
  const s = g.s; let m = ''; g.done(d);
  if (d.t === 'result') { const o = s.outputs.find(x => x.id === d.oid); if (o) { if (!o.used) g.use(o, ...use(g, o)); m = `「${o.name || o.title}」${['は失敗に終わりました', 'で部分的な成果が出ました', 'が成功しました', 'で優れた成果が出ました', 'は画期的な発見です', 'は歴史的な大発見です'][o.grade]}`; } }
  if (d.t === 'event') { const p = d.pid && s.projects.find(x => x.id === d.pid), E = evOf(d.k); if (E && (!d.pid || p)) m = `${E.n}:${E.o[event(g, d.k, p)].f(g, p)}`; }
  if (d.t === 'paper') { const p = s.papers.find(x => x.id === d.pid), o = s.outputs.find(x => x.id === d.oid); if (d.v === 'rev' && p) g.revise(p); if (d.v === 'no' && o && !o.used) g.use(o, ...use(g, o)); m = { ok: '論文が採択されました', rev: '査読の指摘に答えています', no: '論文は棄却。次の道を探します' }[d.v]; }
  if (d.t === 'birth') { const r = g.rs(d.rid); if (r) m = `${r.name}が誕生しました`; } g.emit('change'); return m;
}
/** 日々の気配り: 難所にさしかかった研究に助言する */
export function daily(g) { for (const p of g.s.projects) if (!p.tip && !p.auto) for (const i of p.team) { const t = g.now(p, i); if (t && t.hard && t.s === 'wait' && t.p < .75 && g.advise(p, i)) break; } }

const worth = (g, t, e) => (e.p.reduce((a, p, i) => a + p * GRADES[i].g, 0) * t.d ** 1.6 * (e.ok < .35 ? .3 : 1) - e.cost * .02) / (e.weeks + 1) * (t.grand && e.ok > .3 ? 9 : 1);
function research(g) {
  const s = g.s; let began = false;
  for (let n = 0; n < 6 && s.projects.length < g.slots(); n++) {
    const av = s.rs.filter(r => !r.job && r.en > 45); if (!av.length) break; const room = g.compute() - g.used(), lim = Math.min(g.teamMax(), Math.max(1, Math.ceil(av.length / (g.slots() - s.projects.length)))); let best = null;
    for (const t of s.topics) {
      const ids = []; while (ids.length < lim) { let b = null, bo = ids.length ? g.evalPlan(t, ids).x + 1 : -1; for (const r of av) if (!ids.includes(r.id)) { const v = g.evalPlan(t, [...ids, r.id]).x; if (v > bo) { bo = v; b = r.id; } } if (!b) break; ids.push(b); }
      for (const cm of [0, 1, 2, 3]) for (const pace of ['fast', 'norm', 'deep']) for (const style of t.grand ? ['safe', 'norm'] : ['norm', 'bold']) { const o = { cm, pace, style }, e = g.evalPlan(t, ids, o); if (e.cp > room || e.cost > s.money * .7) continue; const v = worth(g, t, e); if (!best || v > best.v) best = { v, t, ids, o }; }
    }
    if (!best || !g.start(best.t, best.ids, best.o)) break; began = true;
  }
  return began;
}
/** 週に一度の経営判断。画面で見せたい出来事があれば返す */
export function weekly(g) {
  const s = g.s; let show = null; const res = 70 * s.rank ** 2, first = s.rank === 1;
  if (s.tree.length > 1 && R() < .3) { const N = s.tree.filter(n => n.use < 2), a = N.length && rnd(N), b = a && N.find(n => n.f !== a.f && !s.fused[xkey(a.f, n.f)]); if (b && s.money > g.fuseInfo(a, b).cost + res) g.fuse(a, b); else if (a && R() < .3 && s.money > g.deepInfo(a).cost + res) g.deepen(a); }
  if (!s.projects.length && s.topics.length && s.money > g.rerollCost() * 4 && !s.topics.some(t => g.evalPlan(t, s.rs.filter(r => !r.job).slice(0, g.teamMax()).map(r => r.id)).ok > .15)) g.reroll();
  research(g);
  if (!first || s.money > 1400) for (const r of s.rs) if (!r.job && r.en > 30) {
    if (!g.canUpg(r) && s.money > g.upgCost(r) + res) { g.upgrade(r, r.ver === 2 ? 'focus' : 'scale'); continue; } if (s.projects.length < g.slots() && r.en >= 60) continue;
    const ks = SK.slice().sort((a, b) => r.st[b] - r.st[a]); if (!r.guard.length) r.guard = ks.slice(0, 3); if (s.money > g.trainCost(r) * 3 + res) g.train(r, ks[Math.floor(R() * 4)]);
  }
  if (!g.canExpand()) { g.expand(); show = { k: 'expand' }; }
  if (!first || s.rs.length < 2) for (let i = Math.min(3, s.rank - 1); i >= Math.max(0, s.rank - 2); i--) {
    const te = s.rank > 1 && s.rs.slice().sort((a, b) => g.sum(b) - g.sum(a))[0], T = te && s.money > g.devCost(i, te) * 1.6 + res ? te : null; if (g.canDev(i, T) || s.money < g.devCost(i, T) * (first ? 1 : 1.25) + (first ? 0 : res)) continue;
    const miss = ['exper', 'theory', 'data', 'tech', 'creat', 'critic'].filter(t => !s.rs.some(r => r.type === t)), n = t => s.rs.filter(r => r.type === t).length; let ty = miss[0] || TK.slice().sort((a, b) => n(a) - n(b) || R() - .5)[0]; if (first) ty = { exper: 'theory', creat: 'critic' }[s.rs[0].type] || 'exper'; if (g.develop(ty, i, T ? T.id : null)) s.dev.byDir = 1; break;
  }
  const ord = FACK.filter(k => !g.canBuild(k) && (!first || (k === 'gpu' && !s.fac.gpu && (s.rs.length > 1 || s.dev)))).sort((a, b) => g.facCost(a) - g.facCost(b))[0]; if (ord && !show && s.money > g.facCost(ord) * (first ? 1.1 : 1.4) + (first ? 0 : res) && g.build(ord)) show = { k: 'build', f: ord };
  // 世代交代。引退させるのは、研究所長AIのもとで生まれた子だけ。所長(プレイヤー)が迎えたAIには触れない
  if (!s.dev && s.rs.length >= RANKS[s.rank].cap && s.rank >= 4 && R() < .035) { const o = s.rs.filter(r => r.byDir && !r.job && g.week - r.born > 260).sort((a, b) => a.born - b.born)[0]; if (o && g.retire(o)) show = { k: 'retire', n: o.name }; }
  return show;
}
