// Korean word splitter (no browser APIs; the data build uses it too).
// Each space-separated word (어절) becomes its stem plus the particles or endings attached to it:
// 학교에서 → 학교 + 에서, 갔어요 → 갔 (가다) + 어요, 학생이에요 → 학생 + 이에요 (이다).
// Dictionary forms are found by undoing conjugation, including the irregular verbs (ㅂ ㄷ ㅅ ㅎ 르 ㄹ).
import { split, join, isSyl, hasHangul, pronounce, romanSyllables } from './hangul.js';

// lexicon: word → [entry id, pos code, level (0 = none), short gloss]
// pos codes: n noun · p pronoun · u numeral · d dependent noun · v verb · a adjective · b adverb · m determiner
//            i interjection · j particle · e ending · x affix · o other
const NOUNISH = new Set(['n', 'p', 'u', 'd']);
const VERBISH = new Set(['v', 'a']);
export const POS_CLASS = { n: 'noun', p: 'noun', u: 'noun', d: 'noun', v: 'verb', a: 'adj', b: 'adverb', m: 'adj', i: 'other', j: 'particle', e: 'particle', x: 'other', o: 'other', c: 'particle' };

// first letters an ending can start with, after the stem (jamo for the ones that merge into the stem's last syllable)
const ENDSTART = /^(?:[ㅆㄴㄹㅁㅂ]|다|고|지|게|기|는|니|면|며|서|도|요|어|아|여|었|았|였|겠|시|세|셔|셨|습|은|을|음|으|자|려|러|거|든|잖|네|군|구|나|냐|래|대|라|더|던|죠|야|길|까|데|오|소|십|읍|되|듯|느|$)/;
const COPULA = /^(?:이(?=[에었야고지니라면며네세시셨던든나다죠군구요ㄴ])|입니|입시|인(?=[데가지]|$)|일(?=[까지게]|$)|임|예요|였|이었|이에요)/;
const COPULA_ELIDED = /^(?:예요|야|였|고|지만|지요|죠|라서|라고|라는|란|라면|면|니까|네요|세요|셨|시|던|든지|나요|ㄴ데|ㄹ까|ㅂ니다|ㅂ니까|다)$/;
// everyday particles; any other particle reading of a word ending is less likely than a verb ending
const COMMON_P = new Set('이 가 은 는 을 를 의 에 에서 에게 한테 께 께서 으로 로 와 과 하고 이랑 랑 도 만 까지 부터 보다 처럼 같이 마다 밖에 요 이나 나 이든지 든지 이라도 라도 조차 마저 뿐 들 씩 쯤 에는 에도 엔 에서는 에서도 에게는 한테는 으로는 로는 까지는 부터는 이야 야 이나마 대로 만큼 보다는 하고는 이라고 라고 이란 란 이며 며 에다가 에다'.split(' '));
// endings that are also particles or common word endings: no bonus for them
const COLLIDE = new Set(['는', '은', 'ㄴ', '을', 'ㄹ', '고', '서', '도', '요', '게', '기', '음', 'ㅁ', '지', '나', '니', '야', '아', '어', '여', '다', '자', '라', '며']);
// common contractions of a word + particle
const CONTRACT = { 난: ['나', '는'], 넌: ['너', '는'], 전: ['저', '는'], 날: ['나', '를'], 널: ['너', '를'], 절: ['저', '를'], 걸: ['것', '을'], 건: ['것', '은'], 뭘: ['뭐', '를'], 뭔: ['뭐', 'ㄴ'],
  이건: ['이거', 'ㄴ'], 그건: ['그거', 'ㄴ'], 저건: ['저거', 'ㄴ'], 이걸: ['이거', 'ㄹ'], 그걸: ['그거', 'ㄹ'], 저걸: ['저거', 'ㄹ'], 게: ['것', '이'], 그게: ['그것', '이'], 이게: ['이것', '이'], 저게: ['저것', '이'] };

