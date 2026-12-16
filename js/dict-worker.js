// Dictionary web worker (module): loads KRDict (compact) once and answers lookups by Hangul (also conjugated
// forms: 갔어요 → 가다), Hanja, romanization (spaces and hyphens ignored) and English.
import { makeTokenizer } from './ko-tok.js';
let E = null, forms = null, sortedForms = null, tags = {}, tk = null;
const key = s => String(s).toLowerCase().replace(/[\s'’·-]+/g, '');
const ready = Promise.all([fetch('../data/dict.json').then(r => r.json()), fetch('../data/lexicon.json').then(r => r.json())]).then(([d, lx]) => {
  E = d.e; tags = d.tags; forms = new Map();
  tk = makeTokenizer(lx.w, lx.p);
  const add = (f, i) => { if (!f) return; let a = forms.get(f); if (!a) forms.set(f, a = []); if (!a.includes(i)) a.push(i); };
  E.forEach((e, i) => {
    for (const k of e[1].split('|')) { add(k, i); if (k.startsWith('-')) add(k.slice(1), i); }
    add(key(e[2]), i);
  });
  sortedForms = [...forms.keys()].sort();
});
// entry: [id, "word|hanja", romanization, senses [[pos, english, misc, english definition, korean definition]], graded, level, pronunciation, origin]
const obj = i => { const e = E[i]; const [w, h] = e[1].split('|'); return { id: e[0], k: h ? [w, h] : [w], r: [e[2]], pron: e[6] || '', origin: e[7] || '', s: e[3].map(([pos, g, misc, info, ko]) => ({ pos: pos ? pos.split(',').map(x => x.trim()) : [], g, misc: misc ? misc.split(',') : [], info, ko })), common: !!e[4], jlpt: e[5] }; };
const rank = i => { const e = E[i]; return (e[5] ? 20 - e[5] : 0) + e[4] * 10; };
const isGram = i => { const e = E[i]; return e[1].startsWith('-') || /particle|ending/.test(e[3][0]?.[0] || ''); };
function exact(w, limit = 20) {
  // "~은": a particle or ending in a sentence; its grammar entries come first
  const gram = w.startsWith('~'); if (gram) w = w.slice(1);
  const a = forms.get(w) || forms.get(key(w)) || [];
  return [...a].sort((x, y) => (gram ? isGram(y) - isGram(x) : 0) || rank(y) - rank(x)).slice(0, limit);
}
function prefix(p, limit) {
  let lo = 0, hi = sortedForms.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (sortedForms[m] < p) lo = m + 1; else hi = m; }
  const out = new Set();
  for (let i = lo; i < sortedForms.length && sortedForms[i].startsWith(p) && out.size < limit * 4; i++) for (const x of forms.get(sortedForms[i])) out.add(x);
  return [...out].sort((x, y) => rank(y) - rank(x) || E[x][1].length - E[y][1].length).slice(0, limit);
}
function english(q, limit) {
  const ql = q.toLowerCase().trim(); if (!ql) return [];
  const re = new RegExp(`(^|[;( ])(to )?${ql.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[;) ,])`, 'i');
  const hits = [];
  for (let i = 0; i < E.length; i++) {
    const ss = E[i][3]; let score = -1;
    for (let j = 0; j < ss.length; j++) {
      const g = String(ss[j][1] || '').toLowerCase();
      if (g === ql || g === 'to ' + ql) { score = Math.max(score, 100 - j * 5); break; }
      if (g.split(/;\s*/).some(x => x === ql || x === 'to ' + ql)) score = Math.max(score, 80 - j * 5);
      else if (re.test(g)) score = Math.max(score, 40 - j * 5);
    }
    if (score >= 0) hits.push([i, score + rank(i)]);
  }
  return hits.sort((a, b) => b[1] - a[1]).slice(0, limit).map(h => h[0]);
}
/** Dictionary form of the first word of a Hangul text: 먹었어요 → 먹다 */
function deinflect(text) {
  const t = tk.tokenize(text).filter(x => x.pos !== 'punct');
  return t.length ? t[0] : null;
}
function scan(text, limit = 8) {
  // the dictionary form of the word here, else the longest dictionary string starting here
  const t = deinflect(text);
  if (t && t.basic_form !== t.surface_form && forms.get(t.basic_form)?.length) return { len: t.surface_form.length, ids: exact(t.basic_form, limit) };
  for (let len = Math.min(10, text.length); len > 1; len--) { const s = text.slice(0, len); if (forms.get(s)?.length) return { len, ids: exact(s, limit) }; }
  if (t && forms.get(t.basic_form)?.length) return { len: t.surface_form.length, ids: exact(t.basic_form, limit) };
  if (forms.get(text[0])?.length) return { len: 1, ids: exact(text[0], limit) };
  return { len: 0, ids: [] };
}
const looksLatin = q => /^[a-zA-Z'\s-]+$/.test(q);
onmessage = async ({ data: { id, op, q, limit = 30 } }) => {
  await ready;
  let res;
  try {
    if (op === 'lookup') { let ids = exact(q, limit); if (!ids.length && /[가-힣]/.test(q) && !q.startsWith('~')) { const t = deinflect(q); if (t) ids = exact(t.basic_form, limit); } res = ids.map(obj); }
    else if (op === 'scan') { const s = scan(q, limit); res = { len: s.len, entries: s.ids.map(obj) }; }
    else if (op === 'byId') { const set = new Set(q); res = []; for (let i = 0; i < E.length && res.length < set.size; i++) if (set.has(E[i][0])) res.push(obj(i)); }
    else if (op === 'tags') res = tags;
    else if (op === 'deinflect') res = tk.tokenize(q);
    else if (op === 'search') {
      const ids = new Set();
      if (!looksLatin(q)) {
        for (const x of exact(q, limit)) ids.add(x);
        if (/[가-힣]/.test(q)) { const t = deinflect(q); if (t && t.basic_form !== q) for (const x of exact(t.basic_form, 8)) ids.add(x); }
        for (const x of prefix(q, limit)) ids.add(x);
      } else {
        const k = key(q);
        for (const x of exact(k, 12)) ids.add(x);
        for (const x of english(q, limit)) ids.add(x);
        if (ids.size < limit) for (const x of prefix(k, 10)) ids.add(x);
      }
      res = [...ids].slice(0, limit).map(obj);
    }
  } catch (e) { res = { error: String(e) }; }
  postMessage({ id, res });
};
