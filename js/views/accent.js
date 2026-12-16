// Pronunciation coach: record yourself and see
//  • words: the spoken form with every sound change explained, what the recogniser heard syllable by syllable,
//    and mouth-placement tips for the sounds that were off
//  • plain / tense / aspirated: the pitch at the start of each word (in Seoul Korean, tense and aspirated
//    consonants start high, plain ones low), measured from your recordings
//  • intonation: statement (falling) vs question (rising) endings, with your pitch curve
//  • native clips: melody comparison against real audio you mined
import { LEVELS, lvName } from '../levels.js';
import { col, get, kv, setKv } from '../store.js';
import { esc, fetchJSON, sample, toast } from '../util.js';
import { speak, recordAudio, canRecognize, recognize, stopRecognize, rubyHtml, loadTokenizer, similarity, bindIME } from '../lang.js';
import { split, pronounce, romanize, isSyl, hasHangul } from '../hangul.js';
import { decode, pitchTrack, speechSpan, semitones } from '../audio.js';
import { TRIPLETS } from '../content/kana.js';
import { track } from '../main.js';
import { recordMiss, recordHit, logResult } from '../mastery.js';
import { lookup } from '../dict.js';

// Mouth-placement tips per letter
const TIPS = {
  'ㅓ': 'ㅓ (eo): open your mouth wide with relaxed, unrounded lips, like the "o" in British "hot" said deep in the throat. Not ㅗ.',
  'ㅗ': 'ㅗ (o): round and push your lips forward, a pure "o" without the English "ow" glide.',
  'ㅡ': 'ㅡ (eu): spread your lips flat as if smiling and pull the tongue back. No rounding at all.',
  'ㅜ': 'ㅜ (u): round your lips tightly, like "oo" in "food".',
  'ㅐ': 'ㅐ / ㅔ: both are "e" as in "bed" in modern Seoul speech.',
  'ㅢ': 'ㅢ (ui): say ㅡ and slide quickly into ㅣ; after a consonant it is just ㅣ.',
  'ㄲ': 'Tense ㄲ ㄸ ㅃ ㅆ ㅉ: tighten your throat, hold the air, release with no puff, and start the vowel on a higher pitch.',
  'ㄸ': 'Tense ㄸ: tongue pressed firmly behind the teeth, no air, a sharp release.',
  'ㅃ': 'Tense ㅃ: press the lips firmly together, no puff of air.',
  'ㅆ': 'Tense ㅆ: a sharp, hissing "s" with a tight throat.',
  'ㅉ': 'Tense ㅉ: like "tz" with no air, sharp and tight.',
  'ㅋ': 'Aspirated ㅋ ㅌ ㅍ ㅊ: a strong puff of air (a tissue in front of your mouth should move) and a high-pitched vowel.',
  'ㅌ': 'Aspirated ㅌ: a strong puff of air after the t.', 'ㅍ': 'Aspirated ㅍ: a strong puff of air after the p.', 'ㅊ': 'Aspirated ㅊ: "ch" with a strong puff of air.',
  'ㄱ': 'Plain ㄱ ㄷ ㅂ ㅈ: soft, with only a little air, and the vowel starts lower in pitch. Between vowels they become g, d, b, j.',
  'ㄷ': 'Plain ㄷ: lightly touch the tongue behind the teeth, little air.', 'ㅂ': 'Plain ㅂ: soft lips, little air.', 'ㅈ': 'Plain ㅈ: a soft "j", little air.',
  'ㄹ': 'ㄹ: between vowels, a quick single tap of the tongue (like tt in American "butter"); at the end of a syllable, a light "l" with the tongue touching the ridge.',
  'ㅅ': 'ㅅ: a soft "s" with some air; before ㅣ and y-vowels it is "sh".',
  'ㅇ': 'Final ㅇ (ng): end with the back of the tongue against the soft palate, as in "sing".',
  'ㄴ': 'Final ㄴ (n): end with the tongue tip touching the ridge behind the upper teeth.', 'ㅁ': 'Final ㅁ (m): close the lips at the end.',
  final: 'Final ㄱ ㄷ ㅂ are not released: stop the air and stay closed (밥 [bap] ends with the lips shut).',
};

