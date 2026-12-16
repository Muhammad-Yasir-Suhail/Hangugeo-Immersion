// Hangul helpers shared by the app and the data build (no browser APIs here).
// Syllable ⇄ jamo, the standard pronunciation rules (표준 발음법: liaison, ㅎ rules, aspiration, final-consonant
// neutralisation, nasalisation, ㄹ assimilation, palatalisation, tensing) and Revised Romanization of the result.

export const LEAD = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
export const VOWEL = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
export const TAIL = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
const S0 = 0xac00, S1 = 0xd7a3;
export const isSyl = c => { const n = String(c).charCodeAt(0); return n >= S0 && n <= S1; };
export const HANGUL_RE = /[가-힣ㄱ-ㆎᄀ-ᇿ]/;
export const hasHangul = s => HANGUL_RE.test(String(s));
/** '한' → ['ㅎ', 'ㅏ', 'ㄴ'] (tail '' when none); non-syllables → null */
export function split(c) {
  if (!isSyl(c)) return null;
  const n = c.charCodeAt(0) - S0;
  return [LEAD[Math.floor(n / 588)], VOWEL[Math.floor((n % 588) / 28)], TAIL[n % 28]];
}
export function join(l, v, t = '') {
  const li = LEAD.indexOf(l), vi = VOWEL.indexOf(v), ti = TAIL.indexOf(t || '');
  if (li < 0 || vi < 0 || ti < 0) return null;
  return String.fromCharCode(S0 + li * 588 + vi * 28 + ti);
}
/** A syllable with its final consonant replaced ('' removes it) */
export const withTail = (c, t) => { const p = split(c); return p ? join(p[0], p[1], t) : c; };
export const tailOf = c => split(c)?.[2] || '';
/** Does the word end in a final consonant? (for 은/는, 이/가, 을/를, 으로/로 …) */
export const hasBatchim = w => { const c = [...String(w)].reverse().find(isSyl); return !!c && !!tailOf(c); };
export const endsInL = w => { const c = [...String(w)].reverse().find(isSyl); return !!c && tailOf(c) === 'ㄹ'; };

// compatibility jamo → full decomposition, for comparing answers letter by letter
const DOUBLE_V = { ㅘ: 'ㅗㅏ', ㅙ: 'ㅗㅐ', ㅚ: 'ㅗㅣ', ㅝ: 'ㅜㅓ', ㅞ: 'ㅜㅔ', ㅟ: 'ㅜㅣ', ㅢ: 'ㅡㅣ' };
const DOUBLE_T = { ㄳ: 'ㄱㅅ', ㄵ: 'ㄴㅈ', ㄶ: 'ㄴㅎ', ㄺ: 'ㄹㄱ', ㄻ: 'ㄹㅁ', ㄼ: 'ㄹㅂ', ㄽ: 'ㄹㅅ', ㄾ: 'ㄹㅌ', ㄿ: 'ㄹㅍ', ㅀ: 'ㄹㅎ', ㅄ: 'ㅂㅅ' };
/** '한국' → 'ㅎㅏㄴㄱㅜㄱ' (compound vowels and double finals split too) */
export const jamo = s => [...String(s)].map(c => { const p = split(c); if (!p) return c; return p[0] + (DOUBLE_V[p[1]] || p[1]) + (DOUBLE_T[p[2]] || p[2]); }).join('');

