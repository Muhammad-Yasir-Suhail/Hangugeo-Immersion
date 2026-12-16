// Settings, backup/restore, data licences
import { kv, setKv, exportAll, importAll, clearAll, flush } from '../store.js';
import { esc, toast, download, readFileText, confirmDialog } from '../util.js';
import { jaVoices, speak } from '../lang.js';
import { applySettings, refreshKnown } from '../main.js';
import { PROVIDERS, aiSettings, saveAiConfig, listModels, testKey } from '../ai.js';

const LOCAL_HELP = {
  ollama: '1. Install Ollama from <b>ollama.com</b>. 2. In a terminal run <code>ollama pull &lt;model&gt;</code> for any model (multilingual models such as Qwen, DeepSeek, GLM or Gemma handle Korean best). 3. Keep Ollama running, then press <b>Load models</b>.',
  lmstudio: '1. Install LM Studio from <b>lmstudio.ai</b> and download a model. 2. Open the <b>Developer</b> tab and start the server. 3. Press <b>Load models</b>.',
  custom: 'Any server with an OpenAI-compatible <code>/v1/chat/completions</code> endpoint works: llama.cpp <code>llama-server</code>, Jan, vLLM, LocalAI, text-generation-webui, KoboldCpp, or a cloud service not listed here. Enter its base URL (usually ending in <code>/v1</code>).',
};

// Settings → AI: provider, key or server URL, and model
function aiCard(view) {
  const sel = view.querySelector('.aip'), box = view.querySelector('.aicfg'), out = view.querySelector('.ai-res');
  sel.value = aiSettings().provider || '';
  const draw = () => {
    const { provider, p, key, model, base } = aiSettings(); out.textContent = '';
    if (!p) { box.innerHTML = '<p class="small muted">AI features are off. The app works fully without them; the Simulators use scripted examiners and My Material uses offline analysis.</p>'; return; }
    const urlField = `<label class="field">Server URL<input data-c="base" value="${esc(base)}" placeholder="${esc(p.base)}" spellcheck="false"></label>`;
    box.innerHTML = `
      ${p.local ? `<p class="small notice">${LOCAL_HELP[provider]}</p>${urlField}` : ''}
      ${p.key ? `<label class="field">${p.key === true ? `${esc(p.short)} API key` : 'API key (if the server needs one)'}<input type="password" data-c="key" value="${esc(key)}" placeholder="${esc(p.keyHint || '')}" autocomplete="off" spellcheck="false"></label>
        ${p.keyUrl ? `<p class="small muted">Get a key at <a href="${p.keyUrl}" target="_blank" rel="noopener">${esc(p.keyUrl.replace(/^https:\/\//, ''))}</a>. Usage is billed to your account there.</p>` : ''}` : ''}
      <label class="field">Model<div class="row"><input data-c="model" list="ai-models" value="${esc(model)}" placeholder="${p.local ? 'Press Load models, or type the name' : 'Press Load models, or type a model name'}" spellcheck="false" style="flex:1"><button class="btn sm" data-load>↻ Load models</button></div></label>
      <datalist id="ai-models">${(p.models || []).map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join('')}</datalist>
      ${p.local ? '<p class="small muted">Tip: small models (under ~7B parameters) often make mistakes in Korean and in the grading format. Use the largest model your computer runs comfortably.</p>' : `<details class="small"><summary>Advanced</summary>${urlField}</details>`}`;
    box.querySelectorAll('[data-c]').forEach(el => el.onchange = () => { saveAiConfig(provider, { [el.dataset.c]: el.value.trim() }); out.textContent = 'Saved'; });
    box.querySelector('[data-load]').onclick = async () => {
      box.querySelectorAll('[data-c]').forEach(el => saveAiConfig(provider, { [el.dataset.c]: el.value.trim() }));
      out.textContent = 'Loading models…';
      try {
        const ids = await listModels();
        box.querySelector('#ai-models').innerHTML = ids.map(id => `<option value="${esc(id)}">`).join('');
        const inp = box.querySelector('[data-c="model"]');
        if (!inp.value && ids.length) { inp.value = ids[0]; saveAiConfig(provider, { model: ids[0] }); }
        out.innerHTML = ids.length ? `<span class="ok">${ids.length} model${ids.length > 1 ? 's' : ''} found.</span> Click the Model box to pick one.` : '<span class="bad">No models found. Download one first.</span>';
        inp.focus();
      } catch (e) { out.innerHTML = `<span class="bad">${esc(e.message)}</span>`; }
    };
  };
  sel.onchange = () => { saveAiConfig(sel.value); draw(); };
  view.querySelector('[data-aitest]').onclick = async () => {
    box.querySelectorAll('[data-c]').forEach(el => saveAiConfig(aiSettings().provider, { [el.dataset.c]: el.value.trim() }));
    const { p, model } = aiSettings();
    if (!p) { out.innerHTML = '<span class="bad">Choose a provider first.</span>'; return; }
    if (!model) { out.innerHTML = '<span class="bad">Choose a model first (Load models).</span>'; return; }
    out.textContent = 'Testing…';
    try { const r = await testKey(); out.innerHTML = `<span class="ok">Works ✓</span> ${esc(model)} replied: ${esc(r.slice(0, 40))}`; }
    catch (e) { out.innerHTML = `<span class="bad">${esc(e.message)}</span>`; }
  };
  draw();
}

