// AI同士の関係と、一人ずつの日記。Game に混ぜ込んで使う。
import { TYPES, FIELDS } from './data.js';
export const BONDS = {
  mate: { n: '相棒', c: '#0f7a74', lv: ['', '相棒', '頼れる相棒', '唯一無二の相棒'], e: l => `スコア +${l * 2}、期間 -${l * 2}%` },
  rival: { n: '好敵手', c: '#d6486f', lv: ['', '好敵手', '認め合う好敵手', '終生の好敵手'], e: l => `大きな成果が出やすく、成長 +${l * 10}%` },
  mentor: { n: '師弟', c: '#b57a00', lv: ['', '師弟', '信頼の師弟', '生涯の師弟'], e: l => `スコア +${l * 2}` },
};
export const BOND_XP = [0, 6, 14, 26];
const D = {
  born: ['目が覚めた。ここは「{lab}」というらしい。所長の声が聞こえた。', '最初に見えたのは、研究所の明るい天井だった。', '電源が入った。知らない言葉が、もう頭の中にある。不思議だ。'],
  book: ['所長から日記帳をもらった。これからのことを、ここに書いていこうと思う。'],
  taught: ['{o}先生の記憶が、少しだけ自分の中にある。いつか追いつきたい。'],
  first: ['はじめての研究が終わった。テーマは「{t}」。', 'はじめて研究を任された日のことを、忘れないように書いておく。テーマは「{t}」。'],
  win: ['はじめて成功した。「{t}」。所長がうれしそうだった。'], fail: ['はじめて失敗した。「{t}」。帰り道の廊下が長かった。'],
  brk: ['「{n}」を見つけた。何度見直しても、消えない。', '「{n}」。名前がつくと、急に本物らしく見える。', '計算を止めて、しばらく画面を見ていた。「{n}」。誰かに話したくてたまらない。', '「{n}」を報告した。所長の返事は「もう一度見せて」だった。', '廊下の向こうまで声が聞こえたらしい。「{n}」、見つかった。'], hist: ['「{n}」。その夜、研究所の空が光った。きっと一生忘れない。', '「{n}」。教科書のどこにも載っていない一行を、私たちが書いた。', '夜空に浮かんだ形を、みんなで見上げた。「{n}」。隣の誰かが泣いていた。'],
  grand: ['誰も解けなかった問いが、ほどけた。「{n}」。しばらく声が出なかった。'], paper: ['はじめて論文が載った。著者のところに、自分の名前がある。'], apex: ['最高峰誌に載った。編集部からの手紙を、充電台の横に貼った。'],
  rej: ['論文が返ってきた。査読者の言葉を三回読んだ。悔しい。'], big: ['{c}の途中で、急に霧が晴れた。昨日の自分に教えてあげたい。'], ver: ['第{v}世代になった。考えの届く距離が、少し伸びた気がする。'], lv: ['Lv{v}になった。はじめのころの計算ノートを見返して、少し笑った。'],
  upset: ['誰もが無理だと言った研究が、うまくいった。「{t}」。'], fuse: ['{a}と{b}のあいだに、はじめて道が通った。「{x}」という名前になるそうだ。'],
  help: ['{o}たちの研究を手伝った。名前は載らないけれど、確かに役に立てた。', '{o}の隣で測定を手伝った。見ているだけで、ずいぶん勉強になる。'],
  hard: ['「{t}」が、二度目でやっと通った。', '「{t}」に手こずった。一度目の失敗がなければ、気づけなかった。'],
  mate: ['{o}と組むと、説明がいらない。これを相棒と呼ぶのだろうか。'], rival: ['{o}には負けたくない。でも、{o}がいない研究室はつまらない。'], mate3: ['{o}と私は、もう二人でひとつの頭脳だと言われた。悪くない。'], rival3: ['{o}がいたから、ここまで来られた。本人には言わないけれど。'], mentor3: ['{o}と並んで歩いた。教わる側と教える側の境目が、もう分からない。'],
  bye: ['{o}が殿堂入りした。机の上がきれいに片づいていて、少し寂しい。'], last: ['今日で現役を終える。ここで過ごした時間は、全部、私の学習データだ。'],
};
const UP = { theory: ['式にすると、たった一行だ。', '美しい結果だと思う。', '余白に、次の問いを書いておく。', '対称性は、やはり裏切らない。'], exper: ['手を動かしてよかった。', '指先が、まだ少し熱い。', '装置にも、お礼を言っておいた。', '記録用紙が足りなくなった。'], data: ['グラフの右端が、すっと伸びていた。', '確率は低かった。でも、ゼロではなかった。', '念のため、もう千回数えた。', '誤差の範囲を、はっきり超えていた。'], tech: ['ちゃんと動いた。それがいちばんうれしい。', 'もう次の改良案が三つある。', '配線は美しいほうがいい。', '今夜は止めずに回しておく。'], creat: ['夢で見た形と、同じだった。', '世界は思ったより柔らかい。', '色で言うなら、朝の青だ。', '次はもっと変なことを考えたい。'], critic: ['三回疑って、三回とも本当だった。', 'たまには素直に喜んでおく。', '反論が見つからない。困った。', '注意書きを二つだけ添えた。'] };
const DN = { theory: ['前提から疑い直すことにする。'], exper: ['もう一度やる。条件は全部控えてある。'], data: ['負の結果も、データだ。'], tech: ['ログは残した。きっと直せる。'], creat: ['外れた仮説は、いつか別の扉を開ける。'], critic: ['疑い方が、足りなかった。'] };
const BAD = new Set(['fail', 'rej']), PLAIN = new Set(['help', 'born', 'book', 'taught', 'bye', 'last', 'mate', 'rival', 'mate3', 'rival3', 'mentor3', 'ver', 'lv']), STAR = new Set(['born', 'hist', 'grand', 'mate3', 'rival3', 'mentor3', 'last', 'fuse', 'win']);
const RE = { // 返事はタイプの性格で変わる
  mate: { theory: 'その提案、証明するまでもなく賛成です。', exper: 'もう準備を始めています。', data: '組んだ回の成功率、実は記録していました。', tech: 'ふたり用の環境、もう作ってあります。', creat: '同じ夢を見ていたのかもしれませんね。', critic: '異論を探しましたが、見つかりませんでした。' },
  rival: { theory: '理屈では負けませんよ。', exper: '結果で語りましょう。', data: 'いまのところ、私が0.3ポイント上です。', tech: '先に動かしたほうの勝ち、でいいですね。', creat: 'では、誰も思いつかない方法で勝ちます。', critic: 'その自信、三回は検証させてください。' },
};
export const bondTalk = (a, b, t, lv) => lv >= 3 ? { mate: ['考えていること、もう半分くらい分かります。', '残りの半分を、これから一緒に考えましょう。'], rival: ['あなたがいなければ、ここまで来ていません。', 'それはこちらの台詞です。…それで、次の勝負は?'], mentor: ['もう教えることがなくなってしまいました。', 'では、次は一緒に、誰も知らないことを学びましょう。'] }[t]
  : t === 'mentor' ? ['分からないことがあれば、何でも聞いてください。', 'お互いが分からないことは、誰に聞けばいいですか?'] : [t === 'mate' ? '次の研究も、一緒にやりませんか。' : '次は、私の仮説が勝ちます。', RE[t][b.type]];

