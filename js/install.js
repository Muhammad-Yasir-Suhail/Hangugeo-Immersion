// Builds the premade curriculum decks (Hangul → TOPIK 1 → TOPIK 6) from the bundled data.
import { LEVELS, lvName } from './levels.js';
import { put, kv, setKv, flush } from './store.js';
import { fetchJSON } from './util.js';
import { getOrCreateDeck, invalidate } from './sched.js';
import { addNote, commitBulk, ensureNotetypes } from './notes.js';
import { CONSONANTS, VOWELS, HINTS } from './content/kana.js';
import { GRAMMAR, plain, blanked, highlighted } from './content/grammar.js';
import { alignFurigana } from './lang.js';
import { join, romanize } from './hangul.js';

export const ROOT = '한국어';
export const INSTALL_VERSION = 1;
const levelBase = L => 10000 + (L - 1) * 1000000;
export const deckName = (L, part) => `${ROOT}::${lvName(L)}::${part}`;
export const HANJA_FROM = 3; // Hanja decks start at TOPIK 3

const bracket = (word, reading) => alignFurigana(word, reading).map(([t, r]) => r ? `${t}[${r}]` : t).join('').trim();

export function isInstalled() { return kv('installed', 0) >= INSTALL_VERSION; }

// Hangul deck: every letter, then the basic syllable blocks, then common blocks with a final consonant
function hangulItems() {
  const out = [];
  for (const [c, name, rom, how, grp] of CONSONANTS) out.push({ Syllable: c, Roman: `${rom} (${name})`, Group: grp === 'tense' ? 'Tense consonant' : grp === 'aspirated' ? 'Aspirated consonant' : 'Consonant', Hint: `${how}${HINTS[c] ? ' · ' + HINTS[c] : ''}`, Char: join(c, 'ㅏ', ''), tag: 'consonant' });
  for (const [v, rom, how, grp] of VOWELS) out.push({ Syllable: v, Roman: rom, Group: grp === 'w' ? 'Combined vowel' : grp === 'y' ? 'Y-vowel' : 'Vowel', Hint: `${how}${HINTS[v] ? ' · ' + HINTS[v] : ''}`, Char: join('ㅇ', v, ''), tag: 'vowel' });
  const BC = ['ㄱ', 'ㄴ', 'ㄷ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅅ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'], BV = ['ㅏ', 'ㅓ', 'ㅗ', 'ㅜ', 'ㅡ', 'ㅣ', 'ㅐ', 'ㅔ', 'ㅑ', 'ㅕ', 'ㅛ', 'ㅠ'];
  for (const v of BV) for (const c of BC) { const s = join(c, v, ''); out.push({ Syllable: s, Roman: romanize(s), Group: 'Syllable', Hint: `${c} + ${v}`, Char: s, tag: 'syllable' }); }
  for (const c of ['ㄲ', 'ㄸ', 'ㅃ', 'ㅆ', 'ㅉ']) for (const v of ['ㅏ', 'ㅓ', 'ㅗ', 'ㅜ', 'ㅣ']) { const s = join(c, v, ''); out.push({ Syllable: s, Roman: romanize(s), Group: 'Tense syllable', Hint: `${c} + ${v}`, Char: s, tag: 'syllable' }); }
  for (const s of '한 국 말 밥 산 강 물 집 책 옷 꽃 밖 닭 값 앉 읽 많 없 삶 젊 맛 멋 낮 밭 앞 부엌 좋 잎 곳 빛'.split(' ')) out.push({ Syllable: s, Roman: romanize(s), Group: 'Final consonant (받침)', Hint: 'Final consonants have only 7 sounds: k n t l m p ng', Char: s, tag: 'batchim' });
  return out;
}

