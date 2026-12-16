// Writing: word spelling (listen → type in Hangul), Hanja handwriting, sentence translation, journal with prompts
import { LEVELS, lvName } from '../levels.js';
import { kv, setKv, put, all, del } from '../store.js';
import { esc, fetchJSON, sample, uid, toast, confirmDialog, debounce, diffHtml } from '../util.js';
import { bindIME, unbindIME, furiganaHtml, loadTokenizer, similarity, readingOf, speak } from '../lang.js';
import { drawQuiz, animateStrokes } from '../stroke.js';
import { GRAMMAR, plain } from '../content/grammar.js';
import { WRITING_PROMPTS } from '../content/readings.js';
import { track } from '../main.js';
import { recordMiss, recordHit, logResult } from '../mastery.js';

export async function render(view, params) {
  track('writing');
  await loadTokenizer();
  let tab = params.tab || 'spell', level = kv('writeLevel', 1);
  const draw = () => {
    view.innerHTML = `<h1>Writing</h1><p class="sub">Spelling, translation drills, a journal, and Hanja handwriting with stroke-by-stroke checking. Type with a Korean keyboard, or on English keys: they turn into Hangul as you type (dkssud → 안녕).</p>
      <div class="tabs">${[['spell', 'Spelling'], ['translate', 'Translation drill'], ['journal', 'Journal'], ['kanji', 'Hanja handwriting'], ['tips', 'Tips']].map(([k, l]) => `<button data-tab="${k}" class="${tab === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      ${tab === 'kanji' || tab === 'translate' || tab === 'spell' ? `<div class="row" style="margin-bottom:14px">${LEVELS.map(l => `<button class="btn sm ${l === level ? 'on' : ''}" data-lv="${l}">${lvName(l)}</button>`).join('')}</div>` : ''}<div class="wbody"></div>`;
    const body = view.querySelector('.wbody');
    if (tab === 'spell') spelling(body, level);
    else if (tab === 'kanji') kanjiDrill(body, level);
    else if (tab === 'translate') translate(body, GRAMMAR.filter(g => g.lv === level));
    else if (tab === 'journal') journal(body);
    else body.innerHTML = tips;
  };
  draw();
  view.addEventListener('click', e => {
    const t = e.target.closest('[data-tab]'); if (t) { tab = t.dataset.tab; draw(); }
    const l = e.target.closest('[data-lv]'); if (l) { level = +l.dataset.lv; setKv('writeLevel', level); draw(); }
  });
}

// Listen to a word (its spelling is not shown) and type it: batchim, double consonants and sound changes are where it gets hard
async function spelling(body, level) {
  const vocab = (await fetchJSON('data/vocab.json')).filter(v => v[4] === level && /^[가-힣]{1,6}$/.test(v[1]));
  let score = 0, n = 0;
  const next = () => {
    // words whose spelling differs from their sound come up more often
    const tricky = vocab.filter(v => v[7] && v[7] !== v[1]);
    const v = sample(Math.random() < 0.6 && tricky.length ? tricky : vocab);
    body.innerHTML = `<div class="card" style="max-width:640px;margin:0 auto;text-align:center"><div class="hint-line">Listen and write the word in Hangul</div>
      <button class="audio-btn big" data-play>🔊</button><button class="btn sm" data-slow>🐢 slow</button><div class="small muted" style="margin-top:6px">${esc(v[3].split(';')[0])}</div>
      <input type="text" class="typein jpf" style="width:100%;font-size:24px;margin-top:12px;text-align:center" autocomplete="off" lang="ko">
      <div class="row" style="justify-content:center;margin-top:10px"><button class="btn primary" data-check>Check (Enter)</button><button class="btn" data-skip>Show</button></div><div class="res" style="margin-top:12px"></div><div class="small muted">${score}/${n}</div></div>`;
    const inp = body.querySelector('.typein'); bindIME(inp); inp.focus();
    speak(v[1]); body.querySelector('[data-play]').onclick = () => speak(v[1]); body.querySelector('[data-slow]').onclick = () => speak(v[1], { rate: 0.55 });
    const check = skip => {
      const g = inp.value.replace(/\s/g, ''); const ok = !skip && g === v[1];
      n++; if (ok) score++; logResult('writing', ok ? 100 : skip ? 0 : similarity(g, v[1]));
      ok ? recordHit('word', v[1], 'spelling') : recordMiss('word', v[1], { source: 'spelling' });
      body.querySelector('.res').innerHTML = `${ok ? '<div class="ok">✓ Correct</div>' : skip ? '' : `<div class="jpf" style="font-size:22px">${diffHtml(g, v[1])}</div>`}
        <div class="big-jp" style="font-size:40px">${esc(v[1])}</div>${v[7] && v[7] !== v[1] ? `<div class="small">Said as <b class="jpf">[${esc(v[7])}]</b> but spelled <b class="jpf">${esc(v[1])}</b>.</div>` : ''}${v[6] ? `<div class="small muted jpf">${esc(v[6])}</div>` : ''}
        <button class="btn primary" data-n style="margin-top:8px">Next →</button>`;
      body.querySelector('[data-n]').onclick = next; body.querySelector('[data-n]').focus();
    };
    body.querySelector('[data-check]').onclick = () => check(false); body.querySelector('[data-skip]').onclick = () => check(true);
    inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); check(false); } };
  };
  if (!vocab.length) { body.innerHTML = '<div class="empty">No words for this level.</div>'; return; }
  next();
}

