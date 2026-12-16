// Converts tools/raw/* into compact JSON under data/. Run after fetch-data.mjs, fetch-tatoeba.py and parse-krdict.mjs.
// Sources: 한국어기초사전 KRDict (National Institute of Korean Language, CC BY-SA 2.0 KR), Tatoeba (CC BY 2.0 FR),
// Make Me a Hanzi dictionary + Hanzi Writer stroke data (Arphic Public License) for Hanja.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { romanSyllables, pronounce, isSyl } from '../js/hangul.js';
import { makeTokenizer } from '../js/ko-tok.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const raw = p => path.join(root, 'tools', 'raw', p);
const out = path.join(root, 'data');
mkdirSync(path.join(out, 'strokes'), { recursive: true });
const write = (f, o) => { const s = JSON.stringify(o); writeFileSync(path.join(out, f), s); console.log(f, (s.length / 1e6).toFixed(2) + 'MB'); };
const HAN = /[㐀-鿿豈-﫿]/;
const ALLHAN = /^[㐀-鿿豈-﫿]+$/;
const HANGUL_WORD = /^[가-힣]+$/;

const kr = JSON.parse(readFileSync(raw('krdict.json'), 'utf8'));
const POS = { 명사: ['n', 'noun'], 대명사: ['p', 'pronoun'], 수사: ['u', 'numeral'], '의존 명사': ['d', 'dependent noun'], 동사: ['v', 'verb'], '보조 동사': ['v', 'auxiliary verb'],
  형용사: ['a', 'adjective'], '보조 형용사': ['a', 'auxiliary adjective'], 부사: ['b', 'adverb'], 관형사: ['m', 'determiner'], 감탄사: ['i', 'interjection'], 조사: ['j', 'particle'],
  어미: ['e', 'ending'], 접사: ['x', 'affix'], '품사 없음': ['o', ''], '': ['o', ''] };
const GRADE = { 초급: 1, 중급: 3, 고급: 5 };
// short glosses for particles (KRDict gives only their romanisation as the English headword)
const PARTICLE_EN = { 이: 'subject marker', 가: 'subject marker', 은: 'topic marker (as for)', 는: 'topic marker (as for)', 을: 'object marker', 를: 'object marker', 의: "'s (possessive)", 에: 'at / to / in (place, time)',
  에서: 'at / in (where it happens); from', 에게: 'to (a person)', 한테: 'to (a person, spoken)', 께: 'to (honorific)', 께서: 'subject marker (honorific)', 에게서: 'from (a person)', 한테서: 'from (a person)', 으로: 'to / toward; by means of', 로: 'to / toward; by means of',
  와: 'and / with', 과: 'and / with', 하고: 'and / with (spoken)', 이랑: 'and / with (casual)', 랑: 'and / with (casual)', 도: 'also / too / even', 만: 'only', 까지: 'until / up to', 부터: 'from (starting)', 보다: 'than', 처럼: 'like', 같이: 'like / together with',
  마다: 'every', 밖에: 'only (with a negative)', 요: 'polite marker', 이나: 'or / as many as', 나: 'or', 이든지: 'any / whichever', 든지: 'any / whichever', 이라도: 'even (if it is)', 라도: 'even (if it is)', 조차: 'even', 마저: 'even (the last)', 뿐: 'only',
  야: 'hey (calling a friend)', 아: 'hey (calling a friend)', 이야: 'as for (emphasis)', 이다: 'is / am / are (copula)', 에다가: 'on / to (adding)', 에다: 'on / to (adding)', 으로서: 'as (a role)', 로서: 'as (a role)', 으로써: 'with / by means of', 로써: 'with / by means of',
  이라고: '(quoting a word)', 라고: '(quoting)', 대로: 'according to / as', 만큼: 'as much as', 이며: 'and', 며: 'and', 들: '(plural)', 씩: 'each / apiece', 쯤: 'about / around', 에는: 'at / in (topic)', 에도: 'also at / in', 엔: 'at / in (topic)', 서: 'from / at (short for 에서)' };

