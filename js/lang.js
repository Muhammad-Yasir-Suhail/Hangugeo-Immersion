// Korean text processing: word splitter (stems + particles/endings, js/ko-tok.js), romanization over every
// syllable as it is pronounced (js/hangul.js), typing Hangul on an English keyboard (2-set layout),
// Korean text-to-speech and speech recognition.
// Exports keep the names the rest of the app uses (furiganaHtml = text with romanization, toHira = normalise an answer…).
import { esc, fetchJSON } from './util.js';
import { kv } from './store.js';
import { hasHangul, isSyl, split, join, jamo, pronounce, romanize, romanSyllables, hasBatchim, KEYMAP, composeJamo, keysToHangul } from './hangul.js';
import { makeTokenizer, tokenReadings, endingGloss } from './ko-tok.js';
export { hasHangul, isSyl, jamo, pronounce, romanize, romanSyllables, hasBatchim, endingGloss, composeJamo, keysToHangul };
export const KEYBOARD = KEYMAP;

export const isHangulChar = ch => isSyl(ch);
export const isKorean = s => hasHangul(s);
const PUNCT = /^[\s.,!?;:'"()\[\]{}…·~\-–—“”‘’「」『』%0-9]+$/;
// names used by the shared code
export const hasKanji = s => hasHangul(s), isKanjiChar = isHangulChar, isJapanese = isKorean, hasHan = hasKanji;
export const isKana = () => false;
/** Normalise a Korean answer for comparison (spaces and punctuation ignored) */
export const toHira = s => String(s || '').normalize('NFC').replace(/[\s.,!?~'"·…]/g, '').toLowerCase();
export const toKata = toHira;
export const toKana = s => String(s || '');
export const toRomaji = s => romanize(String(s || ''));
// pinyin-era helpers some shared views still call
export const plain = s => String(s || '').toLowerCase();
export const tonesOf = () => [];
export const marksToNum = s => String(s || '');
export const numToMarks = s => String(s || '');
export const liveMarks = s => String(s || '');

// ---------- typing Hangul with English keys (standard 2-set / 두벌식 layout) ----------
/** Typing helper for Korean answer boxes: English keys become Hangul as you type (2-set layout). Off in Settings → Typing. */
export const bindIME = input => {
  if (!input || input.__ko) return input; input.__ko = true;
  if (kv('settings', {}).keyboard === 'off') return input;
  const raw = { v: '' }; // Latin keys typed since the last non-Latin character, so syllables keep composing
  input.addEventListener('input', e => {
    if (kv('settings', {}).keyboard === 'off') return;
    const v = input.value; if (!/[a-zA-Z]/.test(v)) return;
    const pos = input.selectionStart;
    const before = v.slice(0, pos), after = v.slice(pos);
    // re-compose the Hangul right before the cursor together with the new keys
    const m = before.match(/([ㄱ-ㆎ가-힣]?)([a-zA-Z]+)$/); if (!m) return;
    const prevJamo = m[1] ? [...jamo(m[1])].map(x => x) : [];
    const head = before.slice(0, before.length - m[0].length);
    const composed = composeJamo([...regroup(prevJamo), ...[...m[2]].map(c => KEYMAP[c] || c)]);
    input.value = head + composed + after;
    const np = head.length + composed.length; try { input.setSelectionRange(np, np); } catch { }
  });
  return input;
};
// split jamo of an existing syllable back into typing order (compound vowels/finals as typed keys)
const regroup = js => js;
export const unbindIME = () => { };

// ---------- word splitter ----------
let tk = null, lex = null, particles = null, lexPromise = null;
export function loadTokenizer() {
  if (tk) return Promise.resolve(tk);
  if (!lexPromise) lexPromise = fetchJSON('data/lexicon.json').then(d => { lex = d.w; particles = d.p; tk = makeTokenizer(lex, particles); return tk; });
  return lexPromise;
}
export const tokenizerReady = () => !!tk;
/** Words of a sentence: { surface_form, reading (romanization per syllable), basic_form (dictionary form), pos, gloss, level } */
export function tokenize(text) {
  const s = String(text);
  if (!tk) return [{ surface_form: s, reading: romanize(s), basic_form: s, pos: '' }];
  return tokenReadings(tk.tokenize(s));
}
/** Romanization of a sentence as it is pronounced */
export const readingOf = text => romanize(String(text));
/** Short English meaning of a word (TOPIK words), for the word-by-word line */
export const glossOf = w => (lex?.[w]?.[3] || particles?.[w]?.[1] || '').split(/[;(]/)[0].trim();
export const levelOfWord = w => lex?.[w]?.[2] || 0;
export const toTrad = s => String(s); // no second script in Korean (kept for shared code)
export const script = () => 'hangul';

// ---------- romanization over Hangul ----------
/** Pair each syllable with its romanization: [[syllable, roman|null], ...] */
export function alignFurigana(word, reading) {
  const chars = [...String(word)]; if (!hasHangul(word)) return [[word, null]];
  const syl = reading ? String(reading).trim().split(/\s+/) : romanSyllables(pronounce(word, { tense: false }), word);
  const n = chars.filter(isSyl).length;
  if (syl.length !== n) return [[word, String(reading || '')]];
  let k = 0; return chars.map(c => [c, isSyl(c) ? syl[k++] : null]);
}
export function rubyHtml(word, reading) {
  return alignFurigana(word, reading).map(([t, r]) => r ? `<ruby>${esc(t)}<rt>${esc(r)}</rt></ruby>` : esc(t)).join('');
}
// Anki-style bracket syntax: 한국어[han gu geo] → ruby
export function bracketFurigana(s) { return String(s).replace(/ ?([^ >\[\]]+?)\[([^\]]+)\]/g, (m, base, rd) => rubyHtml(base, rd)); }
export const bracketKanji = s => String(s).replace(/ ?([^ >\[\]]+?)\[[^\]]+\]/g, '$1');
export const bracketKana = s => String(s).replace(/ ?([^ >\[\]]*?)\[([^\]]+)\]/g, (m, base, rd) => rd.replace(/\s+/g, '') + ' ');

// "Hide romanization for words I know" mode: the set holds dictionary forms of known words
let knownWords = new Set();
export function setKnownKanji(s) { knownWords = s; }
const furiMode = () => kv('settings', {}).furigana || 'always';

/** Korean text → HTML with romanization over each syllable, clickable words, particles and endings marked */
export function furiganaHtml(text, { clickable = true, mode = furiMode(), knownWords: kw = null } = {}) {
  if (!text) return '';
  const out = [];
  for (const line of String(text).split(/(\n)/)) {
    if (line === '\n') { out.push('<br>'); continue; }
    for (const t of tokenize(line)) {
      const s = t.surface_form; let inner;
      const gram = t.k === 'j' || t.k === 'e' || t.k === 'c';
      if (hasHangul(s) && t.reading && mode !== 'never') {
        const hide = mode === 'known' && (knownWords.has(t.basic_form) || gram);
        inner = hide ? esc(s) : rubyHtml(s, t.reading);
      } else inner = esc(s);
      if (clickable && hasHangul(s)) {
        const unk = kw && /^(noun|verb|adj|adverb)$/.test(t.pos) && !kw.has(t.basic_form) ? ' unknown' : '';
        out.push(`<span class="tok${unk}${gram ? ' gram' : ''}" data-w="${esc(t.basic_form)}" data-s="${esc(s)}" data-r="${esc(t.reading)}"${t.gloss ? ` title="${esc(t.gloss)}"` : ''}>${inner}</span>`);
      } else out.push(inner);
    }
  }
  return out.join('');
}
export function hideKnownRuby(root) {
  if (furiMode() !== 'known') return;
  for (const el of root.querySelectorAll('.tok')) if (knownWords.has(el.dataset.w) || el.classList.contains('gram')) el.querySelectorAll('rt').forEach(r => r.remove());
}
/** Add romanization to every .jp / .jph element in root (class names kept from the shared code) */
export async function furiganize(root) {
  const els = [...root.querySelectorAll('.jp:not([data-furi]), .jph:not([data-furi])')];
  if (!els.length) return;
  await loadTokenizer();
  for (const el of els) {
    el.dataset.furi = '1';
    if (el.classList.contains('jp')) { el.innerHTML = furiganaHtml(el.textContent, { clickable: !el.classList.contains('noclick') }); continue; }
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); const nodes = [];
    while (walker.nextNode()) if (!walker.currentNode.parentElement.closest('ruby,rt')) nodes.push(walker.currentNode);
    for (const n of nodes) { if (!hasHangul(n.data)) continue; const span = document.createElement('span'); span.innerHTML = furiganaHtml(n.data); n.replaceWith(span); }
  }
}