// ---------- pronunciation ----------
const TENSE = { ㄱ: 'ㄲ', ㄷ: 'ㄸ', ㅂ: 'ㅃ', ㅅ: 'ㅆ', ㅈ: 'ㅉ' };
const ASP = { ㄱ: 'ㅋ', ㄷ: 'ㅌ', ㅂ: 'ㅍ', ㅈ: 'ㅊ' };
// final consonant when the next sound is not a vowel (7 representative sounds)
const NEUTRAL = { ㄱ: 'ㄱ', ㄲ: 'ㄱ', ㅋ: 'ㄱ', ㄳ: 'ㄱ', ㄺ: 'ㄱ', ㄴ: 'ㄴ', ㄵ: 'ㄴ', ㄶ: 'ㄴ', ㄷ: 'ㄷ', ㅅ: 'ㄷ', ㅆ: 'ㄷ', ㅈ: 'ㄷ', ㅊ: 'ㄷ', ㅌ: 'ㄷ', ㅎ: 'ㄷ',
  ㄹ: 'ㄹ', ㄼ: 'ㄹ', ㄽ: 'ㄹ', ㄾ: 'ㄹ', ㅀ: 'ㄹ', ㅁ: 'ㅁ', ㄻ: 'ㅁ', ㅂ: 'ㅂ', ㅍ: 'ㅂ', ㄿ: 'ㅂ', ㅄ: 'ㅂ', ㅇ: 'ㅇ' };
// a double final before a vowel: [stays, moves]
const DSPLIT = { ㄳ: ['ㄱ', 'ㅆ'], ㄵ: ['ㄴ', 'ㅈ'], ㄺ: ['ㄹ', 'ㄱ'], ㄻ: ['ㄹ', 'ㅁ'], ㄼ: ['ㄹ', 'ㅂ'], ㄽ: ['ㄹ', 'ㅆ'], ㄾ: ['ㄹ', 'ㅌ'], ㄿ: ['ㄹ', 'ㅍ'], ㅄ: ['ㅂ', 'ㅆ'] };

/**
 * Spelling → pronounced syllables, word by word (spaces kept). '한국어를' → '한구거를', '먹는' → '멍는',
 * '좋다' → '조타', '같이' → '가치', '신라' → '실라'. tense: also write tensed consonants ('학교' → '학꾜').
 */