// ---------- group KRDict entries by headword ----------
// particles live in their own list (은 the particle, -은 the ending and 은 "silver" are different words)
const byWord = new Map(); const particleEntries = new Map();
for (const e of kr) {
  if (e.unit !== '단어' && e.unit !== '') continue;
  const w = e.w.replace(/\d+$/, '');
  if (!w || /\s/.test(w)) continue;
  if (e.pos === '조사') { const l = particleEntries.get(w) || []; l.push(e); particleEntries.set(w, l); continue; }
  const list = byWord.get(w) || []; list.push(e); byWord.set(w, list);
}
// which homograph is "the" word: the graded one, then (for equal grades) function words over nouns, then the best documented
const PRI = { 대명사: 4, 관형사: 3, 부사: 3, 동사: 2, 형용사: 2, '의존 명사': 2, 수사: 2, 감탄사: 1, 명사: 1 };
const PREF = { 저: '대명사', 그: '관형사', 이: '관형사', 수: '의존 명사', 것: '의존 명사', 거: '의존 명사', 데: '의존 명사', 줄: '의존 명사', 적: '의존 명사', 때: '명사', 안: '부사', 못: '부사', 다: '부사', 잘: '부사', 더: '부사', 좀: '부사', 또: '부사', 정말: '부사', 진짜: '부사', 같이: '부사', 제일: '부사', 말: '명사', 눈: '명사', 날: '명사' };
const score = (e, w) => (PREF[w] === e.pos ? 1000 : 0) + (GRADE[e.lv] ? 100 - GRADE[e.lv] * 5 : 0) + (PRI[e.pos] || 0) * 3 + Math.min(20, e.senses.reduce((n, s) => n + s.ex.length, 0)) / 10 + (e.senses[0]?.en ? 5 : 0) - (e.h > 1 ? e.h : 0);
for (const [w, list] of byWord) list.sort((a, b) => score(b, w) - score(a, w));
for (const [w, list] of particleEntries) list.sort((a, b) => score(b, w) - score(a, w));

// KRDict's English headword for grammatical words is often just the romanisation ("sipda"): use these instead
const WORD_EN = { 싶다: 'want to (after -고)', 않다: 'not (after -지)', 있다: 'be; exist; have', 없다: 'not be; not have', 주다: 'give; do for someone', 보다: 'see; look; try (after -아/어)', 하다: 'do', 되다: 'become; be done',
  말다: "stop; don't (after -지)", 버리다: 'throw away; end up (after -아/어)', 놓다: 'put; leave', 두다: 'put; keep', 계시다: 'be (honorific)', 드리다: 'give (honorific)', 오다: 'come', 가다: 'go', 이: 'this', 그: 'that', 저: 'I (humble)', 것: 'thing; the one', 거: 'thing (spoken)', 수: 'way (can: -ㄹ 수 있다)' };
const looksRomanised = (en, w) => /^[a-z' -]+$/.test(en) && en.replace(/[\s'-]/g, '') === romanSyllables(pronounce(w.replace(/^-/, ''), { tense: false }), w.replace(/^-/, '')).join('').replace(/-/g, '');
const shortGloss = (e, w) => {
  const pos = POS[e.pos]?.[0];
  if (pos === 'j' && PARTICLE_EN[w]) return PARTICLE_EN[w];
  if (WORD_EN[w]) return WORD_EN[w];
  const en = e.senses.map(s => s.en).filter(Boolean);
  if (!en.length) return '';
  if (looksRomanised(en[0], w) && e.senses[0].enDef) { const d = e.senses[0].enDef.replace(/^An? (auxiliary )?(verb|adjective|noun|word) (that is )?used (when|to|in|for|after|before|as)\s*/i, '').replace(/\.$/, ''); return d.length > 50 ? d.slice(0, 47).replace(/\s+\S*$/, '') + '…' : d; }
  if (pos === 'j' || pos === 'e') { const d = e.senses[0].enDef.replace(/^An? (sentence-final |connective |postpositional |transformative |pre-final |noun-modifier )?(ending|particle) (that is )?used (when|to|in|for|after|before|as)\s*/i, '').replace(/\.$/, ''); return d.length > 60 ? d.slice(0, 57).replace(/\s+\S*$/, '') + '…' : d; }
  // first meaning of the first two senses: 찍다 → "stamp; take (a photo)"
  const firsts = [...new Set(en.slice(0, 2).map(x => x.split(/;\s*/)[0]))];
  return (firsts.length > 1 ? firsts : en[0].split(/;\s*/).slice(0, 2)).join('; ');
};
const readingOf = (w, pron) => {
  const p = (pron || '').replace(/ː/g, '').replace(/[\/\s].*$/, '');
  const ok = p && [...p].length === [...w].length && [...p].every(isSyl);
  return romanSyllables(ok ? p : pronounce(w, { tense: false }), w).join(' ');
};

