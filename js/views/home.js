// Home: daily plan + the zero-to-TOPIK 6 path
import { LEVELS, lvName } from '../levels.js';
import { col, get, kv, all } from '../store.js';
import { esc, fmtDuration } from '../util.js';
import { deckByName, deckCounts, today, dayOf, subtreeIds } from '../sched.js';
import { ROOT } from '../install.js';
import { readiness, weakItems } from '../mastery.js';

const STAGES = [
  { key: 'kana', L: 1, name: 'Hangul', deck: `${ROOT}::0 Hangul`, goal: 'Read and write all 40 letters; read any syllable block, with the batchim sounds.',
    todo: ['Learn the letters with sound in <a href="#/kana">Hangul</a>: consonants, vowels, then the block builder.', 'Do the Hangul flashcards daily (reading + listening). Most people can read Hangul within a week.', 'Drill ㄱ/ㄲ/ㅋ in Hangul → Sounds and the batchim rules until you score 80%+.', 'Start listening to Korean daily, even if you understand nothing yet: your ear needs hours.'],
    immerse: 'Passive listening: children\'s songs (핑크퐁, 뽀로로), K-pop, vlogs. Try reading the Hangul in video titles and signs.' },
  { key: 'h1', L: 1, name: 'TOPIK 1', deck: `${ROOT}::TOPIK 1`, goal: '~880 words, polite -아요/어요 speech, particles 은/는 이/가 을/를: introduce yourself, numbers, daily routines.',
    todo: ['Study the 한국어 deck daily: it mixes vocabulary, grammar, listening and speaking.', 'Read the TOPIK 1 graded passages in <a href="#/reader">Reading</a>.', 'Do 5–10 minutes of <a href="#/listening">dictation</a> per day.', 'Shadow sentences in <a href="#/speaking">Speaking</a>.', 'Take the TOPIK 1 mock test in <a href="#/jlpt">TOPIK Tests</a> when the level bar is ~90%.'],
    immerse: 'Very simple content with Korean subtitles: kids\' cartoons, picture books, learner podcasts. Pause and click words, and mine 1–3 sentences per episode.' },
  { key: 'h2', L: 2, name: 'TOPIK 2', deck: `${ROOT}::TOPIK 2`, goal: '~1,770 words. Past and future, -고 싶다, -(으)ㄹ 수 있다, connecting sentences: shopping, directions, experiences.',
    todo: ['Keep the daily deck going (≈25 new cards/day).', 'Read TOPIK 2 passages and paste simple texts into the Reader.', 'Write a short daily journal in <a href="#/writing">Writing</a>.', 'Answer the conversation prompts out loud in Speaking.'],
    immerse: 'Slow vlogs and short web dramas with Korean subtitles. Rewatch episodes: the second time is where learning happens.' },
  { key: 'h3', L: 3, name: 'TOPIK 3', deck: `${ROOT}::TOPIK 3`, goal: '~3,550 words, your first Hanja. Casual speech (반말), noun modifiers -는/-(으)ㄴ/-(으)ㄹ, reported speech.',
    todo: ['Switch more time from flashcards to immersion (aim for 1h+/day).', 'Mine sentences from what you watch instead of only premade cards.', 'Learn Hanja: one character unlocks a family of words (學 → 학교, 학생, 과학).', 'Take TOPIK 3 mock tests; drill weak sections.'],
    immerse: 'Youth and family dramas with subtitles, variety shows (예능), YouTubers talking about hobbies, webtoons. Try hiding subtitles, revealing only when lost.' },
  { key: 'h4', L: 4, name: 'TOPIK 4', deck: `${ROOT}::TOPIK 4`, goal: '~5,300 words. Understand most everyday TV and simple news; write opinion paragraphs.',
    todo: ['Read news articles in the Reader daily.', 'Listen without subtitles; use subtitles only on rewatch.', 'Write opinion paragraphs using TOPIK 4 grammar (TOPIK II writing task 53–54).', 'Mine unknown words from native material.'],
    immerse: 'Dramas, variety shows, podcasts for natives. Turn subtitles off for content you know well.' },
  { key: 'h5', L: 5, name: 'TOPIK 5', deck: `${ROOT}::TOPIK 5`, goal: '~7,500 words. News, reports, formal and written styles, longer discussions.',
    todo: ['Read longer articles and short stories.', 'Listen to news and podcasts at normal speed.', 'Write 600–700 character essays (the TOPIK II essay length).', 'Full TOPIK 5 mock tests under time pressure.'],
    immerse: 'News broadcasts, documentaries, talk shows, novels.' },
  { key: 'h6', L: 6, name: 'TOPIK 6', deck: `${ROOT}::TOPIK 6`, goal: '~9,900 words. Abstract topics, formal writing, idioms and proverbs (속담), near-native reading.',
    todo: ['Read essays, editorials and literature.', 'Learn 속담 and 사자성어 from what you read.', 'Practise formal written Korean (-다 style).', 'Full TOPIK 6 mock tests.'],
    immerse: 'Anything native: literature, lectures, debate shows. At this stage immersion is the main teacher; the deck only catches what you mine.' },
];

