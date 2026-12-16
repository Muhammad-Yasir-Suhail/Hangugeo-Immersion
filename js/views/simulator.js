// Voice-first roleplay simulators for high-stakes moments (job & caregiver interviews, immigration/visa
// screening, clinic visits, executive pitches, OPI-style speaking test). With AI turned on (any provider), the model plays the
// examiner: follows up, interrupts long or vague answers, and grades on a rubric. Without one, a scripted
// examiner runs with local measurements (fillers, speed, response time, pitch variation).
import { LEVELS, lvName } from '../levels.js';
import { kv, setKv } from '../store.js';
import { esc, toast, sample } from '../util.js';
import { speak, stopSpeaking, canRecognize, readingOf, furiganaHtml, loadTokenizer, bindIME } from '../lang.js';
import { aiAvailable, streamText, askJSON, aiName } from '../ai.js';
import { track } from '../main.js';
import { logResult, recordMiss } from '../mastery.js';
import { addNote } from '../notes.js';
import { getOrCreateDeck } from '../sched.js';

const RUBRIC_STD = ['Task completion', 'Accuracy (grammar & vocabulary)', 'Fluency', 'Pronunciation & intonation', 'Politeness & speech level (존댓말)', 'Comprehension of questions'];
const SCENARIOS = [
  { id: 'job', icon: '💼', name: 'Job interview (면접)', en: 'The HR manager of a Korean company interviews you for an office job.',
    role: '당신은 한국 중견기업 인사팀의 김 과장입니다. 외국인 지원자를 면접하고 있습니다. 예의 바르지만 질문은 날카롭습니다. 자기소개, 지원 동기, 경력, 장점과 단점, 한국에서 일하고 싶은 이유, 5년 후의 계획을 차례로 묻고, 대답이 모호하면 구체적인 예를 들어 달라고 하세요. 합쇼체(-습니다/-습니까)를 쓰세요.',
    rubric: RUBRIC_STD, questions: ['안녕하세요. 먼저 간단하게 자기소개를 해 주시겠습니까?', '우리 회사에 지원하신 이유가 무엇입니까?', '본인의 장점과 단점은 무엇이라고 생각하십니까?', '이전 직장에서 가장 힘들었던 일은 무엇이었고, 어떻게 해결하셨습니까?', '왜 한국에서 일하고 싶으십니까?', '5년 후에 어떤 모습일 것 같습니까?', '야근에 대해서 어떻게 생각하십니까?', '마지막으로 저희에게 질문이 있으십니까?'] },
  { id: 'visa', icon: '🛂', name: 'Immigration / visa interview (비자 면접)', en: 'An immigration officer checks your purpose of stay, employer and plans.',
    role: '당신은 출입국·외국인청 직원입니다. 외국인의 비자/체류 신청을 심사하고 있습니다. 사무적이고 간결하게 말하세요. 입국 목적, 체류 기간, 주소, 회사 이름과 하는 일, 월급, 한국어 공부 경험, 가족에 대해 차례로 묻고, 대답이 맞지 않거나 불분명하면 다시 확인하세요.',
    rubric: ['Clear, consistent answers', 'Accuracy (grammar & vocabulary)', 'Fluency', 'Pronunciation & intonation', 'Comprehension of questions'], questions: ['한국에 오신 목적이 무엇입니까?', '한국에 얼마나 있을 예정입니까?', '한국에서는 어디에 사십니까?', '다니시는 회사 이름과 하시는 일을 말씀해 주세요.', '월급은 얼마입니까?', '한국어는 어디에서 얼마나 배우셨습니까?', '가족도 같이 오셨습니까?', '비자가 끝나면 어떻게 하실 계획입니까?'] },
  { id: 'study', icon: '🎓', name: 'University admission interview (입학 면접)', en: 'A professor interviews you for a scholarship or degree programme in Korea (e.g. GKS).',
    role: '당신은 한국 대학교의 교수입니다. 장학금(GKS 등)을 신청한 외국인 유학생을 면접하고 있습니다. 친절하지만 진지하게, 학업 배경, 한국과 이 대학을 고른 이유, 연구 계획, 한국어 실력, 졸업 후 계획을 묻고, 대답에 대해 깊이 있게 더 물어보세요.',
    rubric: ['Task completion', 'Accuracy (grammar & vocabulary)', 'Fluency', 'Pronunciation & intonation', 'Depth of answers'], questions: ['자기소개와 지금까지의 학업 배경을 말씀해 주세요.', '왜 한국으로 유학을 오려고 하십니까?', '왜 우리 학교를 선택하셨습니까?', '여기에 오시면 무엇을 연구하고 싶으십니까?', '한국어는 어떻게 공부하셨습니까?', '한국에서 공부하면서 어떤 어려움이 있을 것 같습니까?', '졸업 후에는 무엇을 할 계획입니까?'] },
  { id: 'clinic', icon: '🩺', name: 'At the clinic, as the patient (병원)', en: 'A doctor asks about your symptoms. Describe them clearly.',
    role: '당신은 내과 의사입니다. 환자(학습자)를 진료하고 있습니다. 증상, 언제부터인지, 얼마나 아픈지(1부터 10까지), 열이 있는지, 알레르기, 먹고 있는 약, 식사와 잠에 대해 차례로 묻고, 대답에 따라 더 물어본 뒤 간단히 설명하세요. 어려운 의학 용어를 쓰면 쉬운 말로 다시 확인하세요.',
    rubric: ['Describing symptoms clearly', 'Accuracy (grammar & vocabulary)', 'Fluency', 'Pronunciation & intonation', 'Comprehension of questions'], questions: ['안녕하세요. 어디가 불편하세요?', '언제부터 그러셨어요?', '1부터 10까지로 말하면 얼마나 아프세요?', '열도 있으세요?', '알레르기가 있는 약이 있으세요?', '지금 드시는 약이 있으세요?', '요즘 식사하고 잠은 어떠세요?'] },
  { id: 'pitch', icon: '📈', name: 'Business pitch (사업 발표)', en: 'Pitch your product to skeptical Korean executives.',
    role: '당신은 한국 대기업의 상무입니다. 학습자가 자기 회사의 제품이나 서비스를 당신에게 소개하고 있습니다. 예의는 바르지만 의심이 많습니다. 구체적인 숫자, 경쟁사와의 차이, 성공 사례, 위험, 가격, 왜 지금 써야 하는지를 엄격하게 물어보세요. 말이 너무 길면 끊고 요점을 말해 달라고 하세요.',
    rubric: ['Persuasiveness & structure', 'Accuracy (grammar & vocabulary)', 'Fluency', 'Business register (합쇼체)', 'Handling tough questions'], questions: ['제품에 대해 간단히 소개해 주시겠습니까?', '경쟁사와 무엇이 다릅니까?', '성공 사례가 있습니까?', '가격은 어느 정도입니까?', '이 제품을 쓰면 어떤 위험이 있습니까?', '왜 지금 써야 합니까?'] },
  { id: 'opi', icon: '🎙', name: 'Speaking test (TOPIK speaking / OPI-style)', en: 'A standard oral proficiency interview: warm-up, level checks, probes, role-play, wind-down.',
    role: '당신은 한국어 말하기 시험(TOPIK 말하기, ACTFL OPI와 비슷한 시험)의 면접관입니다. 워밍업 → 수준 확인 → 더 어려운 과제(설명, 비교, 의견과 이유, 가정) → 역할극 → 마무리 순서로 면접하고, 수험자의 수준에 맞게 주제의 난이도를 조절하세요.',
    rubric: ['Functions & tasks (narrate, describe, argue)', 'Accuracy (grammar & vocabulary)', 'Fluency & discourse (paragraph-length speech)', 'Pronunciation & intonation', 'Comprehension of questions'], opi: true,
    questions: ['이름과 어느 나라 사람인지 말씀해 주세요.', '주말에는 보통 무엇을 하세요?', '지금 사는 도시를 소개해 주세요.', '어렸을 때 가장 기억에 남는 일을 이야기해 주세요.', '여러분 나라와 한국의 일하는 방식은 어떻게 다릅니까?', '환경 문제에 대해 어떻게 생각하세요? 왜 그렇게 생각하세요?', '만약 1년 동안 자유 시간이 생긴다면 무엇을 하시겠어요?'] },
];
const FILLERS = /그+|음+|어+(?=[\s,.])|저기|그러니까|뭐랄까|약간|이제|막(?=\s)/g;
const INTERRUPT_LINES = ['죄송하지만, 요점만 말씀해 주시겠어요?', '잠깐만요, 결론부터 말씀해 주시겠어요?', '잠시만요, 구체적으로 어떤 뜻이에요?'];
const SILENCE_LINES = ['괜찮아요, 천천히 말씀하세요.', '질문을 다시 한번 말씀드릴까요?'];

