// 研究の途中で起きる一つひとつの作業。担当者ごとに作業が並び、成功・やり直し・断念が最終結果に効く。
import { FIELDS } from './data.js';
export const DIFFS = {
  easy: { n: 'やさしい', d: '成功しやすく、大発見も多い', req: 0, slope: .38, knee: 1.3, risk: 0, hi: 0, acc: 0 },
  norm: { n: '標準', d: '上手に組んで、6割ほど成功する', req: 7, slope: .28, knee: .35, risk: .27, hi: .62, acc: -.08 },
  real: { n: '現実なみ', d: '最善でも4割ほど。失敗から積み上げる', req: 15, slope: .24, knee: .1, risk: .42, hi: .85, acc: -.16 },
};
// [作業名, 場所, 姿勢, 手に持つもの, 難所か]
const J = {
  know: [['先行研究を読み込む', 'desk', 'study', 'book'], ['前提を洗い直す', 'board', 'board'], ['方程式を立てる', 'board', 'board'], ['近似の範囲を確かめる', 'desk', 'sit'], ['証明の穴を埋める', 'board', 'ponder', '', 1], ['矛盾する二つの説をまとめる', 'desk', 'study', 'book', 1]],
  crea: [['連想を広げる', 'table', 'ponder'], ['外を歩いて考える', 'walk', 'ponder', 'cup'], ['仮説を十個書き出す', 'board', 'board'], ['仲間に思いつきをぶつける', 'visit', 'talk', 'cup'], ['常識をひとつ捨てる', 'table', 'stretch', '', 1], ['誰も試していない組み合わせを探す', 'walk', 'ponder', 'book', 1]],
  prog: [['解析コードを書く', 'desk', 'sit'], ['テストを通す', 'desk', 'sit'], ['環境を再現できる形に整える', 'desk', 'sit'], ['計算を並列化する', 'comp', 'control', 'tablet'], ['消えない不具合を追う', 'desk', 'study', '', 1], ['計算を百倍速くする', 'comp', 'control', 'tablet', 1]],
  exp: [['試料を準備する', 'bench', 'work', 'flask'], ['装置を較正する', 'bench', 'work', 'wrench'], ['予備実験を回す', 'bench', 'control', 'flask'], ['対照実験をとる', 'bench', 'work', 'flask'], ['本測定に挑む', 'bench', 'control', 'flask', 1], ['再現しない結果の原因を探す', 'bench', 'ponder', 'tablet', 1]],
  anal: [['生データを掃除する', 'desk', 'sit'], ['外れ値を一つずつ調べる', 'data', 'control', 'tablet'], ['統計モデルを当てる', 'data', 'control'], ['図を描き直す', 'desk', 'sit'], ['微弱な信号を取り出す', 'data', 'ponder', 'tablet', 1], ['因果と相関を切り分ける', 'desk', 'study', '', 1]],
  crit: [['実験計画を点検する', 'desk', 'study', 'book'], ['仲間の結論を問いただす', 'visit', 'talk', 'tablet'], ['査読者のつもりで読む', 'desk', 'study', 'book'], ['統計の誤用がないか確かめる', 'desk', 'sit'], ['別の説明を全部つぶす', 'board', 'board', '', 1], ['独立に再現してみる', 'bench', 'work', 'flask', 1]],
  auto: [['計算ジョブを流す', 'comp', 'control', 'tablet'], ['装置を夜通し見張る', 'machine', 'control', 'tablet'], ['手順を自動化する', 'desk', 'sit'], ['消耗品を補充する', 'machine', 'work', 'box'], ['止まった装置を立て直す', 'machine', 'work', 'wrench', 1], ['百通りの条件を同時に回す', 'comp', 'control', 'tablet', 1]],
};
const OWN = { // 分野ならではの作業
  ai: { exp: ['学習を最後まで回す', 'comp', 'control', 'tablet'], anal: ['内部回路を可視化する', 'data', 'control'] }, robo: { exp: ['関節の動きを合わせる', 'bench', 'work', 'wrench'], prog: ['制御則を実機に載せる', 'machine', 'control', 'tablet'] },
  brain: { exp: ['電極の位置を合わせる', 'bench', 'work', 'tablet'], anal: ['まばたきの雑音を取り除く', 'desk', 'sit'] }, med: { exp: ['細胞を培養する', 'bench', 'work', 'flask'], crit: ['仮想治験の群分けを点検する', 'desk', 'study', 'book'] },
  space: { anal: ['微かな光の縞を重ね合わせる', 'data', 'control'], know: ['軌道の摂動を計算する', 'board', 'board'] }, energy: { exp: ['真空を引いて炉を温める', 'bench', 'control', 'wrench'], prog: ['プラズマ制御を調整する', 'comp', 'control', 'tablet'] },
  mater: { exp: ['試料を焼き固める', 'bench', 'work', 'flask'], anal: ['結晶の縞模様を読む', 'desk', 'study'] }, quant: { know: ['雑音のモデルを組む', 'board', 'board'], prog: ['極低温の回路を校正する', 'comp', 'control', 'wrench'] },
};
const HELP = [['記録を整理する', 'desk', 'sit'], ['測定を手伝う', 'visit', 'listen', 'tablet'], ['備品を運ぶ', 'walk', 'idle', 'box'], ['議事録をまとめる', 'desk', 'study', 'book'], ['差し入れを配る', 'visit', 'talk', 'cup']];
const cl = (x, a, b) => Math.max(a, Math.min(b, x));

