// Downloads the open-licensed source datasets into tools/raw/.
// Run: node tools/fetch-data.mjs   (then: node tools/build-data.mjs)
//  - 한국어기초사전 (KRDict), National Institute of Korean Language, CC BY-SA 2.0 KR (XML snapshot, spellcheck-ko/korean-dict-nikl-krdict)
// Tatoeba sentences: python tools/fetch-tatoeba.py
import { mkdir, writeFile, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raw = path.join(path.dirname(fileURLToPath(import.meta.url)), 'raw');
const exists = p => access(p).then(() => true, () => false);
async function dl(url, dest) {
  if (await exists(dest)) { console.log('have', path.basename(dest)); return; }
  console.log('downloading', url);
  const r = await fetch(url, { headers: { 'User-Agent': 'language-app-builder' } });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  const buf = Buffer.from(await r.arrayBuffer());
  await mkdir(path.dirname(dest), { recursive: true });
  await writeFile(dest, buf);
}
const KR = 'https://raw.githubusercontent.com/spellcheck-ko/korean-dict-nikl-krdict/master/';
for (const f of ['5000', '10000', '15000', '20000', '25000', '30000', '35000', '40000', '45000', '50000', '51947'])
  await dl(KR + f + '.xml', path.join(raw, 'krdict', f + '.xml'));
console.log('done');
