// Listening: dictation, comprehension, sound discrimination, conversation listening
import { LEVELS, lvName } from '../levels.js';
import { kv, setKv } from '../store.js';
import { esc, fetchJSON, sample, shuffle, pick, diffHtml } from '../util.js';
import { speak, stopSpeaking, bindIME, readingOf, toHira, furiganaHtml, loadTokenizer, similarity } from '../lang.js';
import { track } from '../main.js';
import { mcq } from './common.js';
import { recordMiss, recordHit, logResult, missedWords } from '../mastery.js';

export async function render(view, params) {
  track('listening');
  await loadTokenizer();
  const ex = await fetchJSON('data/examples.json');
  let tab = params.tab || 'dictation', level = kv('listenLevel', 1), rate = kv('listenRate', 0.9);
  const draw = () => {
    view.innerHTML = `<h1>Listening</h1><p class="sub">Train your ear. Use the speed control: start slow, then push to natural speed (1.0) and beyond.</p>
      <div class="tabs">${[['dictation', 'Dictation'], ['comp', 'Comprehension'], ['sounds', 'Sound discrimination'], ['tips', 'Tips']].map(([k, l]) => `<button data-tab="${k}" class="${tab === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      <div class="row" style="margin-bottom:14px">${LEVELS.map(l => `<button class="btn sm ${l === level ? 'on' : ''}" data-lv="${l}">${lvName(l)}</button>`).join('')}
      <span class="small muted" style="margin-left:12px">Speed</span><input type="range" min="0.5" max="1.5" step="0.05" value="${rate}" class="rate"><b class="rv small">${rate}×</b></div><div class="lbody"></div>`;
    const body = view.querySelector('.lbody');
    view.querySelector('.rate').oninput = e => { rate = +e.target.value; setKv('listenRate', rate); view.querySelector('.rv').textContent = rate + '×'; };
    const pool = ex.filter(e => e[4] === level && e[0].length <= (level <= 2 ? 14 : level <= 4 ? 22 : 40));
    const say = t => speak(t, { rate });
    if (tab === 'dictation') dictation(body, pool, say);
    else if (tab === 'comp') comprehension(body, pool, say);
    else if (tab === 'sounds') sounds(body, say);
    else body.innerHTML = tips;
  };
  draw();
  view.addEventListener('click', e => {
    const t = e.target.closest('[data-tab]'); if (t) { tab = t.dataset.tab; draw(); }
    const l = e.target.closest('[data-lv]'); if (l) { level = +l.dataset.lv; setKv('listenLevel', level); draw(); }
  });
  return () => stopSpeaking();
}

function dictation(body, pool, say) {
  let score = 0, n = 0;
  const next = () => {
    const e = sample(pool);
    body.innerHTML = `<div class="card" style="max-width:760px;margin:0 auto;text-align:center"><div class="hint-line">Listen and type what you hear in Hangul (no Korean keyboard? type on the English keys: dkssud → 안녕)</div>
      <button class="audio-btn big" data-play>🔊</button><button class="btn sm" data-slow>🐢 slow</button>
      <div style="margin-top:14px"><input type="text" class="typein" style="width:100%" autocomplete="off"></div>
      <div class="row" style="justify-content:center;margin-top:10px"><button class="btn primary" data-check>Check (Enter)</button><button class="btn" data-skip>Show answer</button></div><div class="res" style="margin-top:14px"></div>
      <div class="small muted" style="margin-top:8px">Score ${score}/${n}</div></div>`;
    const inp = body.querySelector('.typein'); bindIME(inp); inp.focus();
    say(e[0]);
    body.querySelector('[data-play]').onclick = () => say(e[0]);
    body.querySelector('[data-slow]').onclick = () => speak(e[0], { rate: 0.6 });
    const check = (skip) => {
      // Spacing and punctuation do not count; spelling does (a word spelled as it sounds is shown as a near miss)
      const target = toHira(e[0]);
      const given = toHira(inp.value);
      const givenR = given;
      const sim = skip ? 0 : given === target ? 100 : similarity(inp.value, e[0]);
      n++; if (sim >= 90) score++; logResult('listening', sim); if (!skip) missedWords(e[0], inp.value).forEach(w => recordMiss('word', w, { source: 'dictation', context: e[0] }));
      body.querySelector('.res').innerHTML = `${skip ? '' : `<div class="score-ring ${sim >= 90 ? 'ok' : sim >= 60 ? '' : 'bad'}">${sim}%</div><div class="jpf" style="font-size:20px">${diffHtml(givenR, target)}</div>`}
        <div class="sent-jp" style="margin-top:8px" data-sentence="${esc(e[0])}">${furiganaHtml(e[0])}</div><div class="muted">${esc(e[1])}</div><button class="btn primary" data-next style="margin-top:10px">Next →</button>`;
      body.querySelector('[data-next]').onclick = next; body.querySelector('[data-next]').focus();
    };
    body.querySelector('[data-check]').onclick = () => check(false);
    body.querySelector('[data-skip]').onclick = () => check(true);
    inp.onkeydown = ev => { if (ev.key === 'Enter') check(false); };
  };
  next();
}

function comprehension(body, pool, say) {
  let score = 0, n = 0;
  const next = () => {
    const e = sample(pool); const others = pick(pool.filter(x => x !== e), 3);
    const opts = shuffle([e, ...others]);
    body.innerHTML = `<div class="spread"><span class="muted small">Listen (text hidden) and choose the meaning</span><b>${score}/${n}</b></div><div class="card qz" style="max-width:760px;margin:12px auto"></div><div style="text-align:center"><button class="btn primary nx hidden">Next →</button></div>`;
    mcq(body.querySelector('.qz'), { prompt: `<div style="text-align:center"><button class="audio-btn big" data-again>🔊</button></div>`, choices: opts.map(o => esc(o[1])), answer: opts.indexOf(e) }, ok => {
      n++; if (ok) score++; logResult('listening', ok ? 100 : 0); if (!ok) recordMiss('word', e[3], { source: 'listening', context: e[0] });
      body.querySelector('.mcq-after').innerHTML = `<div class="sent-jp" data-sentence="${esc(e[0])}">${furiganaHtml(e[0])}</div>`;
      body.querySelector('.nx').classList.remove('hidden');
    });
    body.querySelector('[data-again]').onclick = () => say(e[0]);
    body.querySelector('.nx').onclick = next;
    say(e[0]);
  };
  next();
}

// Minimal pairs: plain / tense / aspirated consonants, ㅓ/ㅗ, ㅡ/ㅜ, ㅐ/ㅔ-free vowel pairs, final consonants and sound changes
const PAIRS = [['불', '뿔'], ['불', '풀'], ['달', '딸'], ['달', '탈'], ['자다', '짜다'], ['자다', '차다'], ['방', '빵'], ['비다', '피다'], ['살', '쌀'], ['사다', '싸다'], ['굴', '꿀'], ['개', '깨'], ['토끼', '도끼'], ['커요', '거요'],
  ['서울', '소울'], ['어리다', '오리다'], ['벌', '볼'], ['정', '종'], ['그', '구'], ['쓰다', '쑤다'], ['글', '굴'], ['여기', '요기'], ['열', '욜'],
  ['반', '방'], ['감', '강'], ['산', '삼'], ['밥', '밧'], ['곧', '곡'], ['안', '앙'], ['문', '뭄'], ['일', '인'],
  ['의자', '이자'], ['왜', '외'], ['줘', '조'], ['연기', '연이']];
function sounds(body, say) {
  let score = 0, n = 0;
  const next = () => {
    const pair = sample(PAIRS); const target = sample(pair);
    body.innerHTML = `<div class="card" style="max-width:520px;margin:0 auto;text-align:center"><div class="hint-line">Which one did you hear? Listen for plain / tense / aspirated consonants (ㄱ ㄲ ㅋ), the vowels ㅓ/ㅗ and ㅡ/ㅜ, and the final consonant.</div><button class="audio-btn big" data-again>🔊</button>
      <div class="choices">${shuffle(pair).map(p => `<button class="choice" style="text-align:center;font-size:22px" data-p="${p}"><span class="jpf">${p}</span><br><span class="small">${esc(readingOf(p))}</span></button>`).join('')}</div><div class="small muted" style="margin-top:10px">${score}/${n}</div></div>`;
    say(target);
    body.querySelector('[data-again]').onclick = () => say(target);
    body.querySelectorAll('.choice').forEach(b => b.onclick = () => {
      n++; const ok = b.dataset.p === target; if (ok) score++; logResult('listening', ok ? 100 : 0);
      body.querySelectorAll('.choice').forEach(x => x.classList.add(x.dataset.p === target ? 'right' : 'wrong'));
      pair.forEach((p, i) => setTimeout(() => say(p), 600 + i * 1300));
      setTimeout(next, 3400);
    });
  };
  next();
}

const tips = `<div class="card"><h3>Becoming able to understand spoken Korean</h3><ol>
  <li><b>Volume matters most.</b> Hundreds of hours of listening are needed. Keep Korean audio running while commuting, cooking, cleaning.</li>
  <li><b>Active + passive.</b> Active: dictation, comprehension drills, intensive re-listening of one scene. Passive: background audio of things you've already watched.</li>
  <li><b>Re-listen.</b> Re-watching an episode you understood ~70% of is one of the best exercises.</li>
  <li><b>Dictation</b> exposes exactly what you can't hear yet — plain vs tense vs aspirated consonants, final consonants, and endings like -어요 / -었어요 / -을 거예요.</li>
  <li><b>Raise the speed</b> once 1.0× is comfortable — it makes natural speed feel slow.</li>
  <li>Use the <a href="#/immersion">Immersion player</a> with subtitles blurred: listen first, reveal only when lost.</li></ol></div>`;
