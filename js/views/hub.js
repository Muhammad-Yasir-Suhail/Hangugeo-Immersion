// Section hubs for the phone tab bar: Learn, Practice and Watch. Each lists its features as tiles.
import { fox } from '../mascot.js';
import { deckByName, deckCounts } from '../sched.js';
import { ROOT } from '../install.js';
import { scenesCompleted } from './situations.js';
import { SCENES } from '../content/scenes.js';
import { ALL_LESSONS } from '../content/course.js';
import { lessonDone } from './lesson.js';
import { VIDEOS } from '../content/videos.js';

const HUBS = {
  learn: { title: 'Learn', eyebrow: ['Words', 'Grammar', 'Situations'], lead: 'Everything you need to understand Korean, from your first letter to TOPIK 6.', fox: 'study',
    featured: () => ({ href: '#/course', icon: '📚', title: 'Your course', text: `${ALL_LESSONS.filter(lessonDone).length}/${ALL_LESSONS.length} lessons · words with photos, speaking, conversation` }),
    tiles: [['#/situations', '🏙️', 'Real-life situations', () => `${scenesCompleted()}/${SCENES.length} done · roleplay`],['#/decks', '▤', 'Flashcards', () => { const r = deckByName(ROOT); if (!r) return 'Spaced repetition'; const c = deckCounts(r.id); return `${c.review + c.learn} due · ${c.new} new`; }],
      ['#/kana', '가', 'Hangul', 'Letters, blocks, batchim, sound rules'], ['#/kanji', '漢', 'Hanja', 'Chinese characters behind Korean words'], ['#/vocab', '단', 'Vocabulary', '9,900 TOPIK words'],
      ['#/grammar', '문', 'Grammar', 'Build sentences that get understood'], ['#/dictionary', '사', 'Dictionary', 'Search anything'], ['#/browse', '☰', 'Browse cards', 'Search & edit']] },
  practice: { title: 'Practice', eyebrow: ['Speak', 'Listen', 'Play'], lead: 'Use what you learn: speak, listen, read, write — and play.', fox: 'cheer',
    featured: () => ({ href: '#/games', icon: '🎮', title: 'Games', text: 'Match pairs · Ear training · Particle pop · Word rush' }),
    tiles: [['#/speaking', '말', 'Speaking', 'Shadowing with scores'], ['#/accent', '소', 'Pronunciation coach', 'Sound changes, ㄱ/ㄲ/ㅋ, intonation'], ['#/listening', '듣', 'Listening', 'Dictation & comprehension'],
      ['#/reader', '읽', 'Reading', 'Graded passages & your texts'], ['#/writing', '쓰', 'Writing', 'Hangul writing & translation'], ['#/simulator', '연', 'Simulators', 'Interviews & speaking tests'],
      ['#/jlpt', '시', 'TOPIK tests', 'Mock exams TOPIK I & II'], ['#/progress', '◎', 'Weak spots', 'What to review next']] },
  watch: { title: 'Watch & read', eyebrow: ['Dramas', 'YouTube', 'Your own material'], lead: 'Real Korean with romanized subtitles and a click-dictionary on every word.', fox: 'happy',
    featured: () => ({ href: '#/videos', icon: '🎬', title: 'Dramas, cartoons & vlogs', text: `${VIDEOS.length} free videos from official channels · captions, dictionary, shadowing` }),
    tiles: [['#/youtube', '▶', 'Korean YouTube', 'Browse & search all of Korean YouTube'], ['#/immersion', '⏯', 'Subtitle player', 'Your files or YouTube + .srt · romanization, mining'],['#/material', '자', 'My Material', 'Emails, PDFs, transcripts'], ['#/reader', '읽', 'Reader', 'Paste any text'], ['#/dictionary', '사', 'Dictionary', 'Look up words']] },
};

export async function render(view, params, route) {
  const h = HUBS[route] || HUBS.learn; const f = h.featured();
  const sub = t => typeof t === 'function' ? t() : t;
  view.innerHTML = `
    <div class="page-hero"><div><div class="eyebrow">${h.eyebrow.map(e => `<span>${e}</span>`).join('')}</div><h1>${h.title}</h1><p class="sub">${h.lead}</p></div><div class="page-hero-art">${fox(h.fox, 130)}</div></div>
    <a class="card hero featured" href="${f.href}"><span class="feat-icon">${f.icon}</span><div><b>${f.title}</b><div class="small">${f.text}</div></div><span class="btn white sm">Open</span></a>
    <div class="hub-grid">${h.tiles.map(([href, icon, title, text]) => `<a class="hub-tile" href="${href}"><span class="hub-icon jpf">${icon}</span><b>${title}</b><small>${sub(text)}</small></a>`).join('')}</div>`;
}
