// 将来の拡張点。ここを差し替えるだけで、LLMによるテーマ生成・会話・音声を足せる。
// 例: setProvider('dialogue', async ({researcher, activity, state}) => '台詞')
//     setProvider('topicText', ({field, kind, rng}) => ({title, blurb}))
//     setProvider('speak', ({text, researcher}) => { /* 音声合成 */ })
// 返り値が null / 例外なら、内蔵の処理に戻る。
const reg = { dialogue: null, topicText: null, speak: null };
export const setProvider = (k, f) => { if (!(k in reg)) throw new Error('unknown provider ' + k); reg[k] = f; };
export async function ask(k, arg, fallback) {
  try { const v = reg[k] && await reg[k](arg); return v ?? fallback(); } catch (e) { console.warn(k, e); return fallback(); }
}
export function askSync(k, arg, fallback) {
  try { const v = reg[k] && reg[k](arg); return v && !v.then ? v : fallback(); } catch (e) { return fallback(); }
}
