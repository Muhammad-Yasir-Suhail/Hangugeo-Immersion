// Builds the data for the Android word widget: android/app/src/main/assets/widget-kanji.json
// { "1": [[word, meaning, romanization, "", hanja, "", exampleSentence, "", sentenceMeaning, ""], ...], ... "6": [...] }
// Run after changing data/vocab.json or data/vocab-examples.json: node tools/build-widget-data.mjs
// Words keep the order of data/vocab.json within each TOPIK level (most frequent first).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = f => JSON.parse(readFileSync(path.join(root, 'data', f), 'utf8'));
const vocab = read('vocab.json'), vex = read('vocab-examples.json');
const gloss = m => String(m || '').split(/;\s*/).slice(0, 2).join(', ').replace(/\s*\([^)]*\)/g, '');

const data = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
const seen = new Set();
for (const v of vocab) {
  const [id, word, rom, meaning, lv, , hanja] = v;
  if (!data[lv] || !/^[가-힣]+$/.test(word) || seen.has(word) || !meaning) continue;
  seen.add(word);
  const ex = vex[id]; const short = ex && ex[0].length >= 6 && ex[0].length <= 34 && ex[1];
  data[lv].push([word, gloss(meaning), String(rom).replace(/\s+/g, ''), '', hanja || '', '', short ? ex[0] : '', '', short ? ex[1] : '', '']);
}
const dir = path.join(root, 'android', 'app', 'src', 'main', 'assets');
mkdirSync(dir, { recursive: true });
writeFileSync(path.join(dir, 'widget-kanji.json'), JSON.stringify(data));
console.log(Object.entries(data).map(([L, a]) => `TOPIK ${L}: ${a.length}`).join(', '));
console.log('sample', JSON.stringify(data[1].slice(0, 3)), JSON.stringify(data[6][0]));