// ---------- text-to-speech (Korean) ----------
let voices = [];
function refreshVoices() { voices = speechSynthesis.getVoices().filter(v => /^ko/i.test(v.lang)); }
if ('speechSynthesis' in window) { refreshVoices(); speechSynthesis.onvoiceschanged = refreshVoices; }
export const jaVoices = () => voices;
export const koVoices = jaVoices;

// Online Korean voice for devices without one installed
const online = { audio: null, run: 0, urls: new Map() };
export const usingOnlineVoice = () => !voices.length;
function chunks(text, max = 150) {
  const parts = text.match(/[^.!?\n。]+[.!?\n。]*/g) || [text]; const out = [];
  for (let p of parts) {
    p = p.trim(); if (!p) continue;
    while (p.length > max) { const cut = Math.max(p.lastIndexOf(',', max), p.lastIndexOf(' ', max)); const n = cut > 20 ? cut + 1 : max; out.push(p.slice(0, n)); p = p.slice(n); }
    const last = out[out.length - 1];
    if (last && last.length + p.length <= max) out[out.length - 1] = last + ' ' + p; else out.push(p);
  }
  return out;
}
async function onlineUrl(q) {
  if (online.urls.has(q)) return online.urls.get(q);
  let url;
  if (window.__nnFetch) {
    const r = await window.__nnFetch('https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=ko&q=' + encodeURIComponent(q), { headers: { 'user-agent': 'Mozilla/5.0' } });
    if (!r.ok) throw new Error('voice ' + r.status);
    url = URL.createObjectURL(new Blob([await r.arrayBuffer()], { type: 'audio/mpeg' }));
  } else url = '/tts?q=' + encodeURIComponent(q);
  if (online.urls.size > 300) online.urls.delete(online.urls.keys().next().value);
  online.urls.set(q, url); return url;
}
function stopOnline() { online.run++; if (online.audio) { online.audio.pause(); online.audio = null; } }
async function speakOnline(text, rate, onend) {
  const run = ++online.run; const done = () => { if (run === online.run && onend) onend(); };
  const parts = chunks(text);
  for (let i = 0; i < parts.length; i++) {
    let url; try { url = await onlineUrl(parts[i]); if (i + 1 < parts.length) onlineUrl(parts[i + 1]).catch(() => { }); } catch { break; }
    if (run !== online.run) return;
    const a = online.audio = new Audio(url);
    a.playbackRate = Math.min(2, Math.max(0.5, rate || 1)); a.preservesPitch = true;
    const ok = await new Promise(res => { a.onended = () => res(true); a.onerror = () => res(false); a.play().catch(() => res(false)); });
    if (run !== online.run) return;
    if (!ok) { if (!speakOnline.warned) { speakOnline.warned = true; import('./util.js').then(m => m.toast('No Korean voice: install one in Settings → Audio, or check the internet connection.')).catch(() => { }); } break; }
  }
  online.audio = null; done();
}
export function speak(text, { rate, onend, onboundary } = {}) {
  const clean = String(text).replace(/<[^>]+>/g, '').replace(/\[[^\]]*\]/g, '');
  const st = kv('settings', {});
  stopOnline();
  if ('speechSynthesis' in window) { speechSynthesis.cancel(); if (!voices.length) refreshVoices(); }
  if (!('speechSynthesis' in window) || !voices.length) { speakOnline(clean, rate ?? st.ttsRate ?? 0.9, onend); return null; }
  const u = new SpeechSynthesisUtterance(clean);
  u.lang = 'ko-KR';
  const v = voices.find(v => v.name === st.voice) || voices.find(v => /Natural|Online/i.test(v.name)) || voices[0];
  if (v) { u.voice = v; u.lang = v.lang; }
  u.rate = rate ?? st.ttsRate ?? 0.9;
  if (onend) u.onend = onend;
  if (onboundary) u.onboundary = onboundary;
  speechSynthesis.speak(u);
  return u;
}
export const stopSpeaking = () => { stopOnline(); if ('speechSynthesis' in window) speechSynthesis.cancel(); };

