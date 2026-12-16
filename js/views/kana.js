// Hangul: syllable chart with sound, letter guide, syllable builder, final consonants, sound-change rules,
// letter quiz, lax/tense/aspirated listening drill and listen & type
import { col, get } from '../store.js';
import { esc, modal, shuffle, sample, fetchJSON } from '../util.js';
import { TABLE, CHART_VOWELS, CONSONANTS, VOWELS, BATCHIM, RULES, TRIPLETS, VOWEL_PAIRS, HINTS } from '../content/kana.js';
import { speak, bindIME, toHira } from '../lang.js';
import { join, split, pronounce, romanize } from '../hangul.js';
import { track } from '../main.js';
import { deckByName } from '../sched.js';
import { recordMiss, recordHit } from '../mastery.js';

// TOPIK 1–2 words of 1–3 syllables, for listen & type
let words = null;
async function loadWords() {
  if (words) return words;
  const vocab = await fetchJSON('data/vocab.json');
  words = vocab.filter(v => v[4] <= 2 && /^[가-힣]{1,3}$/.test(v[1])).map(v => ({ w: v[1], r: v[2], m: v[3].split(';')[0] }));
  return words;
}
const sound = j => { const c = CONSONANTS.find(x => x[0] === j); if (c) return join(j, 'ㅏ', ''); const v = VOWELS.find(x => x[0] === j); return v ? join('ㅇ', j, '') : j; };