// ---------- lexicon (first pass, coarse levels) and the tokenizer ----------
const lex = {};
for (const [w, list] of byWord) {
  const e = list[0]; const pc = POS[e.pos]?.[0] || 'o';
  if (pc === 'e' || !HANGUL_WORD.test(w)) continue;
  lex[w] = [e.id, pc, GRADE[e.lv] || 0, shortGloss(e, w)];
}
const particles = {};
for (const [w, list] of particleEntries) if (/^[\uac00-\ud7a3ㄴㄹ]+$/.test(w)) particles[w] = [list[0].id, shortGloss(list[0], w)];
let tk = makeTokenizer(lex, particles);

// ---------- word frequency: Tatoeba + KRDict example sentences ----------
const tsv = f => readFileSync(raw('tatoeba/' + f), 'utf8').split('\n').filter(Boolean).map(l => l.split('\t'));
const ko = new Map(tsv('kor_sentences.tsv').map(([id, , t]) => [id, t?.trim()]));
const corpus = [...ko.values()];
for (const e of kr) for (const s of e.senses) for (const x of s.ex) if (x[0] === '문장' || x[0] === '대화') corpus.push(...x.slice(1));
const freq = new Map();
// counted per dictionary entry, so 이다 the copula does not count for 이다 "to carry on the head"
const idOf = new Map(Object.entries(lex).map(([w, x]) => [x[0], w]));
for (const s of corpus) for (const t of tk.tokenize(s)) if (t.id && t.k !== 'j' && t.k !== 'c' && idOf.get(t.id) === t.basic_form) freq.set(t.basic_form, (freq.get(t.basic_form) || 0) + 1);
console.log('corpus sentences', corpus.length);

// ---------- TOPIK levels: each KRDict grade split in two by frequency ----------
const levelOf = new Map();
for (const g of ['초급', '중급', '고급']) {
  const words = [...byWord].filter(([w, l]) => l[0].lv === g && lex[w]).map(([w]) => w).sort((a, b) => (freq.get(b) || 0) - (freq.get(a) || 0));
  // one-syllable advanced words are mostly homographs of common forms; their counts are unreliable
  const oneSyl = w => [...w.replace(/다$/, '')].length === 1 || w.length === 1;
  words.forEach((w, i) => levelOf.set(w, GRADE[g] + (i < words.length / 2 && !(g === '고급' && oneSyl(w)) ? 0 : 1)));
}
for (const [w, L] of levelOf) lex[w][2] = L;
tk = makeTokenizer(lex, particles);

// ---------- dictionary ----------
const entries = [];
for (const [w, list] of [...byWord, ...particleEntries]) for (const e of list) {
  const senses = e.senses.filter(s => s.en || s.def).slice(0, 8).map((s, i) => [i === 0 ? POS[e.pos]?.[1] || '' : '', s.en || '', s.note ? 'note' : '', s.enDef || '', s.def || '']);
  if (!senses.length) continue;
  const origin = ALLHAN.test(e.origin) ? e.origin : '';
  const lv = list[0] === e && byWord.get(w) === list ? (levelOf.get(w) || 0) : 0;
  entries.push([e.id, origin ? `${w}|${origin}` : w, readingOf(w, e.pron[0]), senses, lv ? 1 : 0, lv, (e.pron[0] || '').replace(/ː/g, ''), e.origin && !origin ? e.origin : '', freq.get(w) || 0]);
}
const rank = e => (e[5] ? e[5] * 1e6 : 9e6) - Math.min(e[8], 999999);
entries.sort((a, b) => rank(a) - rank(b));
const eById = new Map(entries.map(e => [e[0], e]));
write('dict.json', { tags: {}, e: entries.map(e => e.slice(0, 8)) });
write('lexicon.json', { w: lex, p: particles });

