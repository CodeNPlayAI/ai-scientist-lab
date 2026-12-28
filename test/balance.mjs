import { Game, GRADES, FK, FACK } from './shim.mjs';
const PLANS = { smart: { mix: 1 }, paper: { use: 'paper' }, patent: { use: 'patent' }, oss: { use: 'oss' }, lazy: { rand: 1 }, notrain: { mix: 1, notrain: 1 } };
function play(kind, seed, years) {
  const P = PLANS[kind], g = Game.create({ seed, type: ['data', 'creat', 'tech', 'theory', 'exper', 'critic'][seed % 6] }), s = g.s, mil = {}, gr = [0, 0, 0, 0, 0, 0]; let low = 1e9, resc = 0; g.on('rescue', () => resc++); g.s.settings.diff = process.env.DIFF || 'norm'; const cal = [0, 0]; g.on('resolved', o => { gr[o.grade]++; cal[0] += o.ok; cal[1] += o.grade > 1; });
  const R = () => g.rnd();
  for (let d = 0; d < years * 364; d++) {
    g.tickDay(); low = Math.min(low, s.money);
    for (const q of [...s.decisions]) { g.done(q);
      if (q.t === 'result') { const o = s.outputs.find(x => x.id === q.oid); if (o.used) continue; let u = P.use || (P.rand ? ['paper', 'patent', 'oss'][Math.floor(R() * 3)] : s.money < 300 * s.rank ** 2 || o.kd === 'dev' ? 'patent' : s.link < 25 && o.grade < 3 ? 'oss' : 'paper'); g.use(o, u, P.rand ? Math.floor(R() * 3) : g.bestJournal(o)); }
      if (q.t === 'paper') { if (q.v === 'rev') g.revise(s.papers.find(x => x.id === q.pid)); if (q.v === 'no') { const o = s.outputs.find(x => x.id === q.oid); g.use(o, 'paper', Math.max(0, q.j - 1)); } }
      if (q.t === 'event') { const p = s.projects.find(x => x.id === q.pid), E = g.constructor.EV.find(e => e.k === q.k); E.o[Math.floor(R() * E.o.length)].f(g, p); } }
    if (d % 7) continue;
    // 系譜
    if (P.mix && s.tree.length > 1 && R() < .3) { const N = s.tree.filter(n => n.use < 2), a = N[Math.floor(R() * N.length)], b = N.find(n => a && n.f !== a.f && !s.fused[[a.f, n.f].sort((x, y) => FK.indexOf(x) - FK.indexOf(y)).join('-')]); if (b) g.fuse(a, b); }
    // 研究
    const free = s.rs.filter(r => !r.job && r.en > 45);
    while (s.projects.length < g.slots() && free.some(r => !r.job)) {
      let best = null; const av = free.filter(r => !r.job), room = g.compute() - g.used();
      if (P.rand) { const t = g.pick(s.topics); const ids = [g.pick(av).id]; if (!g.start(t, ids, { cm: 1 })) break; continue; }
      for (const t of s.topics) { let ids = []; const lim = Math.min(g.teamMax(), Math.max(1, Math.ceil(av.length / (g.slots() - s.projects.length))));
        while (ids.length < lim) { let b, bo = ids.length ? g.evalPlan(t, ids).x + 1 : -1; for (const r of av) if (!ids.includes(r.id)) { const v = g.evalPlan(t, [...ids, r.id]).x; if (v > bo) { bo = v; b = r.id; } } if (!b) break; ids.push(b); }
        for (const cm of [0, 1, 2, 3]) for (const pace of ['norm', 'deep']) { const e = g.evalPlan(t, ids, { cm, pace }); if (e.cp > room || e.cost > s.money * .7) continue; const v = (e.p.reduce((a, p, i) => a + p * GRADES[i].g, 0) * t.d ** 1.6 * (e.ok < .35 ? .3 : 1) - e.cost * .02) / (e.weeks + 1) * (t.grand && e.ok > .3 ? 9 : 1); if (!best || v > best.v) best = { v, t, ids, o: { cm, pace } }; } }
      if (!best || !g.start(best.t, best.ids, best.o)) break;
    }
    if (P.rand && R() < .1) { const k = g.pick(FACK); g.build(k); g.expand(); }
    if (P.rand && R() < .1) g.develop('data', Math.min(s.rank - 1, 1));
    if (P.rand) continue;
    const res = 70 * s.rank ** 2; if (!P.notrain) for (const r of s.rs) if (!r.job && r.en > 30) { if (!g.canUpg(r) && s.money > g.upgCost(r) + res) g.upgrade(r, 'scale'); else if (s.projects.length >= g.slots() || r.en < 60) { const ks = Object.keys(r.st).sort((a, b) => r.st[b] - r.st[a]); r.guard = ks.slice(0, 3); if (s.money > g.trainCost(r) * 3 + res) g.train(r, ks[Math.floor(R() * 4)]); } }
    if (!g.canExpand() && s.money > 0) { g.expand(); mil['R' + s.rank] ??= +(g.week / 52).toFixed(1); }
    for (let i = Math.min(3, s.rank - 1); i >= Math.max(0, s.rank - 2); i--) if (!g.canDev(i) && s.money > g.devCost(i) * 1.25 + res) { const have = s.rs.map(r => r.type); const ty = ['exper', 'theory', 'creat', 'tech', 'data', 'critic'].find(t => !have.includes(t)) || 'exper'; g.develop(ty, i); break; }
    const ord = FACK.filter(k => !g.canBuild(k)).sort((a, b) => g.facCost(a) - g.facCost(b))[0]; if (ord && s.money > g.facCost(ord) * 1.4 + res) g.build(ord);
    if (s.rs.length >= 15 && R() < .02) { const w = s.rs.filter(r => !r.job).sort((a, b) => g.sum(a) - g.sum(b))[0]; if (w && g.sum(w) < 300) g.retire(w); }
    for (const y of [1, 2, 3, 5, 8, 12]) if (g.week === y * 52) mil['y' + y] = `${Math.round(s.rep)}/${Math.round(s.money)}`;
  }
  const T = gr.reduce((a, b) => a + b);
  return { rank: s.rank, rep: Math.round(s.rep), money: Math.round(s.money), place: s.best, rs: s.rs.length, top: Math.round(Math.max(...s.rs.map(r => g.sum(r)))), done: T, pred: +(cal[0] / T).toFixed(2), win: +(gr.slice(2).reduce((a, b) => a + b) / T).toFixed(2), gr: gr.join(' '), grand: Object.keys(s.grand).length, ach: Object.keys(s.ach).length, fused: Object.keys(s.fused).length, gen: Math.max(0, ...s.tree.map(n => n.gen)), bonds: Object.values(s.bonds).map(b => b.lv).join(''), diary: s.rs.map(r => r.diary.length).join(), kb: Math.round(JSON.stringify(s).length / 1024), resc, low: Math.round(low), mil: JSON.stringify(mil) };
}
const years = +process.argv[2] || 10; const N = +process.argv[3] || 3;
for (const k of (process.argv[4] || Object.keys(PLANS).join()).split(',')) for (let i = 1; i <= N; i++) { const r = play(k, i * 7919, years); console.log(k.padEnd(8), Object.entries(r).map(([a, b]) => a + '=' + b).join(' ')); }