async function kanjiDrill(body, level) {
  const kanji = (await fetchJSON('data/kanji.json')).filter(k => k.j === level);
  if (!kanji.length) { body.innerHTML = `<div class="empty">Hanja start at TOPIK 3. They are optional for speaking, but they help you guess the meaning of new words and are used in newspapers, names and signs. Pick TOPIK 3 or higher above.</div>`; return; }
  const next = () => {
    const k = sample(kanji);
    body.innerHTML = `<div class="split"><div class="card" style="text-align:center"><div class="hint-line">Write the character for</div><div class="meaning"><b>${esc(k.m.slice(0, 3).join(', '))}</b></div><div class="jpf muted">Korean sound: ${esc(k.on.slice(0, 3).join(', '))}</div><div class="dq"></div></div>
      <div class="card res" style="text-align:center"><p class="muted">Draw each stroke in the correct order and direction. After two misses on a stroke a hint appears.</p></div></div>`;
    drawQuiz(body.querySelector('.dq'), k.c, { onDone: r => { r.mistakes > 1 ? recordMiss('kanji', k.c, { source: 'handwriting' }) : recordHit('kanji', k.c, 'handwriting');
      const res = body.querySelector('.res');
      res.innerHTML = `<div class="score-ring ${r.mistakes ? '' : 'ok'}">${r.mistakes ? r.mistakes + ' mistake' + (r.mistakes > 1 ? 's' : '') : 'Perfect'}</div><a class="big-jp" href="#/kanji/${k.c}" style="text-decoration:none;color:inherit">${k.c}</a><div class="anim"></div><button class="btn primary" data-n>Next →</button>`;
      animateStrokes(res.querySelector('.anim'), k.c);
      res.querySelector('[data-n]').onclick = next;
    } });
  };
  next();
}

function translate(body, pool) {
  const items = pool.flatMap(g => g.ex.map(([j, e]) => ({ jp: plain(j), en: e, g })));
  const next = () => {
    const it = sample(items);
    body.innerHTML = `<div class="card" style="max-width:780px;margin:0 auto"><div class="hint-line">Translate into Korean (uses: <b class="jpf">${esc(it.g.p)}</b>)</div><div class="meaning" style="margin:10px 0"><b>${esc(it.en)}</b></div>
      <textarea class="ans jpf" style="min-height:70px;font-size:20px" placeholder="Type in Hangul (English keys turn into Hangul: wjsms → 저는)" lang="ko"></textarea>
      <div class="row" style="margin-top:8px"><button class="btn primary" data-check>Check (Ctrl+Enter)</button><button class="btn" data-show>Show answer</button><button class="btn" data-next>Skip →</button></div><div class="out" style="margin-top:12px"></div></div>`;
    const ta = body.querySelector('.ans'); bindIME(ta); ta.focus();
    const check = show => {
      const score = show ? null : similarity(ta.value, it.jp);
      body.querySelector('.out').innerHTML = `${score != null ? `<div class="score-ring ${score >= 85 ? 'ok' : score >= 60 ? '' : 'bad'}">${score}%</div><div class="small muted">Similarity of sounds (different but correct phrasings can score lower)</div><div class="jpf" style="font-size:18px">${diffHtml(readingOf(ta.value), readingOf(it.jp))}</div>` : ''}
        <div class="sent-jp" style="margin-top:10px" data-sentence="${esc(it.jp)}">${furiganaHtml(it.jp)} <button class="audio-btn" data-tts="${esc(it.jp)}">🔊</button></div><div class="small muted">${esc(it.g.p)} — ${esc(it.g.m)}</div><button class="btn primary" data-next2 style="margin-top:10px">Next →</button>`;
      body.querySelector('[data-next2]').onclick = next;
    };
    body.querySelector('[data-check]').onclick = () => check(false);
    body.querySelector('[data-show]').onclick = () => check(true);
    body.querySelector('[data-next]').onclick = next;
    ta.onkeydown = e => { if (e.key === 'Enter' && e.ctrlKey) check(false); };
  };
  next();
}

