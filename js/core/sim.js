// ゲームのルール本体。DOMにもThree.jsにも依存しないので、Nodeでそのまま検証できる。
import { SK, TYPES, TK, TRAITS, FIELDS, FK, KINDS, GRADES, FAC, FACK, RANKS, COURSES, DEV, UPG, JOURNALS, SYN, NAMES, ACH, RIVALS } from './data.js';
import { PROJ_EVENTS, LAB_EVENTS } from './events.js';
import { askSync } from './providers.js';
import { Work } from './work.js';
import { Bonds } from './bonds.js';
import { Lineage, fieldName, xkey, treeFromOld } from './lineage.js';

export const VERSION = 1;
const cl = (x, a, b) => Math.max(a, Math.min(b, x));
const phi = x => { const t = 1 / (1 + .2316419 * Math.abs(x)), d = .3989423 * Math.exp(-x * x / 2); const p = d * t * (.3193815 + t * (-.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return x > 0 ? 1 - p : p; };
const TH = [-.75, 0, 1.15, 2.35, 3.65];
export const STYLES = {
  safe: { n: '堅実', d: '振れ幅が小さい', sig: .7, sc: 2 },
  norm: { n: '標準', d: 'バランス型', sig: 1, sc: 0 },
  bold: { n: '野心的', d: '失敗も大発見も増える', sig: 1.55, sc: -2 },
};
export const PACES = {
  fast: { n: '速報', d: '期間 -35%、スコア -7', w: .65, sc: -7 },
  norm: { n: '標準', d: '通常の期間', w: 1, sc: 0 },
  deep: { n: 'じっくり', d: '期間 +50%、スコア +7', w: 1.5, sc: 7 },
};
export const COMPUTE = [{ m: .5, n: '半分', sc: -8 }, { m: 1, n: '標準', sc: 0 }, { m: 2, n: '2倍', sc: 6 }, { m: 3, n: '3倍', sc: 10 }];
export const FOCUS = .06; // 持ち場を1つ兼務するごとに落ちる割合
export const DEFAULT_SETTINGS = { pauseResult: true, pauseEvent: true, pausePaper: true, pauseMenu: true, events: true, bgm: .5, sfx: .7, gfx: 'auto', tempo: 'calm', diff: 'norm', diff2: 1, help: true };

export class Game {
  constructor(state) { this.s = state; this.L = {}; }
  on(k, f) { (this.L[k] ||= []).push(f); return this; }
  emit(k, d) { (this.L[k] || []).forEach(f => f(d)); (this.L['*'] || []).forEach(f => f(k, d)); }
  rnd() { let t = this.s.seed = (this.s.seed + 0x6D2B79F5) | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  nrm() { return Math.sqrt(-2 * Math.log(1 - this.rnd())) * Math.cos(6.2831853 * this.rnd()); }
  pick(a) { return a[Math.floor(this.rnd() * a.length)]; }
  int(a, b) { return a + Math.floor(this.rnd() * (b - a + 1)); }
  id() { return ++this.s.nid; }
  rs(i) { return this.s.rs.find(r => r.id === i); }

  static create({ name = '名もなき研究所', type = 'data', seed = (Math.random() * 2 ** 31) | 0, first } = {}) {
    const g = new Game({ v: VERSION, seed, nid: 0, name, day: 0, money: 900, rep: 0, rank: 1, fac: Object.fromEntries(FACK.map(k => [k, 0])),
      rs: [], projects: [], outputs: [], papers: [], patents: [], topics: [], disc: [], hall: [], dev: null, link: 0, grantPt: 0, know: {}, focus: null,
      bonds: {}, tree: [], fused: {}, decisions: [], log: [], ach: {}, goal: 'lab', policy: 'ask', grand: {}, rivals: [], best: 31, debt: 0, tut: 0, hist: [],
      stat: { done: 0, fail: 0, win: 0, papers: 0, apex: 0, rejects: 0, patents: 0, patentIncome: 0, oss: 0, luck: 0, upset: 0, born: 0, rare: 0, legend: 0, auto: 0, autoWin: 0, bonds: 0, fusion: 0, byField: {} },
      year: { rep: 0, money: 900, done: 0, best: null }, usedNames: [], settings: { ...DEFAULT_SETTINGS } });
    RIVALS.forEach((n, i) => g.s.rivals.push({ n, sc: 9 * 1.31 ** (29 - i), g: .0006 + g.rnd() * .0012 }));
    const r = g.birth({ type, base: 172, rar: 0, first: true }); if (first) r.name = first;
    g.s.stat.born = 1; g.fillTopics(6); return g;
  }

  // ---- 時間 ----
  get week() { return Math.floor(this.s.day / 7); }
  tickDay() {
    const s = this.s; s.day++;
    for (const r of s.rs) {
      if (r.present > 0) r.present -= 1 / 7;
      const slow = (this.has(r, 'awake') ? 0 : 1) * (r.slim ? .6 : 1);
      if (r.job) r.en = Math.max(0, r.en - (r.job.k === 'proj' ? 3.6 : 2) / 7 * slow);
      else if (r.help) r.en = Math.max(0, r.en - 1.8 / 7 * slow);
      else r.en = Math.min(100, r.en + 17 / 7 * (this.has(r, 'quick') ? 1.6 : 1));
      if (r.job && r.job.k !== 'proj') { r.job.t += 1 / 7; if (r.job.t >= r.job.w) this.finishJob(r); }
    }
    this.helpTick();
    for (const p of [...s.projects]) {
      p.prog += 1 / 7; this.workTick(p);
      if (!p.ev && s.settings.events && p.evAt && p.prog >= p.evAt * p.weeks) { p.ev = 1; if (p.auto) this.applyProj(p, this.pick(PROJ_EVENTS), 1); else this.push({ t: 'event', pid: p.id, k: this.pick(PROJ_EVENTS).k }); }
      if (p.prog >= p.weeks) this.resolve(p);
    }
    for (const p of [...s.papers]) { p.t += 1 / 7; if (p.t >= p.w && !p.wait) this.judge(p); }
    if (s.dev) { s.dev.t += 1 / 7; if (s.dev.t >= s.dev.w) this.finishDev(); }
    if (s.day % 7 === 0) this.tickWeek();
    this.emit('tick');
  }
  budget() {
    const s = this.s, dc = 1 - s.fac.data * .05;
    const grant = 18 + 8 * Math.sqrt(s.rep) + s.rep * .035;
    const royal = s.patents.reduce((a, p) => a + this.royalty(p), 0);
    const ai = s.rs.reduce((a, r) => a + this.wage(r), 0);
    const fac = FACK.reduce((a, k) => a + (s.fac[k] ? FAC[k].up * s.fac[k] ** 1.6 : 0), 0) * dc + [0, 0, 12, 45, 150, 420][s.rank] * dc;
    return { grant, royal, ai, fac, net: grant + royal - ai - fac };
  }
  royalty(p) { return p.wk * Math.max(0, 1 - p.age / p.life); }
  wage(r) { return (3 + r.ver * r.ver * 1.4 + r.lv * .25) * (this.has(r, 'eco') ? .5 : 1) * (r.slim ? .5 : 1); }
  tickWeek() {
    const s = this.s, b = this.budget();
    s.money += b.net; s.stat.patentIncome += b.royal;
    s.patents.forEach(p => { p.age++; p.got += this.royalty(p); });
    s.topics = s.topics.filter(t => t.grand || (t.left -= 1) > 0);
    this.fillTopics(this.topicCap(), 2); this.checkGrand();
    s.rivals.forEach(r => { r.sc *= 1 + r.g * Math.min(1, 1040 / this.week); }); // 20年を過ぎたら、競合の伸びをゆるめる
    s.best = Math.min(s.best, this.ranking());
    if (this.week % 4 === 0) { s.hist.push([this.week, Math.round(s.money), Math.round(s.rep)]); if (s.hist.length > 160) s.hist = s.hist.filter((_, i) => i % 2); }
    if (s.money < 0) { if (++s.debt >= 4) { s.debt = 0; const l = Math.round(s.rep * .1); s.rep -= l; const c = Math.round(-s.money + 260 + s.rep * .5); s.money += c; this.say(`資金が尽き、研究振興基金から${c}万円の救済を受けました(評判 -${l})`, 'bad'); this.emit('rescue'); } } else s.debt = 0;
    if (s.settings.events && this.week > 5 && this.rnd() < .04 && !s.decisions.some(d => d.t === 'event')) {
      const ws = LAB_EVENTS.map(e => e.w(s)), sum = ws.reduce((a, b) => a + b); let x = this.rnd() * sum, i = 0; while ((x -= ws[i]) > 0) i++;
      this.push({ t: 'event', k: LAB_EVENTS[i].k });
    }
    this.autopilot();
    if (this.week % 52 === 0) this.yearEnd();
    this.checkAch(); this.emit('week');
  }
  /** 何十年も動かし続けても、保存データが膨らみすぎないようにする */
  tidy() {
    const s = this.s; if (s.patents.length > 90) s.patents = s.patents.filter((p, i) => i < 60 || p.age < p.life); if (s.hall.length > 60) s.hall.length = Math.max(60, s.hall.length - 1);
    if (s.disc.length > 400) { let n = s.disc.length - 400; for (const q of [4, 5]) for (let i = s.disc.length - 1; i > 60 && n > 0; i--) if (s.disc[i].grade === q && !s.disc[i].grand) { s.disc.splice(i, 1); n--; } }
    if (s.tree.length > 260) { const cut = s.tree.length - 260, old = new Set(s.tree.slice(0, -60).sort((a, b) => a.g - b.g || a.w - b.w).slice(0, cut)); s.tree = s.tree.filter(n => !old.has(n)); }
    const on = new Set(s.rs.map(r => r.id)); if (Object.keys(s.bonds).length > 300) for (const k in s.bonds) if (!k.split('-').some(i => on.has(+i))) delete s.bonds[k];
  }
  yearEnd() {
    this.tidy();
    const s = this.s, y = s.year;
    const rep = { year: this.week / 52, rep: Math.round(s.rep - y.rep), money: Math.round(s.money - y.money), done: s.stat.done - y.done, best: y.best, place: this.ranking(), prize: null };
    if (y.best && y.best.grade >= 3) { const c = Math.round(120 * y.best.d ** 1.5 * (y.best.grade - 1.5)); rep.prize = { n: ['', '', '', '新星賞', '世界科学大賞', '蒼天勲章'][y.best.grade], c }; this.earn(c, '年間表彰'); this.addRep(y.best.d * (y.best.grade - 2) * 3); }
    s.year = { rep: s.rep, money: s.money, done: s.stat.done, best: null };
    this.push({ t: 'year', rep });
  }

  // ---- 資金・評判・知見 ----
  earn(c, why) { c = Math.round(c); this.s.money += c; this.emit('money', { c, why }); return c; }
  pay(c, why) { c = Math.round(c); this.s.money -= c; this.emit('money', { c: -c, why }); return c; }
  addRep(x) { x = Math.max(1, Math.round(x * (1 + this.s.fac.hall * .08))); this.s.rep += x; this.emit('rep', x); return x; }
  addKnow(f, x) { const a = this.kLv(f); this.s.know[f] = (this.s.know[f] || 0) + x * (1 + this.s.fac.data * .15); const b = this.kLv(f); if (b > a) this.say(`${FIELDS[f].n}の知見がLv${b}になりました`, 'good'); }
  kLv(f) { return Math.min(10, Math.floor(Math.sqrt((this.s.know[f] || 0) / 9))); }
  linkLv() { return Math.min(10, Math.floor(Math.sqrt(this.s.link / 3))); }
  grant(p, m) { const s = this.s; if (this.rnd() < p + Math.min(.15, s.stat.papers * .01)) { s.grantPt = Math.max(0, s.grantPt - 3); const c = this.earn((110 + 34 * Math.sqrt(s.rep) + s.rep * .5) * m, '助成金'); return `採択されました。助成金${c}万円です。`; } return '残念ながら不採択でした。申請書は次に活かします。'; }
  pickRival() { return this.pick(this.s.rivals).n; }
  ranking() { return 1 + this.s.rivals.filter(r => r.sc > this.s.rep).length; }
  say(m, c = '') { const s = this.s; s.log.unshift({ w: this.week, m, c }); s.log.length = Math.min(s.log.length, 60); this.emit('say', { m, c }); }
  push(d) { d.id = this.id(); this.s.decisions.push(d); this.emit('decision', d); }
  done(d) { this.s.decisions = this.s.decisions.filter(x => x.id !== d.id); this.checkAch(); }

  // ---- 計算資源 ----
  compute() { const f = this.s.fac; return 14 + [0, 20, 45, 80, 125, 180][f.gpu] + [0, 90, 190, 310, 450, 620][f.super]; }
  used() { return this.s.projects.reduce((a, p) => a + p.cp, 0); }
  teamMax() { return [2, 3, 3, 4, 4, 4][this.s.fac.disc]; }
  slots() { return RANKS[this.s.rank].slots; }

  // ---- 研究者 ----
  has(r, k) { return r.tr.includes(k); }
  cap(r) { return r.cap0 + (r.lv - 1) * 6 + (this.has(r, 'late') ? 45 : 0) + (this.has(r, 'singular') ? 90 : 0); }
  sum(r) { return SK.reduce((a, k) => a + r.st[k], 0); }
  need(r) { return 40 + r.lv * 26; }
  addStat(r, k, x) {
    x = Math.min(x, 100 - r.st[k]); if (x <= 0) return 0;
    let over = this.sum(r) + x - this.cap(r);
    r.st[k] += x;
    if (over > 0) { // 容量超過分は、保護していない能力から忘れていく
      over *= this.has(r, 'recall') ? .3 : 1;
      const o = SK.filter(q => q !== k && !r.guard.includes(q) && r.st[q] > 5), t = o.reduce((a, q) => a + r.st[q], 0);
      if (!t) { r.st[k] -= over; return Math.max(0, x - over); }
      o.forEach(q => { r.st[q] = Math.max(5, r.st[q] - over * r.st[q] / t); });
    }
    return x;
  }
  gain(r, k, x) { const T = TYPES[r.type]; return this.addStat(r, k, x * (T.main.includes(k) ? 1.35 : T.weak === k ? .7 : 1) * (1.12 - r.st[k] / 100)); }
  addXp(r, x) {
    x *= (this.has(r, 'early') ? 1.3 : 1) * (this.has(r, 'late') ? .85 : 1); r.xp += x; let up = 0;
    while (r.lv < 40 && r.xp >= this.need(r)) { r.xp -= this.need(r); r.lv++; up++; TYPES[r.type].main.forEach(k => this.addStat(r, k, .9)); if (r.lv % 10 === 0) this.note(r, 'lv', { v: r.lv }); }
    if (up) { this.emit('levelup', r); this.say(`${r.name}がLv${r.lv}になりました`, 'good'); } return x;
  }
  birth({ type, base, rar, teacher, first }) {
    const s = this.s, T = TYPES[type]; let nm = NAMES.filter(n => !s.usedNames.includes(n)); if (!nm.length) { s.usedNames = []; nm = NAMES; }
    const name = this.pick(nm); s.usedNames.push(name);
    const st = {}; SK.forEach(k => { st[k] = 1 + this.rnd() * .7 + (T.main.includes(k) ? .95 : 0) - (T.weak === k ? .35 : 0); });
    const q = SK.reduce((a, k) => a + st[k], 0), tot = base * (1 + rar * .07) * (.94 + this.rnd() * .12) * (1 + Math.min(10, s.hall.length) * .01);
    SK.forEach(k => { st[k] = cl(st[k] / q * tot, 6, 92); });
    const n = first ? 1 : 1 + (rar >= 1 && this.rnd() < .5 ? 1 : 0) + (rar >= 2 ? 1 : 0), tr = [];
    const pool = r => Object.keys(TRAITS).filter(k => TRAITS[k].r === r && !tr.includes(k));
    if (rar > 0) tr.push(this.pick(pool(rar)));
    while (tr.length < n) tr.push(this.pick(pool(first ? 0 : this.rnd() < .25 ? 1 : 0)));
    if (teacher) { SK.forEach(k => { st[k] = Math.min(95, st[k] + teacher.st[k] * .14); }); if (this.rnd() < .35) { const t = this.pick(teacher.tr); if (!tr.includes(t) && tr.length < 4) tr.push(t); } }
    const r = { id: this.id(), name, type, rar, ver: 1, lv: 1, xp: 0, st, tr, guard: [], en: 100, job: null, present: 0, auto: false, native: tr.includes('native') ? this.pick(FK) : null,
      cap0: Math.max(215 + rar * 24, SK.reduce((a, k) => a + st[k], 0) + 28), born: this.week, done: 0, win: 0, best: -1, papers: 0, upg: [], look: this.int(0, 5), diary: [], once: [] };
    s.rs.push(r); this.note(r, 'born'); if (teacher) { this.note(r, 'taught', { o: teacher.name }); s.bonds[this.key(r.id, teacher.id)] = { xp: 6, n: 0, win: 0, lv: 1, t: 'mentor' }; } return r;
  }
  trainCost(r) { return Math.round((26 + r.lv * 3 + this.sum(r) * .12) * (1 + r.ver * .35)); }
  canTrain(r) { return r.job ? '作業中です' : r.en < 20 ? '充電が必要です' : this.s.money < this.trainCost(r) ? '資金が足りません' : ''; }
  train(r, k) { if (this.canTrain(r)) return false; this.pay(this.trainCost(r), '訓練'); r.job = { k: 'train', c: k, t: 0, w: 2 }; this.emit('change'); return true; }
  trainGain(r) { return 9 * (1 + this.s.fac.train * .15) * (this.has(r, 'drill') ? 1.35 : 1) * (this.has(r, 'singular') ? 1.25 : 1); }
  upgCost(r) { return Math.round(380 * 3.1 ** (r.ver - 1)); }
  upgLv(r) { return [0, 5, 10, 16, 23][r.ver] || 99; }
  canUpg(r) { return r.ver >= 5 ? '最終世代です' : r.lv < this.upgLv(r) ? `Lv${this.upgLv(r)}で更新できます` : r.job ? '作業中です' : this.s.money < this.upgCost(r) ? '資金が足りません' : ''; }
  upgrade(r, k) { if (this.canUpg(r)) return false; this.pay(this.upgCost(r), 'モデル更新'); r.job = { k: 'upg', c: k, t: 0, w: 3 }; this.emit('change'); return true; }
  finishJob(r) {
    const j = r.job; r.job = null;
    if (j.k === 'train') {
      const big = this.rnd() < .12 + this.s.fac.train * .01, before = { ...r.st }, g = this.trainGain(r) * (big ? 1.8 : .9 + this.rnd() * .25);
      this.gain(r, j.c, g); this.gain(r, COURSES[j.c].sub, g * .33); this.addXp(r, 9 + r.lv);
      const d = {}; SK.forEach(k => { const x = Math.round(r.st[k]) - Math.round(before[k]); if (x) d[k] = x; });
      if (big) this.noteOnce(r, 'big', { c: COURSES[j.c].n });
      this.emit('trained', { r, c: j.c, big, d });
    } else {
      const u = UPG[j.c]; r.ver++; r.cap0 += u.cap; r.upg.push(j.c); if (j.c === 'slim') r.slim = true;
      if (j.c === 'focus') TYPES[r.type].main.forEach(k => this.addStat(r, k, 10));
      this.say(`${r.name}が第${r.ver}世代に更新されました`, 'good'); this.note(r, 'ver', { v: r.ver }); this.emit('upgraded', { r, k: j.c });
    }
    this.emit('change');
  }
  devCost(t, teacher) { return Math.round(DEV[t].cost * (teacher ? 1.25 : 1)); }
  canDev(t, teacher) { const s = this.s; return s.dev ? '開発中のAIがいます' : s.rs.length >= RANKS[s.rank].cap ? '所属枠がいっぱいです' : t > s.rank - 1 ? `研究所ランク${t + 1}で解放` : s.money < this.devCost(t, teacher) ? '資金が足りません' : ''; }
  develop(type, t, tid) { const te = tid ? this.rs(tid) : null; if (this.canDev(t, te)) return false; this.pay(this.devCost(t, te), 'AI開発'); this.s.dev = { type, tier: t, tid, t: 0, w: DEV[t].w }; this.emit('change'); return true; }
  devOdds(t) { const o = [...DEV[t].od], f = this.s.fac.train * (t ? 2 : 1.2); o[2] += f * .8; o[3] += f * .2; const m = Math.min(o[0], f); o[0] -= m; o[1] -= f - m; return o; }
  finishDev() {
    const s = this.s, d = s.dev; s.dev = null; const o = this.devOdds(d.tier); let x = this.rnd() * 100, rar = 0; while (rar < 3 && (x -= o[rar]) > 0) rar++;
    const r = this.birth({ type: d.type, base: DEV[d.tier].base, rar, teacher: d.tid && this.rs(d.tid) }); if (d.byDir) r.byDir = 1;
    s.stat.born++; if (rar >= 2) s.stat.rare++; if (rar === 3) s.stat.legend++;
    this.say(`${r.name}(${TYPES[r.type].n})が誕生しました`, 'good'); this.push({ t: 'birth', rid: r.id }); this.emit('change');
  }
  retire(r) { const s = this.s; if (r.job || s.rs.length < 2) return false; this.note(r, 'last'); this.bondsOf(r.id).forEach(b => { const q = b.lv && this.rs(b.o); if (q) this.note(q, 'bye', { o: r.name }); }); s.decisions = s.decisions.filter(d => !(d.t === 'bond' && (d.a === r.id || d.b === r.id))); s.rs = s.rs.filter(x => x !== r); s.hall.push({ ...r, end: this.week }); s.decisions = s.decisions.filter(d => !(d.t === 'birth' && d.rid === r.id)); this.say(`${r.name}が殿堂入りしました。以後のAIの素質が少し上がります`, 'good'); this.emit('change'); return true; }

  // ---- 研究テーマ ----
  topicCap() { return 5 + Math.min(3, Math.floor(this.linkLv() / 2)); }
  makeTopic(o = {}) {
    const s = this.s; if (!o.f && !o.d) { const K = Object.keys(s.fused); if (K.length && this.rnd() < Math.min(.2, K.length * .04)) { const [a, b] = this.pick(K).split('-'); o = { ...o, f: a, f2: b }; } }
    let f = o.f; if (!f) { const w = FK.map(k => 1 + this.kLv(k) * .12 + (s.focus === k ? 5 : 0)); let x = this.rnd() * w.reduce((a, b) => a + b), i = 0; while ((x -= w[i]) > 0) i++; f = FK[i]; }
    const F = FIELDS[f], kd = o.kd || this.pick(Object.keys(KINDS)), K = KINDS[kd], hi = Math.min(10, s.rank * 2 + (this.rnd() < .25 ? 1 : 0)), lo = Math.max(1, s.rank * 2 - 3);
    const d = o.d || (s.rank === 1 && this.rnd() < .45 ? 1 : this.int(lo, hi));
    const w = {}; [[F.st[0], .4], [F.st[1], .25], [K.st[0], .2], [K.st[1], .15]].forEach(([k, v]) => { w[k] = (w[k] || 0) + v; });
    const txt = askSync('topicText', { field: f, kind: kd, rng: () => this.rnd() }, () => ({ title: this.pick(K.t).replace('{m}', this.pick(F.m)).replace('{s}', this.pick(F.s)) }));
    const T = { id: this.id(), f, kd, d, w, title: txt.title, ...(txt.blurb ? { blurb: txt.blurb } : {}), nov: Math.round(cl((o.nov || 45 + this.linkLv() * 1.5) + K.bias.nov + this.nrm() * 14, 5, 99)), soc: Math.round(cl((o.corp ? 72 : 50) + K.bias.soc + this.nrm() * 16, 5, 99)),
      cp: Math.round((3.5 + d ** 1.75 * 1.5) * (.85 + this.rnd() * .3) * (kd === 'emp' ? .85 : 1)), wk: Math.round((3 + d * .55) * (.8 + this.rnd() * .45) * 2) / 2,
      left: this.int(9, 20), tag: o.tag || '', corp: o.corp ? Math.round(60 * d ** 1.7) : 0, ally: o.ally || 0, by: o.by || '', ...(o.par ? { par: o.par } : {}) };
    return o.f2 && o.f2 !== f ? this.fusionTopic(T, o) : T;
  }
  addTopic(o) { const t = this.makeTopic({ ...o, d: o.d || Math.max(1, Math.min(10, this.s.rank * 2 + (this.rnd() < .4 ? 1 : 0))) }); t.left = 26; this.s.topics.unshift(t); this.emit('change'); return t; }
  fillTopics(n, max = 9) { const s = this.s; for (let i = 0; i < max && s.topics.filter(t => !t.tag).length < n; i++) s.topics.push(this.makeTopic()); }
  rerollCost() { return 12 * this.s.rank ** 2; }
  reroll() { const s = this.s, c = this.rerollCost(); if (s.money < c) return false; this.pay(c, '文献調査'); s.topics = s.topics.filter(t => t.tag); this.fillTopics(this.topicCap()); this.emit('change'); return true; }
  checkGrand() {
    const s = this.s; if (s.rank < 4) return;
    for (const f of FK) if (this.kLv(f) >= 8 && !s.grand[f] && !s.topics.some(t => t.grand && t.f === f) && !s.projects.some(p => p.grand && p.f === f)) {
      const t = this.makeTopic({ f, d: 12, kd: 'scout', nov: 90 }); Object.assign(t, { grand: 1, tag: '世紀の難問', title: FIELDS[f].g[0], blurb: FIELDS[f].g[1], nov: 99, soc: 95, cp: 190, wk: 14 }); s.topics.unshift(t);
      this.say(`世紀の難問「${t.title}」への道が開けました`, 'gold'); this.emit('grandOpen', t);
    }
  }
  teamStat(ids, k) { const W = [1, .2, .1, .06]; return ids.map(i => this.rs(i).st[k]).sort((a, b) => b - a).reduce((a, v, i) => a + v * W[i], 0); }
  /** 持ち場の担当を決める。得意な者に任せつつ、兼務の負担も数える */
  assignRoles(w, ids) {
    const R = {}, n = {}; ids.forEach(i => { n[i] = []; }); if (!ids.length) return R;
    for (const [k, v] of Object.entries(w).sort((a, b) => b[1] - a[1])) { let b = null, bv = -1e9; for (const i of ids) { const r = this.rs(i), c = n[i].length, x = v * r.st[k] * (1 - c * FOCUS) - n[i].reduce((a, q) => a + w[q] * r.st[q] * FOCUS, 0); if (x > bv) { bv = x; b = i; } } R[k] = b; n[b].push(k); }
    return R;
  }
  /** 担当者の能力(兼務1つにつき目減り)に、ほかの仲間の支えを足したもの */
  roleStat(ids, k, R) { const c = Object.values(R).filter(i => i === R[k]).length; return this.rs(R[k]).st[k] * (1 - (c - 1) * FOCUS) + ids.reduce((a, i) => a + (i === R[k] ? 0 : this.rs(i).st[k] * .1), 0); }
  synergy(ids) {
    const s = this.s, ts = ids.map(i => this.rs(i).type), mul = (1 + s.fac.disc * .1) * (ids.some(i => this.has(this.rs(i), 'social')) ? 1.3 : 1), out = { list: [], sc: 0, hi: 0, sp: 0, pat: 0, acc: 0 };
    for (const [p, n, e, d] of SYN) if (p.every(t => ts.includes(t))) { out.list.push({ n, d }); for (const k in e) out[k] += e[k] * mul; }
    const u = new Set(ts).size; if (u >= 3) { out.list.push({ n: '学際チーム', d: `スコア +${u === 4 ? 7 : 4}` }); out.sc += (u === 4 ? 7 : 4) * mul; }
    const bf = this.bondFx(ids); out.sc += bf.sc; out.hi += bf.hi; out.sp += bf.sp; out.list.push(...bf.list);
    if (ts.length - u > 0) { out.list.push({ n: '似た者同士', d: `スコア -${(ts.length - u) * 4}`, bad: 1 }); out.sc -= (ts.length - u) * 4; }
    return out;
  }
  /** 計画の評価。画面に出す確率と、実際の抽選に使う確率は同じこの関数から出る */
  evalPlan(t, ids, { style = 'norm', pace = 'norm', cm = 1, roles = null } = {}, mod = {}) {
    const s = this.s, S = STYLES[style], P = PACES[pace], C = COMPUTE[cm], F = FIELDS[t.f], rs = ids.map(i => this.rs(i)), parts = [];
    const add = (n, v) => { if (Math.abs(v) >= .5) parts.push([n, Math.round(v)]); return v; };
    const syn = this.synergy(ids), R = roles && Object.keys(t.w).every(k => ids.includes(roles[k])) ? roles : this.assignRoles(t.w, ids); let x = 0;
    x += add('チームの能力', Object.entries(t.w).reduce((a, [k, w]) => a + (ids.length ? this.roleStat(ids, k, R) : 0) * w, 0));
    x += add('分野の知見', (t.f2 ? (this.kLv(t.f) + this.kLv(t.f2)) / 2 : this.kLv(t.f)) * 1.4); if (t.par) x += add('系譜', Math.min(5, this.genOf(t.par))); x += add('融合領域', Math.min(4, t.f2 ? (s.fused[xkey(t.f, t.f2)] ? 3 : 0) : this.openCount(t.f))); x += add('設備', (t.f2 ? (s.fac[F.fac] + s.fac[FIELDS[t.f2].fac]) / 2 : s.fac[F.fac]) * 2.5); x += add('相乗効果', syn.sc);
    let tr = 0; rs.forEach(r => { if (this.has(r, 'tidy')) tr += 3; if (this.has(r, 'zeit')) tr += 8; if (r.native && (r.native === t.f || r.native === t.f2)) tr += 10; if (this.has(r, 'lone') && rs.length === 1) tr += 9; });
    x += add('特性', tr); x += add('計算資源', C.sc); x += add('進め方', P.sc + S.sc); x += add('連携', (t.ally ? 8 : 0) + this.linkLv() * .5);
    x += add('疲労', -rs.filter(r => r.en < 30).length * 7 + 0); if (t.retry) x += add('前回の教訓', Math.min(10, t.retry * 5)); if (mod.sc) x += add('ここまでの作業', mod.sc); if (mod.hp) x += add('手伝い', this.helpSum(mod));
    const D = this.diff(), req = 14 + 8.6 * t.d + .42 * t.d * t.d + D.req; let z = (x - req) / 15; if (z > D.knee) z = D.knee + (z - D.knee) * D.slope;
    const sg = S.sig * (mod.sig || 1) * (mod.work ? .8 : 1), nov = mod.nov ?? t.nov;
    const hi = syn.hi + (t.f2 ? .2 : 0) + (mod.hi || 0) + (nov - 50) / 100 * .7 + rs.reduce((a, r) => a + (this.has(r, 'hunch') ? .3 : 0), 0), qt = rs.some(r => this.has(r, 'quantum')) ? .5 : 0;
    const th = [TH[0], TH[1], TH[2] - hi * .4 + D.hi * .3, TH[3] - hi - qt + D.hi, TH[4] - hi - qt + D.hi * 1.3], c = [0, ...th.map(v => phi((v - z) / sg)), 1];
    let p = GRADES.map((_, i) => c[i + 1] - c[i]);
    const top = t.d <= 2 ? 3 : t.d <= 4 ? 4 : 5; for (let i = 5; i > top; i--) { p[top] += p[i]; p[i] = 0; }
    const luck = ids.length ? (.008 + Math.max(...rs.map(r => r.st.crea)) / 100 * .014 + nov / 100 * .012) * (rs.some(r => this.has(r, 'seren')) ? 3 : 1) : 0;
    const risk = D.risk * (.55 + t.d * .06 + nov / 250); p = p.map((v, i) => v * (1 - risk) + [risk * .55, risk * .45, 0, 0, 0, 0][i]); // どれほど整えても残る、研究そのものの不確かさ
    if (t.grand) { const w = p[2] + p[3] + p[4] + p[5]; p = [p[0], p[1], 0, 0, 0, w]; }
    else { const l = Math.min(4, top); p = p.map(v => v * (1 - luck)); p[l] += luck * .75; p[Math.min(5, l + 1)] += luck * .25; }
    const sp = Math.min(.55, syn.sp + s.fac.robot * .04 + (rs.some(r => this.has(r, 'para')) ? .15 : 0) + (ids.length ? this.teamStat(ids, 'auto') / 100 * .12 : 0) + (cm > 1 ? .08 * (cm - 1) : 0));
    const weeks = Math.max(2, Math.round(t.wk * P.w * (1 - sp) * 2) / 2);
    return { roles: R, p, ok: p[2] + p[3] + p[4] + p[5], luck: t.grand ? 0 : luck, risk, x, req, parts, syn, weeks, cp: Math.ceil(t.cp * C.m), cost: Math.round((9 + 7 * t.d ** 1.75) * (t.grand ? 3 : 1) * (.7 + .3 * P.w)) };
  }
  cantStart(t, ids, o) {
    const s = this.s; if (!ids.length) return '担当するAIを選んでください'; if (s.projects.length >= this.slots()) return '研究枠がいっぱいです'; if (ids.length > this.teamMax()) return `チームは${this.teamMax()}体までです`;
    if (ids.some(i => this.rs(i).job)) return '作業中のAIが含まれています';
    const e = this.evalPlan(t, ids, o); if (e.cp > this.compute() - this.used()) return `計算資源が足りません(空き${this.compute() - this.used()})`; if (s.money < e.cost) return '資金が足りません'; return '';
  }
  start(t, ids, o = {}, auto = false) {
    if (this.cantStart(t, ids, o)) return null; const s = this.s, e = this.evalPlan(t, ids, o);
    this.pay(e.cost, '研究費'); if (t.corp) { this.earn(t.corp, '契約金'); }
    const p = { ...t, id: this.id(), tid: t.id, team: [...ids], o: { style: o.style || 'norm', pace: o.pace || 'norm', cm: o.cm ?? 1, roles: e.roles }, cp: e.cp, tcp: t.cp, weeks: e.weeks, prog: 0, p0: e.ok, sc: 0, sig: 1, hi: 0, auto, ev: 0, evAt: this.rnd() < .35 ? .3 + this.rnd() * .4 : 0 };
    p.work = this.makeWork(p); s.projects.push(p); s.topics = s.topics.filter(x => x.id !== t.id); ids.forEach(i => { const r = this.rs(i); r.job = { k: 'proj', pid: p.id }; r.help = null; });
    this.emit('started', p); this.emit('change'); return p;
  }
  applyProj(p, ev, i) { const m = ev.o[i].f(this, p); if (p.auto) this.say(`${p.title}:${m}`); return m; }
  cancel(p) { const s = this.s; s.rs.forEach(r => { if (r.help === p.id) r.help = null; }); p.team.forEach(i => { this.rs(i).job = null; }); s.projects = s.projects.filter(x => x !== p); s.decisions = s.decisions.filter(d => d.pid !== p.id); this.say(`「${p.title}」を中止しました`); this.emit('change'); }
  resolve(p) {
    const s = this.s; s.projects = s.projects.filter(x => x !== p); s.decisions = s.decisions.filter(d => d.pid !== p.id);
    this.workTick(p, true); const e = this.live(p), rs = p.team.map(i => this.rs(i)), R = e.roles, lead = this.rs(this.leader(p));
    let x = this.rnd(), g = 0; while (g < 5 && (x -= e.p[g]) > 0) g++; const top = p.d <= 2 ? 3 : p.d <= 4 ? 4 : 5;
    const lucky = !p.grand && g >= 3 && (g > top || (g >= 4 && this.rnd() < e.luck / Math.max(e.luck, e.p[g] + .0001)));
    const xp = (13 + 8.5 * p.d) * GRADES[g].x * (rs.some(r => this.has(r, 'mentor')) ? 1.5 : 1), ups = [];
    rs.forEach(r => {
      r.job = null; r.done++; if (g >= 2) r.win++; r.best = Math.max(r.best, g); if (g >= 2 && r === lead) r.present = 1.2;
      const lv = r.lv; this.addXp(r, xp * (g < 2 && this.has(r, 'grit') ? 2 : 1)); Object.entries(p.w).forEach(([k, w]) => this.gain(r, k, (1.2 + p.d * .75) * w * .95 * GRADES[g].x * (R[k] === r.id ? 1.5 : .55) * this.growBy(r, p.team))); this.gain(r, 'auto', .5); ups.push([r.id, lv, r.lv]);
    });
    const helped = this.thankHelpers(p, xp, rs);
    const kn = (4 + 3.2 * p.d) * [1, 1.05, 1.1, 1.3, 1.7, 2.5][g] * (g < 2 && rs.some(r => this.has(r, 'grit')) ? 2 : 1); this.addKnow(p.f, p.f2 ? kn * .7 : kn); if (p.f2) this.addKnow(p.f2, kn * .7);
    s.stat.done++; if (g === 0) s.stat.fail++; if (g >= 2) { s.stat.win++; [p.f, p.f2].forEach(f => { if (f) s.stat.byField[f] = (s.stat.byField[f] || 0) + 1; }); if (p.f2) s.stat.fusion++; if (p.p0 < .2) s.stat.upset++; } if (lucky) s.stat.luck++; if (p.auto) { s.stat.auto++; if (g >= 2) s.stat.autoWin++; }
    const o = { id: this.id(), title: p.title, f: p.f, ...(p.f2 ? { f2: p.f2 } : {}), kd: p.kd, d: p.d, nov: p.nov, soc: p.soc, corp: p.corp ? 1 : 0, grade: g, lead: lead.id, team: rs.map(r => r.name), tids: [...p.team], w: this.week, ok: p.p0, fin: e.ok, helped, hs: +this.helpSum(p).toFixed(1), bits: p.work ? p.work.flatMap(l => l.T.filter(t => t.job)).reduce((a, t) => (a[t.s === 'ng' ? 1 : t.two ? 2 : 0]++, a), [0, 0, 0]) : null, retry: p.retry || 0, lucky, grand: p.grand || 0, auto: p.auto, used: g === 0 ? 'none' : null, xp: Math.round(xp), kn: Math.round(kn), syn: { pat: e.syn.pat + rs.reduce((a, r) => a + (this.has(r, 'maker') ? .25 : 0), 0) + (p.corp ? .3 : 0), acc: e.syn.acc + rs.reduce((a, r) => a + (this.has(r, 'pen') ? .1 : 0), 0) }, writ: this.teamStat(p.team, 'writ'), crit: this.teamStat(p.team, 'crit'), ups, p: e.p };
    if (g >= 4) { o.name = p.grand ? p.title : this.nameDiscovery(o); s.disc.unshift({ id: o.id, name: o.name, title: o.title, f: o.f, ...(o.f2 ? { f2: o.f2 } : {}), grade: g, d: o.d, team: o.team, w: o.w, lucky, grand: o.grand, soc: o.soc, nov: o.nov }); }
    if (p.f2 && g >= 2) this.fusedNow(o, rs); this.diaryResult(o, rs, { ok: p.p0 }); if (g >= 3) this.addNode(o, p.par);
    if (g < 2 && !p.grand && (p.retry || 0) < 3) { // 失敗は終わりではない。教訓を持って、もう一度挑める
      const old = s.topics.filter(t => t.retry); if (old.length >= 4) s.topics = s.topics.filter(t => t !== old.at(-1)); const { kd, d, w, title, soc, cp } = { ...p, cp: p.tcp }; s.topics.unshift({ id: this.id(), f: p.f, ...(p.f2 ? { f2: p.f2 } : {}), kd, d, w, title, soc, cp, nov: Math.max(5, p.nov - 4), wk: Math.max(2, Math.round(p.wk * 1.7) / 2), left: 26, tag: '再挑戦', corp: 0, ally: p.ally, by: '', ...(p.par ? { par: p.par } : {}), retry: (p.retry || 0) + 1 }); }
    if (p.grand && g === 5) { s.grand[p.f] = this.week; }
    if (!s.year.best || g * 10 + p.d > s.year.best.grade * 10 + s.year.best.d) s.year.best = { title: o.name || o.title, grade: g, d: p.d };
    if (g >= 3 && this.rnd() < .5 && !p.grand) { const t = this.makeTopic({ f: p.f, f2: p.f2, par: [o.id], d: Math.min(10, p.d + 1), nov: Math.min(90, p.nov + 12) }); t.tag = p.f2 ? '融合研究' : '発展研究'; t.left = 24; s.topics.unshift(t); }
    s.outputs.unshift(o); const quiet = p.auto && s.policy !== 'ask' && g < 4; // 発表前に結果を漏らさない
    this.say(quiet ? `「${p.title}」:${GRADES[g].n}` : `「${p.title}」の結果が出ました`, quiet ? (g >= 2 ? 'good' : 'bad') : '');
    if (p.auto && s.policy !== 'ask' && g < 4) { if (g > 0) this.use(o, s.policy, this.bestJournal(o)); } else this.push({ t: 'result', oid: o.id });
    this.bondUp(p.team, g, p.auto && s.policy !== 'ask'); this.trim(); this.emit('resolved', o); this.emit('change');
  }
  trim() { const s = this.s; if (s.outputs.length > 220) { const keep = o => !o.used || (o.grade >= 3 && s.outputs.length < 400) || s.decisions.some(d => d.oid === o.id) || s.papers.some(p => p.oid === o.id); let n = s.outputs.length - 200; for (let i = s.outputs.length - 1; i >= 0 && n > 0; i--) if (!keep(s.outputs[i])) { s.outputs.splice(i, 1); n--; } } }
  nameDiscovery(o) { let n; for (let i = 0; i < 8; i++) { n = this.nameTry(o); if (!this.s.disc.some(d => d.name === n)) return n; } return `新・${n}`; }
  nameTry(o) { if (o.f2 && this.rnd() < .55) return `${fieldName(o).replace(/(工学|科学|学|論)$/, '')}の${this.pick([...FIELDS[o.f].x, ...FIELDS[o.f2].x])}`; const F = FIELDS[o.f], x = this.pick(F.x), a = o.team[0], b = o.team[1]; return this.rnd() < .5 && b ? `${a}=${b}${x}` : this.rnd() < .5 ? `${a}の${x}` : `${this.pick(['第零', '螺旋', '静寂の', '逆行する', '二重', '黎明の', '無限', '透明な', '虹色の'])}${x}`; }

  // ---- 成果の活用 ----
  value(o) { return 9 * o.d ** 1.62 * GRADES[o.grade].g * (o.grand ? 1.5 : 1) * (o.f2 ? 1.3 : 1); }
  acceptP(o, j) { return cl(.44 + this.diff().acc + o.writ / 100 * .38 + o.crit / 100 * .08 + (o.grade - 2) * .13 + JOURNALS[j].p + this.s.fac.hall * .03 + o.syn.acc - o.d * .012 + (o.rev ? .2 : 0), .04, .97); }
  bestJournal(o) { let b = 0, v = 0; JOURNALS.forEach((J, j) => { const e = this.acceptP(o, j) * J.m; if (e > v) { v = e; b = j; } }); return b; }
  paperRep(o, j) { return this.value(o) * .2 * (.65 + o.nov / 100 * .75) * JOURNALS[j].m; }
  patent(o) { const once = this.value(o) * 3.4 * (.5 + o.soc / 100 * .9) * (1 + o.syn.pat) * (o.kd === 'dev' ? 1.4 : 1); return { once, wk: once * .022, life: 90 }; }
  ossGain(o) { const v = this.value(o); return { rep: v * .1 * (.6 + o.soc / 100 * .8), link: v ** .62 * .32, kn: 3 * o.d * (o.grade ? 1 : 0) }; }
  use(o, how, j = 1) {
    const s = this.s; if (o.used) return null; let m = '';
    if (how === 'paper') { o.used = 'paper'; s.papers.push({ id: this.id(), oid: o.id, j, t: 0, w: JOURNALS[j].w, auto: o.auto && s.policy !== 'ask' }); m = `${JOURNALS[j].n}に投稿しました。査読に${JOURNALS[j].w}週かかります`; }
    else if (how === 'patent') { const p = this.patent(o), c = this.earn(p.once, '技術移転'); o.used = 'patent'; o.gain = `一時金${c}万円`; s.patents.unshift({ id: o.id, title: o.name || o.title, f: o.f, grade: o.grade, wk: p.wk, life: p.life, age: 0, got: c, w: this.week }); s.stat.patents++; s.stat.patentIncome += c; const r = this.addRep(this.value(o) * .02); m = `特許を取得。一時金${c}万円、毎週${Math.round(p.wk)}万円の収入です(評判 +${r})`; }
    else { const g = this.ossGain(o), r = this.addRep(g.rep), a = this.linkLv(); o.used = 'oss'; o.gain = `評判 +${r}`; s.link += g.link; s.stat.oss++; this.addKnow(o.f, g.kn); this.earn(this.value(o) * .5 + 6, '寄付'); if (this.rnd() < .3 + o.grade * .1) { const t = this.makeTopic({ f: this.rnd() < .5 ? o.f : undefined, nov: 72, ally: 1, d: Math.min(10, o.d + (this.rnd() < .5 ? 1 : 0)) }); t.tag = '国際連携'; t.left = 26; s.topics.unshift(t); m = '公開した成果から、国際連携のテーマが生まれました'; } else m = '世界中の研究者が使い始めました'; m += `(評判 +${r}${this.linkLv() > a ? `、連携Lv${this.linkLv()}` : ''})`; }
    this.say(m, 'good'); this.checkAch(); this.emit('used', { o, how, m }); this.emit('change'); return m;
  }
  judge(p) {
    const s = this.s, o = s.outputs.find(x => x.id === p.oid); if (!o) { s.papers = s.papers.filter(x => x !== p); return; }
    const a = this.acceptP(o, p.j), x = this.rnd(), v = x < a ? 'ok' : !o.rev && x < a + (1 - a) * .6 ? 'rev' : 'no'; let info = { v, j: p.j, oid: o.id, pid: p.id };
    if (v === 'ok') {
      const r = this.addRep(this.paperRep(o, p.j)), c = this.earn(r * .7 + 14 + o.d * 3, '掲載奨励金'); s.stat.papers++; s.grantPt += JOURNALS[p.j].m; if (p.j === 2) s.stat.apex++;
      o.tids.forEach(i => { const q = this.rs(i); if (q) { q.papers++; this.noteOnce(q, 'paper'); if (p.j === 2) this.noteOnce(q, 'apex'); this.addXp(q, (7 + o.d * 4) * JOURNALS[p.j].m); this.gain(q, 'writ', 1.4); if (!q.job && i === o.lead) q.present = 1; } });
      o.pub = p.j; o.gain = `評判 +${r}`; s.papers = s.papers.filter(z => z !== p); Object.assign(info, { r, c }); this.say(`${JOURNALS[p.j].n}に採択されました(評判 +${r})`, 'good');
    } else if (v === 'rev') { p.wait = 1; if (p.auto) { this.revise(p); return; } this.say('査読者から修正要求が届きました'); }
    else { s.stat.rejects++; o.tids.forEach(i => { const q = this.rs(i); if (q) this.noteOnce(q, 'rej'); }); o.used = null; o.rev = 0; o.rej = (o.rej || 0) + 1; s.papers = s.papers.filter(z => z !== p); this.say(`${JOURNALS[p.j].n}から棄却の通知です`, 'bad'); if (p.auto) { if (o.rej < 3) this.use(o, 'paper', Math.max(0, p.j - 1)); else this.use(o, 'oss'); this.checkAch(); return; } }
    this.checkAch(); if (!p.auto) this.push({ t: 'paper', ...info }); this.emit('paper', info); this.emit('change');
  }
  revise(p) { const o = this.s.outputs.find(x => x.id === p.oid); o.rev = 1; p.wait = 0; p.t = 0; p.w = 2; this.emit('change'); }
  withdraw(p) { const s = this.s, o = s.outputs.find(x => x.id === p.oid); o.used = null; s.papers = s.papers.filter(x => x !== p); this.emit('change'); }

  // ---- 施設 ----
  facCost(k) { const l = this.s.fac[k]; return Math.round(FAC[k].c0 * 2.75 ** l); }
  canBuild(k) { const s = this.s, l = s.fac[k]; return l >= FAC[k].max ? '最大です' : s.rank < FAC[k].need ? `研究所ランク${FAC[k].need}で解放` : l >= s.rank + 1 ? `研究所ランク${l}で強化できます` : s.money < this.facCost(k) ? '資金が足りません' : ''; }
  build(k) { if (this.canBuild(k)) return false; this.pay(this.facCost(k), '設備投資'); this.s.fac[k]++; this.say(`${FAC[k].n}がLv${this.s.fac[k]}になりました`, 'good'); this.emit('built', k); this.checkAch(); this.emit('change'); return true; }
  canExpand() { const s = this.s, R = RANKS[s.rank + 1]; return !R ? '最大規模です' : s.rep < R.rep ? `評判${R.rep}で増築できます` : s.money < R.cost ? '資金が足りません' : ''; }
  expand() { if (this.canExpand()) return false; const s = this.s; this.pay(RANKS[s.rank + 1].cost, '増築'); s.rank++; this.say(`${s.name}は「${RANKS[s.rank].n}」になりました`, 'gold'); this.checkGrand(); this.emit('expanded', s.rank); this.checkAch(); this.emit('change'); return true; }

  // ---- 自律運転 ----
  canAuto(r) { return r.st.auto >= 50; }
  autopilot() {
    const s = this.s; for (let n = 0; n < 3 && s.projects.length < this.slots(); n++) {
      const free = s.rs.filter(r => r.auto && this.canAuto(r) && !r.job && r.en > 65); if (!free.length) return;
      let best = null, room = this.compute() - this.used();
      for (const t of s.topics) { if (t.grand) continue; for (const a of free) { let ids = [a.id]; const rest = free.filter(r => r !== a); const lim = Math.min(this.teamMax(), Math.ceil(free.length / Math.max(1, this.slots() - s.projects.length)));
        while (ids.length < lim) { let b = null, bo = this.evalPlan(t, ids).x; for (const r of rest) if (!ids.includes(r.id)) { const v = this.evalPlan(t, [...ids, r.id]).x; if (v > bo + 2) { bo = v; b = r.id; } } if (!b) break; ids.push(b); }
        const e = this.evalPlan(t, ids); if (e.cp > room || e.cost > s.money * .5) continue; const v = e.p.reduce((q, p, i) => q + p * GRADES[i].g, 0) * t.d ** 1.6 / e.weeks / ids.length ** .5 * (e.ok < .3 ? .4 : 1); if (!best || v > best.v) best = { v, t, ids }; } }
      if (!best) return; const p = this.start(best.t, best.ids, {}, true); if (p) this.say(`${this.rs(best.ids[0]).name}が自分の判断で研究を始めました`);
    }
  }
  checkAch() { const s = this.s; if (s.decisions.some(d => d.t === 'result')) return; for (const a of ACH) if (!s.ach[a.k] && a.f(s)) { s.ach[a.k] = this.week + 1; this.emit('ach', a); } }

  // ---- 3D表示が参照する「いま何をしているか」。必ず実際のタスクから導く ----
  activity(r) {
    const s = this.s, j = r.job;
    if (!j) {
      if (r.present > 0) return { k: 'present', at: s.fac.hall ? 'hall' : 'main' };
      const p = r.help && s.projects.find(q => q.id === r.help); if (p) { const t = this.helpTask(r); return { k: 'assist', at: this.place(p, t)[1], pid: p.id, t, help: 1 }; }
      return r.en < 98 ? { k: 'charge', at: 'main' } : this.selfStudy(r) ? { k: 'selfstudy', at: 'main' } : { k: 'idle', at: 'main' };
    }
    if (j.k !== 'proj') return { k: 'train', at: s.fac.train ? 'train' : 'main', u: j.k === 'upg' };
    const p = s.projects.find(q => q.id === j.pid); if (!p) return { k: 'desk', at: 'main' }; const q = p.prog / p.weeks, f = s.fac, pid = p.id, team = p.team.length > 1;
    if (team && (q < .06 || (q > .485 && q < .525))) return { k: 'discuss', at: f.disc ? 'disc' : 'main', pid };
    const t = this.now(p, r.id); if (!t) return { k: 'desk', at: 'main', pid }; const [k, at] = this.place(p, t); return { k, at, pid, job: t.job, t };
  }
  roles(p) { return p.o?.roles && Object.values(p.o.roles).every(i => p.team.includes(i)) ? p.o.roles : this.assignRoles(p.w, p.team); }
  duties(p, id) { const R = this.roles(p); return Object.keys(R).filter(k => R[k] === id).sort((a, b) => p.w[b] - p.w[a]); }
  leader(p) { const R = this.roles(p); return p.team.slice().sort((a, b) => { const v = i => Object.keys(R).reduce((x, k) => x + (R[k] === i ? p.w[k] : 0), 0); return v(b) - v(a); })[0]; }
}

Object.assign(Game.prototype, Bonds, Lineage, Work);

export function migrate(s) { // 旧セーブに新しい項目を補う
  if (!s || typeof s !== 'object' || !Array.isArray(s.rs) || !s.rs.length || typeof s.money !== 'number' || !isFinite(s.money) || !s.fac || typeof s.day !== 'number') throw new Error('セーブデータの形式が違います');
  if (s.v > VERSION) throw new Error('新しい版のセーブデータです');
  const old = !s.settings?.diff2; // 作業の仕組みが入る前のセーブ
  if (!s.tree) s.tree = treeFromOld({ disc: s.disc || [] });
  const base = Game.create({ seed: 1 }).s; for (const k in base) if (!(k in s)) s[k] = Array.isArray(base[k]) ? [] : base[k];
  s.stat = { ...base.stat, ...s.stat }; s.settings = { ...DEFAULT_SETTINGS, ...s.settings }; s.fac = { ...base.fac, ...s.fac }; s.v = VERSION; if (old) { s.settings.tempo = 'calm'; s.settings.diff2 = 1; } const g = new Game(s); for (const p of s.projects) if (!p.work) { p.work = g.makeWork(p); const q = p.prog / p.weeks; p.work.forEach(l => l.T.forEach(t => { if (t.e <= q) t.s = 'ok'; })); } [...s.rs, ...s.hall].forEach(r => { r.once ||= []; if (!r.diary) g.note(r, 'book'); }); return s;
}
export { PROJ_EVENTS, LAB_EVENTS };