export async function render(view, params) {
  track('speaking');
  await loadTokenizer();
  const mat = params.material ? kv('materials', []).find(m => String(m.id) === params.material) : null;
  let scenarios = mat?.ai?.roleplay ? [{ id: 'mat', icon: '📄', name: `From your material: ${mat.title}`, en: mat.ai.roleplay.scenario, role: `Roleplay based on the learner's own material.\nScenario: ${mat.ai.roleplay.scenario}\nYou play: ${mat.ai.roleplay.ai_role}\nThe learner plays: ${mat.ai.roleplay.learner_role}\nThe learner's goal: ${mat.ai.roleplay.goal}\nUse the vocabulary and phrases of this material.`, rubric: RUBRIC_STD, questions: [] }, ...SCENARIOS] : SCENARIOS;
  // a real-life situation from Learn → Situations, played as a free conversation
  const scene = params.scene ? (await import('../content/scenes.js')).sceneById(params.scene) : null;
  if (scene) scenarios = [{ id: 'scene', icon: scene.emoji, name: `${scene.title} (${scene.jp})`, en: scene.intro,
    role: `${scene.role}\n학습자가 쓸 수 있는 표현: ${scene.phrases.map(p => p[0]).join(' / ')}\n짧고 자연스럽게 말하고, 학습자에게 말할 기회를 많이 주세요.`,
    rubric: ['Task completion', 'Accuracy (grammar & vocabulary)', 'Fluency', 'Politeness & register', 'Comprehension'], questions: scene.dialogue.filter(d => d[0] === 'A').map(d => d[1]) }, ...scenarios];
  // a course lesson ("Free talk with AI") or a topic the learner created themselves
  const lesson = params.lesson ? (await import('../content/course.js')).lessonById(params.lesson) : null;
  if (lesson) scenarios = [{ id: 'lesson', icon: '💬', name: lesson.title, en: lesson.intro,
    role: `당신은 「${lesson.partner || '친구'}」입니다. 아주 쉬운 한국어로 초급 학습자와 짧게 대화하세요. 주제: ${lesson.title}\n학습자가 쓸 수 있는 표현: ${lesson.phrases.map(p => p.j).join(' / ')}`,
    rubric: ['Task completion', 'Accuracy (grammar & vocabulary)', 'Fluency', 'Politeness & register', 'Comprehension'], questions: (lesson.dialogue || []).filter(d => d[0] === 'A').map(d => d[1]) }, ...scenarios];
  if (params.topic) scenarios = [{ id: 'topic', icon: '✏️', name: params.topic, en: params.role ? `You talk with: ${params.role}` : 'Your own roleplay topic',
    role: `역할극 상황: ${params.topic}\n당신의 역할: ${params.role || '이 상황에서 학습자와 이야기하는 자연스러운 한국 사람'}\n상황에 맞게 자연스럽게 대화하고, 학습자에게 말할 기회를 많이 주세요.`,
    rubric: ['Task completion', 'Accuracy (grammar & vocabulary)', 'Fluency', 'Politeness & register', 'Comprehension'], questions: [] }, ...scenarios];
  const s = { level: 3, difficulty: 'realistic', furigana: true, english: false, ...kv('simSettings', {}) };
  if (scene) s.level = Math.min(s.level, scene.level || s.level);
  if (lesson) s.level = 1;
  view.innerHTML = `<h1>Career &amp; Exam Simulators</h1><p class="sub">Voice-first roleplays for the moments that matter. Speak your answers; the examiner follows up, interrupts long or vague answers, and grades you at the end.</p>
    ${aiAvailable() ? `<div class="notice small">AI examiner on (${esc(aiName())}): unscripted follow-ups and full rubric grading with corrections.</div>` : '<div class="notice small">Scripted examiner (AI is off). You still get local measurements: filler words, speaking speed, response time and pitch variation. Turn on AI in <a href="#/settings">Settings → AI</a> (any provider, or a free local model) for a real conversational examiner and rubric grading.</div>'}
    ${canRecognize() ? '' : '<div class="notice small bad">Speech recognition needs Chrome or Edge — you can still type your answers.</div>'}
    <div class="row" style="margin:12px 0">
      <label class="small">Your level <select data-k="level">${LEVELS.map(l => `<option value="${l}" ${s.level == l ? 'selected' : ''}>${lvName(l)}</option>`).join('')}</select></label>
      <label class="small">Examiner <select data-k="difficulty"><option value="friendly">Friendly</option><option value="realistic">Realistic</option><option value="tough">Tough (interrupts more)</option></select></label>
      <label class="small"><input type="checkbox" data-k="furigana" ${s.furigana ? 'checked' : ''}> Show examiner's text with romanization</label>
      <label class="small"><input type="checkbox" data-k="english" ${s.english ? 'checked' : ''}> English hint</label></div>
    <div class="grid">${scenarios.map(sc => `<div class="card"><div class="tile-icon">${sc.icon}</div><b>${esc(sc.name)}</b><p class="small muted">${esc(sc.en)}</p><button class="btn primary" data-start="${sc.id}">Start</button></div>`).join('')}</div>
    <h2>Past sessions</h2>${(kv('simHistory', []).slice(0, 10).map(h => `<div class="small">${new Date(h.t).toLocaleString()} · ${esc(h.name)} · <b>${h.score}%</b></div>`).join('')) || '<p class="muted small">None yet.</p>'}`;
  view.querySelector('[data-k=difficulty]').value = s.difficulty;
  view.querySelectorAll('[data-k]').forEach(el => el.onchange = () => { s[el.dataset.k] = el.type === 'checkbox' ? el.checked : el.value; setKv('simSettings', s); });
  view.querySelectorAll('[data-start]').forEach(b => b.onclick = () => run(view, scenarios.find(x => x.id === b.dataset.start), s));
  if (scene || lesson || params.topic) run(view, scenarios[0], s);
  return () => { stopSpeaking(); window.__simStop?.(); };
}