export function pronounce(text, { tense = true } = {}) {
  return String(text).split(/(\s+)/).map(w => (/\s/.test(w) || !hasHangul(w)) ? w : pronounceWord(w, tense)).join('');
}
function pronounceWord(w, tense) {
  const chars = [...w];
  const s = chars.map(c => { const p = split(c); return p ? { l: p[0], v: p[1], t: p[2] } : { raw: c }; });
  const nextOf = i => (s[i + 1] && !s[i + 1].raw ? s[i + 1] : null);
  // 1. ㅎ rules, aspiration and liaison (before the final is simplified)
  for (let i = 0; i < s.length; i++) {
    const a = s[i], b = nextOf(i); if (a.raw || !a.t || !b) continue;
    const t = a.t;
    if (b.l === 'ㅇ') {
      if (t === 'ㅇ') continue;
      if (t === 'ㅎ') { a.t = ''; continue; }
      if (t === 'ㄶ') { a.t = ''; b.l = 'ㄴ'; continue; }
      if (t === 'ㅀ') { a.t = ''; b.l = 'ㄹ'; continue; }
      if (DSPLIT[t]) { a.t = DSPLIT[t][0]; b.l = DSPLIT[t][1]; continue; }
      let m = t;
      if (b.v === 'ㅣ' && (t === 'ㄷ' || t === 'ㅌ')) m = t === 'ㄷ' ? 'ㅈ' : 'ㅊ'; // 같이 → 가치, 굳이 → 구지
      a.t = ''; b.l = m; continue;
    }
    if (b.l === 'ㅎ') {
      const f = { ㄱ: 'ㄱ', ㄺ: 'ㄱ', ㄷ: 'ㄷ', ㅅ: 'ㄷ', ㅈ: 'ㅈ', ㅊ: 'ㄷ', ㅌ: 'ㄷ', ㅂ: 'ㅂ', ㄼ: 'ㅂ', ㄵ: 'ㅈ' }[t];
      if (f) { a.t = t === 'ㄺ' || t === 'ㄼ' ? 'ㄹ' : t === 'ㄵ' ? 'ㄴ' : ''; b.l = ASP[f]; if (f === 'ㄷ' && b.v === 'ㅣ') b.l = 'ㅊ'; continue; } // 축하 → 추카, 좋다는… 맏형 → 마텽, 닫히다 → 다치다
    }
    if (t === 'ㅎ' || t === 'ㄶ' || t === 'ㅀ') {
      const rest = t === 'ㅎ' ? '' : t === 'ㄶ' ? 'ㄴ' : 'ㄹ';
      if (ASP[b.l] && b.l !== 'ㅂ') { a.t = rest; b.l = ASP[b.l]; continue; } // 좋다 → 조타, 많고 → 만코
      if (b.l === 'ㅅ') { a.t = rest; b.l = 'ㅆ'; continue; } // 좋습니다 → 조씀니다
      if (b.l === 'ㄴ') { a.t = t === 'ㅀ' ? 'ㄹ' : 'ㄴ'; if (t === 'ㅀ') b.l = 'ㄹ'; continue; } // 놓는 → 논는, 않는 → 안는
    }
  }
  // 2. tensing after an obstruent final (uses the spelled final, before neutralising)
  if (tense) for (let i = 0; i < s.length; i++) {
    const a = s[i], b = nextOf(i); if (a.raw || !a.t || !b) continue;
    const n = NEUTRAL[a.t];
    if ((n === 'ㄱ' || n === 'ㄷ' || n === 'ㅂ') && TENSE[b.l]) b.l = TENSE[b.l];
    else if ((a.t === 'ㄼ' || a.t === 'ㄾ') && TENSE[b.l]) b.l = TENSE[b.l]; // 넓게 → 널께
  }
  // 3. neutralise finals
  for (let i = 0; i < s.length; i++) {
    const a = s[i]; if (a.raw || !a.t) continue;
    const b = nextOf(i);
    if (a.t === 'ㄺ' && b && (b.l === 'ㄱ' || b.l === 'ㄲ')) { a.t = 'ㄹ'; continue; } // 읽고 → 일꼬
    if (a.t === 'ㄼ' && i > 0 && chars.slice(0, i + 1).join('').endsWith('밟')) { a.t = 'ㅂ'; continue; }
    a.t = NEUTRAL[a.t] || a.t;
  }
  // 4. nasalisation and ㄹ assimilation
  for (let i = 0; i < s.length; i++) {
    const a = s[i], b = nextOf(i); if (a.raw || !a.t || !b) continue;
    if (b.l === 'ㄹ') {
      if (a.t === 'ㄴ') { a.t = 'ㄹ'; continue; } // 신라 → 실라, 연락 → 열락
      if (a.t === 'ㄹ') continue;
      b.l = 'ㄴ'; // 심리 → 심니, 종로 → 종노
      if (a.t === 'ㄱ') a.t = 'ㅇ'; else if (a.t === 'ㄷ') a.t = 'ㄴ'; else if (a.t === 'ㅂ') a.t = 'ㅁ'; // 국립 → 궁닙
      continue;
    }
    if (b.l === 'ㄴ' && a.t === 'ㄹ') { b.l = 'ㄹ'; continue; } // 설날 → 설랄
    if (b.l === 'ㄴ' || b.l === 'ㅁ') { if (a.t === 'ㄱ') a.t = 'ㅇ'; else if (a.t === 'ㄷ') a.t = 'ㄴ'; else if (a.t === 'ㅂ') a.t = 'ㅁ'; } // 합니다 → 함니다, 먹는 → 멍는
  }
  return s.map(x => x.raw ?? join(x.l, x.v, x.t)).join('');
}