export function stageProgress() {
  const out = {};
  for (const s of STAGES) {
    const d = deckByName(s.deck); if (!d) { out[s.key] = { seen: 0, mature: 0, total: 0 }; continue; }
    const ids = subtreeIds(d.id); let total = 0, seen = 0, mature = 0;
    for (const c of col.cards.values()) if (ids.has(c.odid || c.did)) { total++; if (c.type !== 0) seen++; if (c.ivl >= 21) mature++; }
    out[s.key] = { total, seen, mature };
  }
  return out;
}

export async function render(view) {
  const root = deckByName(ROOT);
  const c = root ? deckCounts(root.id) : { new: 0, learn: 0, review: 0 };
  const t = today();
  const goals = { reading: 10, listening: 10, speaking: 5, writing: 5, immersion: 30, ...kv('settings', {}).goals };
  const actToday = {}; for (const a of all('activity')) if (a.day === t) actToday[a.module] = a.ms;
  const revToday = [...col.revlog.values()].filter(r => dayOf(r.id) === t);
  const newToday = revToday.filter(r => r.wasNew).length;
  const prog = stageProgress();
  let curIdx = STAGES.findIndex(s => { const p = prog[s.key]; return p.total && p.seen / p.total < 0.85; }); if (curIdx < 0) curIdx = STAGES.length - 1;
  // streak
  const days = new Set([...col.revlog.values()].map(r => dayOf(r.id))); let streak = 0; for (let d = days.has(t) ? t : t - 1; days.has(d); d--) streak++;
  // known counts
  let kKnown = 0, vKnown = 0; for (const card of col.cards.values()) if (card.ord === 0 && card.ivl >= 21) { const n = get('notes', card.nid); if (n?.mid === 'nt-kanji') kKnown++; else if (n?.mid === 'nt-vocab' || n?.mid === 'nt-mining') vKnown++; }
  const due = c.review + c.learn;
  const min = ms => Math.round((ms || 0) / 60000);
  const item = (done, label, detail, href) => `<label><input type="checkbox" disabled ${done ? 'checked' : ''}><span class="grow">${href ? `<a href="${href}">${label}</a>` : label}</span><span class="small muted">${detail}</span></label>`;
  const st = STAGES[curIdx];

  const g = await import('../game.js'); const { fox } = await import('../mascot.js');
  const me = await import('./me.js'); const { nextLesson, lessonSteps, stepsFor } = await import('./lesson.js');
  const p = g.profile(); const xpT = g.xpToday(), goal = g.dailyGoalXp(); const gs = g.streak();
  const hr = new Date().getHours(); const hello = '안녕하세요';
  const les = nextLesson();
  // the single most useful next step
  const cont = due ? { eyebrow: 'Flashcards', title: `Review ${due} card${due === 1 ? '' : 's'}`, text: 'Your reviews are due — they take a few minutes and keep everything fresh.', href: `#/review?deck=${root.id}`, cta: 'Start review' }
    : ['new', 'kana'].includes(p.level) && (prog.kana?.seen || 0) < 20 ? { eyebrow: 'Hangul', title: 'Learn to read Hangul', text: 'The Korean alphabet has 24 basic letters and you can read it in a few days. Start with the letters, with sound for every one.', href: '#/kana?t=letters', cta: 'Start' }
      : les ? { eyebrow: les.kind === 'scene' ? 'Real-life situation' : 'Course', title: les.title, text: `${les.intro || ''} ${lessonSteps(les) ? `(${lessonSteps(les)}/${stepsFor(les).length} steps done)` : ''}`, href: `#/lesson/${les.id}`, cta: lessonSteps(les) ? 'Continue' : 'Start lesson', photo: les.photo }
        : c.new ? { eyebrow: 'Flashcards', title: `Learn ${c.new} new cards`, text: 'New words, Hanja and grammar for your level.', href: `#/review?deck=${root.id}`, cta: 'Learn' }
          : { eyebrow: 'Immersion', title: 'Watch something in Korean', text: 'All caught up! Put on a drama or vlog with Korean captions.', href: '#/videos', cta: 'Open videos' };
  view.innerHTML = `
    <div class="home-head">
      <div class="home-fox">${fox(gs > 0 ? 'wave' : 'happy', 92)}</div>
      <div class="grow"><h1>${hello}${p.name ? `, ${esc(p.name)}` : ''}!</h1><p class="sub" style="margin:0">${gs ? `${gs}-day streak — keep it going!` : 'Start your streak today.'} Stage: <b>${st.name}</b> · Level ${g.levelOf().level}</p></div>
    </div>
    <a class="card hero continue" href="${cont.href}">
      <div class="grow"><div class="eyebrow light"><span>Continue</span><span>${cont.eyebrow}</span></div><h2>${cont.title}</h2><p>${cont.text}</p><span class="btn white lg">${cont.cta} →</span></div>
      <div class="continue-art">${cont.photo ? `<span class="cont-photo photo" data-photo="${esc(cont.photo)}"></span>` : fox('cheer', 150)}</div></a>
    <div class="home-grid">
      <div class="card goal-card"><div class="spread"><h3 style="margin:0">Daily goal</h3><a class="small" href="#/me">Change</a></div>
        <div class="row" style="gap:18px;margin-top:10px">${me.ring(xpT / goal, 108, 12, `<b>${xpT}</b><small>/ ${goal} XP</small>`)}<div class="grow"><div class="small muted">${xpT >= goal ? 'Goal reached today 🎉' : `${goal - xpT} XP to go`}</div>${me.weekDots()}</div></div></div>
      <div class="card"><div class="spread"><h3 style="margin:0">Daily quests</h3><a class="small" href="#/me">All</a></div>${me.questList()}</div>
      <div class="card"><div class="spread"><h3 style="margin:0">This week</h3><a class="small" href="#/me">League</a></div>${me.leagueCard(true)}</div>
    </div>
    <div class="quick">${[['#/course', '📚', 'Course'], ['#/situations', '🏙️', 'Roleplay'], [root ? `#/review?deck=${root.id}` : '#/decks', '🃏', due ? `Review · ${due}` : 'Flashcards'], ['#/games', '🎮', 'Games'], ['#/speaking', '🎤', 'Speak'], ['#/videos', '🎬', 'Videos'], ['#/dictionary', '사', 'Dictionary']]
      .map(([h, i, t]) => `<a class="quick-tile" href="${h}"><span>${i}</span>${t}</a>`).join('')}</div>
    <div class="grid two">
      <div class="card"><h3>Today's plan</h3><div class="checklist">
        ${item(due === 0, 'Flashcard reviews', due ? `${due} left` : 'done', root ? `#/review?deck=${root.id}` : '')}
        ${item(c.new === 0 || newToday >= 10, 'New cards', `${newToday} learned`, root ? `#/review?deck=${root.id}` : '')}
        ${item(min(actToday.immersion) >= goals.immersion, 'Immersion (drama / video / audio)', `${min(actToday.immersion)}/${goals.immersion} min`, '#/immersion')}
        ${item(min(actToday.reading) >= goals.reading, 'Reading', `${min(actToday.reading)}/${goals.reading} min`, '#/reader')}
        ${item(min(actToday.listening) >= goals.listening, 'Listening practice', `${min(actToday.listening)}/${goals.listening} min`, '#/listening')}
        ${item(min(actToday.speaking) >= goals.speaking, 'Speaking (shadowing)', `${min(actToday.speaking)}/${goals.speaking} min`, '#/speaking')}
        ${item(min(actToday.writing) >= goals.writing, 'Writing', `${min(actToday.writing)}/${goals.writing} min`, '#/writing')}
      </div></div>
      <div class="card"><h3>Your Korean</h3>
        <div class="row" style="gap:26px"><div><div class="stat-big">${kKnown}</div><div class="small muted">hanja known</div></div><div><div class="stat-big">${vKnown}</div><div class="small muted">words known</div></div><div><div class="stat-big">${revToday.length}</div><div class="small muted">reviews today</div></div></div>
        <p class="small muted">"Known" = recognition card with an interval of 21+ days. Romanization can automatically disappear over words you know (Settings → Romanization).</p>
        ${(() => { const L = st.L; const r = readiness(L); const w = weakItems().length; return `<div style="margin:8px 0"><div class="spread small"><span>${lvName(L)} readiness</span><b>${r.score}%</b></div><div class="bar"><span style="width:${r.score}%"></span></div><div class="small muted">${w} weak spot${w === 1 ? '' : 's'} being resurfaced</div></div>`; })()}
        <div class="row"><a class="btn sm" href="#/progress">Progress</a><a class="btn sm" href="#/stats">Statistics</a><a class="btn sm" href="#/dictionary">Dictionary</a><a class="btn sm" href="#/jlpt">Mock test</a></div></div>
    </div>
    <h2>Your path: zero → TOPIK 6</h2>
    <div class="path">${STAGES.map((s, i) => {
      const p = prog[s.key]; const pct = p.total ? Math.round(100 * p.seen / p.total) : 0; const mpct = p.total ? Math.round(100 * p.mature / p.total) : 0;
      const cls = i < curIdx ? 'done' : i === curIdx ? 'cur' : '';
      const d = deckByName(s.deck);
      return `<div class="stage ${cls}"><div class="badge">${s.name}</div><div class="card ${i === curIdx ? '' : 'flat'}">
        <div class="spread"><b>${s.goal}</b>${d ? `<a class="btn sm" href="#/decks?deck=${d.id}">Deck</a>` : ''}</div>
        <div class="bar" style="margin:10px 0 4px"><span style="width:${pct}%"></span></div><div class="small muted">${pct}% introduced · ${mpct}% mature · ${p.total.toLocaleString()} cards</div>
        ${i === curIdx ? `<h3>What to do now</h3><ul>${s.todo.map(x => `<li>${x}</li>`).join('')}</ul><div class="notice"><b>Immersion at this stage:</b> ${s.immerse}</div>` : `<details><summary class="small">Plan &amp; immersion tips</summary><ul class="small">${s.todo.map(x => `<li>${x}</li>`).join('')}</ul><p class="small">${s.immerse}</p></details>`}
      </div></div>`;
    }).join('')}</div>
    <h2>How this method works</h2>
    <details class="card"><summary><b>Six habits that take you to fluency</b></summary><ol>
      <li><b>Input first.</b> You acquire a language by understanding lots of it. The flashcards exist to make native content understandable sooner — they are not the goal.</li>
      <li><b>Spaced repetition daily.</b> 20–40 minutes in the 한국어 deck. Never skip reviews; lower new cards per day if reviews pile up.</li>
      <li><b>Immerse every day.</b> Watch dramas and videos with Korean subtitles in the <a href="#/immersion">player</a>. Click unknown words, mine good sentences into cards.</li>
      <li><b>Read with support.</b> Romanization while you need it, a click-dictionary on every word, and audio on every sentence.</li>
      <li><b>Output follows input.</b> Shadow, answer prompts out loud, write a little journal. Output gets easy once you've heard enough.</li>
      <li><b>Check yourself.</b> Mock TOPIK tests show what to drill next.</li>
    </ol></details>`;
  import('../photos.js').then(p => p.hydratePhotos(view));
}