function systemPrompt(sc, s) {
  const lv = { 1: 'very simple Korean (TOPIK 1): short sentences, the most basic words', 2: 'simple Korean (TOPIK 2)', 3: 'simple everyday Korean (TOPIK 3)', 4: 'natural everyday Korean (TOPIK 4)', 5: 'natural Korean including some formal expressions (TOPIK 5)', 6: 'fluent Korean including idioms, proverbs and formal register (TOPIK 6)', 7: 'fully natural, native-level Korean (TOPIK 6)' }[s.level] || 'simple everyday Korean';
  const style = { friendly: 'Be warm and patient; rephrase if the learner seems lost.', realistic: 'Behave like a real person in this role.', tough: 'Be demanding: press on weak or vague answers, ask for numbers and specifics.' }[s.difficulty];
  return `${sc.role}

Rules:
- Speak ONLY in Korean (Hangul), using ${lv}. Use the speech level that fits your role (usually polite 해요체 or formal 합쇼체). Never translate, never explain grammar, never break character.
- One turn = what you say out loud next: at most 2–3 short sentences, ending with one question (unless you are closing).
- React to what the learner actually said. If an answer is vague, off-topic or contradicts something earlier, ask a follow-up about it. ${style}
- If a message says [INTERRUPT], the learner has been talking too long: cut in politely and ask for the main point.
- If a message says [SILENCE], the learner has not answered: check if they are OK or rephrase the question more simply.
- If the learner's text looks garbled, it is a speech-recognition error: respond to the most likely meaning, or ask them to repeat.
- After about ${sc.opi ? 10 : 8} questions, close the conversation naturally in one or two sentences and end your turn with [끝].`;
}

