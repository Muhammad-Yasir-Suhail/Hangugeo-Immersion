// Hangul: consonants, vowels, the syllable chart, final consonants (batchim), sound-change rules and
// pronunciation tips (original text). Romanization is the Revised Romanization of Korean.
import { join } from '../hangul.js';

// [letter, name, romanization, how to say it, group]
export const CONSONANTS = [
  ['ㄱ', '기역', 'g/k', 'like k in "skin": no puff of air; between vowels it sounds like a soft g', 'basic'],
  ['ㄴ', '니은', 'n', 'n as in "no"', 'basic'],
  ['ㄷ', '디귿', 'd/t', 'like t in "stop": no puff; between vowels a soft d', 'basic'],
  ['ㄹ', '리을', 'r/l', 'a light tap (like tt in American "butter") between vowels; l at the end of a syllable', 'basic'],
  ['ㅁ', '미음', 'm', 'm as in "me"', 'basic'],
  ['ㅂ', '비읍', 'b/p', 'like p in "spin": no puff; between vowels a soft b', 'basic'],
  ['ㅅ', '시옷', 's', 's as in "sun"; before ㅣ and y-vowels it is "sh" (시 = shi)', 'basic'],
  ['ㅇ', '이응', '— / ng', 'silent at the start of a syllable (a placeholder); ng as in "sing" at the end', 'basic'],
  ['ㅈ', '지읒', 'j', 'like j in "jam" but softer, no puff', 'basic'],
  ['ㅊ', '치읓', 'ch', 'ch as in "church", with a strong puff of air', 'aspirated'],
  ['ㅋ', '키읔', 'k', 'k as in "kite", with a strong puff', 'aspirated'],
  ['ㅌ', '티읕', 't', 't as in "top", with a strong puff', 'aspirated'],
  ['ㅍ', '피읖', 'p', 'p as in "pie", with a strong puff', 'aspirated'],
  ['ㅎ', '히읗', 'h', 'h as in "hat"; often weak or silent between vowels', 'basic'],
  ['ㄲ', '쌍기역', 'kk', 'tense k: tighten the throat, no air at all, like k in "sky" said sharply', 'tense'],
  ['ㄸ', '쌍디귿', 'tt', 'tense t: tight and sharp, no puff', 'tense'],
  ['ㅃ', '쌍비읍', 'pp', 'tense p: tight lips, no puff', 'tense'],
  ['ㅆ', '쌍시옷', 'ss', 'tense s: a sharp, hissing s', 'tense'],
  ['ㅉ', '쌍지읒', 'jj', 'tense j: like "tz" said tightly', 'tense'],
];
// [letter, romanization, how to say it, group]
export const VOWELS = [
  ['ㅏ', 'a', 'a as in "father"', 'basic'], ['ㅓ', 'eo', 'an open "aw" / "uh" with relaxed lips, as in "up" said deep', 'basic'],
  ['ㅗ', 'o', 'o as in "go", lips rounded, no glide', 'basic'], ['ㅜ', 'u', 'oo as in "moon"', 'basic'],
  ['ㅡ', 'eu', 'say "oo" while smiling flat: lips spread, tongue back', 'basic'], ['ㅣ', 'i', 'ee as in "see"', 'basic'],
  ['ㅐ', 'ae', 'e as in "bed" (in Seoul speech the same as ㅔ)', 'basic'], ['ㅔ', 'e', 'e as in "bed"', 'basic'],
  ['ㅑ', 'ya', 'ya as in "yard"', 'y'], ['ㅕ', 'yeo', 'y + ㅓ, as in "young"', 'y'], ['ㅛ', 'yo', 'yo as in "yoga"', 'y'], ['ㅠ', 'yu', 'you', 'y'],
  ['ㅒ', 'yae', 'ye as in "yes"', 'y'], ['ㅖ', 'ye', 'ye as in "yes"', 'y'],
  ['ㅘ', 'wa', 'wa as in "water"', 'w'], ['ㅙ', 'wae', 'we as in "wet"', 'w'], ['ㅚ', 'oe', 'we as in "wet" (ㅚ, ㅙ and ㅞ sound almost the same)', 'w'],
  ['ㅝ', 'wo', 'wo as in "wonder"', 'w'], ['ㅞ', 'we', 'we as in "wet"', 'w'], ['ㅟ', 'wi', 'wee as in "week"', 'w'],
  ['ㅢ', 'ui', 'eu + i in one go; often just i, and e when it means "of" (의)', 'w'],
];
const L = ['ㄱ', 'ㄴ', 'ㄷ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅅ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ', 'ㄲ', 'ㄸ', 'ㅃ', 'ㅆ', 'ㅉ'];
const V = ['ㅏ', 'ㅑ', 'ㅓ', 'ㅕ', 'ㅗ', 'ㅛ', 'ㅜ', 'ㅠ', 'ㅡ', 'ㅣ', 'ㅐ', 'ㅔ'];
/** The syllable chart: every consonant with the 12 main vowels: [consonant, [syllables]] */
export const TABLE = L.map(c => [c, V.map(v => join(c, v, ''))]);
export const CHART_VOWELS = V;
export const SYLLABLES = TABLE.flatMap(([, list]) => list);

