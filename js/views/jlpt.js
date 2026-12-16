// TOPIK mock tests (TOPIK 1 – TOPIK 6): vocabulary, characters, grammar, reading and listening sections, generated from the course data.
import { LEVELS, lvName } from '../levels.js';
import { put, all } from '../store.js';
import { esc, fetchJSON, shuffle, pick, sample, toast, uid } from '../util.js';
import { furiganaHtml, loadTokenizer, speak, stopSpeaking, tokenize } from '../lang.js';
import { GRAMMAR } from '../content/grammar.js';
import { READINGS, CONVERSATIONS } from '../content/readings.js';
import { grammarQuestion } from './grammar.js';
import { track } from '../main.js';
import { recordMiss, recordHit, logResult } from '../mastery.js';

// TOPIK I (levels 1–2): listening + reading, 200 points. TOPIK II (levels 3–6): listening + reading + writing, 300 points.
// The level is decided by the total score: TOPIK I 80 → level 1, 140 → level 2; TOPIK II 120 / 150 / 190 / 230 → levels 3–6.
const MAX = L => L <= 2 ? 200 : 300;
const PASS = L => ({ 1: 80, 2: 140, 3: 120, 4: 150, 5: 190, 6: 230 })[L];

export async function render(view, params) {
  track('jlpt');
  await loadTokenizer();
  const draw = () => {
    const hist = all('tests').sort((a, b) => b.id - a.id);
    view.innerHTML = `<h1>TOPIK Practice Tests</h1><p class="sub">Mock exams generated from the course material in the TOPIK format: TOPIK I (levels 1–2) has listening and reading, TOPIK II (levels 3–6) adds writing. Each attempt is different.</p>
      <div class="grid">${LEVELS.map(L => { const best = Math.max(0, ...hist.filter(h => h.lv === L).map(h => h.score)); return `<div class="card"><div class="spread"><h2 style="margin:0">${lvName(L)}</h2>${best ? `<span class="pill">best ${best}/${MAX(L)}</span>` : ''}</div>
        <p class="small muted">${['', 'TOPIK I · level 1: basic survival Korean: greetings, buying things, ordering food, about 800 words.', 'TOPIK I · level 2: everyday tasks such as phone calls and asking favours, using public places, about 1,500–2,000 words.', 'TOPIK II · level 3: daily life without difficulty, social relationships, the difference between spoken and written Korean.', 'TOPIK II · level 4: public services, work, news and newspapers at a basic level, Korean culture.', 'TOPIK II · level 5: some professional fields, formal and informal language for the situation.', 'TOPIK II · level 6: fluent, accurate Korean for research and work, unfamiliar topics.'][L]}</p>
        <div class="row"><button class="btn primary" data-full="${L}">Full mock test</button><button class="btn sm" data-sec="${L}:vocab">Vocab</button><button class="btn sm" data-sec="${L}:grammar">Grammar</button><button class="btn sm" data-sec="${L}:reading">Reading</button><button class="btn sm" data-sec="${L}:listening">Listening</button></div></div>`; }).join('')}</div>
      <h2>History</h2>${hist.length ? `<table class="tbl"><tr><th>Date</th><th>Level</th><th>Type</th><th>Score</th><th>Result</th></tr>${hist.slice(0, 30).map(h => `<tr><td>${new Date(h.id).toLocaleString()}</td><td>${lvName(h.lv)}</td><td>${h.kind}</td><td>${h.kind === 'full' ? `${h.score}/${MAX(h.lv)}` : `${h.correct}/${h.total}`}</td><td>${h.kind === 'full' ? (h.pass ? '<b class="ok">Pass</b>' : '<b class="bad">Not yet</b>') : ''}</td></tr>`).join('')}</table>` : '<p class="muted">No tests taken yet.</p>'}
      <h2>About the TOPIK</h2><div class="card small"><p>The TOPIK (한국어능력시험, Test of Proficiency in Korean) is run by the National Institute for International Education. There are two papers. <b>TOPIK I</b> has Listening (30 questions) and Reading (40), 100 points each: 80+ out of 200 gives level 1, 140+ level 2. <b>TOPIK II</b> has Listening (50), Writing (4 tasks, including two essays) and Reading (50), 100 points each: 120+ out of 300 is level 3, 150+ level 4, 190+ level 5, 230+ level 6. All reading and listening questions are multiple choice with 4 options. The paper test is held several times a year, and an internet-based TOPIK (IBT) is offered in many countries.</p><p class="muted">These mocks use your course words, grammar, readings and dialogues, and are scored the same way. In the writing part the real test has open answers; here you get the grammar and word-choice part, and you can practise essays in <a href="#/writing">Writing</a> with AI feedback.</p></div>`;
  };
  draw();
  view.addEventListener('click', e => {
    const f = e.target.closest('[data-full]'); if (f) return runTest(view, +f.dataset.full, ['vocab', 'grammar', 'reading', 'listening'], 'full', draw);
    const s = e.target.closest('[data-sec]'); if (s) { const [L, sec] = s.dataset.sec.split(':'); runTest(view, +L, [sec], sec, draw); }
  });
  return () => stopSpeaking();
}

