// 「育った研究所を見学する」用の見本を作る: node test/make-demo.mjs
import fs from 'fs'; import { Game } from './shim.mjs'; import * as D from '../js/core/director.js';
let best = null;
for (let seed = 1; seed <= 8; seed++) { const g = Game.create({ seed: seed * 4243, name: 'みはらし研究所', type: 'exper' }), s = g.s; s.rs[0].byDir = 1;
  for (let d = 1; d <= 15 * 364 + 40; d++) { g.tickDay(); D.daily(g); while (s.decisions.length) D.settle(g, s.decisions[0]); if (d % 7 === 0) D.weekly(g); }
  const v = s.rank * 1000 + s.projects.length * 100 + s.disc.length + s.rs.length * 5; console.log(seed, s.rank, s.rs.length, s.projects.length, s.disc.length, s.best, JSON.stringify(s).length); if (!best || v > best.v) best = { v, s }; }
const s = best.s, on = new Set([...s.papers.map(p => p.oid)]); s.outputs = s.outputs.filter((o, i) => !o.used || on.has(o.id) || i < 25); s.patents = s.patents.filter((p, i) => p.age < p.life || i < 5);
fs.writeFileSync(new URL('../js/demo.js', import.meta.url), '// 見学用の見本。test/make-demo.mjs が書き出す\nexport default ' + JSON.stringify(s, (k, v) => typeof v === 'number' && !Number.isInteger(v) ? +v.toFixed(3) : v) + ';\n');