// Final consonants: the 7 sounds a syllable can end in. [sound, letters written, example word, meaning]
export const BATCHIM = [
  ['k', 'ㄱ ㅋ ㄲ (ㄳ ㄺ)', '부엌', 'kitchen'], ['n', 'ㄴ (ㄵ ㄶ)', '산', 'mountain'], ['t', 'ㄷ ㅌ ㅅ ㅆ ㅈ ㅊ ㅎ', '옷', 'clothes'],
  ['l', 'ㄹ (ㄼ ㄽ ㄾ ㅀ)', '물', 'water'], ['m', 'ㅁ (ㄻ)', '밤', 'night; chestnut'], ['p', 'ㅂ ㅍ (ㅄ ㄿ)', '앞', 'front'], ['ng', 'ㅇ', '강', 'river'],
];

// Sound-change rules, with an example whose spoken form the app works out ([title, explanation, example, meaning])
export const RULES = [
  ['Linking (연음)', 'A final consonant moves to the next syllable when that one starts with the silent ㅇ.', '한국어', 'Korean language'],
  ['Linking a double final', 'With two final letters, the second one moves over.', '읽어요', '(I) read'],
  ['Nasalisation (비음화)', 'ㄱ/ㄷ/ㅂ sounds become ㅇ/ㄴ/ㅁ before ㄴ or ㅁ.', '합니다', 'do (formal)'],
  ['Nasalisation of ㄹ', 'ㄹ after ㅁ or ㅇ is said as ㄴ.', '종로', 'Jongno (in Seoul)'],
  ['ㄹ + ㄴ (유음화)', 'ㄴ next to ㄹ becomes ㄹ.', '신라', 'Silla (old kingdom)'],
  ['Aspiration (격음화)', 'ㅎ next to ㄱ/ㄷ/ㅂ/ㅈ makes them ㅋ/ㅌ/ㅍ/ㅊ.', '좋다', 'is good'],
  ['Silent ㅎ', 'ㅎ at the end of a syllable before a vowel is dropped.', '좋아요', 'is good (polite)'],
  ['Tensing (경음화)', 'After a ㄱ/ㄷ/ㅂ sound, the next ㄱ/ㄷ/ㅂ/ㅅ/ㅈ becomes tense.', '학교', 'school'],
  ['Palatalisation (구개음화)', 'ㄷ/ㅌ before 이 become ㅈ/ㅊ.', '같이', 'together'],
  ['Final sound rule', 'At the end of a word, every final is said as one of 7 sounds.', '꽃', 'flower'],
];

// Lax / tense / aspirated sets: [lax, tense, aspirated] words that differ only in that sound
export const TRIPLETS = [
  [['불', 'fire'], ['뿔', 'horn'], ['풀', 'grass']],
  [['달', 'moon'], ['딸', 'daughter'], ['탈', 'mask']],
  [['자다', 'to sleep'], ['짜다', 'salty'], ['차다', 'to kick; cold']],
  [['개', 'dog'], ['깨', 'sesame'], ['캐다', 'to dig']],
  [['방', 'room'], ['빵', 'bread'], ['팡', 'pop! (sound)']],
  [['살', 'flesh'], ['쌀', 'rice'], null],
  [['사다', 'to buy'], ['싸다', 'cheap'], null],
  [['도', 'also; degree'], ['또', 'again'], ['토', 'Saturday (short)']],
];
// Vowel pairs learners mix up: [a, b]
export const VOWEL_PAIRS = [[['어', 'eo'], ['오', 'o']], [['으', 'eu'], ['우', 'u']], [['여', 'yeo'], ['요', 'yo']], [['서', 'seo'], ['소', 'so']], [['거기', 'there'], ['고기', 'meat']], [['너', 'you'], ['노', 'oar']]];

// Memory hooks for each letter (original)
export const HINTS = {
  'ㄱ': 'ㄱ looks like the back of the tongue touching the soft palate (a gun shape).', 'ㄴ': 'ㄴ is the tongue tip touching behind the upper teeth (a nose shape).',
  'ㅁ': 'ㅁ is a closed mouth: a box for the lips.', 'ㅅ': 'ㅅ is a tooth: s is made against the teeth.', 'ㅇ': 'ㅇ is an open throat: silent at the start, ng at the end.',
  'ㅋ': 'ㅋ = ㄱ + one stroke of extra air.', 'ㅌ': 'ㅌ = ㄷ + one stroke of extra air.', 'ㅍ': 'ㅍ is the aspirated partner of ㅂ.', 'ㅊ': 'ㅊ = ㅈ + a stroke on top for air.',
  'ㄲ': 'Doubled letters (ㄲ ㄸ ㅃ ㅆ ㅉ) are tense: no air and a slightly higher pitch on the vowel.', 'ㄹ': 'ㄹ looks like a winding road: r between vowels, l at the end.',
  'ㅏ': 'The short stroke points outward (right): ㅏ is "a".', 'ㅓ': 'The short stroke points inward (left): ㅓ is "eo".', 'ㅗ': 'The stroke points up: ㅗ is "o".', 'ㅜ': 'The stroke points down: ㅜ is "u".',
  'ㅡ': 'ㅡ is flat like the ground: flat lips.', 'ㅣ': 'ㅣ stands like a person: "ee".', 'ㅑ': 'Two short strokes add a y: ㅏ → ㅑ.',
  'ㅢ': 'ㅢ is said as 의 [ui] at the start of a word, as 이 [i] after a consonant (희망 → [히망]), and as 에 [e] for "of".',
};
