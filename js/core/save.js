// 保存・読込。ブラウザのlocalStorageと、JSON文字列での書き出しに対応。
import { migrate } from './sim.js';
const KEY = 'ai-scientist-lab', mem = {};
const get = k => { try { return localStorage.getItem(k) ?? mem[k] ?? null; } catch { return mem[k] ?? null; } };
export function put(slot, s) { const t = JSON.stringify(s); mem[KEY + slot] = t; try { localStorage.setItem(KEY + slot, t); return true; } catch { return false; } }
export function load(slot) { const t = get(KEY + slot); if (!t) return null; try { return migrate(clean(JSON.parse(t))); } catch (e) { console.warn('save', e); return null; } }
export function peek(slot) { const s = load(slot); return s && { name: s.name, day: s.day, rank: s.rank, rep: Math.round(s.rep), money: s.money, rs: s.rs.length }; }
export const encode = s => JSON.stringify({ app: 'ai-scientist-lab', at: Date.now(), state: s });
export function decode(t) { let j; try { j = JSON.parse(t); } catch { throw new Error('読み取れないデータです'); } if (!j || !j.state || j.app !== 'ai-scientist-lab') throw new Error('このゲームのセーブデータではありません'); return migrate(clean(j.state)); }
/** 外から来た文字列に記号が混ざっていても画面に影響しないよう、取り込み時に落とす */
function clean(v) { if (typeof v === 'string') return v.replace(/[<>&"'`]/g, '').slice(0, 300); if (Array.isArray(v)) return v.map(clean); if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).filter(([k]) => !/[<>&"'`]|^__proto__$/.test(k)).map(([k, x]) => [k, clean(x)])); return typeof v === 'number' && !isFinite(v) ? 0 : v; }