// ---------- vocabulary: [entry id, word, romanization, gloss, level, part of speech, hanja, pronunciation] ----------
const vocab = []; const v1Word = w => w;
for (const [w, L] of [...levelOf].sort((a, b) => a[1] - b[1] || (freq.get(b[0]) || 0) - (freq.get(a[0]) || 0))) {
  const e = byWord.get(w)[0]; const de = eById.get(e.id);
  if (!de || POS[e.pos]?.[0] === 'x') continue;
  const sg = shortGloss(e, v1Word(w));
  const gloss = looksRomanised(e.senses[0]?.en || '', w) || WORD_EN[w] ? sg : e.senses.map(s => s.en).filter(Boolean).slice(0, 2).join('; ').split(/;\s*/).slice(0, 3).join('; ');
  if (!gloss) continue;
  vocab.push([e.id, w, de[2], gloss, L, POS[e.pos]?.[1] || '', ALLHAN.test(e.origin) ? e.origin : '', (e.pron[0] || '').replace(/ː/g, '')]);
}
write('vocab.json', vocab);
const vocabOf = new Map(vocab.map(v => [v[1], v]));

// ---------- KRDict example sentences of the TOPIK words: { entryId: [[sentence…], [dialogue lines]] } ----------
const wex = {};
for (const v of vocab) {
  const e = byWord.get(v[1])[0]; const sents = [], dlg = [];
  for (const s of e.senses.slice(0, 2)) for (const x of s.ex) { if (x[0] === '문장' && sents.length < 3 && x[1].length <= 60) sents.push(x[1]); if (x[0] === '대화' && !dlg.length && x.length >= 3) dlg.push(...x.slice(1, 3)); }
  if (sents.length || dlg.length) wex[v[0]] = [sents, dlg];
}
write('word-examples.json', wex);

// ---------- Hanja (Sino-Korean characters) ----------
const mmah = new Map(readFileSync(raw('makemeahanzi-dictionary.txt'), 'utf8').split('\n').filter(Boolean).map(l => { const j = JSON.parse(l); return [j.character, j]; }));
const han = new Map(); // char → { eum: Map, words: [], lv, f }
for (const v of vocab) {
  const h = v[6]; if (!h || [...h].length !== [...v[1]].length) continue;
  [...h].forEach((c, i) => {
    const x = han.get(c) || { eum: new Map(), words: [], lv: 9, f: 0 }; han.set(c, x);
    const syl = [...v[1]][i]; x.eum.set(syl, (x.eum.get(syl) || 0) + 1);
    if (x.words.length < 8) x.words.push(v[0]);
    x.lv = Math.min(x.lv, v[4]); x.f += 1 + Math.log1p(freq.get(v[1]) || 0);
  });
}
const strokeFile = ch => raw(`hwd/package/${ch}.json`);
const strokesOf = ch => { if (!existsSync(strokeFile(ch))) return null; const j = JSON.parse(readFileSync(strokeFile(ch), 'utf8')); const k = 109 / 1024;
  return j.medians.map(m => 'M' + m.map(([x, y]) => `${(x * k).toFixed(1)},${((900 - y) * k).toFixed(1)}`).join('L')); };