// Which sound-change rules turn the spelling into the spoken form (syllable by syllable)
function soundChanges(word) {
  const sp = [...word].filter(isSyl).map(split), pr = [...pronounce(word)].filter(isSyl).map(split);
  if (sp.length !== pr.length) return [];
  const out = new Set();
  for (let i = 0; i < sp.length; i++) {
    const [, , t] = sp[i], [, , pt] = pr[i], nx = sp[i + 1], pnx = pr[i + 1];
    if (nx && t && nx[0] === 'ㅇ' && pnx && pnx[0] !== 'ㅇ' && !pt) out.add(t.length > 0 && /[ㄳㄵㄶㄺㄻㄼㄽㄾㄿㅀㅄ]/.test(t) ? 'link2' : 'link');
    else if (nx && t && nx[0] === 'ㅇ' && pnx && pnx[0] !== 'ㅇ' && pt) out.add('link2');
    if (t === 'ㅎ' && nx?.[0] === 'ㅇ') out.add('h-silent');
    if (pt && t && pt !== t && /[ㅇㄴㅁ]/.test(pt) && /[ㄱㄲㅋㄳㄺㄷㅅㅆㅈㅊㅌㅎㅂㅍㅄㄿ]/.test(t)) out.add('nasal');
    if (pnx && nx && pnx[0] !== nx[0]) {
      if (/[ㄲㄸㅃㅆㅉ]/.test(pnx[0]) && /[ㄱㄷㅂㅅㅈ]/.test(nx[0])) out.add('tense');
      if (/[ㅋㅌㅍㅊ]/.test(pnx[0]) && /[ㄱㄷㅂㅈㅎ]/.test(nx[0])) out.add(nx[0] === 'ㅎ' || t === 'ㅎ' || /[ㄶㅀ]/.test(t) ? 'aspir' : 'palatal');
      if (/[ㅈㅊ]/.test(pnx[0]) && /[ㄷㅌㅇ]/.test(nx[0]) && /[ㄷㅌㄾ]/.test(t || '')) out.add('palatal');
      if (pnx[0] === 'ㄹ' && nx[0] === 'ㄴ') out.add('liquid');
      if (pnx[0] === 'ㄴ' && nx[0] === 'ㄹ') out.add('nasal-r');
    }
    if (pt === 'ㄹ' && t === 'ㄴ') out.add('liquid');
    if (!nx && t && pt && t !== pt && !/[ㅇㄴㅁ]/.test(pt)) out.add('final');
  }
  return [...out];
}
const RULE_TEXT = {
  link: 'Linking: the final consonant moves to the next syllable that starts with ㅇ.',
  link2: 'Double final: the second letter moves to the next syllable.',
  'h-silent': 'ㅎ at the end of a syllable is silent before a vowel.',
  nasal: 'Nasalisation: ㄱ/ㄷ/ㅂ sounds become ㅇ/ㄴ/ㅁ before ㄴ or ㅁ.',
  'nasal-r': 'ㄹ after ㅁ or ㅇ (or ㄱ/ㅂ) is said as ㄴ.',
  liquid: 'ㄴ next to ㄹ becomes ㄹ.',
  tense: 'Tensing: after a ㄱ/ㄷ/ㅂ sound the next plain consonant becomes tense.',
  aspir: 'Aspiration: ㅎ joins a ㄱ/ㄷ/ㅂ/ㅈ to make ㅋ/ㅌ/ㅍ/ㅊ.',
  palatal: 'Palatalisation: ㄷ/ㅌ before 이 become ㅈ/ㅊ.',
  final: 'Final sound rule: at the end of a word the final is one of 7 sounds.',
};