export const HELP_MAX = 2, HELP_RATE = .05; // 1研究あたりの人数と、能力がスコアになる割合
export const Work = {
  // ---- 手伝いと自主学習。job は空のままなので、いつでも研究や訓練に呼び戻せる ----
  helpers(p) { return this.s.rs.filter(r => r.help === p.id); },
  /** 最初から最後まで手伝ったときに増えるスコア */
  helpGain(r, p) { return Object.entries(p.w).reduce((a, [k, w]) => a + r.st[k] * w, 0) * HELP_RATE; },
  canHelp(r, p) { return !r.job && !r.help && r.en >= 30 && this.helpers(p).length < HELP_MAX; },
  callHelp(r, p) { if (!this.canHelp(r, p)) return false; r.help = p.id; r.rest = null; this.emit('change'); return true; },
  sendBack(r) { r.rest = r.help; r.help = null; this.emit('change'); },
  helpTick() {
    const s = this.s;
    for (const r of s.rs) {
      if (r.job) { r.help = null; continue; } let p = r.help && s.projects.find(p => p.id === r.help); if (r.help && (!p || r.en < 25)) { r.help = null; p = null; }
      if (!p && !r.help && s.settings.help && r.en >= 85 && !(r.present > 0)) { p = s.projects.filter(q => q.id !== r.rest && q.prog / q.weeks < .8 && this.helpers(q).length < HELP_MAX).sort((a, b) => this.helpGain(r, b) - this.helpGain(r, a))[0]; if (p) r.help = p.id; }
      if (p) { const h = (p.hp ||= {}), q = 1 / 7 / p.weeks, x = h[r.id] ||= [0, 0]; x[0] += this.helpGain(r, p) * q; x[1] = Math.min(1, x[1] + q); }
      else if (r.en >= 85 && this.selfStudy(r)) this.addXp(r, .22 + r.lv * .015);
    }
  },
  selfStudy(r) { return Math.floor(this.s.day / 9 + r.id) % 3 > 0; },
  helpSum(p) { return Object.values(p.hp || {}).reduce((a, x) => a + x[0], 0); },
  /** 手伝いの謝礼: 参加した割合に応じて、担当者の4割の経験 */
  thankHelpers(p, xp, team) {
    const out = []; for (const [id, [, q]] of Object.entries(p.hp || {})) { const r = this.rs(+id); if (!r || q < .05) continue; const x = this.addXp(r, xp * .4 * q); Object.entries(p.w).forEach(([k, w]) => this.gain(r, k, (1.2 + p.d * .75) * w * .3 * q)); r.helped = (r.helped || 0) + 1; this.noteOnce(r, 'help', { o: team[0].name }); out.push([r.name, Math.round(x)]); }
    this.s.rs.forEach(r => { if (r.help === p.id) r.help = null; }); return out;
  },
  helpTask(r) { const [n, pl, po, pr] = HELP[Math.floor(this.s.day / 6 + r.id * 3) % HELP.length]; return { n, pl, po, pr: pr || '', job: null, s: 'help', e: .37 + (r.id % 7) * .09 }; },
  diff() { return DIFFS[this.s.settings.diff] || DIFFS.norm; },
  workP(p, id, t) { const r = this.rs(id); if (!t.job) return .85; const n = this.duties(p, id).length, need = 16 + 6.8 * p.d + (t.hard ? 13 : 0) + this.diff().req; return cl(1 / (1 + Math.exp(-(r.st[t.job] * (1 - (n - 1) * .06) - need - (r.en < 30 ? -0 : 0)) / 13)) - (r.en < 30 ? .1 : 0) + (t.tip || 0), .1, .94); },
  makeWork(p) {
    const lanes = p.team.map(id => {
      const mine = this.duties(p, id), T = []; for (const job of mine) { const own = OWN[p.f][job] || (p.f2 && OWN[p.f2][job]), pool = J[job].filter(x => !x[4]), hard = this.pick(J[job].filter(x => x[4])); const a = own || this.pick(pool), b = this.pick(pool.filter(x => x !== a)); (mine.length > 1 ? [a, hard] : [a, b, hard, this.pick(pool.filter(x => x !== a && x !== b))]).forEach(x => T.push([job, x])); }
      if (!T.length) { const h = [...HELP].sort(() => this.rnd() - .5); h.slice(0, 4).forEach(x => T.push([null, x])); }
      const n = T.length, sh = this.rnd() * .04; return { r: id, T: T.map(([job, [nm, pl, po, pr, hard]], i) => { const t = { n: nm, job, pl, po, pr: pr || '', hard: hard ? 1 : 0, s: 'wait', e: +(.07 + (i + 1) / n * (.88 - sh)).toFixed(3) }; t.p = +this.workP(p, id, t).toFixed(3); return t; }) };
    });
    let v = 0; lanes.forEach(l => l.T.forEach(t => { if (t.job) { const a = t.hard ? 1.6 : 1, q = t.p + (1 - t.p) * .5 * t.p; v += a * a * q * (1 - q); } })); p.unit = +(9 * ({ safe: .7, norm: 1, bold: 1.55 }[p.o.style] || 1) / Math.sqrt(Math.max(v, .2))).toFixed(2); p.log = []; return lanes;
  },
  lane(p, id) { return p.work?.find(l => l.r === id); },
  now(p, id) { const l = this.lane(p, id); return l && (l.T.find(t => t.s === 'wait' || t.s === 'again') || l.T.at(-1)); },
  workTick(p, flush) {
    if (!p.work) return; const q = p.prog / p.weeks;
    for (const l of p.work) for (let g = 0; g < 12; g++) { const i = l.T.findIndex(t => t.s === 'wait' || t.s === 'again'); if (i < 0 || (!flush && q < l.T[i].e)) break; this.judgeTask(p, l, i, flush); }
  },
  judgeTask(p, l, i, flush) {
    const t = l.T[i], r = this.rs(l.r), P = this.workP(p, l.r, t), a = (t.hard ? 1.6 : 1) * p.unit, mean = t.p + (1 - t.p) * .5 * t.p + t.p * .05; let res;
    if (t.s === 'wait') { const x = this.rnd(); if (x < P) res = x < P * .12 ? 'great' : 'ok'; else { res = 'again'; t.s = 'again'; t.tip = 0; if (!flush) { p.weeks += .15; let e = Math.min(.985, t.e + .045); t.e = e; for (let k = i + 1; k < l.T.length; k++) { e = Math.min(.99, Math.max(l.T[k].e, e + .02)); l.T[k].e = e; } } } }
    else res = this.rnd() < P * .5 ? 'ok' : 'ng';
    if (res !== 'again') { const second = t.s === 'again'; t.s = res; t.two = second ? 1 : 0; if (t.job) { const d = a * ((res === 'ng' ? 0 : res === 'great' ? 1.42 : 1) - mean); t.d = +d.toFixed(1); p.sc += d; this.gain(r, t.job, res === 'ng' ? .12 : t.hard ? .3 : .15); if (second && res === 'ok' && t.hard && this.rnd() < .25) this.note(r, 'hard', { t: t.n }); } }
    if (!flush) { const m = { great: `「${t.n}」で思わぬ手応え`, ok: t.two ? `「${t.n}」がやり直しで成功` : `「${t.n}」を終えた`, again: `「${t.n}」に失敗。やり直しています`, ng: `「${t.n}」を断念。別の道で進めます` }[res]; p.log.unshift({ d: this.s.day, r: r.name, m, c: res }); p.log.length = Math.min(24, p.log.length); (p.tr ||= [p.p0]).push(+this.live(p).ok.toFixed(3)); this.emit('task', { p, r, t, res }); }
  },
  /** 所長の助言。研究ごとに一度だけ、いまの作業の成功率を上げる */
  advise(p, id) { const t = this.now(p, id); if (p.tip || !t || !t.job || !['wait', 'again'].includes(t.s)) return false; p.tip = 1; t.tip = .3; p.log.unshift({ d: this.s.day, r: '所長', m: `「${t.n}」に助言した`, c: 'tip' }); this.emit('change'); return true; },
  /** いまの時点での成功率。作業の出来で刻々と変わる */
  live(p) { return this.evalPlan({ ...p, cp: p.tcp }, p.team, p.o, p); },
  fieldLab(p) { const f = this.s.fac, F = FIELDS[p.f].fac, G = p.f2 && FIELDS[p.f2].fac; return [F, G].find(k => k && k !== 'super' && f[k]) || (f.lab ? 'lab' : f.robot ? 'robot' : null); },
  /** 作業の「場所」を、いまある設備の部屋に読み替える */
  place(p, t) {
    const f = this.s.fac, comp = f.super && FIELDS[p.f].fac === 'super' ? 'super' : f.gpu ? 'gpu' : 'main', lab = this.fieldLab(p) || comp, K = { know: 'theory', crea: 'idea', prog: 'desk', anal: 'analyze', crit: 'review', exp: 'sim', auto: 'operate' }[t.job] || 'assist';
    if (t.pl === 'desk') return [K === 'idea' ? 'theory' : K === 'sim' ? 'desk' : K, 'main']; if (t.pl === 'board') return [K === 'idea' ? 'idea' : K === 'review' ? 'review' : 'theory', f.disc ? 'board' : 'main']; if (t.pl === 'table') return ['idea', 'table']; if (t.pl === 'walk') return [K, 'walk']; if (t.pl === 'visit') return [K, 'visit'];
    if (t.pl === 'data') return ['analyze', f.data ? 'data' : 'main']; if (t.pl === 'bench') return [lab === 'lab' ? 'lab' : lab === 'robot' ? 'robot' : 'sim', lab]; if (t.pl === 'machine') return ['operate', f.robot ? 'robot' : lab]; return [K === 'sim' ? 'sim' : K === 'desk' ? 'desk' : 'operate', comp];
  },
};