export async function render(view, params) {
  track('kana');
  let tab = params.t || 'chart';
  const known = new Map();
  for (const c of col.cards.values()) { if (c.ord !== 0) continue; const n = get('notes', c.nid); if (n?.mid === 'nt-kana') known.set(n.fields.Syllable, c.type === 0 ? '' : c.ivl >= 21 ? 'var(--green)' : 'var(--blue)'); }
  const draw = () => {
    const deck = deckByName('한국어::0 Hangul');
    view.innerHTML = `<div class="spread"><div><h1>Hangul 한글</h1><p class="sub">The Korean alphabet: 14 consonants, 10 vowels, plus 5 doubled consonants and 11 combined vowels. Letters stack into syllable blocks. Most people can read it after a few days of practice.</p></div>
      ${deck ? `<a class="btn primary" href="#/review?deck=${deck.id}">Study Hangul flashcards</a>` : ''}</div>
      <div class="tabs">${[['chart', 'Syllable chart'], ['letters', 'Letters'], ['build', 'Build a block'], ['batchim', 'Final consonants'], ['rules', 'Sound changes'], ['quiz', 'Letter quiz'], ['sounds', 'ㄱ ㄲ ㅋ drill'], ['spell', 'Listen & type'], ['guide', 'How it works']].map(([k, l]) => `<button data-t="${k}" class="${tab === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      <div class="kana-body"></div>`;
    const body = view.querySelector('.kana-body');
    if (tab === 'chart') {
      body.innerHTML = `<p class="small muted">Every consonant with the 12 main vowels. Click a syllable to hear it. Dots: <span style="color:var(--blue)">●</span> learning <span style="color:var(--green)">●</span> known.</p>
        <div style="overflow-x:auto"><table class="hg-table"><thead><tr><th></th>${CHART_VOWELS.map(v => `<th><button class="linkish" data-say="${join('ㅇ', v, '')}">${v}</button><div class="small muted">${romanize(join('ㅇ', v, ''))}</div></th>`).join('')}</tr></thead><tbody>
        ${TABLE.map(([c, list]) => `<tr><th><button class="linkish" data-say="${join(c, 'ㅏ', '')}">${c}</button><div class="small muted">${CONSONANTS.find(x => x[0] === c)[2]}</div></th>${list.map(s => `<td class="kcell" data-syl="${s}"><div class="k">${s}</div><div class="small muted">${romanize(s)}</div>${known.get(s) ? `<span class="dot" style="background:${known.get(s)}"></span>` : ''}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    } else if (tab === 'letters') {
      const grp = (title, list, isC) => `<h3>${title}</h3><div class="grid">${list.map(x => `<div class="card flat"><div class="spread"><b style="font-size:34px" class="jpf">${x[0]}</b><button class="audio-btn" data-tts="${sound(x[0])}">🔊</button></div><div><b>${esc(isC ? x[2] : x[1])}</b>${isC ? ` <span class="small muted jpf">${x[1]}</span>` : ''}</div><div class="small">${esc(isC ? x[3] : x[2])}</div>${HINTS[x[0]] ? `<div class="small muted">💡 ${esc(HINTS[x[0]])}</div>` : ''}${known.get(x[0]) ? `<span class="dot" style="background:${known.get(x[0])}"></span>` : ''}</div>`).join('')}</div>`;
      body.innerHTML = `<div class="card">${grp('Basic consonants', CONSONANTS.filter(c => c[4] !== 'tense'), true)}${grp('Doubled (tense) consonants', CONSONANTS.filter(c => c[4] === 'tense'), true)}</div>
        <div class="card">${grp('Basic vowels', VOWELS.filter(v => v[3] === 'basic'), false)}${grp('Y-vowels (add a stroke)', VOWELS.filter(v => v[3] === 'y'), false)}${grp('Combined vowels', VOWELS.filter(v => v[3] === 'w'), false)}</div>`;
    } else if (tab === 'build') builder(body);
    else if (tab === 'batchim') body.innerHTML = `<div class="card"><h3>Final consonants (받침)</h3><p class="small">A syllable can end in a consonant written at the bottom of the block. There are many letters but only <b>7 final sounds</b>. When the next syllable starts with a vowel, the full letter comes back (옷 [ot] but 옷이 [오시]).</p>
      <div class="grid">${BATCHIM.map(([s, letters, w, m]) => `<div class="card flat"><div class="spread"><b style="font-size:26px">-${s}</b><button class="audio-btn" data-tts="${w}">🔊</button></div><div class="small">Written: <span class="jpf">${letters}</span></div><div style="font-size:24px" class="jpf">${w} <span class="small muted">[${pronounce(w)}] ${romanize(w)} · ${esc(m)}</span></div></div>`).join('')}</div></div>`;
    else if (tab === 'rules') body.innerHTML = `<div class="card"><h3>Sound changes</h3><p class="small">Korean spelling follows meaning, but speech changes sounds between syllables. Romanization in this app always follows how a word is <b>said</b>; the brackets show the spoken Hangul.</p>
      ${RULES.map(([t, d, w, m]) => `<div style="margin-bottom:14px"><b>${esc(t)}</b> <button class="audio-btn" data-tts="${w}">🔊</button><div class="small">${esc(d)}</div><div style="font-size:22px"><span class="jpf">${w}</span> → <span class="jpf">[${pronounce(w)}]</span> <span class="small muted">${romanize(w)} · ${esc(m)}</span></div></div>`).join('')}
      <div class="card flat"><b>Try any word</b><div class="row"><input class="rule-in" placeholder="e.g. 국물, 읽다, 꽃잎" style="flex:1" lang="ko"><button class="btn sm rule-go">Show</button></div><div class="rule-out" style="font-size:22px;margin-top:8px"></div></div></div>`;
    else if (tab === 'quiz') letterQuiz(body);
    else if (tab === 'sounds') soundDrill(body);
    else if (tab === 'spell') spellQuiz(body);
    else body.innerHTML = guide();
    const ri = body.querySelector('.rule-in');
    if (ri) { bindIME(ri); const go = () => { const w = ri.value.trim(); if (!w) return; body.querySelector('.rule-out').innerHTML = `<span class="jpf">${esc(w)}</span> → <span class="jpf">[${esc(pronounce(w))}]</span> <span class="small muted">${esc(romanize(w))}</span> <button class="audio-btn" data-tts="${esc(w)}">🔊</button>`; speak(w); }; body.querySelector('.rule-go').onclick = go; ri.onkeydown = e => { if (e.key === 'Enter') go(); }; }
  };
  draw();
  view.addEventListener('click', e => {
    const t = e.target.closest('[data-t]'); if (t) { tab = t.dataset.t; draw(); return; }
    const s = e.target.closest('[data-say]'); if (s && !s.closest('.modal')) { speak(s.dataset.say); return; }
    const k = e.target.closest('.kcell[data-syl]'); if (k) sylModal(k.dataset.syl);
  });
}

function sylModal(syl) {
  const [l, v] = split(syl);
  const finals = ['', 'ㄱ', 'ㄴ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅇ'].map(t => join(l, v, t));
  const c = CONSONANTS.find(x => x[0] === l), vw = VOWELS.find(x => x[0] === v);
  const m = modal(`<h2 style="margin-top:0"><span class="jpf" style="font-size:54px">${syl}</span> <span class="muted">${romanize(syl)}</span></h2>
    <p class="small"><b class="jpf">${l}</b> ${esc(c?.[2] || '')} — ${esc(c?.[3] || '')}<br><b class="jpf">${v}</b> ${esc(vw?.[1] || '')} — ${esc(vw?.[2] || '')}</p>
    <p class="small muted">With a final consonant:</p><div class="grid" style="grid-template-columns:repeat(7,1fr)">${finals.map(s => `<button class="card flat" data-say="${s}" style="text-align:center"><div class="jpf" style="font-size:28px">${s}</div><div class="small muted">${romanize(s)}</div></button>`).join('')}</div>
    <div class="row" style="justify-content:center;margin-top:10px"><button class="btn sm" data-all>▶ Play all</button></div>`, { wide: true });
  m.el.addEventListener('click', e => { const b = e.target.closest('[data-say]'); if (b) speak(b.dataset.say); });
  const playAll = () => { let i = 0; const nx = () => { if (i < finals.length && m.el.isConnected) speak(finals[i++], { onend: () => setTimeout(nx, 200) }); }; nx(); };
  m.el.querySelector('[data-all]').onclick = playAll; speak(syl);
}

// Pick a first consonant, a vowel and a final: see and hear the block
function builder(body) {
  const st = { l: 'ㅎ', v: 'ㅏ', t: 'ㄴ' };
  const FIN = ['', 'ㄱ', 'ㄴ', 'ㄷ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅅ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ', 'ㄲ', 'ㅆ'];
  const row = (k, list) => `<div class="row" style="flex-wrap:wrap;gap:4px;margin:6px 0">${list.map(x => `<button class="btn sm ${st[k] === x ? 'primary' : ''}" data-b="${k}" data-x="${x}">${x || '—'}</button>`).join('')}</div>`;
  const paint = () => {
    const s = join(st.l, st.v, st.t);
    body.innerHTML = `<div class="card" style="max-width:720px;margin:auto"><div style="text-align:center"><div class="jpf" style="font-size:96px;line-height:1.1">${s}</div><div style="font-size:22px">${romanize(s)} <button class="audio-btn" data-tts="${s}">🔊</button></div>
      <p class="small muted">${/[ㅗㅛㅜㅠㅡ]/.test(st.v) ? 'Horizontal vowels (ㅗ ㅛ ㅜ ㅠ ㅡ) go <b>under</b> the consonant.' : 'Vertical vowels (ㅏ ㅓ ㅣ …) go to the <b>right</b> of the consonant.'} ${st.t ? 'The final consonant (받침) sits at the bottom.' : ''}</p></div>
      <b>First consonant</b>${row('l', CONSONANTS.map(c => c[0]))}<b>Vowel</b>${row('v', VOWELS.map(v => v[0]))}<b>Final consonant</b>${row('t', FIN)}</div>`;
  };
  paint();
  body.onclick = e => { const b = e.target.closest('[data-b]'); if (!b) return; st[b.dataset.b] = b.dataset.x; paint(); speak(join(st.l, st.v, st.t)); };
}

// See a letter or syllable → choose its romanization
function letterQuiz(body) {
  let score = 0, n = 0;
  const pool = [...CONSONANTS.map(c => [join(c[0], 'ㅏ', ''), c[0]]), ...VOWELS.map(v => [join('ㅇ', v[0], ''), v[0]]), ...TABLE.flatMap(([, l]) => l).map(s => [s, s])];
  const next = () => {
    const [syl, shown] = sample(pool); const right = romanize(syl);
    const opts = new Set([right]); while (opts.size < 4) opts.add(romanize(sample(pool)[0]));
    const list = shuffle([...opts]);
    body.querySelector('.qz').innerHTML = `<div style="text-align:center"><div class="jpf" style="font-size:80px">${syl}</div><p class="small muted">How is it read? (keys 1–4)</p></div><div class="choices">${list.map((o, i) => `<button class="choice" data-x="${o}" style="text-align:center;font-size:22px">${i + 1}. ${o}</button>`).join('')}</div><div class="res small muted" style="text-align:center"></div>`;
    const answer = x => {
      n++; const ok = x === right; if (ok) score++; ok ? recordHit('kana', shown, 'letter quiz') : recordMiss('kana', shown, { source: 'letter quiz' });
      body.querySelectorAll('.choice').forEach(b => { if (b.dataset.x === right) b.classList.add('right'); else if (b.dataset.x === x) b.classList.add('wrong'); });
      body.querySelector('.res').innerHTML = `<span class="jpf" style="font-size:26px">${syl}</span> = ${right}`;
      body.querySelector('.sc').textContent = `${score} / ${n}`; document.onkeydown = null; speak(syl);
      setTimeout(() => body.isConnected && next(), ok ? 900 : 1900);
    };
    body.querySelectorAll('.choice').forEach(b => b.onclick = () => answer(b.dataset.x));
    document.onkeydown = e => { if (/^[1-4]$/.test(e.key) && body.isConnected) answer(list[+e.key - 1]); };
  };
  body.innerHTML = `<div class="spread"><b>Read the Hangul</b><b class="sc">0 / 0</b></div><div class="card" style="max-width:560px;margin:16px auto"><div class="qz"></div></div>`;
  next();
}

// Hear a word → which one was it? (lax / tense / aspirated, and vowel pairs)
function soundDrill(body) {
  let score = 0, n = 0;
  const sets = [...TRIPLETS.map(t => t.filter(Boolean)), ...VOWEL_PAIRS];
  const next = () => {
    const set = sample(sets); const it = sample(set);
    body.querySelector('.qz').innerHTML = `<div style="text-align:center"><button class="audio-btn big" data-tts="${it[0]}">🔊</button><p class="small muted">Which word did you hear? Plain sounds are soft; tense ones (ㄲ ㄸ ㅃ ㅆ ㅉ) are tight with a higher pitch; aspirated ones (ㅋ ㅌ ㅍ ㅊ) have a puff of air.</p></div>
      <div class="choices">${set.map(([w, m]) => `<button class="choice" data-x="${w}" style="text-align:center"><span class="jpf" style="font-size:26px">${w}</span><div class="small muted">${romanize(w)} · ${esc(m)}</div></button>`).join('')}</div><div class="res small muted" style="text-align:center"></div>`;
    speak(it[0], { rate: 0.8 });
    body.querySelectorAll('.choice').forEach(b => b.onclick = () => {
      n++; const ok = b.dataset.x === it[0]; if (ok) score++; ok ? recordHit('kana', it[0], 'sound drill') : recordMiss('kana', it[0], { source: 'sound drill', weight: 0.5 });
      body.querySelectorAll('.choice').forEach(x => { if (x.dataset.x === it[0]) x.classList.add('right'); else if (x === b) x.classList.add('wrong'); });
      body.querySelector('.sc').textContent = `${score} / ${n}`; setTimeout(() => body.isConnected && next(), ok ? 1000 : 2200);
    });
  };
  body.innerHTML = `<div class="spread"><b>Similar sounds</b><b class="sc">0 / 0</b></div><div class="card" style="max-width:600px;margin:16px auto"><div class="qz"></div></div>`;
  next();
}

// Hear a word → type it in Hangul (English keys are turned into Hangul with the 2-set layout)
async function spellQuiz(body) {
  const list = await loadWords(); let score = 0, n = 0;
  const next = () => {
    const it = sample(list);
    body.querySelector('.qz').innerHTML = `<div style="text-align:center"><button class="audio-btn big" data-tts="${it.w}">🔊</button><p class="small muted">Type the word in Hangul. No Korean keyboard? Type on the standard layout: <code>gksrnr</code> → 한국.</p><input type="text" class="typeq" style="width:220px;font-size:22px;text-align:center" autocomplete="off" lang="ko"></div><div class="res" style="text-align:center;margin-top:10px"></div>`;
    speak(it.w);
    const inp = body.querySelector('.typeq'); bindIME(inp); inp.focus();
    inp.onkeydown = e => {
      if (e.key !== 'Enter') return;
      n++; const ok = toHira(inp.value) === toHira(it.w); if (ok) score++;
      ok ? recordHit('word', it.w, 'listen & type') : recordMiss('word', it.w, { source: 'listen & type', weight: 0.5 });
      body.querySelector('.res').innerHTML = `${ok ? '✓' : '✗'} <span class="jpf" style="font-size:26px">${it.w}</span> <b>${esc(romanize(it.w))}</b> — ${esc(it.m)}`;
      body.querySelector('.sc').textContent = `${score} / ${n}`; inp.onkeydown = null; setTimeout(() => body.isConnected && next(), ok ? 1100 : 2600);
    };
  };
  body.innerHTML = `<div class="spread"><b>Listen &amp; type</b><b class="sc">0 / 0</b></div><div class="card" style="max-width:560px;margin:16px auto"><div class="qz"></div></div>`;
  next();
}

const guide = () => `<div class="card"><h3>How Hangul works</h3><ul>
  <li>Hangul was created in 1443 under King Sejong so that everyone could read. Consonant shapes copy the mouth: ㄱ the back of the tongue, ㄴ the tongue tip, ㅁ the lips, ㅅ a tooth, ㅇ the throat.</li>
  <li>Letters are grouped into <b>syllable blocks</b>: consonant + vowel (+ final consonant). 한 = ㅎ + ㅏ + ㄴ, 국 = ㄱ + ㅜ + ㄱ.</li>
  <li>A block always starts with a consonant. If the syllable starts with a vowel sound, write the silent <b>ㅇ</b>: 아, 오, 이.</li>
  <li>There are three kinds of consonants: <b>plain</b> (ㄱ ㄷ ㅂ ㅅ ㅈ: soft, no air), <b>tense</b> (ㄲ ㄸ ㅃ ㅆ ㅉ: tight, no air, higher pitch) and <b>aspirated</b> (ㅋ ㅌ ㅍ ㅊ: a strong puff of air). The difference changes the meaning: 불 fire, 뿔 horn, 풀 grass.</li>
  <li>Plain ㄱ ㄷ ㅂ ㅈ sound like k t p ch at the start of a word and like g d b j between vowels: 바보 [babo].</li>
  <li>Only 7 sounds are possible at the end of a syllable (k n t l m p ng). The written letter comes back when a vowel follows: 꽃 [kkot], 꽃이 [꼬치].</li>
  <li>Words are separated by spaces, but particles and endings are written together with their word: 학교에서 = 학교 + 에서.</li>
  <li><b>Romanization</b> in this app is the official Revised Romanization of the <i>spoken</i> form, shown over each syllable. Use it as a crutch at first, then set it to "words I don't know" or off in Settings.</li></ul>
  <h3>Typing Korean</h3><p>Answer boxes in this app turn English keys into Hangul using the standard Korean 2-set (두벌식) layout: <code>dkssudgktpdy</code> → 안녕하세요. You can turn this off in Settings. To type everywhere, add a Korean keyboard to your phone or computer.</p>
  <table class="field-tbl">${[['ㅂ ㅈ ㄷ ㄱ ㅅ', 'q w e r t'], ['ㅛ ㅕ ㅑ ㅐ ㅔ', 'y u i o p'], ['ㅁ ㄴ ㅇ ㄹ ㅎ', 'a s d f g'], ['ㅗ ㅓ ㅏ ㅣ', 'h j k l'], ['ㅋ ㅌ ㅊ ㅍ ㅠ ㅜ ㅡ', 'z x c v b n m'], ['ㅃ ㅉ ㄸ ㄲ ㅆ ㅒ ㅖ', 'Shift + q w e r t o p']].map(([a, b]) => `<tr><td class="jpf">${a}</td><td><code>${b}</code></td></tr>`).join('')}</table></div>`;