// Statements and questions that look the same in writing apart from the punctuation
const INTONATION = [['가요.', '가요?', 'I go. / Are you going?'], ['먹었어요.', '먹었어요?', 'I ate. / Did you eat?'], ['괜찮아요.', '괜찮아요?', "It's OK. / Are you OK?"], ['비싸요.', '비싸요?', "It's expensive. / Is it expensive?"],
  ['학생이에요.', '학생이에요?', "I'm a student. / Are you a student?"], ['바빠요.', '바빠요?', "I'm busy. / Are you busy?"], ['알아요.', '알아요?', 'I know. / Do you know?'], ['좋아해요.', '좋아해요?', 'I like it. / Do you like it?']];

export async function render(view, params) {
  track('accent');
  const [vocab] = await Promise.all([fetchJSON('data/vocab.json'), loadTokenizer()]);
  let tab = params.tab || 'words', level = kv('accentLevel', 1);
  const draw = () => {
    view.innerHTML = `<h1>Pronunciation Coach</h1><p class="sub">Record yourself and get feedback on what Korean listeners pay attention to: sound changes between syllables, plain vs tense vs aspirated consonants, the vowels ㅓ/ㅗ/ㅡ, and the melody of statements and questions.</p>
      <div class="tabs">${[['words', 'Words & sound changes'], ['triplets', 'Plain · tense · aspirated'], ['tune', 'Statement or question'], ['native', 'Compare with native clips'], ['guide', 'How it works']].map(([k, l]) => `<button data-tab="${k}" class="${tab === k ? 'on' : ''}">${l}</button>`).join('')}</div><div class="abody"></div>`;
    const body = view.querySelector('.abody');
    if (tab === 'words') words(body); else if (tab === 'triplets') triplets(body); else if (tab === 'tune') tune(body); else if (tab === 'native') native(body); else body.innerHTML = guide;
  };
  view.addEventListener('click', e => { const t = e.target.closest('[data-tab]'); if (t) { tab = t.dataset.tab; draw(); } });

  function words(body) {
    const pool = vocab.filter(v => v[4] === level && /^[가-힣]{2,5}$/.test(v[1]));
    // words with a sound change come up more often: that is where learners need help
    const changing = pool.filter(v => v[7] && v[7] !== v[1]);
    body.innerHTML = `<div class="row" style="margin-bottom:12px">${LEVELS.map(l => `<button class="btn sm ${l === level ? 'on' : ''}" data-lv="${l}">${lvName(l)}</button>`).join('')}
      <input type="search" class="aw" placeholder="Or type any word (e.g. 감사합니다, 읽다, study)…" style="flex:1;min-width:200px" lang="ko"><button class="btn sm" data-rand>Random word</button></div><div class="drill"></div>`;
    body.querySelectorAll('[data-lv]').forEach(b => b.onclick = () => { level = +b.dataset.lv; setKv('accentLevel', level); words(body); });
    const pick = () => { const v = sample(Math.random() < 0.7 && changing.length ? changing : pool); return v && drill(body.querySelector('.drill'), v[1], v[3]); };
    body.querySelector('[data-rand]').onclick = pick;
    body.querySelector('.aw').onchange = async e => {
      const q = e.target.value.trim(); if (!q) return;
      if (hasHangul(q) && q.length > 6) { drill(body.querySelector('.drill'), q, ''); return; }
      const ent = (await lookup(q, 3))[0]; if (!ent) { toast('Word not found'); return; }
      drill(body.querySelector('.drill'), ent.k[0].replace(/^-/, ''), ent.s[0]?.g || '');
    };
    pick();
  }

  function drill(el, word, meaning) {
    const spoken = pronounce(word), rules = soundChanges(word), syl = [...word].filter(isSyl);
    el.innerHTML = `<div class="card" style="margin-top:12px"><div class="spread"><div><span class="big-jp" style="font-size:44px">${rubyHtml(word)}</span> <button class="audio-btn" data-say>🔊</button> <button class="btn sm" data-slow>🐢 slow</button></div>
      <div class="small muted" style="text-align:right">${esc(String(meaning).split(';')[0] || '')}</div></div>
      <div style="font-size:22px;margin:6px 0">Said as <b class="jpf">[${esc(spoken)}]</b></div>
      ${rules.length ? `<ul class="small">${rules.map(r => `<li>${esc(RULE_TEXT[r])}</li>`).join('')}</ul>` : '<p class="small muted">No sound changes: read it letter by letter.</p>'}
      <div class="row" style="justify-content:center;margin:10px 0"><button class="btn primary" data-rec>🎤 Record</button><span class="small muted st">Say the word clearly, at a natural pace.</span></div>
      <div class="res"></div></div>`;
    el.querySelector('[data-say]').onclick = () => speak(word);
    el.querySelector('[data-slow]').onclick = () => speak(word, { rate: 0.55 });
    if (!canRecognize()) el.querySelector('.st').textContent = 'Speech recognition needs Chrome or Edge; you can still record and listen back.';
    el.querySelector('[data-rec]').onclick = ev => recordAndAnalyse(el, ev.currentTarget, async (frames, heard) => {
      if (heard == null) { el.querySelector('.res').innerHTML = '<p class="small muted">Listen to your recording and compare it with the 🔊 model.</p>'; return; }
      const clean = s => String(s || '').replace(/[\s.,!?]/g, '');
      const score = similarity(heard, word);
      const hs = [...clean(heard)];
      const cells = syl.map((s, i) => { const ok = hs[i] === s || (hs[i] && pronounce(hs[i]) === pronounce(s)); return `<span class="pill ${ok ? '' : 'bad'}" style="font-size:20px" title="${ok ? 'OK' : 'heard ' + (hs[i] || 'nothing')}">${esc(s)}${ok ? '' : ` → ${esc(hs[i] || '?')}`}</span>`; });
      const offLetters = new Set();
      syl.forEach((s, i) => { const h = hs[i]; if (h === s) return; const a = split(s), b = h && isSyl(h) ? split(h) : null; if (!b) { a.filter(Boolean).forEach(x => offLetters.add(x)); return; } if (a[0] !== b[0]) offLetters.add(a[0]); if (a[1] !== b[1]) offLetters.add(a[1]); if (a[2] !== b[2]) offLetters.add(a[2] && /[ㄱㄷㅂ]/.test(a[2]) ? 'final' : a[2] || b[2]); });
      const tips = [...offLetters].map(x => TIPS[x]).filter(Boolean).filter((t, i, a) => a.indexOf(t) === i).slice(0, 3);
      const exact = clean(heard).includes(clean(word));
      el.querySelector('.res').innerHTML = `<div class="split"><div><div class="score-ring ${exact || score >= 85 ? 'ok' : score >= 60 ? '' : 'bad'}">${exact ? 100 : score}%</div><div class="small muted">sound match</div></div>
        <div><div class="small"><b>Heard as:</b> <span class="jpf">${esc(heard || '(nothing)')}</span> ${heard ? `<span class="small muted">${esc(romanize(heard))}</span>` : ''}</div>
        ${exact ? '<div class="ok small">✓ Recognised as the right word.</div>' : `<div class="row" style="flex-wrap:wrap;gap:4px;margin-top:6px">${cells.join('')}</div>`}</div></div>
        ${tips.length && !exact ? `<div class="notice small"><b>Mouth placement</b><ul>${tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>` : ''}`;
      const sc = exact ? 100 : score; logResult('speaking', sc);
      sc < 60 ? recordMiss('word', word, { source: 'pronunciation coach' }) : recordHit('word', word, 'pronunciation coach');
    });
  }

  // Record the three words of a set; compare the pitch at the start of each
  function triplets(body) {
    const sets = TRIPLETS.filter(t => t[2]);
    let set = kv('accentTriplet', 0) % sets.length;
    const paint = () => {
      const t = sets[set]; const kinds = ['plain', 'tense', 'aspirated'];
      body.innerHTML = `<p class="small muted">Plain, tense and aspirated consonants differ in breath and in pitch: in Seoul Korean a word starting with a tense or aspirated consonant begins on a <b>higher</b> note than one starting with a plain consonant. Record all three and compare.</p>
        <div class="row" style="flex-wrap:wrap;margin-bottom:10px">${sets.map((s, i) => `<button class="btn sm ${i === set ? 'on' : ''}" data-set="${i}">${s.map(x => x[0]).join(' · ')}</button>`).join('')}</div>
        <div class="grid">${t.map(([w, m], i) => `<div class="card flat tri" data-i="${i}" style="text-align:center"><div class="small muted">${kinds[i]}</div><div class="big-jp" style="font-size:44px">${rubyHtml(w)}</div><div class="small">${esc(m)}</div>
          <div class="row" style="justify-content:center"><button class="audio-btn" data-tts="${w}">🔊</button><button class="btn sm primary" data-rec>🎤</button></div><div class="st small muted"></div><div class="res"></div></div>`).join('')}</div>
        <div class="card cmp" style="margin-top:12px"><p class="small muted">Record each word to see the comparison.</p></div>`;
      body.querySelectorAll('[data-set]').forEach(b => b.onclick = () => { set = +b.dataset.set; setKv('accentTriplet', set); paint(); });
      const onset = new Array(3).fill(null), heardAll = new Array(3).fill(null);
      body.querySelectorAll('.tri').forEach(card => {
        const i = +card.dataset.i;
        card.querySelector('[data-rec]').onclick = ev => recordAndAnalyse(card, ev.currentTarget, (frames, heard) => {
          const span = speechSpan(frames); const v = span ? frames.slice(span.a, span.b + 1).map(f => f.f0).filter(Boolean) : [];
          if (v.length < 5) { card.querySelector('.res').innerHTML = '<p class="bad small">No clear voice.</p>'; return; }
          const q = Math.max(2, Math.floor(v.length * 0.25)); onset[i] = v.slice(0, q).sort((a, b) => a - b)[q >> 1]; heardAll[i] = heard;
          const ok = heard == null ? null : heard.replace(/[\s.]/g, '').includes(t[i][0]);
          card.querySelector('.res').innerHTML = `<div class="small">${Math.round(onset[i])} Hz at the start</div>${heard != null ? `<div class="small ${ok ? 'ok' : 'bad'}">Heard: <span class="jpf">${esc(heard || '—')}</span></div>` : ''}`;
          compare();
        }, { max: 3000 });
      });
      const compare = () => {
        const have = onset.map((x, i) => x ? i : -1).filter(i => i >= 0);
        if (have.length < 2) return;
        const ref = Math.min(...have.map(i => onset[i]));
        const st = onset.map(x => x ? semitones(x, ref) : null);
        const bars = st.map((s, i) => s == null ? '' : `<div style="display:flex;align-items:center;gap:8px;margin:4px 0"><span class="jpf" style="width:70px">${t[i][0]}</span><div style="height:16px;border-radius:8px;background:${i === 0 ? 'var(--blue)' : 'var(--accent)'};width:${20 + s * 28}px"></div><span class="small muted">+${s.toFixed(1)} semitones</span></div>`).join('');
        const good = st[0] != null && st.every((s, i) => i === 0 || s == null || s >= st[0] + 1);
        body.querySelector('.cmp').innerHTML = `<b>Starting pitch</b>${bars}<p class="small ${good ? 'ok' : ''}">${good ? '✓ Your tense and aspirated words start higher than the plain one, as they should.' : st[0] != null ? 'Try starting the tense and aspirated words higher, and the plain word lower and softer.' : 'Record the plain word too.'}</p>`;
        logResult('speaking', good ? 90 : 50);
      };
    };
    paint();
  }

  // Statement vs question: the same words, a different ending
  function tune(body) {
    let k = 0;
    const paint = () => {
      const [st, q, en] = INTONATION[k];
      const mode = Math.random() < 0.5 ? 0 : 1; const target = mode ? q : st;
      body.innerHTML = `<p class="small muted">In polite speech a statement and a yes/no question often use the same words. Only the melody of the last syllable tells them apart: statements fall or stay level, questions rise.</p>
        <div class="card" style="text-align:center"><div class="small muted">${esc(en)}</div><div class="big-jp" style="font-size:46px">${rubyHtml(target.replace(/[.?]$/, ''))}<span>${target.slice(-1)}</span></div>
          <div class="small"><b>${mode ? 'Question: make the end rise ↗' : 'Statement: let the end fall ↘'}</b></div>
          <div class="row" style="justify-content:center;margin:8px 0"><button class="audio-btn" data-tts="${esc(target)}">🔊</button><button class="btn primary" data-rec>🎤 Record</button><button class="btn sm" data-next>Next →</button></div><div class="st small muted"></div><div class="plot"></div><div class="res"></div></div>`;
      body.querySelector('[data-next]').onclick = () => { k = (k + 1) % INTONATION.length; paint(); };
      const card = body.querySelector('.card');
      card.querySelector('[data-rec]').onclick = ev => recordAndAnalyse(card, ev.currentTarget, frames => {
        const c = curve(frames); if (!c) { card.querySelector('.res').innerHTML = '<p class="bad small">No clear voice.</p>'; return; }
        const tail = c.slice(-14).filter(x => x != null), body2 = c.slice(20, 45);
        const endRise = tail.slice(-4).reduce((s, x) => s + x, 0) / 4 - tail.slice(0, 4).reduce((s, x) => s + x, 0) / 4;
        const ok = mode ? endRise > 1.5 : endRise < 1;
        card.querySelector('.plot').innerHTML = tunePlot(c, mode);
        card.querySelector('.res').innerHTML = `<p class="${ok ? 'ok' : 'bad'}">${ok ? '✓ ' : ''}The end of your sentence ${endRise > 1.5 ? 'rose' : endRise < -1.5 ? 'fell' : 'stayed level'} (${endRise > 0 ? '+' : ''}${endRise.toFixed(1)} semitones). ${ok ? 'That sounds like a ' + (mode ? 'question.' : 'statement.') : mode ? 'Lift your voice on the last syllable to make it a question.' : 'Let your voice drop on the last syllable, or Koreans will hear a question.'}</p>`;
        logResult('speaking', ok ? 90 : 40);
        void body2;
      }, { max: 4000 });
    };
    paint();
  }

  function native(body) {
    const clips = [...col.notes.values()].filter(n => n.mid === 'nt-mining' && /<audio[^>]+src="data:/.test(n.fields.Audio || ''));
    body.innerHTML = clips.length ? `<p class="small muted">These are real audio clips you mined from dramas or videos. Record yourself saying the same line and compare the melody.</p>
      <div class="card flat" style="padding:0"><table class="tbl"><tbody>${clips.slice(0, 100).map(n => `<tr data-n="${n.id}"><td class="jpf">${esc(n.fields.Sentence)}</td><td class="small muted">${esc(n.fields.Source || '')}</td></tr>`).join('')}</tbody></table></div><div class="drill"></div>`
      : `<div class="empty">No native clips yet. In the <a href="#/immersion">Subtitle player</a>, press <b>M</b> on a subtitle line to mine it — the audio clip is saved with the card and appears here for shadowing practice.</div>`;
    body.querySelectorAll('[data-n]').forEach(tr => tr.onclick = async () => {
      const n = get('notes', +tr.dataset.n); const src = n.fields.Audio.match(/src="([^"]+)"/)[1];
      const el = body.querySelector('.drill');
      el.innerHTML = `<div class="card" style="margin-top:12px"><div class="sent-jp">${esc(n.fields.Sentence)}</div><audio controls src="${src}"></audio><div class="plot small muted">Analysing native clip…</div>
        <div class="row" style="justify-content:center;margin:10px 0"><button class="btn primary" data-rec>🎤 Record my version</button><span class="small muted st"></span></div><div class="res"></div></div>`;
      const nat = pitchTrack(await decode(src));
      el.querySelector('.plot').innerHTML = contourPlot(nat, null);
      el.querySelector('[data-rec]').onclick = ev => recordAndAnalyse(el, ev.currentTarget, (frames, heard) => {
        const sim = contourSimilarity(nat, frames);
        el.querySelector('.plot').innerHTML = contourPlot(nat, frames);
        el.querySelector('.res').innerHTML = `<div class="score-ring ${sim >= 75 ? 'ok' : sim >= 50 ? '' : 'bad'}">${sim}%</div><div class="small muted">melody similarity (shape of the pitch curve, independent of how high your voice is)</div>
          ${heard ? `<div class="small" style="margin-top:6px"><b>Heard as:</b> <span class="jpf">${esc(heard)}</span> · sound match ${similarity(heard, n.fields.Sentence)}%</div>` : ''}`;
        logResult('speaking', sim);
      });
    });
  }

  draw();
  return () => { stopRecognize(); };
}

// Record (stop by clicking again or after max ms), optionally run speech recognition in parallel, then analyse
async function recordAndAnalyse(el, btn, onDone, { max = 6000 } = {}) {
  if (btn.dataset.recording) { btn.dataset.stop = '1'; return; }
  let rec; try { rec = await recordAudio(); } catch { toast('Microphone not available'); return; }
  const label = btn.textContent;
  btn.dataset.recording = '1'; btn.textContent = '■ Stop'; const st = el.querySelector('.st'); if (st) st.innerHTML = '<span class="rec-dot"></span> Recording…';
  let heard = null; const srP = canRecognize() ? recognize().then(t => heard = t).catch(() => {}) : Promise.resolve();
  const t0 = Date.now();
  await new Promise(r => { const iv = setInterval(() => { if (btn.dataset.stop || Date.now() - t0 > max) { clearInterval(iv); r(); } }, 100); });
  stopRecognize();
  const blob = await rec.stop(); await Promise.race([srP, new Promise(r => setTimeout(r, 1500))]);
  delete btn.dataset.recording; delete btn.dataset.stop; btn.textContent = label === '■ Stop' ? '🎤 Record again' : label;
  if (st) st.innerHTML = `<audio controls src="${URL.createObjectURL(blob)}" style="height:32px;vertical-align:middle"></audio>`;
  try { const frames = pitchTrack(await decode(blob)); await onDone(frames, heard); }
  catch (e) { console.error(e); el.querySelector('.res').innerHTML = `<p class="bad">Could not analyse the recording (${esc(e.message)}).</p>`; }
}

// Time-normalised semitone curve sampled at 60 points
function curve(frames) {
  const span = speechSpan(frames); if (!span) return null;
  const fr = frames.slice(span.a, span.b + 1); const v = fr.map(f => f.f0).filter(Boolean).sort((a, b) => a - b); if (v.length < 5) return null;
  const ref = v[v.length >> 1]; const out = [];
  for (let i = 0; i < 60; i++) { const f = fr[Math.floor(i * (fr.length - 1) / 59)]; out.push(f.f0 ? semitones(f.f0, ref) : null); }
  for (let i = 0; i < out.length; i++) if (out[i] == null) { const prev = out.slice(0, i).reverse().find(x => x != null); out[i] = prev ?? 0; }
  return out;
}
function tunePlot(c, question) {
  const W = 560, H = 150, pad = 20, y = v => Math.max(10, Math.min(H - 10, H / 2 - v * 6));
  const target = question ? `M ${W - 130} ${H / 2} Q ${W - 70} ${H / 2} ${W - pad} ${H / 2 - 45}` : `M ${W - 130} ${H / 2 - 10} Q ${W - 70} ${H / 2} ${W - pad} ${H / 2 + 40}`;
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;max-width:${W}px;display:block;margin:auto"><path d="${target}" fill="none" stroke="var(--blue)" stroke-width="6" stroke-linecap="round" opacity=".35"/>
    <polyline points="${c.map((v, i) => `${pad + (W - pad * 2) * i / 59},${y(v)}`).join(' ')}" fill="none" stroke="var(--accent)" stroke-width="3"/></svg>
    <div class="legend" style="justify-content:center"><span><i style="background:var(--blue);opacity:.4"></i>target ending</span><span><i style="background:var(--accent)"></i>your pitch</span></div>`;
}
function contourSimilarity(a, b) {
  const x = curve(a), y = curve(b); if (!x || !y) return 0;
  const mx = x.reduce((s, v) => s + v, 0) / x.length, my = y.reduce((s, v) => s + v, 0) / y.length;
  let num = 0, dx = 0, dy = 0; for (let i = 0; i < x.length; i++) { num += (x[i] - mx) * (y[i] - my); dx += (x[i] - mx) ** 2; dy += (y[i] - my) ** 2; }
  const r = dx && dy ? num / Math.sqrt(dx * dy) : 0;
  return Math.max(0, Math.round(r * 100));
}
function contourPlot(nat, mine) {
  const W = 560, H = 160, pad = 20; const path = (c, color) => c ? `<polyline points="${c.map((v, i) => `${pad + (W - pad * 2) * i / 59},${Math.max(10, Math.min(H - 10, H / 2 - v * 6))}`).join(' ')}" fill="none" stroke="${color}" stroke-width="2.5"/>` : '';
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;max-width:${W}px;display:block;margin:auto">${path(curve(nat), 'var(--blue)')}${mine ? path(curve(mine), 'var(--accent)') : ''}</svg>
    <div class="legend" style="justify-content:center"><span><i style="background:var(--blue)"></i>native speaker</span>${mine ? '<span><i style="background:var(--accent)"></i>you</span>' : ''}</div>`;
}

const guide = `<div class="card"><h3>Korean pronunciation in 2 minutes</h3>
  <p>Korean has no word tones like Chinese, but three things decide whether you are understood:</p>
  <ul><li><b>Plain, tense and aspirated consonants.</b> 불 (fire), 뿔 (horn) and 풀 (grass) differ only in the first sound. Plain ㄱ ㄷ ㅂ ㅈ are soft and start on a lower pitch; tense ㄲ ㄸ ㅃ ㅉ ㅆ are tight with no air; aspirated ㅋ ㅌ ㅍ ㅊ have a strong puff of air. Both tense and aspirated start on a higher pitch.</li>
  <li><b>Vowels English does not have.</b> ㅓ (open, unrounded) vs ㅗ (rounded), and ㅡ (flat lips) vs ㅜ (rounded).</li>
  <li><b>Sound changes.</b> Korean is spelled by meaning but spoken with linking, nasalisation, tensing and aspiration: 한국어 [한구거], 감사합니다 [감사함니다], 좋다 [조타]. The coach shows the spoken form of every word.</li></ul>
  <h3>Melody</h3><p>Sentences usually fall at the end. A rising end turns a statement into a question: 가요. (I go) vs 가요? (Are you going?). Questions with a question word (뭐, 어디, 언제) often fall again.</p>
  <h3>How the coach measures you</h3><p class="small">Everything runs in your browser. The recording is checked by speech recognition (Chrome / Edge, ko-KR): the coach compares what it heard with the target letter by letter and gives tips for the letters that were off. For consonants and intonation it tracks your voice pitch every 10 ms and measures the start of each word and the end of each sentence.</p>
  <p class="small muted">Automatic recognition is strict and sometimes wrong; use it as a guide, and trust real native clips most.</p></div>`;