export async function installPremade(progress = () => {}) {
  ensureNotetypes();
  put('dconf', { id: 1, name: 'Default', newPerDay: 9999, revPerDay: 9999, learnSteps: [1, 10], relearnSteps: [10], retention: 0.9, maxIvl: 36500, leechThreshold: 8, leechAction: 'tag', burySiblings: true, newOrder: 'due', newMix: 'mix', autoplay: true });
  put('dconf', { id: 2, name: 'Core path (daily limits)', newPerDay: 25, revPerDay: 500, learnSteps: [1, 10], relearnSteps: [10], retention: 0.9, maxIvl: 36500, leechThreshold: 8, leechAction: 'tag', burySiblings: true, newOrder: 'due', newMix: 'mix', autoplay: true });
  put('dconf', { id: 3, name: 'Mining', newPerDay: 15, revPerDay: 500, learnSteps: [1, 10], relearnSteps: [10], retention: 0.9, maxIvl: 36500, leechThreshold: 8, leechAction: 'tag', burySiblings: true, newOrder: 'due', newMix: 'mix', autoplay: true });
  const root = getOrCreateDeck(ROOT, 1); root.conf = 2; root.desc = 'The complete path from zero to TOPIK 6. Study this deck daily — new cards arrive in curriculum order: Hangul first, then vocabulary → grammar → listening/speaking for each TOPIK level, with Hanja from TOPIK 3.'; put('decks', root);
  const mining = getOrCreateDeck(`${ROOT}::Mining`, 3); mining.desc = 'Sentences you mine from dramas, video and reading.'; put('decks', mining);

  progress('Loading data…', 2);
  const [vocab, kanji, examples, vex, ur] = await Promise.all([fetchJSON('data/vocab.json'), fetchJSON('data/kanji.json'), fetchJSON('data/examples.json'), fetchJSON('data/vocab-examples.json'), fetchJSON('data/urdu.json')]);
  const bulk = { notes: [], cards: [] };

  // ---- Hangul ----
  progress('Hangul…', 10);
  let pos = 1;
  const dh = getOrCreateDeck(`${ROOT}::0 Hangul`, 1).id;
  for (const { tag, ...f } of hangulItems()) addNote('nt-kana', f, dh, ['hangul', tag], { pos: pos++, bulk });

  // ---- Per level ----
  const kanjiByLevel = new Map(LEVELS.map(L => [L, kanji.filter(k => k.j === L).sort((a, b) => (a.f || 9999) - (b.f || 9999))]));
  const vocabSeen = new Set();
  const vocabByLevel = new Map(LEVELS.map(L => [L, []]));
  for (const v of vocab) { const key = v[1] + '|' + v[6]; if (vocabSeen.has(key)) continue; vocabSeen.add(key); vocabByLevel.get(v[4])?.push(v); }
  // Hanja example words from the vocabulary list (words whose Hanja spelling contains the character)
  const wordsWithHanja = new Map();
  for (const v of vocab) if (v[6]) for (const ch of new Set(v[6])) { const a = wordsWithHanja.get(ch) || []; if (a.length < 4 && !a.some(x => x[1] === v[1])) { a.push(v); wordsWithHanja.set(ch, a); } }

  let step = 0;
  for (const L of LEVELS) {
    progress(`${lvName(L)} decks…`, 15 + step++ * 12);
    const base = levelBase(L), span = 900000;
    const dk = L >= HANJA_FROM ? getOrCreateDeck(deckName(L, '1 Hanja')).id : 0;
    const dv = getOrCreateDeck(deckName(L, '2 Vocabulary')).id, dg = getOrCreateDeck(deckName(L, '3 Grammar')).id;
    const dl = getOrCreateDeck(deckName(L, '4 Listening')).id, ds = getOrCreateDeck(deckName(L, '5 Speaking')).id, dw = dk ? getOrCreateDeck(deckName(L, '6 Hanja writing')).id : 0;
    // Hanja
    if (dk) {
      const ks = kanjiByLevel.get(L);
      ks.forEach((k, i) => {
        const ex = (wordsWithHanja.get(k.c) || []).map(v => `${bracket(v[1], v[2])} <span class="muted">${v[6]}</span> — ${v[3].split('; ').slice(0, 2).join('; ')}`).join('<br>');
        addNote('nt-kanji', { Hanja: k.c, Meaning: k.m.slice(0, 3).join(', '), Sound: k.on.join(', '), Roman: (k.r || []).join(', '), Strokes: String(k.s), Level: lvName(L), Examples: ex, Components: (k.cp || []).join(' ') },
          dk, ['hanja', `topik${L}`], { pos: base + Math.floor(i / ks.length * span), deckFor: ord => ord === 1 ? dw : dk, bulk });
      });
    }
    // Vocabulary, in frequency order
    const vs = vocabByLevel.get(L);
    vs.forEach((v, i) => {
      const [seq, word, rom, gloss, , pos2, hanja] = v;
      addNote('nt-vocab', { Word: word, Reading: rom.replace(/ /g, ''), Furigana: bracket(word, rom), Meaning: gloss, POS: pos2 || '', Hanja: hanja || '', ...vocabSentence(seq, vex, ur), Level: lvName(L) },
        dv, ['vocab', `topik${L}`], { pos: base + Math.floor(i / vs.length * span) + 1, deckFor: ord => ord === 1 ? dl : dv, bulk });
    });
    // Grammar
    const gs = GRAMMAR.filter(g => g.lv === L);
    gs.forEach((g, i) => {
      addNote('nt-grammar', { ...grammarFields(g), Level: lvName(L) },
        dg, ['grammar', `topik${L}`, g.id], { pos: base + Math.floor((i + 0.5) / gs.length * span), bulk });
    });
    // Sentences for listening + shadowing (prefer ones with an Urdu translation; one per keyword)
    const max = L <= 2 ? 14 : L <= 4 ? 22 : 32;
    const sents = examples.filter(e => e[4] === L && e[0].length >= 4 && e[0].length <= max && e[1]).sort((a, b) => !!ur[b[0]] - !!ur[a[0]] || a[0].length - b[0].length);
    const chosen = []; const seenKey = new Set(), seenText = new Set();
    for (const e of sents) { if (chosen.length >= 300) break; const t = e[0].replace(/[\s.!?]/g, ''); if (seenKey.has(e[3]) || seenText.has(t)) continue; seenKey.add(e[3]); seenText.add(t); chosen.push(e); }
    chosen.sort((a, b) => a[0].length - b[0].length);
    chosen.forEach((e, i) => {
      addNote('nt-sentence', { Sentence: e[0], Meaning: e[1], MeaningUrdu: ur[e[0]] || '', Keyword: e[3], Level: lvName(L) }, dl, ['sentence', `topik${L}`],
        { pos: base + Math.floor((0.15 + 0.85 * i / chosen.length) * span) + 2, deckFor: ord => ord === 1 ? ds : dl, bulk });
    });
  }
  progress('Saving cards…', 92);
  commitBulk(bulk);
  setKv('installed', INSTALL_VERSION);
  setKv('dataVersion', DATA_VERSION);
  await flush();
  invalidate();
  progress('Done', 100);
  return bulk.cards.length;
}

// ---------- content helpers shared by install and upgrade ----------
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export function vocabSentence(seq, vex, ur) {
  const s = vex[seq];
  return { Sentence: s?.[0] || '', SentenceMeaning: s?.[1] || '', SentenceUrdu: (s && ur[s[0]]) || '' };
}
export function grammarFields(g) {
  const [ko, en, urdu] = g.ex[0];
  const more = g.ex.slice(1).map(([j, e, u]) => `<span class="jph">${highlighted(j)}</span><br><span class="muted">${esc(e)}</span>${u ? `<div class="ur" lang="ur" dir="rtl">${esc(u)}</div>` : ''}`).join('<br>');
  return { Pattern: g.p, Meaning: g.m, Formation: g.f, Explanation: g.e, Question: blanked(ko), Answer: plain(ko), Sentence: `<span class="jph">${highlighted(ko)}</span>`, SentenceMeaning: en, SentenceUrdu: urdu || '', More: more };
}

// ---------- upgrades for collections installed by an older version ----------
export const DATA_VERSION = 1;
export async function upgradeContent() { setKv('dataVersion', DATA_VERSION); await flush(); return 0; }