const shards = Array.from({ length: 64 }, () => ({})); let nStroke = 0;
const addStrokes = ch => { const sh = shards[ch.codePointAt(0) % 64]; if (sh[ch]) return sh[ch]; const s = strokesOf(ch); if (s) { sh[ch] = s; nStroke++; } return s; };
const hanList = [...han].filter(([c, x]) => mmah.has(c) && existsSync(strokeFile(c)) && x.words.length >= 2).sort((a, b) => b[1].f - a[1].f).slice(0, 1800);
const kOut = hanList.map(([c, x], i) => {
  const m = mmah.get(c) || {};
  const st = addStrokes(c);
  const comps = [...String(m.decomposition || '')].filter(ch => HAN.test(ch) && ch !== c).slice(0, 6);
  const eum = [...x.eum].sort((a, b) => b[1] - a[1]).map(([s]) => s);
  // Hanja are taught from intermediate level: level 1–2 characters go to the TOPIK 3 deck
  return { c, t: '', m: (m.definition || '').split(/;\s*/).filter(Boolean).slice(0, 5), on: eum.slice(0, 3), r: eum.slice(0, 3).map(s => romanSyllables(s)[0]), kun: [], na: [], s: st ? st.length : 0, g: 0, f: i + 1,
    j: Math.max(3, Math.min(6, x.lv)), rad: m.radical || '', cp: comps, et: m.etymology ? [m.etymology.type, m.etymology.hint || '', m.etymology.phonetic || '', m.etymology.semantic || ''] : null, v: x.words };
});
for (const k of kOut) for (const c of k.cp) addStrokes(c);
write('kanji.json', kOut);
shards.forEach((s, i) => writeFileSync(path.join(out, 'strokes', `${i}.json`), JSON.stringify(s)));
console.log('hanja', kOut.length, 'strokes', nStroke);

// ---------- example sentences (Tatoeba): [korean, english, keyword entry id, keyword, TOPIK level] ----------
const enIds = new Set(); const links = [];
for (const [a, b] of tsv('kor-eng_links.tsv')) if (ko.has(a)) { links.push([a, b]); enIds.add(b); }
const en = new Map(); for (const line of readFileSync(raw('tatoeba/eng_sentences.tsv'), 'utf8').split('\n')) { const i = line.indexOf('\t'); const id = line.slice(0, i); if (enIds.has(id)) en.set(id, line.slice(line.indexOf('\t', i + 1) + 1).trim()); }
const seen = new Set(); const examples = [];
const CONTENT = new Set(['noun', 'verb', 'adj', 'adverb']);
for (const [a, b] of links) {
  const k = ko.get(a), e = en.get(b); if (!k || !e || seen.has(k) || k.length > 60 || !/[가-힣]/.test(k)) continue;
  seen.add(k);
  const words = tk.tokenize(k).filter(t => CONTENT.has(t.pos) && t.id);
  const lv = Math.max(1, ...words.map(t => levelOf.get(t.basic_form) || (eById.get(t.id) ? 6 : 1)));
  const key = words.filter(t => levelOf.get(t.basic_form)).sort((x, y) => (levelOf.get(y.basic_form) - levelOf.get(x.basic_form)) || y.basic_form.length - x.basic_form.length)[0] || words[0];
  examples.push([k, e, key ? (vocabOf.get(key.basic_form)?.[0] || key.id) : 0, key?.basic_form || '', lv]);
}
examples.sort((x, y) => x[4] - y[4] || x[0].length - y[0].length);
write('examples.json', examples);

// one example sentence per TOPIK word: { entryId: [korean, english] } (Tatoeba with English first, then KRDict)
const vex = {}; const byLemma = new Map();
for (const ex of examples) for (const t of tk.tokenize(ex[0])) { if (!levelOf.has(t.basic_form)) continue; const a = byLemma.get(t.basic_form) || []; if (a.length < 4 && !a.includes(ex)) { a.push(ex); byLemma.set(t.basic_form, a); } }
let fromKr = 0;
for (const v of vocab) {
  const list = byLemma.get(v[1]) || []; const c = list.filter(x => x[4] <= Math.max(v[4] + 1, 2)).sort((x, y) => x[0].length - y[0].length)[0] || list[0];
  if (c) vex[v[0]] = [c[0], c[1]];
  else if (wex[v[0]]?.[0]?.[0]) { vex[v[0]] = [wex[v[0]][0][0], '']; fromKr++; }
}
write('vocab-examples.json', vex);
if (!existsSync(path.join(out, 'urdu.json'))) write('urdu.json', {});
console.log('entries', entries.length, 'vocab', vocab.length, 'levels', [1, 2, 3, 4, 5, 6].map(L => vocab.filter(v => v[4] === L).length).join('/'), 'hanja', kOut.length, 'examples', examples.length, 'word examples', Object.keys(vex).length, '(KRDict only', fromKr + ')');
