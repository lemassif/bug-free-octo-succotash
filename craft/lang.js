/* ChanceCraft: words in seven languages. Missing words fall back to English. */
import { TABLE } from './words.js';
export const LANGS = [['en', 'English'], ['es', 'Español'], ['fr', 'Français'], ['pt', 'Português'], ['de', 'Deutsch'], ['ja', '日本語'], ['zh', '中文']];
const idx = { es: 1, fr: 2, pt: 3, de: 4, ja: 5, zh: 6 }, map = new Map(TABLE.map(r => [r[0], r])); let cur = 'en';
export const lang = () => cur; export function setLang(v) { const n = (navigator.language || 'en').slice(0, 2).toLowerCase(); cur = LANGS.some(l => l[0] === v) ? v : LANGS.some(l => l[0] === n) ? n : 'en'; }
export const missing = new Set();
export function T(s, v) { const r = map.get(s); if (!r) missing.add(s); let o = cur !== 'en' && r && r[idx[cur]] || s; if (v) for (const k in v) o = o.split('{' + k + '}').join(v[k]); return o; }
/* reading aloud uses the voice built into the device */
let on = null; export function hush() { try { speechSynthesis.cancel(); } catch (e) {} } export function say(t) { try { hush(); on = new SpeechSynthesisUtterance(String(t).replace(/([A-Z]{2,})/g, m => m[0] + m.slice(1).toLowerCase())); on.lang = { en: 'en-US', es: 'es-ES', fr: 'fr-FR', pt: 'pt-BR', de: 'de-DE', ja: 'ja-JP', zh: 'zh-CN' }[cur]; on.rate = .92; on.pitch = 1.1; speechSynthesis.speak(on); } catch (e) {} }