function run(view, sc, s) {
  let turns = [], qi = 0, ended = false, listening = false, rec = null, prosody = null, answerStart = 0, aiDoneAt = 0;
  const metrics = [];
  view.innerHTML = `<div class="spread"><a href="#/simulator">← Simulators</a><div class="row"><span class="small muted st"></span><button class="btn" data-finish>Finish &amp; grade</button></div></div>
    <h2 style="margin-top:8px">${sc.icon} ${esc(sc.name)}</h2>
    <div class="card chat" style="max-height:52vh;overflow-y:auto"></div>
    <div class="card" style="margin-top:10px;text-align:center"><div class="live jpf" style="min-height:2em;font-size:18px"></div>
      <div class="row" style="justify-content:center;margin-top:8px"><button class="btn primary lg" data-talk>🎤 Answer</button><button class="btn" data-repeat>↺ Repeat question</button></div>
      <div class="row" style="margin-top:10px"><input class="typed jpf" style="flex:1" placeholder="…or type your answer in Hangul (English keys turn into Hangul)"><button class="btn" data-send>Send</button></div></div>`;
  const chat = view.querySelector('.chat'), live = view.querySelector('.live'), st = view.querySelector('.st'), talk = view.querySelector('[data-talk]');
  bindIME(view.querySelector('.typed'));
  const add = (who, text, extra = '') => {
    const d = document.createElement('div'); d.style.margin = '10px 0'; d.style.textAlign = who === 'ai' ? 'left' : 'right';
    d.innerHTML = `<div class="small muted">${who === 'ai' ? sc.icon + ' Examiner' : 'You'}</div><div class="jpf" style="display:inline-block;max-width:85%;text-align:left;padding:8px 12px;border-radius:12px;background:${who === 'ai' ? 'var(--panel2)' : 'var(--accent-soft)'};font-size:17px;line-height:1.9">${who === 'ai' && s.furigana ? furiganaHtml(text) : esc(text)}</div>${extra}`;
    chat.append(d); chat.scrollTop = chat.scrollHeight; return d;
  };
  const say = text => new Promise(res => { aiDoneAt = 0; speak(text.replace('[끝]', ''), { onend: () => { aiDoneAt = Date.now(); res(); } }); setTimeout(() => { if (!aiDoneAt) { aiDoneAt = Date.now(); res(); } }, 4000 + text.length * 260); });

  async function examinerTurn(note) {
    if (ended) return;
    talk.disabled = true; st.textContent = 'Examiner is speaking…';
    let text;
    if (aiAvailable()) {
      const bubble = add('ai', '…');
      // the conversation must start with a user turn, so a fixed kickoff message always comes first
      const msgs = [{ role: 'user', content: '(대화를 시작하세요: 먼저 인사하고 첫 번째 질문을 하세요.)' }, ...turns.map(t => ({ role: t.who === 'ai' ? 'assistant' : 'user', content: t.text }))];
      if (note) msgs.push({ role: 'user', content: note });
      try {
        text = await streamText({ system: systemPrompt(sc, s), messages: msgs, effort: 'low', maxTokens: 1500, onText: (d, full) => { bubble.querySelector('.jpf').textContent = full; } });
      } catch (e) { bubble.remove(); toast(e.message); text = scripted(note); }
      bubble.remove();
    } else text = scripted(note);
    turns.push({ who: 'ai', text });
    const b = add('ai', text.replace('[끝]', ''));
    if (s.english && aiAvailable()) streamText({ messages: [{ role: 'user', content: `Translate into simple English, nothing else:\n${text}` }], effort: 'low', maxTokens: 400 }).then(t => { const e = document.createElement('div'); e.className = 'small muted'; e.textContent = t; b.append(e); }).catch(() => {});
    await say(text);
    if (text.includes('[끝]')) { ended = true; st.textContent = 'Interview finished — grading…'; return grade(); }
    talk.disabled = false; st.textContent = 'Your turn — press Answer and speak.';
    armSilence();
  }
  function scripted(note) {
    if (note?.startsWith('[INTERRUPT')) return sample(INTERRUPT_LINES);
    if (note?.startsWith('[SILENCE')) return sample(SILENCE_LINES);
    if (qi >= sc.questions.length) return '감사합니다. 오늘은 여기까지 하겠습니다. [끝]';
    const q = sc.questions[qi++];
    return (qi === 1 ? '안녕하세요, 앉으세요. ' : sample(['감사합니다. ', '알겠습니다. ', '네. ', ''])) + q;
  }
  let silenceTimer = null;
  const armSilence = () => { clearTimeout(silenceTimer); silenceTimer = setTimeout(() => { if (!listening && !ended && !talk.disabled) examinerTurn('[SILENCE] 학습자가 15초 동안 대답하지 않았습니다.'); }, 15000); };

  // ----- listening with interruption + live prosody -----
  const limit = { friendly: 70, realistic: 45, tough: 30 }[s.difficulty] * 1000;
  async function listen() {
    if (listening) { finishAnswer(); return; }
    if (!canRecognize()) { toast('Use the text box to answer (speech recognition needs Chrome/Edge).'); return; }
    clearTimeout(silenceTimer); stopSpeaking();
    listening = true; talk.textContent = '■ Done'; live.innerHTML = '<span class="rec-dot"></span> Listening…';
    answerStart = Date.now(); let firstSpeech = 0, finalText = '', lastChange = Date.now(), interrupted = false;
    try { prosody = await startProsody(); } catch { prosody = null; }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    rec = new SR(); rec.lang = 'ko-KR'; rec.interimResults = true; rec.continuous = true;
    rec.onresult = e => {
      let interim = ''; finalText = '';
      for (const r of e.results) { if (r.isFinal) finalText += r[0].transcript; else interim += r[0].transcript; }
      if (!firstSpeech) firstSpeech = Date.now(); lastChange = Date.now();
      live.textContent = finalText + interim;
    };
    rec.onend = () => { if (listening) try { rec.start(); } catch { } };
    rec.start();
    const iv = setInterval(() => {
      if (!listening) { clearInterval(iv); return; }
      const talking = firstSpeech ? Date.now() - firstSpeech : 0;
      if (firstSpeech && Date.now() - lastChange > 2600) finishAnswer();             // natural end of answer
      else if (talking > limit) { interrupted = true; finishAnswer(); }              // talked too long → examiner cuts in
      else if (!firstSpeech && Date.now() - answerStart > 15000) finishAnswer();    // never started
    }, 200);
    run.finish = () => { clearInterval(iv); return { text: live.textContent.replace('Listening…', '').trim(), firstSpeech, interrupted }; };
  }
  async function finishAnswer() {
    if (!listening) return; listening = false; talk.textContent = '🎤 Answer';
    try { rec.onend = null; rec.stop(); } catch { }
    const { text, firstSpeech, interrupted } = run.finish();
    const pros = prosody?.stop(); prosody = null;
    live.textContent = '';
    if (!text) { return examinerTurn('[SILENCE] 학습자가 대답하지 않았습니다.'); }
    submit(text, { latency: firstSpeech && aiDoneAt ? firstSpeech - aiDoneAt : null, duration: Date.now() - (firstSpeech || answerStart), prosody: pros, interrupted });
  }
  function submit(text, m = {}) {
    clearTimeout(silenceTimer);
    const fillers = (text.match(FILLERS) || []).length;
    const morae = (text.match(/[\u4e00-\u9fff]/g) || []).length;
    const rate = m.duration ? morae / (m.duration / 60000) : null;
    metrics.push({ text, fillers, morae, rate, latency: m.latency, prosody: m.prosody, interrupted: !!m.interrupted });
    const tags = [fillers ? `${fillers} filler${fillers > 1 ? 's' : ''}` : '', rate ? `${Math.round(rate)} syllables/min` : '', m.latency != null ? `${(m.latency / 1000).toFixed(1)}s to start` : '', m.prosody ? (m.prosody.rangeSt < 3 ? 'monotone' : `pitch range ${m.prosody.rangeSt.toFixed(1)} st`) : '', m.interrupted ? 'interrupted' : ''].filter(Boolean);
    turns.push({ who: 'me', text });
    add('me', text, `<div class="small muted">${tags.join(' · ')}</div>`);
    examinerTurn(m.interrupted ? `[INTERRUPT] 학습자가 ${Math.round(limit / 1000)}초 넘게 말하고 있습니다. 정중하게 끊고 요점을 말해 달라고 하세요.` : null);
  }
  talk.onclick = listen;
  view.querySelector('[data-send]').onclick = () => { const i = view.querySelector('.typed'); if (i.value.trim()) { submit(i.value.trim()); i.value = ''; } };
  view.querySelector('.typed').onkeydown = e => { if (e.key === 'Enter' && e.target.value.trim()) { submit(e.target.value.trim()); e.target.value = ''; } };
  view.querySelector('[data-repeat]').onclick = () => { const last = [...turns].reverse().find(t => t.who === 'ai'); if (last) speak(last.text.replace('[끝]', '')); };
  view.querySelector('[data-finish]').onclick = () => { ended = true; stopSpeaking(); if (listening) finishAnswer(); grade(); };
  window.__simStop = () => { ended = true; clearTimeout(silenceTimer); try { rec?.stop(); } catch { } prosody?.stop(); };

  async function grade() {
    clearTimeout(silenceTimer);
    const mine = metrics.filter(Boolean);
    if (!mine.length) { toast('Answer at least one question first'); ended = false; return; }
    const avg = k => { const v = mine.map(x => x[k]).filter(x => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
    const totalFillers = mine.reduce((a, x) => a + x.fillers, 0);
    const local = { answers: mine.length, fillersPerAnswer: +(totalFillers / mine.length).toFixed(1), avgRate: avg('rate'), avgLatency: avg('latency'), pitchRange: mine.map(x => x.prosody?.rangeSt).filter(Boolean).reduce((a, b, _, arr) => a + b / arr.length, 0) || null, interruptions: mine.filter(x => x.interrupted).length };
    const box = document.createElement('div'); box.className = 'card'; box.style.marginTop = '14px'; box.innerHTML = '<span class="rec-dot"></span> Grading…';
    view.querySelector('.chat').after(box);
    let res = null;
    if (aiAvailable()) {
      try {
        res = await askJSON({
          system: `You are a strict but encouraging Korean speaking examiner. Grade the learner (target level ${lvName(s.level)}) in this roleplay: ${sc.name}. Their answers came from speech recognition, so ignore obvious recognition glitches (homophones, missing punctuation) and judge what they meant to say.`,
          content: `Rubric criteria (score each 1–5): ${sc.rubric.join('; ')}.\nMeasured locally: ${JSON.stringify(local)} (fillers per answer, speaking rate in syllables per minute — natural Korean conversation is roughly 300–420, seconds before starting to speak, pitch range in semitones — below 3 sounds monotone, answers cut off for running too long).\n\nTranscript:\n${turns.map(t => `${t.who === 'ai' ? 'Examiner' : 'Learner'}: ${t.text}`).join('\n')}`,
          schema: { type: 'object', additionalProperties: false, required: ['criteria', 'overall', 'level_estimate', 'strengths', 'improvements', 'corrections', 'filler_feedback', 'tone_feedback'], properties: {
            criteria: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['name', 'score', 'comment'], properties: { name: { type: 'string' }, score: { type: 'integer' }, comment: { type: 'string' } } } },
            overall: { type: 'integer', description: '0-100' }, level_estimate: { type: 'string', description: 'e.g. "around TOPIK 4" or OPI level like "Intermediate High"' },
            strengths: { type: 'array', items: { type: 'string' } }, improvements: { type: 'array', items: { type: 'string' } },
            corrections: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['said', 'better', 'why'], properties: { said: { type: 'string' }, better: { type: 'string' }, why: { type: 'string' } } } },
            filler_feedback: { type: 'string' }, tone_feedback: { type: 'string' } } },
          effort: 'medium',
        });
      } catch (e) { toast(`AI grading failed: ${e.message}`); }
    }
    const score = res ? res.overall : localScore(local);
    logResult('speaking', score);
    setKv('simHistory', [{ t: Date.now(), name: sc.name, score }, ...kv('simHistory', [])].slice(0, 50));
    box.innerHTML = `<h2 style="margin-top:0">Your result: ${score}%${res ? ` · ${esc(res.level_estimate)}` : ''}</h2>
      <div class="grid tight"><div><div class="stat-big">${local.fillersPerAnswer}</div><div class="small muted">filler words per answer</div></div><div><div class="stat-big">${local.avgRate ? Math.round(local.avgRate) : '—'}</div><div class="small muted">syllables per minute (natural ≈ 300–420)</div></div>
      <div><div class="stat-big">${local.avgLatency != null ? (local.avgLatency / 1000).toFixed(1) + 's' : '—'}</div><div class="small muted">average time before answering</div></div><div><div class="stat-big">${local.pitchRange ? local.pitchRange.toFixed(1) : '—'}</div><div class="small muted">pitch range in semitones (below 3 = monotone)</div></div></div>
      ${res ? `<table class="tbl" style="margin-top:12px">${res.criteria.map(c => `<tr><td>${esc(c.name)}</td><td><b>${c.score}/5</b></td><td class="small">${esc(c.comment)}</td></tr>`).join('')}</table>
        <h3>Strengths</h3><ul>${res.strengths.map(x => `<li>${esc(x)}</li>`).join('')}</ul><h3>Improve next</h3><ul>${res.improvements.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
        <p class="small"><b>Fillers:</b> ${esc(res.filler_feedback)}</p><p class="small"><b>Tone &amp; register:</b> ${esc(res.tone_feedback)}</p>
        ${res.corrections.length ? `<h3>Corrections</h3>${res.corrections.map(c => `<div class="ex-block"><div class="jpf bad" style="text-decoration:line-through">${esc(c.said)}</div><div class="jpf ok">${esc(c.better)} <button class="audio-btn" style="width:26px;height:26px;font-size:11px" data-tts="${esc(c.better)}">🔊</button></div><div class="small muted">${esc(c.why)}</div></div>`).join('')}<button class="btn" data-corr>Make flashcards from corrections</button>` : ''}`
        : `<p class="small muted">${aiAvailable() ? 'AI grading was unavailable; this score uses local measurements only.' : 'Score from local measurements (fillers, speed, response time, pitch variation). Turn on AI in Settings for rubric grading with corrections.'}</p>`}`;
    box.querySelector('[data-corr]')?.addEventListener('click', () => {
      const did = getOrCreateDeck('한국어::Mining').id;
      for (const c of res.corrections) addNote('nt-mining', { Sentence: c.better, Word: '', Reading: '', Meaning: c.why, SentenceMeaning: `Instead of: ${c.said}`, Image: '', Audio: '', Source: `Simulator: ${sc.name}` }, did, ['simulator']);
      toast(`${res.corrections.length} cards added to Mining`);
    });
  }
  examinerTurn();
}