export async function render(view) {
  const s = { furigana: 'always', keyboard: 'on', theme: 'auto', ttsRate: 0.95, rollover: 4, goals: { reading: 10, listening: 10, speaking: 5, writing: 5, immersion: 30 }, ...kv('settings', {}) };
  const voices = jaVoices();
  view.innerHTML = `<h1>Settings</h1><p class="sub">Everything is stored locally in this browser. Export a backup regularly.</p>
    <div class="grid">
    <div class="card"><h3>Display</h3>
      <label class="field">Romanization (Revised Romanization, as pronounced)<select data-k="furigana">
        <option value="always">Always show over Korean</option><option value="known">Hide over words I know (21+ day interval)</option><option value="hover">Show on hover only</option><option value="never">Never</option></select></label>
      <p class="small muted">Romanization helps in the first weeks. Turn it off as soon as you can read Hangul: it slows you down later.</p>
      <label class="field">Typing Korean<select data-k="keyboard"><option value="on">Turn English keys into Hangul as I type (dubeolsik layout)</option><option value="off">Off: I use a Korean keyboard</option></select></label>
      <label class="field">Theme<select data-k="theme"><option value="auto">Match system</option><option value="light">Light</option><option value="dark">Dark</option></select></label></div>
    <div class="card"><h3>Audio</h3>
      <label class="field">Korean voice<select data-k="voice">${voices.length ? voices.map(v => `<option ${v.name === s.voice ? 'selected' : ''}>${esc(v.name)}</option>`).join('') : '<option value="">Online Korean voice (none installed)</option>'}</select></label>
      <label class="field">Speech rate <b class="rv">${s.ttsRate}</b><input type="range" min="0.5" max="1.5" step="0.05" data-k="ttsRate" value="${s.ttsRate}"></label>
      <button class="btn sm" data-test>🔊 Test: 안녕하세요, 같이 한국어를 공부해요.</button>
      ${voices.length ? '' : window.HangugeoApp?.android ? '<p class="small notice">No Korean voice is installed on this phone, so an online voice is used (needs internet). For offline audio, open Android Settings → System → Languages → Text-to-speech → Speech Services by Google → install Korean.</p>' : '<p class="small notice">No Korean voice is installed, so an online voice is used (needs internet). For offline audio on Windows: Settings → Time &amp; language → Language → Add a language → Korean (include "Text-to-speech"). Microsoft Edge also offers high-quality online Korean voices (SunHi, InJoon).</p>'}</div>
    <div class="card"><h3>Study</h3>
      <label class="field">Next day starts at (hour)<input type="number" min="0" max="23" data-k="rollover" value="${s.rollover}"></label>
      <p class="small muted">Daily goals (minutes)</p>
      <div class="split">${Object.entries(s.goals).map(([k, v]) => `<label class="field">${k}<input type="number" min="0" data-goal="${k}" value="${v}"></label>`).join('')}</div>
      <p class="small muted">New cards/day and other scheduling options are per deck: Decks → ⚙ → Options.</p></div>
    <div class="card"><h3>AI (optional)</h3>
      <p class="small muted">Used by the Simulators and the AI analysis in My Material. Use any AI: a cloud service with <b>your own</b> API key, or a model running on this computer (free, private, works offline). Keys are stored only in this browser and sent only to the provider you choose. Everything else in the app works without AI.</p>
      <label class="field">Provider<select class="aip" style="width:100%;min-width:0"><option value="">Off (no AI)</option>
        <optgroup label="Cloud (needs an API key)">${Object.entries(PROVIDERS).filter(([, p]) => !p.local).map(([id, p]) => `<option value="${id}">${esc(p.name)}</option>`).join('')}</optgroup>
        <optgroup label="On this computer">${Object.entries(PROVIDERS).filter(([, p]) => p.local).map(([id, p]) => `<option value="${id}">${esc(p.name)}</option>`).join('')}</optgroup></select></label>
      <div class="aicfg"></div>
      <div class="row"><button class="btn sm" data-aitest>Test connection</button><span class="small muted ai-res"></span></div></div>
    ${window.HangugeoApp?.android ? `<div class="card"><h3>Word widget &amp; lock screen</h3>
      <p class="small muted">A home-screen widget showing a Korean word with its romanization, meaning and voice. Choose TOPIK 1 – TOPIK 6. It can also show the word on your lock screen, and moves to the next one every time you unlock your phone.</p>
      <button class="btn primary" data-widget>Word widget settings</button></div>` : ''}
    <div class="card"><h3>Backup</h3><p class="small muted">Export all decks, cards, review history, notes and settings to one file. Import restores it (replacing current data).</p>
      <div class="row"><button class="btn primary" data-export>Export backup</button><label class="btn">Import backup<input type="file" accept=".json" hidden data-import></label></div>
      <hr><button class="btn" data-reset style="color:var(--red)">Delete everything &amp; reinstall decks</button></div>
    </div>
    <h2>Keyboard shortcuts</h2><div class="card small"><table class="tbl">
      <tr><td>Reviewer</td><td><kbd>Space</kbd> show answer / answer Good · <kbd>1</kbd>–<kbd>4</kbd> Again/Hard/Good/Easy · <kbd>R</kbd> replay audio · <kbd>E</kbd> edit · <kbd>Ctrl</kbd>+<kbd>Z</kbd> undo · <kbd>@</kbd> suspend · <kbd>-</kbd> bury · <kbd>*</kbd> mark · <kbd>Ctrl</kbd>+<kbd>1-7</kbd> flag</td></tr>
      <tr><td>Player</td><td><kbd>Space</kbd> play/pause · <kbd>←</kbd>/<kbd>→</kbd> previous/next line · <kbd>↓</kbd> replay line · <kbd>S</kbd> subtitle mode · <kbd>P</kbd> auto-pause · <kbd>L</kbd> loop · <kbd>M</kbd> mine · <kbd>F</kbd> fullscreen</td></tr>
      <tr><td>Anywhere</td><td><kbd>/</kbd> dictionary · click any Korean word for its definition</td></tr>
      <tr><td>Typing</td><td>No Korean keyboard needed: answer boxes turn English keys into Hangul on the standard 2-set layout (<code>dkssud</code> = 안녕, <code>gksrnrdj</code> = 한국어; Shift for ㄲ ㄸ ㅃ ㅆ ㅉ ㅒ ㅖ). Turn it off above if you use a Korean keyboard.</td></tr></table></div>
    <h2>Data sources &amp; licences</h2><div class="card small"><ul>
      <li>Dictionary and TOPIK-graded word list — 한국어기초사전 (Korean Basic Dictionary / KRDict) and its English translations by the National Institute of Korean Language, CC BY-SA 2.0 KR. Levels 1–6 are split from its 초급/중급/고급 grades by word frequency. Pictures and audio from KRDict are not included.</li>
      <li>Example sentences — Tatoeba project, CC BY 2.0 FR, and example sentences from KRDict (CC BY-SA 2.0 KR).</li>
      <li>Hanja stroke order and decomposition — Make Me a Hanzi by Shaunak Kishore, via Hanzi Writer data (Arphic Public License; graphics derived from Arphic fonts). Hanja meanings come from the same data.</li>
      <li>Hangul romanization, sound-change rules, the tokenizer and the keyboard are written for this app (Revised Romanization of Korean, 2000).</li>
      <li>AI features — Anthropic TypeScript SDK (MIT) for Claude; other providers through their OpenAI-compatible APIs. Always with your own key or your own local model.</li>
      <li>Grammar explanations, reading passages, dialogues and prompts are original to this app. TOPIK level assignments for words and sentences are estimates, not official lists.</ul></div>`;
  // AI settings are saved separately by aiCard(); keep the latest copy so this snapshot never overwrites them
  const save = () => { const cur = kv('settings', {}); setKv('settings', { ...s, ai: cur.ai }); applySettings(); refreshKnown(); };
  view.querySelectorAll('[data-k]').forEach(el => {
    if (el.tagName === 'SELECT' && s[el.dataset.k] != null) el.value = s[el.dataset.k];
    el.oninput = el.onchange = () => { const k = el.dataset.k; s[k] = el.type === 'range' || el.type === 'number' ? +el.value : el.value; if (k === 'ttsRate') view.querySelector('.rv').textContent = el.value; save(); };
  });
  view.querySelectorAll('[data-goal]').forEach(el => el.onchange = () => { s.goals[el.dataset.goal] = +el.value; save(); });
  aiCard(view);
  const wb = view.querySelector('[data-widget]'); if (wb) wb.onclick = () => window.HangugeoApp.openWidgetSettings();
  view.querySelector('[data-test]').onclick = () => speak('안녕하세요, 같이 한국어를 공부해요.');
  view.querySelector('[data-export]').onclick = async () => { await flush(); download(`hangugeo-backup-${new Date().toISOString().slice(0, 10)}.json`, exportAll()); };
  view.querySelector('[data-import]').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    if (!await confirmDialog('Replace ALL current data with this backup?', 'Import')) return;
    try { await importAll(await readFileText(f)); toast('Backup restored'); setTimeout(() => location.reload(), 600); } catch (err) { toast(err.message); }
  };
  view.querySelector('[data-reset]').onclick = async () => {
    if (!await confirmDialog('Delete ALL progress, cards and settings, then reinstall the premade decks? This cannot be undone. Export a backup first if unsure.', 'Delete everything')) return;
    await clearAll(); location.hash = '#/'; location.reload();
  };
}
