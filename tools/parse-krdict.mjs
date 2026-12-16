// Parses the KRDict XML (tools/raw/krdict/*.xml) into tools/raw/krdict.json, keeping what the app uses.
// Audio and picture links are dropped: NIKL's media files may not be redistributed.
// Run: node tools/parse-krdict.mjs
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raw = path.join(path.dirname(fileURLToPath(import.meta.url)), 'raw');
const un = s => String(s).replace(/&amp;quot;/g, '"').replace(/&amp;amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&apos;/g, "'").replace(/&amp;/g, '&').trim();
const feat = (block, att) => { const m = block.match(new RegExp(`<feat att="${att}" val="([^"]*)"`)); return m ? un(m[1]) : ''; };
const feats = (block, att) => [...block.matchAll(new RegExp(`<feat att="${att}" val="([^"]*)"`, 'g'))].map(m => un(m[1]));
const out = [];
for (const f of readdirSync(path.join(raw, 'krdict')).filter(f => f.endsWith('.xml'))) {
  const xml = readFileSync(path.join(raw, 'krdict', f), 'utf8');
  for (const m of xml.matchAll(/<LexicalEntry att="id" val="(\d+)">([\s\S]*?)<\/LexicalEntry>/g)) {
    const [, id, b] = m;
    const head = b.split(/<Sense /)[0];
    const lemmaBlock = (head.match(/<Lemma>([\s\S]*?)<\/Lemma>/) || [, ''])[1];
    const forms = [...head.matchAll(/<WordForm>([\s\S]*?)<\/WordForm>/g)].map(x => x[1]);
    const pron = forms.filter(w => feat(w, 'type') === '발음').map(w => feat(w, 'pronunciation')).filter(Boolean);
    const conj = forms.filter(w => feat(w, 'type') === '활용').map(w => { const sub = (w.match(/<FormRepresentation>([\s\S]*?)<\/FormRepresentation>/) || [, ''])[1]; return [feat(w.split('<FormRepresentation>')[0], 'writtenForm'), feat(w.split('<FormRepresentation>')[0], 'pronunciation'), sub ? feat(sub, 'writtenForm') : '', sub ? feat(sub, 'pronunciation') : '']; });
    const rel = [...head.matchAll(/<RelatedForm>([\s\S]*?)<\/RelatedForm>/g)].map(x => [feat(x[1], 'type'), feat(x[1], 'writtenForm')]).filter(x => x[1]);
    const senses = [...b.matchAll(/<Sense att="id" val="\d+">([\s\S]*?)<\/Sense>/g)].map(x => {
      const s = x[1];
      const eq = [...s.matchAll(/<Equivalent>([\s\S]*?)<\/Equivalent>/g)].map(e => e[1]).find(e => feat(e, 'language') === '영어') || '';
      const ex = [...s.matchAll(/<SenseExample>([\s\S]*?)<\/SenseExample>/g)].map(e => [feat(e[1], 'type'), ...feats(e[1], 'example')]);
      const srel = [...s.matchAll(/<SenseRelation>([\s\S]*?)<\/SenseRelation>/g)].map(e => [feat(e[1], 'type'), feat(e[1], 'lemma')]).filter(e => e[1]);
      return { def: feat(s.replace(/<Equivalent>[\s\S]*?<\/Equivalent>/g, '').replace(/<SenseExample>[\s\S]*?<\/SenseExample>/g, ''), 'definition'), en: eq ? feat(eq, 'lemma') : '', enDef: eq ? feat(eq, 'definition') : '', ex, rel: srel, note: feat(s.split('<SenseExample>')[0], 'annotation'), pat: feat(s.split('<SenseExample>')[0], 'syntacticPattern') };
    });
    out.push({ id: +id, w: feat(lemmaBlock, 'writtenForm'), v: feats(lemmaBlock, 'variant'), h: +feat(head, 'homonym_number') || 0, unit: feat(head, 'lexicalUnit'), pos: feat(head, 'partOfSpeech'), lv: feat(head, 'vocabularyLevel'),
      origin: feat(head, 'origin'), cat: feat(head, 'semanticCategory'), pron, conj, rel, senses });
  }
}
out.sort((a, b) => a.id - b.id);
writeFileSync(path.join(raw, 'krdict.json'), JSON.stringify(out));
console.log('entries', out.length);