/** lex: word → [id, pos, level, gloss]; particles: { particle: [id, gloss] } */
export function makeTokenizer(lex, particleList = {}) {
  const has = w => Object.prototype.hasOwnProperty.call(lex, w);
  const info = w => has(w) ? lex[w] : null;
  // graded words are far more common than ungraded homographs: 하지 is 하다 + 지, not 하지 "summer solstice"
  const lvBonus = e => (e && e[2] ? (8 - e[2]) * 2 : 0);
  const P = particleList;
  const isParticle = w => Object.prototype.hasOwnProperty.call(P, w);
  const ptok = w => ({ surface_form: w, basic_form: w, pos: 'particle', gloss: P[w]?.[1] || '', level: 0, id: P[w]?.[0] || 0, k: 'j' });

  // split a string fully into particles (fewest pieces)
  const pMemo = new Map();
  function particles(s) {
    if (!s) return [];
    if (pMemo.has(s)) return pMemo.get(s);
    let best = null;
    for (let n = Math.min(6, s.length); n >= 1; n--) {
      const head = s.slice(0, n); if (!isParticle(head)) continue;
      const tail = particles(s.slice(n)); if (tail === null) continue;
      if (!best || tail.length + 1 < best.length) best = [head, ...tail];
    }
    if (pMemo.size > 5000) pMemo.clear();
    pMemo.set(s, best); return best;
  }

  // possible dictionary forms of a conjugated word: [{ k: syllables of the stem as written, lemma, rest, irr }]
  function verbCandidates(e) {
    const S = [...e]; const out = [];
    for (let k = S.length; k >= 1; k--) {
      const pre = S.slice(0, k - 1).join(''), last = S[k - 1], rest = S.slice(k).join('');
      const p = split(last); if (!p) break;
      const [l, v, t] = p;
      const add = (stemLast, res, irr = 0, prefix = pre, merged = false) => {
        if (!stemLast || !ENDSTART.test(res)) return;
        const ft = split(stemLast)?.[2] || '';
        if (!irr && /^[으을은음]/.test(res) && (!ft || ft === 'ㄹ')) return; // 가으면, 들으면 (들다), 말을 (말다) are not Korean
        if (!irr && /^[ㄴㄹㅂ]/.test(res) && ft) return; // ㄴ/ㄹ/ㅂ endings join only vowel stems (irregular forms aside)
        out.push({ k, lemma: prefix + stemLast + '다', rest: res, irr, merged });
      };
      add(last, rest);
      if (t && 'ㄴㄹㅁㅂㅆ'.includes(t)) {
        add(join(l, v, ''), t + rest);
        if (t !== 'ㄹ') add(join(l, v, 'ㄹ'), t + rest, 1); // ㄹ verbs: 사는 → 살다, 압니다 → 알다
        add(join(l, v, 'ㅎ'), t + rest, 1); // ㅎ adjectives: 그런 → 그렇다
        if (v === 'ㅐ') { add(join(l, 'ㅓ', 'ㅎ'), t + rest, 1); add(join(l, 'ㅏ', 'ㅎ'), t + rest, 1); } // 그랬다 → 그렇다
      }
      if (!t || t === 'ㅆ') {
        const res = (t ? 'ㅆ' : '') + rest;
        // the 아/어 ending merged into the stem: the word can stop here (봐, 해, 고마워 = casual speech)
        if (l === 'ㅎ' && v === 'ㅐ') add('하', res, 0, pre, true); // 해요, 했어요 → 하다
        const C = { ㅘ: ['ㅗ'], ㅝ: ['ㅜ'], ㅙ: ['ㅚ'], ㅕ: ['ㅣ'], ㅓ: ['ㅡ', 'ㅓ'], ㅏ: ['ㅡ', 'ㅏ'], ㅐ: ['ㅐ', 'ㅏ'], ㅔ: ['ㅔ'], ㅖ: ['ㅖ'] }[v] || [];
        for (const nv of C) add(join(l, nv, ''), res, 0, pre, true); // 봐 → 보, 줘 → 주, 돼 → 되, 마셔 → 마시, 써 → 쓰, 바빠 → 바쁘
        if (v === 'ㅐ') { add(join(l, 'ㅓ', 'ㅎ'), res, 1, pre, true); add(join(l, 'ㅏ', 'ㅎ'), res, 1, pre, true); } // 그래 → 그렇다, 빨개 → 빨갛다
        if (k >= 2) {
          const q = split(S[k - 2]); const pre2 = S.slice(0, k - 2).join('');
          if (q && l === 'ㄹ' && (v === 'ㅏ' || v === 'ㅓ') && q[2] === 'ㄹ') add('르', res, 1, pre2 + join(q[0], q[1], ''), true); // 몰라 → 모르다
          if (q && l === 'ㅇ' && (v === 'ㅝ' || v === 'ㅘ') && !q[2]) add(join(q[0], q[1], 'ㅂ'), res, 1, pre2, true); // 추워 → 춥다, 도와 → 돕다
        }
      }
      if (k >= 2 && l === 'ㅇ' && v === 'ㅜ') { // 추운, 추우니, 추울 → 춥다
        const q = split(S[k - 2]); const pre2 = S.slice(0, k - 2).join('');
        if (q && !q[2]) add(join(q[0], q[1], 'ㅂ'), (t || '') + rest, 1, pre2);
      }
      if (t === 'ㄹ' && /^[어아으었았을은]/.test(rest)) add(join(l, v, 'ㄷ'), rest, 1); // 들어 → 듣다, 걸어 → 걷다
      if (!t && /^[아어으았었을은]/.test(rest)) add(join(l, v, 'ㅅ'), rest, 1); // 나아 → 낫다
      if (!t && /^[세시셔셨니는오]/.test(rest)) add(join(l, v, 'ㄹ'), rest, 1); // ㄹ dropped: 마세요 → 말다, 아니까 → 알다
    }
    return out;
  }

  /** One word (no spaces, Hangul only) → tokens */
  function word(e) {
    if (CONTRACT[e] && has(CONTRACT[e][0])) { const [n, pt] = CONTRACT[e]; return [{ ...tok(e, n, info(n)), note: pt }]; }
    let best = null; const consider = (score, toks) => { if (!best || score > best.score) best = { score, toks }; };
    const S = [...e];
    const ex = info(e);
    if (ex && ex[1] !== 'x') consider(S.length * 10 + lvBonus(ex) + 2, [tok(e, e, ex)]);
    else if (isParticle(e)) consider(S.length * 10, [ptok(e)]);
    // noun (or adverb …) + particles / copula
    for (let i = S.length - 1; i >= 1; i--) {
      const stem = S.slice(0, i).join(''), rest = S.slice(i).join(''); const si = info(stem);
      if (!si || si[1] === 'x' || VERBISH.has(si[1])) continue;
      const base = i * 10 + lvBonus(si) + 1;
      const ps = particles(rest);
      if (NOUNISH.has(si[1]) && COPULA.test(rest) && !(ps && ps.length === 1)) { consider(base + 0.5, [tok(stem, stem, si), cop(rest)]); continue; }
      if (NOUNISH.has(si[1]) && !split(S[i - 1])[2] && COPULA_ELIDED.test(rest)) consider(base - 2, [tok(stem, stem, si), cop(rest)]);
      if (ps) consider(base - ps.length * 0.2 - ps.filter(x => !COMMON_P.has(x)).length * 3 - (ps[0] === '아' || ps[0] === '야' ? 2 : 0) + (si[1] === 'p' ? 4 : 0), [tok(stem, stem, si), ...ps.map(ptok)]);
    }
    // conjugated verb or adjective
    for (const c of verbCandidates(e)) {
      const li = info(c.lemma); if (!li || !VERBISH.has(li[1])) continue;
      if (c.k === S.length && !c.rest && !c.merged) continue; // a bare stem is not a word
      const stemS = S.slice(0, c.k).join(''), restS = S.slice(c.k).join('');
      const toks = [tok(stemS, c.lemma, li)]; if (restS) toks.push(end(restS, c.rest)); else if (c.merged && !c.rest) toks[0].note = 'casual';
      const known = restS && ENDINGS.some(([m]) => m === c.rest) && !COLLIDE.has(c.rest);
      consider(c.k * 10 + lvBonus(li) - c.irr * 2 + (c.rest ? 1.5 : -3) + (known ? 4 : 0), toks);
    }
    // noun + 하다 / 되다 written without a dictionary entry for the verb (운동했어요)
    if (!best) for (let i = S.length - 1; i >= 1; i--) {
      const stem = S.slice(0, i).join(''); const si = info(stem); if (!si || !NOUNISH.has(si[1])) continue;
      const restW = S.slice(i).join('');
      const vc = verbCandidates(restW).find(c => c.lemma === '하다' || c.lemma === '되다');
      if (vc) { const toks = [tok(stem, stem, si), tok(S.slice(i, i + vc.k).join(''), vc.lemma, info(vc.lemma))]; if (vc.k < restW.length) toks.push(end(restW.slice(vc.k), vc.rest)); consider(i * 10, toks); break; }
    }
    if (best) return best.toks;
    // a name or new word + everyday particles: 톰은, 보스턴에
    for (let i = 1; i < S.length; i++) { const ps = particles(S.slice(i).join('')); if (ps && ps.every(x => COMMON_P.has(x))) return [{ surface_form: S.slice(0, i).join(''), basic_form: S.slice(0, i).join(''), pos: 'noun', gloss: '', level: 0, id: 0, k: 'n' }, ...ps.map(ptok)]; }
    // unknown: the longest known start, then the rest
    for (let i = S.length - 1; i >= 1; i--) { const stem = S.slice(0, i).join(''); const si = info(stem); if (si) return [tok(stem, stem, si), { surface_form: S.slice(i).join(''), basic_form: S.slice(i).join(''), pos: 'other', gloss: '', level: 0, id: 0 }]; }
    return [{ surface_form: e, basic_form: e, pos: 'noun', gloss: '', level: 0, id: 0 }];
  }
  const tok = (surface, base, e) => ({ surface_form: surface, basic_form: base, pos: POS_CLASS[e?.[1]] || 'other', gloss: e?.[3] || '', level: e?.[2] || 0, id: e?.[0] || 0, k: e?.[1] || '' });
  const cop = s => { const g = endingGloss(s.replace(/^이(?=.)/, '').replace(/^입/, 'ㅂ').replace(/^인/, 'ㄴ').replace(/^일/, 'ㄹ').replace(/^임/, 'ㅁ').replace(/^예/, '에').replace(/^였/, 'ㅆ')); return { surface_form: s, basic_form: '이다', pos: 'particle', gloss: 'is' + (g ? ' · ' + g : ''), level: 0, id: P['이다']?.[0] || 0, k: 'c' }; };
  const end = (surface, morph) => ({ surface_form: surface, basic_form: '-' + surface, pos: 'particle', gloss: endingGloss(morph), level: 0, id: 0, k: 'e' });

  /** Whole text → tokens (spaces, punctuation and Latin text kept as their own tokens, so joining surfaces gives the text back) */
  function tokenize(text) {
    const s = String(text); const out = [];
    for (const m of s.matchAll(/([가-힣]+)|([^가-힣]+)/g)) {
      if (m[2]) { out.push({ surface_form: m[2], basic_form: m[2], pos: /^[\s.,!?;:'"()\[\]{}…·~\-–—“”‘’「」『』%0-9]+$/.test(m[2]) ? 'punct' : 'latin', gloss: '', level: 0, id: 0 }); continue; }
      out.push(...word(m[1]));
    }
    return out;
  }
  return { tokenize, verbCandidates, particles };
}

/** Readings for the tokens of one text: romanization per syllable of the pronounced word, split back onto the tokens */
export function tokenReadings(tokens) {
  // group consecutive Hangul tokens into words, pronounce each word as a whole, hand out the syllables
  let i = 0;
  while (i < tokens.length) {
    if (!hasHangul(tokens[i].surface_form) || !isSyl(tokens[i].surface_form[0])) { tokens[i].reading = ''; i++; continue; }
    let j = i; let w = '';
    while (j < tokens.length && /^[가-힣]+$/.test(tokens[j].surface_form)) { w += tokens[j].surface_form; j++; }
    const syl = romanSyllables(pronounce(w, { tense: false }), w);
    let at = 0;
    for (let k = i; k < j; k++) { const n = [...tokens[k].surface_form].length; tokens[k].reading = syl.slice(at, at + n).join(' '); at += n; }
    i = j;
  }
  return tokens;
}

// ---------- what an ending means ----------
const ENDINGS = [
  ['었었', 'past perfect'], ['았었', 'past perfect'], ['ㅆ었', 'past perfect'],
  ['었', 'past'], ['았', 'past'], ['였', 'past'], ['ㅆ', 'past'], ['겠', 'will / probably'],
  ['으시', 'honorific'], ['시', 'honorific'], ['셨', 'honorific past'], ['으셨', 'honorific past'], ['으세요', 'please (polite)'], ['세요', 'please / polite honorific'], ['셔요', 'polite honorific'],
  ['습니까', 'formal question'], ['ㅂ니까', 'formal question'], ['습니다', 'formal polite'], ['ㅂ니다', 'formal polite'], ['읍시다', "let's (formal)"], ['ㅂ시다', "let's (formal)"], ['십시오', 'please (formal)'], ['으십시오', 'please (formal)'],
  ['을까요', 'shall we? / I wonder'], ['ㄹ까요', 'shall we? / I wonder'], ['을까', 'shall we? / I wonder'], ['ㄹ까', 'shall we? / I wonder'], ['을게요', 'I will (promise)'], ['ㄹ게요', 'I will (promise)'], ['을게', 'I will'], ['ㄹ게', 'I will'],
  ['을래요', 'want to / will you?'], ['ㄹ래요', 'want to / will you?'], ['을래', 'want to'], ['ㄹ래', 'want to'], ['잖아요', 'you know'], ['잖아', 'you know'],
  ['는데요', 'background (polite)'], ['은데요', 'background (polite)'], ['ㄴ데요', 'background (polite)'], ['는데', 'and / but (background)'], ['은데', 'and / but (background)'], ['ㄴ데', 'and / but (background)'], ['던데', 'I noticed…'],
  ['네요', 'oh, I see (polite)'], ['군요', 'I see (realisation)'], ['는군요', 'I see (realisation)'], ['구나', 'I see!'], ['는구나', 'I see!'], ['지요', 'right? (polite)'], ['죠', 'right? (polite)'],
  ['대요', 'they say'], ['래요', 'they say'], ['는대요', 'they say'], ['ㄴ대요', 'they say'], ['다고', 'that … (quote)'], ['는다고', 'that … (quote)'], ['ㄴ다고', 'that … (quote)'], ['라고', 'that … (quote)'], ['냐고', 'whether … (quoted question)'], ['자고', "let's … (quote)"],
  ['어요', 'polite'], ['아요', 'polite'], ['여요', 'polite'], ['에요', 'polite'], ['요', 'polite'],
  ['어서', 'so / and then'], ['아서', 'so / and then'], ['여서', 'so / and then'], ['라서', 'so (because it is)'], ['서', 'so / and then'],
  ['으니까', 'because'], ['니까', 'because'], ['으니', 'because / when'], ['니', 'because / when'], ['으면서', 'while'], ['면서', 'while'], ['으면', 'if / when'], ['면', 'if / when'], ['으려고', 'in order to'], ['려고', 'in order to'], ['으려면', 'if you want to'], ['려면', 'if you want to'], ['으러', 'to (go to do)'], ['러', 'to (go to do)'],
  ['어야', 'must / only if'], ['아야', 'must / only if'], ['여야', 'must / only if'], ['어도', 'even if'], ['아도', 'even if'], ['여도', 'even if'], ['더라도', 'even if'], ['다가', 'while … then'], ['거나', 'or'], ['든지', 'whether / any'], ['도록', 'so that'], ['자마자', 'as soon as'], ['느라고', 'because (busy doing)'], ['느라', 'because (busy doing)'],
  ['지만', 'but'], ['고', 'and'], ['으며', 'and'], ['며', 'and'], ['게', '-ly / so that'], ['기', '-ing (noun form)'], ['음', '-ing (noun form)'], ['ㅁ', '-ing (noun form)'], ['지', '(not) / right?'],
  ['는', 'that / which (now)'], ['은', 'that / which (done)'], ['ㄴ', 'that / which'], ['을', 'that will / to'], ['ㄹ', 'that will / to'], ['던', 'that used to'],
  ['자', "let's"], ['어라', 'do it! (command)'], ['아라', 'do it! (command)'], ['라', 'do it! / it is'], ['냐', 'question (casual)'], ['니', 'question (casual)'], ['나요', 'question (soft)'], ['나', 'question (soft) / or'], ['는가', 'question (written)'], ['은가', 'question (written)'], ['ㄴ가', 'question (written)'],
  ['는다', 'plain statement'], ['ㄴ다', 'plain statement'], ['다', 'plain statement / dictionary form'], ['어', 'casual'], ['아', 'casual'], ['여', 'casual'], ['야', 'casual / it is'], ['오', 'formal'],
];
ENDINGS.sort((a, b) => b[0].length - a[0].length);
/** '었어요' → 'past · polite', 'ㅂ니다' → 'formal polite' */
export function endingGloss(s) {
  s = String(s || ''); const out = [];
  for (let guard = 0; s && guard < 6; guard++) {
    const hit = ENDINGS.find(([m]) => s.startsWith(m));
    if (!hit) break;
    if (!out.includes(hit[1])) out.push(hit[1]);
    s = s.slice(hit[0].length);
  }
  return out.join(' · ');
}