function localScore(l) {
  let s = 70;
  s -= Math.min(25, l.fillersPerAnswer * 6);
  if (l.avgRate) s += l.avgRate >= 250 ? 10 : l.avgRate >= 150 ? 0 : -10;
  if (l.avgLatency != null) s += l.avgLatency < 3000 ? 10 : l.avgLatency > 7000 ? -10 : 0;
  if (l.pitchRange) s += l.pitchRange >= 3 ? 5 : -5;
  s -= l.interruptions * 5;
  return Math.max(0, Math.min(100, Math.round(s)));
}

// Live pitch/volume measurement from the microphone while the learner talks
async function startProsody() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const ac = new (window.AudioContext || window.webkitAudioContext)();
  const src = ac.createMediaStreamSource(stream); const an = ac.createAnalyser(); an.fftSize = 2048; src.connect(an);
  const buf = new Float32Array(an.fftSize); const f0s = [];
  const iv = setInterval(() => {
    an.getFloatTimeDomainData(buf); let rms = 0; for (const v of buf) rms += v * v; rms = Math.sqrt(rms / buf.length);
    if (rms < 0.02) return;
    const sr = ac.sampleRate; let best = 0, bestC = 0;
    for (let lag = Math.floor(sr / 400); lag < Math.floor(sr / 75); lag++) { let c = 0; for (let i = 0; i < buf.length - lag; i += 2) c += buf[i] * buf[i + lag]; if (c > bestC) { bestC = c; best = lag; } }
    if (best) f0s.push(sr / best);
  }, 60);
  return {
    stop() {
      clearInterval(iv); stream.getTracks().forEach(t => t.stop()); ac.close();
      if (f0s.length < 8) return null;
      const st = f0s.map(f => 12 * Math.log2(f / 100)).sort((a, b) => a - b);
      return { rangeSt: st[Math.floor(st.length * 0.9)] - st[Math.floor(st.length * 0.1)] };
    },
  };
}