// ---------- speech recognition ----------
export const canRecognize = () => !!(window.SpeechRecognition || window.webkitSpeechRecognition);
export function recognize({ onInterim } = {}) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return Promise.reject(new Error('Speech recognition is not supported in this browser. Use Chrome or Edge.'));
  return new Promise((res, rej) => {
    const r = new SR(); r.lang = 'ko-KR'; r.interimResults = true; r.maxAlternatives = 3;
    let final = '';
    r.onresult = e => { let interim = ''; for (const x of e.results) { if (x.isFinal) final = x[0].transcript; else interim += x[0].transcript; } onInterim?.(final || interim); };
    r.onerror = e => rej(new Error(e.error === 'not-allowed' ? 'Microphone permission denied' : e.error));
    r.onend = () => res(final);
    r.start();
    recognize.current = r;
  });
}
export const stopRecognize = () => recognize.current?.stop();

/** Compare two Korean strings by sound, letter by letter (spelling variants that sound the same count as equal); 0..100 */
export function similarity(a, b) {
  const norm = s => jamo(pronounce(String(s).replace(/[\s.,!?~'"·…]/g, ''), { tense: true }));
  const x = norm(a), y = norm(b);
  if (!y) return 0;
  const d = lev(x, y);
  return Math.max(0, Math.round(100 * (1 - d / Math.max(x.length, y.length))));
}
function lev(a, b) {
  const m = a.length, n = b.length; const d = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= n; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } }
  return d[n];
}

// ---------- mic recording ----------
export async function recordAudio() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const rec = new MediaRecorder(stream); const parts = [];
  rec.ondataavailable = e => parts.push(e.data);
  rec.start();
  return { stop: () => new Promise(res => { rec.onstop = () => { stream.getTracks().forEach(t => t.stop()); res(new Blob(parts, { type: rec.mimeType })); }; rec.stop(); }) };
}