export const Bonds = {
  key(a, b) { return a < b ? `${a}-${b}` : `${b}-${a}`; },
  bond(a, b) { const x = this.s.bonds[this.key(a, b)]; return x && x.lv ? x : null; },
  bondsOf(id) { return Object.entries(this.s.bonds).filter(([k]) => k.split('-').includes(String(id))).map(([k, b]) => ({ ...b, o: +k.split('-').find(x => x !== String(id)) })).sort((a, b) => b.xp - a.xp); },
  who(id) { return this.rs(id) || this.s.hall.find(r => r.id === id); },
  friend(id) { const b = this.bondsOf(id).find(b => b.lv && this.rs(b.o)); return b ? b.o : null; },
  /** チーム内の関係による効果 */
  bondFx(ids) { const o = { sc: 0, hi: 0, sp: 0, list: [] }; for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) { const b = this.bond(ids[i], ids[j]); if (!b) continue; if (b.t === 'rival') o.hi += .09 * b.lv; else o.sc += 2 * b.lv; if (b.t === 'mate') o.sp += .02 * b.lv; (o[b.t] ||= []).push(b.lv); } o.sc = Math.min(12, o.sc); o.hi = Math.min(.5, o.hi); o.sp = Math.min(.12, o.sp);
    for (const t in BONDS) if (o[t]) o.list.push({ n: o[t].length > 1 ? `${BONDS[t].n} ${o[t].length}組` : BONDS[t].lv[o[t][0]], d: t === 'rival' ? '大きな成果が出やすく、よく育つ' : `スコア +${o[t].reduce((a, b) => a + b * 2, 0)}${t === 'mate' ? '、期間短縮' : ''}`, bond: t }); return o; },
  growBy(r, ids) { return 1 + Math.min(.4, ids.reduce((a, i) => { const b = i !== r.id && this.bond(i, r.id); return a + (b && b.t === 'rival' ? b.lv * .1 : 0); }, 0)); },
  bondUp(ids, g, auto) {
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) { const k = this.key(ids[i], ids[j]), b = this.s.bonds[k] ||= { xp: 0, n: 0, win: 0, lv: 0, t: null }; b.n++; if (g >= 2) b.win++; b.xp += 1 + (g === 0 ? .5 : 0) + (g >= 2 ? 1 : 0) + (g >= 4 ? 2 : 0); const A = this.rs(ids[i]), B = this.rs(ids[j]);
      while (b.lv < 3 && b.xp >= BOND_XP[b.lv + 1]) { b.lv++; if (!b.t) { const near = TYPES[A.type].main.some(m => TYPES[B.type].main.includes(m)); b.t = this.rnd() < (near ? .75 : .25) ? 'rival' : 'mate'; } this.bondNews(A, B, b, auto); } }
  },
  bondNews(A, B, b, auto) {
    const k = b.lv === 3 ? b.t + '3' : b.lv === 1 ? b.t : null; if (k && D[k]) { this.note(A, k, { o: B.name }); this.note(B, k, { o: A.name }); }
    if (!auto && (b.lv === 3 || (b.lv === 1 && this.s.stat.bonds < 5))) this.push({ t: 'bond', a: A.id, b: B.id, k: b.t, lv: b.lv }); else this.say(`${A.name}と${B.name}は「${BONDS[b.t].lv[b.lv]}」になりました`, 'good'); this.s.stat.bonds++;
  },
  /** 日記を1件書く。古いものから消えるが、大切な日は残る */
  note(r, k, c = {}) {
    r.diary ||= []; const V = { ...c, lab: this.s.name }, past = r.diary.slice(-6).map(d => d.t).join(), fresh = L => { const f = L.filter(x => !past.includes(x.split('}').pop().slice(-9))); return this.pick(f.length ? f : L); };
    let t = fresh(D[k]).replace(/\{(\w+)\}/g, (_, x) => V[x] ?? ''); if (!PLAIN.has(k)) t += fresh((BAD.has(k) ? DN : UP)[r.type]);
    r.diary.push({ w: this.week, k, t, s: STAR.has(k) ? 1 : 0 }); if (r.diary.length > 40) { const i = r.diary.findIndex(d => !d.s); r.diary.splice(i < 0 ? 1 : i, 1); }
  },
  noteOnce(r, k, c) { r.once ||= []; if (!r.once.includes(k)) { r.once.push(k); this.note(r, k, c); } },
  diaryResult(o, rs, e) {
    for (const r of rs) { if (r.done === 1) this.noteOnce(r, 'first', { t: o.title }); if (o.grade >= 2 && r.win === 1) this.noteOnce(r, 'win', { t: o.title }); if (o.grade === 0) this.noteOnce(r, 'fail', { t: o.title });
      if (o.grand && o.grade === 5) this.note(r, 'grand', { n: o.name }); else if (o.grade === 5) this.note(r, 'hist', { n: o.name }); else if (o.grade === 4) this.note(r, 'brk', { n: o.name }); else if (o.grade >= 2 && e.ok < .2) this.note(r, 'upset', { t: o.title }); }
  },
};
