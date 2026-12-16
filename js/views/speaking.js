// Speaking: shadowing with recording + speech recognition scoring, conversation prompts, pronunciation guide
import { LEVELS, lvName } from '../levels.js';
import { kv, setKv } from '../store.js';
import { esc, fetchJSON, sample, toast } from '../util.js';
import { speak, stopSpeaking, canRecognize, recognize, stopRecognize, similarity, furiganaHtml, loadTokenizer, recordAudio, readingOf } from '../lang.js';
import { CONVERSATIONS } from '../content/readings.js';
import { track } from '../main.js';
import { recordMiss, recordHit, logResult, missedWords } from '../mastery.js';

export async function render(view, params) {
  track('speaking');
  await loadTokenizer();
  const ex = await fetchJSON('data/examples.json');
  let tab = params.tab || 'shadow', level = kv('speakLevel', 1);
  const draw = () => {
    view.innerHTML = `<h1>Speaking</h1><p class="sub">Shadow native-speed sentences, record yourself, and get an automatic pronunciation score.${canRecognize() ? '' : ' <b>Speech recognition needs Chrome or Edge</b> — recording and playback still work.'}</p>
      <div class="tabs">${[['shadow', 'Shadowing'], ['conv', 'Conversation'], ['pron', 'Pronunciation guide']].map(([k, l]) => `<button data-tab="${k}" class="${tab === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      ${tab !== 'pron' ? `<div class="row" style="margin-bottom:14px">${LEVELS.map(l => `<button class="btn sm ${l === level ? 'on' : ''}" data-lv="${l}">${lvName(l)}</button>`).join('')}</div>` : ''}<div class="sbody"></div>`;
    const body = view.querySelector('.sbody');
    if (tab === 'shadow') shadow(body, ex.filter(e => e[4] === level && e[0].length <= (level <= 2 ? 12 : level <= 4 ? 20 : 30)));
    else if (tab === 'conv') conversation(body, CONVERSATIONS.filter(c => c.lv >= level));
    else body.innerHTML = pron;
  };
  draw();
  view.addEventListener('click', e => {
    const t = e.target.closest('[data-tab]'); if (t) { tab = t.dataset.tab; draw(); }
    const l = e.target.closest('[data-lv]'); if (l) { level = +l.dataset.lv; setKv('speakLevel', level); draw(); }
  });
  return () => { stopSpeaking(); stopRecognize(); };
}

function shadow(body, pool) {
  const next = () => {
    const e = sample(pool);
    body.innerHTML = `<div class="card" style="max-width:780px;margin:0 auto;text-align:center">
      <div class="sent-jp" data-sentence="${esc(e[0])}">${furiganaHtml(e[0])}</div><div class="muted">${esc(e[1])}</div>
      <div class="row" style="justify-content:center;margin:16px 0"><button class="btn" data-play>🔊 Native</button><button class="btn" data-slow>🐢 Slow</button><button class="btn primary" data-rec>🎤 Record &amp; check</button><button class="btn" data-mine-play disabled>▶ My voice</button><button class="btn" data-next>Next →</button></div>
      <div class="out"></div>
      <p class="small muted">Method: listen 2–3×, then speak <i>along with</i> the audio, then record yourself alone. Match rhythm and intonation, not just sounds.</p></div>`;
    speak(e[0]);
    let myAudio = null;
    body.querySelector('[data-play]').onclick = () => speak(e[0]);
    body.querySelector('[data-slow]').onclick = () => speak(e[0], { rate: 0.65 });
    body.querySelector('[data-next]').onclick = next;
    body.querySelector('[data-mine-play]').onclick = () => myAudio && new Audio(myAudio).play();
    body.querySelector('[data-rec]').onclick = async ev => {
      const b = ev.currentTarget; b.disabled = true; const out = body.querySelector('.out');
      out.innerHTML = '<span class="rec-dot"></span> Speak now…';
      let rec = null; try { rec = await recordAudio(); } catch { out.innerHTML = '<span class="bad">Microphone not available</span>'; }
      let text = '';
      if (canRecognize()) { try { text = await recognize({ onInterim: s => out.innerHTML = `<span class="rec-dot"></span> ${esc(s)}` }); } catch (err) { out.innerHTML = `<span class="bad">${esc(err.message)}</span>`; } }
      else await new Promise(r => setTimeout(r, Math.max(2500, e[0].length * 250)));
      if (rec) { const blob = await rec.stop(); myAudio = URL.createObjectURL(blob); body.querySelector('[data-mine-play]').disabled = false; }
      b.disabled = false;
      if (!canRecognize()) { out.innerHTML = 'Recorded. Compare your voice with the native audio.'; return; }
      const score = similarity(text, e[0]); logResult('speaking', score); missedWords(e[0], text).forEach(w => recordMiss('word', w, { source: 'shadowing', context: e[0] }));
      out.innerHTML = `<div class="score-ring ${score >= 85 ? 'ok' : score >= 60 ? '' : 'bad'}">${score}%</div><div>Recognized: <span class="jpf">${esc(text || '(nothing)')}</span></div><div class="small muted jpf">Target reading: ${esc(readingOf(e[0]))}</div>`;
    };
  };
  next();
}