function journal(body) {
  const entries = all('journal').sort((a, b) => b.id - a.id);
  const prompt = sample(WRITING_PROMPTS);
  body.innerHTML = `<div class="split"><div class="card"><div class="spread"><b>New entry</b><button class="btn sm" data-np>New prompt</button></div>
    <div class="notice small"><b>Prompt (${lvName(prompt.lv)}):</b> <span class="pp">${esc(prompt.p)}</span><br><span class="jpf ph">${esc(prompt.hint)}</span></div>
    <label class="row small"><input type="checkbox" class="ime" checked> English keys → Hangul (turn off when using your own Korean keyboard)</label>
    <textarea class="jt jpf" style="min-height:200px;font-size:18px" placeholder="오늘은…"></textarea>
    <div class="spread small muted"><span class="wc">0 characters</span><button class="btn primary" data-save>Save entry</button></div></div>
    <div class="card"><b>Preview with romanization</b> <span class="small muted">(click words to check them)</span><div class="pv reader-text" style="margin-top:10px"></div><button class="btn sm" data-read>🔊 Read it to me</button></div></div>
    <h3>Past entries</h3>${entries.length ? entries.map(e => `<details class="card flat" style="margin-bottom:8px"><summary>${new Date(e.id).toLocaleDateString()} — <span class="jpf">${esc(e.text.slice(0, 40))}…</span> <span class="small muted">(${e.text.length} letters)</span></summary><div class="reader-text" style="margin-top:8px">${furiganaHtml(e.text)}</div><button class="btn sm" data-del="${e.id}">Delete</button></details>`).join('') : '<p class="muted">No entries yet. Writing a few sentences a day builds output fluency.</p>'}`;
  const ta = body.querySelector('.jt'); bindIME(ta);
  body.querySelector('.ime').onchange = e => { if (e.target.checked) bindIME(ta); else unbindIME(ta); };
  const upd = debounce(() => { body.querySelector('.pv').innerHTML = furiganaHtml(ta.value); body.querySelector('.wc').textContent = `${ta.value.replace(/\s/g, '').length} characters`; setKv('journalDraft', ta.value); }, 250);
  ta.value = kv('journalDraft', ''); upd();
  ta.oninput = upd;
  body.querySelector('[data-read]').onclick = () => speak(ta.value);
  body.querySelector('[data-np]').onclick = () => { const p = sample(WRITING_PROMPTS); body.querySelector('.pp').textContent = p.p; body.querySelector('.ph').textContent = p.hint; };
  body.querySelector('[data-save]').onclick = () => { if (!ta.value.trim()) return; put('journal', { id: Date.now(), text: ta.value.trim() }); setKv('journalDraft', ''); toast('Saved'); journal(body); };
  body.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { if (await confirmDialog('Delete this entry?', 'Delete')) { del('journal', +b.dataset.del); journal(body); } });
}

const tips = `<div class="card"><h3>Writing Korean</h3><ul>
  <li><b>Blocks:</b> every syllable is a block: consonant + vowel (+ final consonant). Vertical vowels (ㅏ ㅓ ㅣ) go to the right of the consonant, horizontal ones (ㅗ ㅜ ㅡ) below. Practise building blocks in <a href="#/kana?t=build">Hangul → Block builder</a>.</li>
  <li><b>Spell by meaning, not by sound:</b> 먹어요 is spelled with 먹 even though it is said [머거요]. Learning the stem of each word makes spelling easy.</li>
  <li><b>Spacing (띄어쓰기):</b> Korean puts spaces between words, and particles join the word before them: 저는 학교에 가요.</li>
  <li><b>Typing:</b> Korean keyboards use the 2-set (두벌식) layout: consonants on the left hand, vowels on the right. Add the Korean keyboard on Windows (Settings → Language) or Gboard on a phone. In this app the English keys work too: <code>dkssudgktpdy</code> = 안녕하세요.</li>
  <li><b>Speech levels:</b> write a diary in the plain -다 style (먹었다), messages in polite -요 style (먹었어요), and formal letters in -습니다.</li>
  <li><b>Hanja</b> are rarely written by hand, but recognising them helps with newspapers, names and the meaning of Sino-Korean words.</li>
  <li><b>Journal daily</b> — 3 sentences is enough. Check unknown words with the click dictionary in the preview.</li></ul></div>`;
