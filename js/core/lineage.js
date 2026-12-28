// 研究の系譜。優れた成果がノードになり、違う分野どうしを掛け合わせると融合領域が開く。
import { FIELDS, FK } from './data.js';
export const FUSION = { 'ai-robo': '身体知能学', 'ai-brain': '神経知能学', 'ai-med': '予測医療学', 'ai-space': '知能天文学', 'ai-energy': '自律エネルギー学', 'ai-mater': '材料知能学', 'ai-quant': '量子知能学', 'robo-brain': '神経身体工学', 'robo-med': '微小手術工学', 'robo-space': '宇宙機械生態学', 'robo-energy': '自給機械学', 'robo-mater': '軟体機械学', 'robo-quant': '量子制御工学', 'brain-med': '神経再生学', 'brain-space': '宇宙認知学', 'brain-energy': '神経熱力学', 'brain-mater': '神経形態材料学', 'brain-quant': '量子認知科学', 'med-space': '宇宙生命医学', 'med-energy': '生体エネルギー学', 'med-mater': '生体融合材料学', 'med-quant': '量子生体計測学', 'space-energy': '恒星工学', 'space-mater': '星間物質工学', 'space-quant': '量子宇宙論', 'energy-mater': '極限エネルギー材料学', 'energy-quant': '量子熱機関学', 'mater-quant': '量子物質設計学' };
export const XK = Object.keys(FUSION);
export const xkey = (a, b) => FK.indexOf(a) < FK.indexOf(b) ? `${a}-${b}` : `${b}-${a}`;
export const fieldName = t => t.f2 ? FUSION[xkey(t.f, t.f2)] : FIELDS[t.f].n;
const TT = ['{m}で結ぶ{a}と{b}', '{a}と{b}をつなぐ{m}', '{a}から{b}へ:{x}の試み'];
export const Lineage = {
  node(id) { return this.s.tree.find(n => n.id === id); },
  /** 発表前の結果が図に出ないようにする */
  treeNodes() { const h = new Set(this.s.decisions.filter(d => d.t === 'result').map(d => d.oid)); return this.s.tree.filter(n => !h.has(n.id)); },
  openCount(f) { return Object.keys(this.s.fused).filter(k => !f || k.split('-').includes(f)).length; },
  genOf(par) { return Math.max(0, ...(par || []).map(i => this.node(i)?.gen || 0)); },
  addNode(o, par) {
    const s = this.s; let ps = (par || []).filter(i => this.node(i)); if (!ps.length) { const l = [...s.tree].reverse().find(n => n.f === o.f || n.f2 === o.f); if (l) ps = [l.id]; }
    s.tree.push({ id: o.id, n: o.name || o.title, f: o.f, f2: o.f2 || null, g: o.grade, d: o.d, w: o.w, par: ps, gen: this.genOf(ps) + 1, use: 0 });
    const small = s.tree.filter(n => n.g < 4 && !n.use); if (small.length > 45) s.tree = s.tree.filter(n => n !== small[0]);
  },
  fuseInfo(a, b) { const d = Math.min(10, this.s.rank * 2 + 2, Math.max(a.d, b.d) + 1), k = xkey(a.f, b.f); return { d, k, cost: Math.round(20 + 8 * d ** 1.7), open: !!this.s.fused[k] }; },
  deepInfo(a) { const d = Math.min(10, this.s.rank * 2 + 1, a.d + 1); return { d, cost: Math.round(12 + 5 * d ** 1.7) }; },
  canFuse(a, b) { if (a.f === b.f) return '違う分野の成果を選んでください'; return this.canDeep(a, this.fuseInfo(a, b).cost) || this.canDeep(b, 0); },
  canDeep(a, c = this.deepInfo(a).cost) { return a.use >= 2 ? 'この成果からは、もう十分に枝が伸びています' : this.s.topics.filter(t => t.born).length >= 3 ? '生み出したテーマが3つ残っています' : this.s.money < c ? '資金が足りません' : ''; },
  fuse(a, b) { if (this.canFuse(a, b)) return null; const i = this.fuseInfo(a, b); this.pay(i.cost, '融合研究の立案'); a.use++; b.use++; const t = this.makeTopic({ f: a.f, f2: b.f, d: i.d, nov: 72, par: [a.id, b.id] }); return this.putBorn(t); },
  deepen(a) { if (this.canDeep(a)) return null; const i = this.deepInfo(a); this.pay(i.cost, '発展研究の立案'); a.use++; const t = this.makeTopic({ f: a.f, f2: a.f2 || undefined, d: i.d, nov: 58, par: [a.id] }); if (!t.tag) t.tag = '発展研究'; return this.putBorn(t); },
  putBorn(t) { t.born = 1; t.left = 40; this.s.topics.unshift(t); this.emit('change'); return t; },
  fusionTopic(t, o) { // makeTopic の結果を融合テーマに仕立てる
    const A = FIELDS[t.f], B = FIELDS[o.f2], w = {}; [[A.st[0], .33], [B.st[0], .33], [A.st[1], .17], [B.st[1], .17]].forEach(([k, v]) => { w[k] = +((w[k] || 0) + v).toFixed(2); });
    return Object.assign(t, { f2: o.f2, w, tag: '融合研究', title: this.pick(TT).replace('{m}', this.pick(this.rnd() < .5 ? A.m : B.m)).replace('{a}', this.pick(A.s)).replace('{b}', this.pick(B.s)).replace('{x}', fieldName({ f: t.f, f2: o.f2 })), nov: Math.min(99, t.nov + 8), cp: Math.round(t.cp * 1.15) });
  },
  fusedNow(o, rs) { const k = xkey(o.f, o.f2); if (this.s.fused[k]) return; this.s.fused[k] = this.week + 1; rs.forEach(r => this.note(r, 'fuse', { a: FIELDS[o.f].n, b: FIELDS[o.f2].n, x: FUSION[k] })); this.addRep(6 + o.d * 5); o.opened = FUSION[k]; },
};
export function treeFromOld(s) { const last = {}, T = []; [...s.disc].reverse().forEach(d => { const p = last[d.f]; T.push({ id: d.id, n: d.name, f: d.f, f2: null, g: d.grade, d: d.d, w: d.w, par: p ? [p.id] : [], gen: (p?.gen || 0) + 1, use: 0 }); last[d.f] = T.at(-1); }); return T; }