// ---------- Revised Romanization ----------
const R_LEAD = { ㄱ: 'g', ㄲ: 'kk', ㄴ: 'n', ㄷ: 'd', ㄸ: 'tt', ㄹ: 'r', ㅁ: 'm', ㅂ: 'b', ㅃ: 'pp', ㅅ: 's', ㅆ: 'ss', ㅇ: '', ㅈ: 'j', ㅉ: 'jj', ㅊ: 'ch', ㅋ: 'k', ㅌ: 't', ㅍ: 'p', ㅎ: 'h' };
const R_VOWEL = { ㅏ: 'a', ㅐ: 'ae', ㅑ: 'ya', ㅒ: 'yae', ㅓ: 'eo', ㅔ: 'e', ㅕ: 'yeo', ㅖ: 'ye', ㅗ: 'o', ㅘ: 'wa', ㅙ: 'wae', ㅚ: 'oe', ㅛ: 'yo', ㅜ: 'u', ㅝ: 'wo', ㅞ: 'we', ㅟ: 'wi', ㅠ: 'yu', ㅡ: 'eu', ㅢ: 'ui', ㅣ: 'i' };
const R_TAIL = { '': '', ㄱ: 'k', ㄴ: 'n', ㄷ: 't', ㄹ: 'l', ㅁ: 'm', ㅂ: 'p', ㅇ: 'ng', ㄲ: 'k', ㅋ: 'k', ㅅ: 't', ㅆ: 't', ㅈ: 't', ㅊ: 't', ㅌ: 't', ㅎ: 't', ㅍ: 'p' };
const UNTENSE = { ㄲ: 'ㄱ', ㄸ: 'ㄷ', ㅃ: 'ㅂ', ㅆ: 'ㅅ', ㅉ: 'ㅈ' };
export const romanizeLetter = j => R_LEAD[j] ?? R_VOWEL[j] ?? R_TAIL[j] ?? '';
export { R_LEAD, R_VOWEL, R_TAIL };

/**
 * Revised Romanization, one string per syllable, of the pronounced form: '한국어' → ['han', 'gu', 'geo'].
 * Tensing is not written (RR rule): '학교' → ['hak', 'gyo']. Non-Hangul characters give ''.
 * spelled: the original spelling, so tensed consonants it did not have are written plain.
 */
export function romanSyllables(pron, spelled = pron) {
  const p = [...String(pron)], sp = [...String(spelled)];
  const out = [];
  for (let i = 0; i < p.length; i++) {
    const x = split(p[i]); if (!x) { out.push(''); continue; }
    let [l, v, t] = x;
    const o = split(sp[i] || '');
    if (UNTENSE[l] && o && o[0] !== l) {
      // a spelled ㅆ/ㄲ final moved onto this syllable stays double (맛있어요 → masisseoyo, 밖에 → bakke)
      const pt = sp[i - 1] ? split(sp[i - 1])?.[2] : '';
      if (!(o[0] === 'ㅇ' && (pt === l))) l = UNTENSE[l];
    }
    const prev = i > 0 ? split(p[i - 1]) : null;
    let lead = R_LEAD[l];
    if (l === 'ㄹ' && prev && prev[2] === 'ㄹ') lead = 'l';
    out.push(lead + R_VOWEL[v] + (R_TAIL[t] ?? ''));
  }
  return out;
}
/** Romanization of text as it is pronounced: '한국어를 배워요' → 'hangugeoreul baewoyo' */
export function romanize(text, { sep = '' } = {}) {
  return String(text).split(/(\s+)/).map(w => {
    if (/\s/.test(w) || !hasHangul(w)) return w;
    const syl = romanSyllables(pronounce(w, { tense: false }), w);
    return [...w].map((c, i) => syl[i] || (isSyl(c) ? '' : c)).join(sep).replace(/(^-|-$)/g, '');
  }).join('');
}
/** Pronunciation in Hangul, as dictionaries show it: '[한구거]' style, without brackets */
export const pronunciation = w => pronounce(w, { tense: true });