function conversation(body, pool) {
  let i = 0; const list = [...pool].sort(() => Math.random() - .5);
  const next = () => {
    const c = list[i++ % list.length];
    body.innerHTML = `<div class="card" style="max-width:780px;margin:0 auto"><div class="hint-line">Answer out loud in Korean</div>
      <div class="row"><button class="audio-btn big" data-q>🔊</button><div><div class="sent-jp" data-sentence="${esc(c.q)}">${furiganaHtml(c.q)}</div><details><summary class="small muted">English</summary>${esc(c.en)}</details></div></div>
      <div class="row" style="margin:14px 0"><button class="btn primary" data-ans>🎤 Answer</button><button class="btn" data-model>Show model answers</button><button class="btn" data-next>Next question →</button></div>
      <div class="out"></div><div class="model hidden"><h3>Model answers</h3>${c.a.map(a => `<div style="margin:6px 0" data-sentence="${esc(a)}"><span class="jpf" style="font-size:18px">${furiganaHtml(a)}</span> <button class="audio-btn" data-tts="${esc(a)}">🔊</button></div>`).join('')}</div></div>`;
    speak(c.q);
    body.querySelector('[data-q]').onclick = () => speak(c.q);
    body.querySelector('[data-next]').onclick = next;
    body.querySelector('[data-model]').onclick = () => body.querySelector('.model').classList.remove('hidden');
    body.querySelector('[data-ans]').onclick = async () => {
      const out = body.querySelector('.out');
      if (!canRecognize()) { toast('Speech recognition needs Chrome or Edge'); return; }
      out.innerHTML = '<span class="rec-dot"></span> Listening…';
      try {
        const t = await recognize({ onInterim: s => out.innerHTML = `<span class="rec-dot"></span> ${esc(s)}` });
        out.innerHTML = t ? `<div class="notice">You said: <span class="jpf" style="font-size:18px" data-sentence="${esc(t)}">${furiganaHtml(t)}</span> <button class="audio-btn" data-tts="${esc(t)}">🔊</button><div class="small muted">Compare with the model answers. If the transcript matches what you meant, your pronunciation was understood.</div></div>` : 'Nothing recognized — try again.';
      } catch (err) { out.innerHTML = `<span class="bad">${esc(err.message)}</span>`; }
    };
  };
  next();
}

const pron = `<div class="card"><h3>Korean pronunciation essentials</h3>
  <h3>1. Plain, tense, aspirated</h3><p>Korean has three kinds of ㄱ/ㄷ/ㅂ/ㅈ sounds: plain 불 (fire), tense 뿔 (horn), aspirated 풀 (grass). Plain is soft with a little air and a lower pitch; tense is tight, with no air; aspirated has a strong puff of air. Tense and aspirated words start on a higher pitch. Practise in <a href="#/kana?t=sounds">Hangul → Sounds</a> and the <a href="#/accent?tab=triplets">Pronunciation coach</a>.</p>
  <h3>2. Vowels English does not have</h3><p>ㅓ (eo) is open and unrounded, ㅗ (o) is rounded: 서울 is not "so-ul". ㅡ (eu) has flat, spread lips; ㅜ (u) is rounded. ㅐ and ㅔ sound the same for most young Seoul speakers.</p>
  <h3>3. Linking</h3><p>A final consonant moves to the next syllable when it starts with ㅇ: 한국어 [한구거], 읽어요 [일거요], 좋아요 [조아요] (ㅎ goes silent).</p>
  <h3>4. Nasalisation</h3><p>ㄱ/ㄷ/ㅂ sounds become ㅇ/ㄴ/ㅁ before ㄴ or ㅁ: 감사합니다 [감사함니다], 작년 [장년], 있는 [인는].</p>
  <h3>5. Tensing and aspiration</h3><p>After ㄱ/ㄷ/ㅂ the next plain consonant becomes tense: 학교 [학꾜], 식당 [식땅]. ㅎ next to ㄱ/ㄷ/ㅂ/ㅈ makes them aspirated: 좋다 [조타], 축하 [추카].</p>
  <h3>6. ㄹ</h3><p>Between vowels ㄹ is a light tap (like American "butter"): 사랑 [sarang]. At the end of a syllable it is an "l": 서울 [seoul]. ㄴ next to ㄹ becomes ㄹ: 신라 [실라].</p>
  <h3>7. Unreleased finals</h3><p>At the end of a word, ㄱ ㄷ ㅂ are not released: stop the air and stay closed. 밥 [bap] ends with your lips shut, 꽃 is said [꼳].</p>
  <h3>8. Melody</h3><p>Korean has no word tones. Sentences fall at the end; a rising end makes a question: 가요. (I go) / 가요? (Are you going?). The Pronunciation coach checks this too.</p></div>`;