async function buildQuestions(L, sec) {
  const [vocab, ex] = await Promise.all([fetchJSON('data/vocab.json'), fetchJSON('data/examples.json')]);
  const lv = vocab.filter(v => v[4] === L);
  const qs = [];
  if (sec === 'vocab') {
    const maxLen = L <= 2 ? 20 : 40;
    const ctx = ex.filter(e => e[4] === L && e[1] && e[0].includes(e[3]) && e[0].length < maxLen);
    // 1) meaning of the underlined word (TOPIK: 밑줄 친 부분의 의미)
    for (const e of pick(ctx, 4)) {
      const v = vocab.find(x => x[0] === e[2]); if (!v) continue;
      const g = m => m.split(/;/)[0].trim(); const correct = g(v[3]);
      const wrong = [...new Set(pick(lv.filter(x => x[0] !== v[0] && x[5] === v[5]), 8).map(x => g(x[3])))].filter(x => x && x !== correct).slice(0, 3);
      if (wrong.length < 3) continue;
      const choices = shuffle([correct, ...wrong]);
      qs.push({ sec: 'vocab', item: ['word', v[1]], type: '어휘', prompt: `<p class="small muted">What does the underlined part mean?</p><div class="sent-jp" style="font-size:22px">${esc(e[0]).replace(esc(e[3]), `<u><b>${esc(e[3])}</b></u>`)}</div>`, choices: choices.map(esc), answer: choices.indexOf(correct) });
    }
    // 2) choose the word for the blank (TOPIK: (　)에 들어갈 가장 알맞은 것)
    for (const e of pick(ctx, 6)) {
      const v = vocab.find(x => x[0] === e[2]); if (!v || v[1] !== e[3]) continue;
      const samePos = lv.filter(x => x[0] !== v[0] && x[5] === v[5] && x[1] !== v[1]);
      const opts = shuffle([e[3], ...pick(samePos, 3).map(x => x[1])]);
      qs.push({ sec: 'vocab', item: ['word', e[3]], type: '빈칸', prompt: `<p class="small muted">Choose the best word for (　　).</p><div class="sent-jp" style="font-size:22px">${esc(e[0].replace(e[3], '(　　)'))}</div><div class="small muted">${esc(e[1])}</div>`, choices: opts.map(esc), answer: opts.indexOf(e[3]) });
    }
    // 3) particles (TOPIK I reading: 조사)
    const fam = [['은', '는', '이', '가'], ['을', '를', '이', '가'], ['에', '에서', '에게', '로'], ['도', '만', '은', '는'], ['와', '과', '하고', '의']];
    const core = new Set(fam.flat());
    for (const e of shuffle(ex.filter(x => x[4] <= L && x[1] && x[0].length < maxLen)).slice(0, 80)) {
      if (qs.filter(q => q.type === '조사').length >= (L <= 2 ? 4 : 2)) break;
      const toks = tokenize(e[0]); if (toks.map(t => t.surface_form).join('') !== e[0]) continue;
      let pos = 0; const spots = []; toks.forEach((t, k) => { if (t.k === 'j' && core.has(t.surface_form) && k > 0) spots.push([pos, t.surface_form]); pos += t.surface_form.length; });
      if (!spots.length) continue;
      const [at, ans] = sample(spots); const f = fam.find(x => x.includes(ans));
      const opts = shuffle([ans, ...shuffle(f.filter(x => x !== ans)).slice(0, 3)]);
      qs.push({ sec: 'vocab', item: ['grammar', ans], type: '조사', prompt: `<p class="small muted">Choose the particle for (　).</p><div class="sent-jp" style="font-size:22px">${esc(e[0].slice(0, at))}(　)${esc(e[0].slice(at + ans.length))}</div><div class="small muted">${esc(e[1])}</div>`, choices: opts.map(esc), answer: opts.indexOf(ans) });
    }
  }
  if (sec === 'grammar') {
    const pool = GRAMMAR.filter(g => g.lv === L);
    const pool2 = GRAMMAR.filter(g => g.lv >= L);
    for (let i = 0; i < 10; i++) { const q = grammarQuestion(i < 7 ? pool : pool2); qs.push({ sec: 'grammar', item: ['grammar', q.g.id], type: '문법', prompt: `<p class="small muted">Choose the grammar that fits the blank.</p>${q.prompt.replace('class="sent-jp jp"', 'class="sent-jp jp noclick"')}`, choices: q.choices, answer: q.answer, explain: q.explain }); }
  }
  if (sec === 'reading') {
    for (const r of READINGS.filter(x => x.lv === L)) {
      const passage = `<div class="passage" style="font-size:16px;line-height:2.1">${r.text.split('\n').map(p => `<p>${furiganaHtml(p, { clickable: false })}</p>`).join('')}</div>`;
      r.q.forEach(([q, ch, a], i) => qs.push({ sec: 'reading', type: '읽기', passage: i === 0 ? passage : null, passageId: r.id, prompt: `<b class="jpf">${furiganaHtml(q, { clickable: false })}</b>`, choices: ch.map(c => furiganaHtml(c, { clickable: false })), answer: a }));
    }
  }
  if (sec === 'listening') {
    const pool = ex.filter(e => e[4] === L && e[0].length <= (L <= 2 ? 14 : 36));
    for (const e of pick(pool, 6)) {
      const others = pick(pool.filter(x => x !== e), 3); const opts = shuffle([e, ...others]);
      qs.push({ sec: 'listening', type: '듣기', audio: e[0], prompt: `<p class="small muted">Listen and choose what the speaker means.</p>`, choices: opts.map(o => esc(o[1])), answer: opts.indexOf(e), after: e[0] });
    }
    const conv = CONVERSATIONS.filter(c => Math.abs(c.lv - L) <= 1);
    for (const c of pick(conv, 4)) {
      const wrong = pick(CONVERSATIONS.filter(x => x !== c), 2).map(x => x.a[0]);
      const opts = shuffle([c.a[0], ...wrong]);
      qs.push({ sec: 'listening', type: '대화', audio: c.q, prompt: `<p class="small muted">Listen to the question and choose the best response.</p>`, choices: opts.map(o => esc(o)), answer: opts.indexOf(c.a[0]), after: c.q });
    }
  }
  return qs;
}
async function runTest(view, L, sections, kind, back) {
  view.innerHTML = '<div class="empty">Preparing test…</div>';
  const qs = []; for (const s of sections) qs.push(...await buildQuestions(L, s));
  if (!qs.length) { toast('Not enough material for this section'); back(); return; }
  const answers = new Array(qs.length).fill(null);
  const minutes = Math.round(qs.length * (L <= 2 ? 1.4 : 1.2) + (sections.includes('reading') ? 10 : 0));
  const endAt = Date.now() + minutes * 60000;
  let i = 0;
  view.innerHTML = `<div class="spread"><h1>${lvName(L)} ${kind === 'full' ? 'Mock test' : kind}</h1><div class="row"><span class="timer"></span><button class="btn" data-submit>Finish &amp; score</button></div></div>
    <div class="row qnav" style="gap:4px;margin:10px 0"></div><div class="card qbox"></div><div class="row" style="justify-content:space-between;margin-top:12px"><button class="btn" data-prev>← Previous</button><button class="btn primary" data-next>Next →</button></div>`;
  const timer = view.querySelector('.timer');
  const iv = setInterval(() => { const left = Math.max(0, endAt - Date.now()); timer.textContent = `⏱ ${Math.floor(left / 60000)}:${String(Math.floor(left / 1000) % 60).padStart(2, '0')}`; if (!left) finish(); if (!view.isConnected) clearInterval(iv); }, 500);
  const nav = () => { view.querySelector('.qnav').innerHTML = qs.map((q, k) => `<button class="btn sm ${k === i ? 'on' : ''}" data-go="${k}" style="min-width:34px;${answers[k] != null ? 'background:var(--panel2)' : ''}">${k + 1}</button>`).join(''); };
  const showQ = () => {
    const q = qs[i];
    const passage = q.passageId ? qs.find(x => x.passageId === q.passageId && x.passage)?.passage : '';
    view.querySelector('.qbox').innerHTML = `<div class="small muted">${q.sec.toUpperCase()} · ${q.type} · Question ${i + 1}/${qs.length}</div>${passage || ''}${q.audio ? `<div style="text-align:center;margin:10px"><button class="audio-btn big" data-play>🔊</button></div>` : ''}${q.prompt}
      <div class="choices">${q.choices.map((c, k) => `<button class="choice ${answers[i] === k ? 'on' : ''}" data-ch="${k}" style="${answers[i] === k ? 'border-color:var(--accent);background:var(--accent-soft)' : ''}">${k + 1}. ${c}</button>`).join('')}</div>`;
    if (q.audio) { speak(q.audio); view.querySelector('[data-play]').onclick = () => speak(q.audio); }
    nav();
  };
  view.onclick = e => {
    const ch = e.target.closest('[data-ch]'); if (ch) { answers[i] = +ch.dataset.ch; showQ(); return; }
    const g = e.target.closest('[data-go]'); if (g) { i = +g.dataset.go; showQ(); return; }
    if (e.target.closest('[data-next]')) { if (i < qs.length - 1) { i++; showQ(); } return; }
    if (e.target.closest('[data-prev]')) { if (i > 0) { i--; showQ(); } return; }
    if (e.target.closest('[data-submit]')) finish();
  };
  showQ();
  let finished = false;
  function finish() {
    if (finished) return; finished = true; clearInterval(iv); stopSpeaking(); view.onclick = null;
    const bySec = {}; qs.forEach((q, k) => { const s = bySec[q.sec] || (bySec[q.sec] = { c: 0, t: 0 }); s.t++; if (answers[k] === q.answer) s.c++; });
    const correct = Object.values(bySec).reduce((a, s) => a + s.c, 0);
    let score = 0, pass = false, secScores = {};
    if (kind === 'full') {
      const pct = s => s ? s.c / s.t : 0;
      const lang = (pct(bySec.vocab) + pct(bySec.grammar)) / 2, read = pct(bySec.reading), lis = pct(bySec.listening);
      if (L <= 2) secScores = { '듣기 Listening': Math.round(100 * lis), '읽기 Reading (incl. vocabulary & grammar)': Math.round(100 * (lang + read) / 2) };
      else secScores = { '듣기 Listening': Math.round(100 * lis), '쓰기 Writing (grammar & word choice)': Math.round(100 * lang), '읽기 Reading': Math.round(100 * read) };
      score = Object.values(secScores).reduce((a, b) => a + b, 0);
      pass = score >= PASS(L);
    }
    qs.forEach((q, k) => { if (q.item) answers[k] === q.answer ? recordHit(q.item[0], q.item[1], 'TOPIK test') : recordMiss(q.item[0], q.item[1], { source: `${lvName(L)} test` }); });
    for (const [s, r] of Object.entries(bySec)) if (s === 'listening' || s === 'reading') logResult(s, 100 * r.c / r.t);
    put('tests', { id: Date.now(), lv: L, kind, correct, total: qs.length, score, pass, bySec });
    view.innerHTML = `<h1>Results — ${lvName(L)}</h1>
      ${kind === 'full' ? `<div class="card"><div class="stat-big ${pass ? 'ok' : 'bad'}">${score} / ${MAX(L)} — ${pass ? 'PASS' : 'Not yet'}</div><p class="muted small">${lvName(L)} needs ${PASS(L)}/${MAX(L)} on ${L <= 2 ? 'TOPIK I' : 'TOPIK II'}. (Scaled estimate: the real test is scored by the exam centre.)</p>
        <table class="tbl">${Object.entries(secScores).map(([k, v]) => `<tr><td>${k}</td><td><b>${v}</b> / 100</td></tr>`).join('')}</table></div>` : `<div class="card"><div class="stat-big">${correct} / ${qs.length}</div></div>`}
      <h2>By section</h2><div class="grid">${Object.entries(bySec).map(([k, s]) => `<div class="card"><b>${k}</b><div class="stat-big">${Math.round(100 * s.c / s.t)}%</div><div class="small muted">${s.c}/${s.t} correct</div></div>`).join('')}</div>
      <h2>Review answers</h2>${qs.map((q, k) => `<div class="card flat" style="margin-bottom:8px"><div class="small muted">${k + 1}. ${q.type} — ${answers[k] === q.answer ? '<b class="ok">correct</b>' : '<b class="bad">wrong</b>'}</div>${q.prompt}${q.after ? `<div class="jpf" style="font-size:18px">${furiganaHtml(q.after)} <button class="audio-btn" data-tts="${esc(q.after)}">🔊</button></div>` : ''}
        <div class="small">Your answer: ${answers[k] == null ? '—' : q.choices[answers[k]]}<br>Correct: <b>${q.choices[q.answer]}</b></div>${q.explain ? `<div class="notice small">${q.explain}</div>` : ''}</div>`).join('')}
      <button class="btn primary" data-back>Back to tests</button>`;
    view.querySelector('[data-back]').onclick = back;
    window.scrollTo(0, 0);
  }
}