// ---------- typing Hangul with English keys (standard 2-set / 두벌식 layout) ----------
export const KEYMAP = { r: 'ㄱ', R: 'ㄲ', s: 'ㄴ', e: 'ㄷ', E: 'ㄸ', f: 'ㄹ', a: 'ㅁ', q: 'ㅂ', Q: 'ㅃ', t: 'ㅅ', T: 'ㅆ', d: 'ㅇ', w: 'ㅈ', W: 'ㅉ', c: 'ㅊ', z: 'ㅋ', x: 'ㅌ', v: 'ㅍ', g: 'ㅎ',
  k: 'ㅏ', o: 'ㅐ', i: 'ㅑ', O: 'ㅒ', j: 'ㅓ', p: 'ㅔ', u: 'ㅕ', P: 'ㅖ', h: 'ㅗ', y: 'ㅛ', n: 'ㅜ', b: 'ㅠ', m: 'ㅡ', l: 'ㅣ' };
for (const k of 'ASDFGHJKLZXCVBNMIUY') if (!KEYMAP[k]) KEYMAP[k] = KEYMAP[k.toLowerCase()];
const CV = { ㅗㅏ: 'ㅘ', ㅗㅐ: 'ㅙ', ㅗㅣ: 'ㅚ', ㅜㅓ: 'ㅝ', ㅜㅔ: 'ㅞ', ㅜㅣ: 'ㅟ', ㅡㅣ: 'ㅢ' };
const CT = { ㄱㅅ: 'ㄳ', ㄴㅈ: 'ㄵ', ㄴㅎ: 'ㄶ', ㄹㄱ: 'ㄺ', ㄹㅁ: 'ㄻ', ㄹㅂ: 'ㄼ', ㄹㅅ: 'ㄽ', ㄹㅌ: 'ㄾ', ㄹㅍ: 'ㄿ', ㄹㅎ: 'ㅀ', ㅂㅅ: 'ㅄ' };
const SPLIT_T = Object.fromEntries(Object.entries(CT).map(([a, b]) => [b, [a[0], a[1]]]));
const isV = j => 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'.includes(j);
const CAN_TAIL = j => 'ㄱㄲㄴㄷㄹㅁㅂㅅㅆㅇㅈㅊㅋㅌㅍㅎ'.includes(j);
/** Compose a jamo sequence into syllables: ['ㅎ','ㅏ','ㄴ','ㄱ','ㅜ','ㄱ'] → '한국' */
export function composeJamo(js) {
  let out = ''; let L = '', V = '', T = '';
  const flush = () => { if (L && V) out += join(L, V, T); else out += L + V + T; L = V = T = ''; };
  for (const j of js) {
    if (!/[ㄱ-ㅣ]/.test(j)) { flush(); out += j; continue; }
    if (isV(j)) {
      if (L && !V) { V = j; continue; }
      if (L && V && !T && CV[V + j]) { V = CV[V + j]; continue; }
      if (L && V && T) { // the final consonant moves to the new syllable: 한 + ㅏ → 하나
        let keep = '', move = T; if (SPLIT_T[T]) [keep, move] = SPLIT_T[T];
        T = keep; flush(); L = move; V = j; continue;
      }
      if (!L && V && CV[V + j]) { V = CV[V + j]; continue; }
      flush(); V = j; continue;
    }
    if (!L) { flush(); L = j; continue; }
    if (L && !V) { flush(); L = j; continue; }
    if (!T && CAN_TAIL(j)) { T = j; continue; }
    if (T && CT[T + j]) { T = CT[T + j]; continue; }
    flush(); L = j;
  }
  flush();
  return out;
}
/** 'dkssudgktpdy' → '안녕하세요' (Latin letters typed on the 2-set layout; other text kept) */
export const keysToHangul = s => {
  const parts = String(s).split(/([^a-zA-Z]+)/);
  return parts.map(p => /^[a-zA-Z]+$/.test(p) ? composeJamo([...p].map(c => KEYMAP[c] || c)) : p).join('');
};
